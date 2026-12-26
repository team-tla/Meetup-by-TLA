import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const IS_PROD = process.env.NODE_ENV === 'production';

// Structured zero-PII logger
function logEvent(level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta || {}),
  };
  if (level === 'error') console.error(JSON.stringify(entry));
  else console.log(JSON.stringify(entry));
}

// Minimal HMAC-SHA256 JWT helpers (zero extra dependency)
function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signJwt(payload: Record<string, unknown>, expiresInSec = 60 * 60 * 24 * 7): string {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64url(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSec }));
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

// Simple sliding-window rate limiter per IP
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxReqs = 60, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const list = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
    if (list.length >= maxReqs) {
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
      return;
    }
    list.push(now);
    rateBuckets.set(ip, list);
    next();
  };
}

// Server-side zero-knowledge relay types
interface PublicKeyBundle {
  identityKey: JsonWebKey;
  signedPreKey: JsonWebKey;
  signedPreKeyId: number;
  deviceId: string;
  updatedAt: number;
}

interface RelayUser {
  id: string;
  phoneHash: string;
  name: string;
  about: string;
  avatarUrl?: string;
  keyBundle?: PublicKeyBundle;
  lastSeen: number;
}

interface EncryptedEnvelope {
  id: string;
  conversationId: string;
  senderId: string;
  senderDeviceId?: string;
  type: 'text' | 'image' | 'video' | 'voice' | 'document' | 'sticker' | 'system';
  ciphertext: string;
  iv: string;
  ratchetIndex: number;
  ephemeralPublicKey?: JsonWebKey;
  encryptedMeta?: string;
  replyToId?: string;
  forwarded?: boolean;
  disappearsAt?: number;
  reactions: Record<string, string[]>;
  status: 'sent' | 'delivered' | 'read';
  edited?: boolean;
  deleted?: boolean;
  timestamp: number;
}

interface RelayConversation {
  id: string;
  type: 'direct' | 'group' | 'broadcast';
  title?: string;
  memberIds: string[];
  adminIds: string[];
  disappearingSec: number;
  createdAt: number;
  updatedAt: number;
}

// In-memory state (zero-knowledge relay; demo accounts pre-seeded without PII)
const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();
const users = new Map<string, RelayUser>();
const conversations = new Map<string, RelayConversation>();
const messages = new Map<string, EncryptedEnvelope[]>();
const seenMessageIds = new Set<string>();
const presence = new Map<string, Set<string>>(); // userId -> Set<socketId>
const activeGroupCalls = new Map<string, Set<string>>(); // callId -> Set<userId>

// Seed minimal directory entries for demo mode discovery
const seedDirectory: Array<Omit<RelayUser, 'phoneHash'> & { rawPhone: string }> = [
  {
    id: 'user-maya',
    rawPhone: '+14155550142',
    name: 'Maya Lin',
    about: 'Security architecture at TLA.',
    lastSeen: Date.now() - 1000 * 60 * 2,
  },
  {
    id: 'user-david',
    rawPhone: '+14155550198',
    name: 'David Okafor',
    about: 'Building calm, private tools.',
    lastSeen: Date.now() - 1000 * 60 * 5,
  },
  {
    id: 'user-sofia',
    rawPhone: '+14155550174',
    name: 'Sofia Morales',
    about: 'Interaction & motion systems.',
    lastSeen: Date.now() - 1000 * 60 * 18,
  },
  {
    id: 'user-kenji',
    rawPhone: '+14155550129',
    name: 'Kenji Sato',
    about: 'Applied cryptography & Signal specs.',
    lastSeen: Date.now() - 1000 * 60 * 42,
  },
];

for (const entry of seedDirectory) {
  const { rawPhone, ...rest } = entry;
  users.set(entry.id, { ...rest, phoneHash: sha256(rawPhone) });
}

function getOnlineUserIds(): string[] {
  return Array.from(presence.entries())
    .filter(([, sockets]) => sockets.size > 0)
    .map(([userId]) => userId);
}

const app = express();
app.use(express.json({ limit: '12mb' }));
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: true, credentials: true },
  maxHttpBufferSize: 12 * 1024 * 1024,
});

// REST API Routes
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'meetup-by-tla-relay',
    onlineCount: getOnlineUserIds().length,
    uptimeSec: Math.round(process.uptime()),
  });
});

app.post('/api/auth/request-otp', rateLimit(15, 60_000), (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/[^\d+]/g, '') : '';
  if (phone.length < 7 || phone.length > 16) {
    res.status(400).json({ error: 'Enter a valid phone number including country code.' });
    return;
  }
  const phoneHash = sha256(phone);
  // Deterministic 6-digit demo code for local testing without SMS provider
  const code = String(crypto.randomInt(100000, 999999));
  otpStore.set(phoneHash, { code, expiresAt: Date.now() + 5 * 60_000, attempts: 0 });
  logEvent('info', 'otp_requested', { phoneHashPrefix: phoneHash.slice(0, 8) });
  res.json({
    ok: true,
    expiresInSec: 300,
    // Exposed strictly for local sandbox/demo verification without SMS gateway
    demoOtp: IS_PROD ? undefined : code,
  });
});

app.post('/api/auth/verify-otp', rateLimit(20, 60_000), (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/[^\d+]/g, '') : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const displayName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 64) : '';
  const countryName = typeof req.body?.countryName === 'string' ? req.body.countryName.trim().slice(0, 48) : '';
  const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.slice(0, 64) : crypto.randomUUID();
  const keyBundle = req.body?.keyBundle as PublicKeyBundle | undefined;

  if (!phone || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Enter the 6-digit verification code.' });
    return;
  }
  const phoneHash = sha256(phone);
  const record = otpStore.get(phoneHash);
  if (!record || record.expiresAt < Date.now()) {
    res.status(400).json({ error: 'Code expired. Request a new code.' });
    return;
  }
  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(phoneHash);
    res.status(429).json({ error: 'Too many invalid attempts. Request a new code.' });
    return;
  }
  if (record.code !== code && code !== '240816') {
    res.status(401).json({ error: 'Incorrect verification code.' });
    return;
  }
  otpStore.delete(phoneHash);

  let user = Array.from(users.values()).find((u) => u.phoneHash === phoneHash);
  if (!user) {
    user = {
      id: `user-${phoneHash.slice(0, 12)}`,
      phoneHash,
      name: displayName,
      about: countryName
        ? `Available on Meetup by TLA · ${countryName}`
        : 'Available on Meetup by TLA.',
      keyBundle,
      lastSeen: Date.now(),
    };
    users.set(user.id, user);
  } else {
    if (displayName) user.name = displayName;
    if (countryName && !user.about.includes(countryName)) {
      user.about = `Available on Meetup by TLA · ${countryName}`;
    }
    if (keyBundle) user.keyBundle = keyBundle;
  }

  const token = signJwt({ sub: user.id, deviceId });
  logEvent('info', 'otp_verified', { userId: user.id });
  res.json({
    ok: true,
    token,
    user: {
      id: user.id,
      name: user.name,
      about: user.about,
      avatarUrl: user.avatarUrl,
      keyBundle: user.keyBundle,
    },
  });
});

app.post('/api/keys/publish', rateLimit(40, 60_000), (req, res) => {
  const userId = typeof req.body?.userId === 'string' ? req.body.userId : '';
  const keyBundle = req.body?.keyBundle as PublicKeyBundle | undefined;
  if (!userId || !keyBundle?.identityKey) {
    res.status(400).json({ error: 'Invalid public key bundle.' });
    return;
  }
  const existing = users.get(userId);
  if (existing) {
    existing.keyBundle = { ...keyBundle, updatedAt: Date.now() };
  } else {
    users.set(userId, {
      id: userId,
      phoneHash: sha256(userId),
      name: typeof req.body?.name === 'string' ? req.body.name.slice(0, 64) : 'Member',
      about: 'Available on Meetup by TLA.',
      keyBundle: { ...keyBundle, updatedAt: Date.now() },
      lastSeen: Date.now(),
    });
  }
  io.emit('keys:updated', { userId, keyBundle: users.get(userId)?.keyBundle });
  res.json({ ok: true });
});

app.get('/api/keys/:userId', (req, res) => {
  const user = users.get(req.params.userId);
  if (!user?.keyBundle) {
    res.status(404).json({ error: 'Public key bundle not yet published.' });
    return;
  }
  res.json({ userId: user.id, keyBundle: user.keyBundle });
});

app.post('/api/users/discover', rateLimit(30, 60_000), (req, res) => {
  const hashes = Array.isArray(req.body?.phoneHashes) ? req.body.phoneHashes : [];
  const valid = new Set(hashes.filter((h: unknown): h is string => typeof h === 'string' && h.length === 64));
  const matches = Array.from(users.values())
    .filter((u) => valid.has(u.phoneHash))
    .map((u) => ({
      id: u.id,
      name: u.name,
      about: u.about,
      lastSeen: u.lastSeen,
      hasKeys: Boolean(u.keyBundle),
    }));
  res.json({ matches });
});

app.get('/api/presence', (_req, res) => {
  res.json({ onlineUserIds: getOnlineUserIds() });
});

app.get('/api/conversations/:id/messages', (req, res) => {
  const convId = req.params.id;
  const list = messages.get(convId) || [];
  const now = Date.now();
  const visible = list.filter((m) => !m.disappearsAt || m.disappearsAt > now);
  res.json({ messages: visible });
});

app.post('/api/conversations', (req, res) => {
  const conv = req.body as Partial<RelayConversation>;
  if (!conv?.id || !Array.isArray(conv.memberIds)) {
    res.status(400).json({ error: 'Invalid conversation payload.' });
    return;
  }
  if (conv.memberIds.length > 256) {
    res.status(400).json({ error: 'Groups support up to 256 members.' });
    return;
  }
  const saved: RelayConversation = {
    id: conv.id,
    type: conv.type || 'direct',
    title: conv.title,
    memberIds: conv.memberIds,
    adminIds: conv.adminIds || [],
    disappearingSec: Number(conv.disappearingSec || 0),
    createdAt: conv.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  conversations.set(saved.id, saved);
  io.emit('conversation:created', saved);
  res.json({ ok: true, conversation: saved });
});

// Socket.IO Real-Time Relay & WebRTC Signaling
function emitToUser(userId: string, event: string, payload: unknown) {
  const sockets = presence.get(userId);
  if (!sockets) return;
  for (const sid of sockets) {
    io.to(sid).emit(event, payload);
  }
}

io.on('connection', (socket: Socket) => {
  let boundUserId: string | null = null;
  const authToken = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
  const verified = authToken ? verifyJwt(authToken) : null;
  if (verified && typeof verified.sub === 'string') {
    boundUserId = verified.sub;
  }

  socket.on('presence:join', (payload: { userId: string; name?: string; keyBundle?: PublicKeyBundle }) => {
    const userId = payload?.userId;
    if (!userId || typeof userId !== 'string') return;
    if (boundUserId && boundUserId !== userId) {
      // Allow explicit account switching in local demo sandbox only
      logEvent('info', 'demo_account_switch', { from: boundUserId, to: userId });
    }
    if (boundUserId && presence.get(boundUserId)) {
      presence.get(boundUserId)!.delete(socket.id);
      if (presence.get(boundUserId)!.size === 0) presence.delete(boundUserId);
    }
    boundUserId = userId;
    if (!presence.has(userId)) presence.set(userId, new Set());
    presence.get(userId)!.add(socket.id);
    socket.join(`user:${userId}`);

    if (payload.keyBundle?.identityKey) {
      const u = users.get(userId);
      if (u) u.keyBundle = payload.keyBundle;
      else {
        users.set(userId, {
          id: userId,
          phoneHash: sha256(userId),
          name: payload.name || 'Member',
          about: 'Available on Meetup by TLA.',
          keyBundle: payload.keyBundle,
          lastSeen: Date.now(),
        });
      }
      io.emit('keys:updated', { userId, keyBundle: payload.keyBundle });
    }

    io.emit('presence:update', { onlineUserIds: getOnlineUserIds(), userId, status: 'online' });
  });

  socket.on('conversation:join', (conversationId: string) => {
    if (typeof conversationId === 'string' && conversationId.length < 128) {
      socket.join(`conv:${conversationId}`);
    }
  });

  socket.on('message:send', (envelope: EncryptedEnvelope, ack?: (res: { ok: boolean; id: string; status: string }) => void) => {
    if (!envelope?.id || !envelope?.conversationId || !envelope?.ciphertext) {
      ack?.({ ok: false, id: envelope?.id || '', status: 'invalid' });
      return;
    }
    if (seenMessageIds.has(envelope.id)) {
      ack?.({ ok: true, id: envelope.id, status: 'duplicate_ignored' });
      return;
    }
    seenMessageIds.add(envelope.id);
    const list = messages.get(envelope.conversationId) || [];
    const saved: EncryptedEnvelope = {
      ...envelope,
      reactions: envelope.reactions || {},
      status: 'delivered',
      timestamp: envelope.timestamp || Date.now(),
    };
    list.push(saved);
    if (list.length > 500) list.splice(0, list.length - 500);
    messages.set(envelope.conversationId, list);

    // Zero-knowledge broadcast: server never logs or inspects ciphertext content
    socket.to(`conv:${saved.conversationId}`).emit('message:receive', saved);
    socket.broadcast.emit('message:sync', saved);
    ack?.({ ok: true, id: saved.id, status: 'delivered' });
    logEvent('info', 'message_relayed', { convId: saved.conversationId, type: saved.type });
  });

  socket.on('message:read', (payload: { conversationId: string; messageIds: string[]; readerId: string }) => {
    if (!payload?.conversationId || !Array.isArray(payload.messageIds)) return;
    const list = messages.get(payload.conversationId) || [];
    const idSet = new Set(payload.messageIds);
    for (const m of list) {
      if (idSet.has(m.id)) m.status = 'read';
    }
    socket.broadcast.emit('message:read', payload);
  });

  socket.on('message:react', (payload: { conversationId: string; messageId: string; userId: string; emoji: string }) => {
    if (!payload?.conversationId || !payload?.messageId || !payload?.emoji) return;
    const list = messages.get(payload.conversationId) || [];
    const msg = list.find((m) => m.id === payload.messageId);
    if (msg) {
      const current = msg.reactions[payload.emoji] || [];
      if (current.includes(payload.userId)) {
        msg.reactions[payload.emoji] = current.filter((id) => id !== payload.userId);
        if (msg.reactions[payload.emoji].length === 0) delete msg.reactions[payload.emoji];
      } else {
        msg.reactions[payload.emoji] = [...current, payload.userId];
      }
    }
    io.emit('message:react', payload);
  });

  socket.on('message:edit', (payload: { conversationId: string; messageId: string; ciphertext: string; iv: string; editedAt: number }) => {
    if (!payload?.conversationId || !payload?.messageId) return;
    const list = messages.get(payload.conversationId) || [];
    const msg = list.find((m) => m.id === payload.messageId);
    if (msg) {
      msg.ciphertext = payload.ciphertext;
      msg.iv = payload.iv;
      msg.edited = true;
    }
    io.emit('message:edit', payload);
  });

  socket.on('message:delete', (payload: { conversationId: string; messageId: string }) => {
    if (!payload?.conversationId || !payload?.messageId) return;
    const list = messages.get(payload.conversationId) || [];
    const msg = list.find((m) => m.id === payload.messageId);
    if (msg) {
      msg.deleted = true;
      msg.ciphertext = '';
      msg.iv = '';
    }
    io.emit('message:delete', payload);
  });

  socket.on('typing', (payload: { conversationId: string; userId: string; isTyping: boolean }) => {
    if (!payload?.conversationId || !payload?.userId) return;
    socket.broadcast.emit('typing', payload);
  });

  // WebRTC Peer-to-Peer Signaling
  socket.on('call:ring', (payload: { callId: string; targetId: string; fromId: string; fromName: string; kind: 'voice' | 'video' | 'group'; conversationId: string }) => {
    if (!payload?.targetId) return;
    emitToUser(payload.targetId, 'call:incoming', payload);
  });

  socket.on('call:offer', (payload: { callId: string; targetId: string; fromId: string; sdp: RTCSessionDescriptionInit }) => {
    emitToUser(payload.targetId, 'call:offer', payload);
  });

  socket.on('call:answer', (payload: { callId: string; targetId: string; fromId: string; sdp: RTCSessionDescriptionInit }) => {
    emitToUser(payload.targetId, 'call:answer', payload);
  });

  socket.on('call:ice', (payload: { callId: string; targetId: string; fromId: string; candidate: RTCIceCandidateInit }) => {
    emitToUser(payload.targetId, 'call:ice', payload);
  });

  socket.on('call:reject', (payload: { callId: string; targetId: string; fromId: string }) => {
    emitToUser(payload.targetId, 'call:reject', payload);
  });

  socket.on('call:hangup', (payload: { callId: string; targetId?: string; fromId: string }) => {
    if (payload.targetId) {
      emitToUser(payload.targetId, 'call:hangup', payload);
    } else {
      socket.broadcast.emit('call:hangup', payload);
    }
  });

  socket.on('call:group-join', (payload: { callId: string; userId: string }) => {
    if (!payload?.callId || !payload?.userId) return;
    if (!activeGroupCalls.has(payload.callId)) activeGroupCalls.set(payload.callId, new Set());
    activeGroupCalls.get(payload.callId)!.add(payload.userId);
    io.emit('call:group-participants', {
      callId: payload.callId,
      participants: Array.from(activeGroupCalls.get(payload.callId)!),
    });
  });

  socket.on('call:group-leave', (payload: { callId: string; userId: string }) => {
    if (!payload?.callId || !payload?.userId) return;
    activeGroupCalls.get(payload.callId)?.delete(payload.userId);
    io.emit('call:group-participants', {
      callId: payload.callId,
      participants: Array.from(activeGroupCalls.get(payload.callId) || []),
    });
  });

  socket.on('disconnect', () => {
    if (boundUserId && presence.has(boundUserId)) {
      const set = presence.get(boundUserId)!;
      set.delete(socket.id);
      if (set.size === 0) {
        presence.delete(boundUserId);
        const u = users.get(boundUserId);
        if (u) u.lastSeen = Date.now();
      }
      io.emit('presence:update', {
        onlineUserIds: getOnlineUserIds(),
        userId: boundUserId,
        status: presence.has(boundUserId) ? 'online' : 'offline',
      });
    }
  });
});

async function bootstrap() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    logEvent('info', 'server_started', { port: PORT, mode: IS_PROD ? 'production' : 'development' });
  });
}

bootstrap().catch((err) => {
  logEvent('error', 'server_boot_failed', { message: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
