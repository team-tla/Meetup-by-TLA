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

interface PublicKeyBundle {
  identityKey: JsonWebKey;
  signedPreKey: JsonWebKey;
  signedPreKeyId: number;
  deviceId: string;
  updatedAt: number;
}

type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
type UserRole = 'member' | 'moderator' | 'admin';

interface RelayUser {
  id: string;
  phoneHash: string;
  phone: string;
  email: string;
  country: string;
  name: string;
  about: string;
  avatarUrl: string;
  accountRole: UserRole;
  approvalStatus: ApprovalStatus;
  keyBundle?: PublicKeyBundle;
  createdAt: number;
  lastSeen: number;
}

interface PlatformSettings {
  requireAdminApproval: boolean;
  announcementBanner: string;
  defaultCallProfile: 'gulf-smooth' | 'saver' | 'hd';
  defaultAccentTheme: string;
  maxGroupSize: number;
  defaultDisappearingSec: number;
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

// Server state (zero-knowledge relay: admin routes NEVER expose messages or private keys)
const users = new Map<string, RelayUser>();
const conversations = new Map<string, RelayConversation>();
const messages = new Map<string, EncryptedEnvelope[]>();
const seenMessageIds = new Set<string>();
const presence = new Map<string, Set<string>>();
const activeGroupCalls = new Map<string, Set<string>>();

let platformSettings: PlatformSettings = {
  requireAdminApproval: true,
  announcementBanner: '',
  defaultCallProfile: 'gulf-smooth',
  defaultAccentTheme: 'tla',
  maxGroupSize: 256,
  defaultDisappearingSec: 0,
};

const NOW = Date.now();
const seedUsers: RelayUser[] = [
  {
    id: 'user-admin',
    phoneHash: sha256('+97450000001'),
    phone: '+974 5000 0001',
    email: 'admin@thelizardarmy.com',
    country: 'Qatar',
    name: 'TLA Admin',
    about: 'Platform administration · Zero access to private chats.',
    avatarUrl: '/src/assets/images/avatar_kenji_1798208416082.jpg',
    accountRole: 'admin',
    approvalStatus: 'approved',
    createdAt: NOW - 1000 * 60 * 60 * 24 * 60,
    lastSeen: NOW,
  },
  {
    id: 'user-maya',
    phoneHash: sha256('+97455123456'),
    phone: '+974 5512 3456',
    email: 'maya@thelizardarmy.com',
    country: 'Qatar',
    name: 'Maya Lin',
    about: 'Security architecture at TLA.',
    avatarUrl: '/src/assets/images/avatar_maya_1798208417058.jpg',
    accountRole: 'member',
    approvalStatus: 'approved',
    createdAt: NOW - 1000 * 60 * 60 * 24 * 32,
    lastSeen: NOW - 1000 * 60 * 2,
  },
  {
    id: 'user-david',
    phoneHash: sha256('+97455987654'),
    phone: '+974 5598 7654',
    email: 'david@thelizardarmy.com',
    country: 'Qatar',
    name: 'David Okafor',
    about: 'Building calm, private tools.',
    avatarUrl: '/src/assets/images/avatar_david_1798208415832.jpg',
    accountRole: 'moderator',
    approvalStatus: 'approved',
    createdAt: NOW - 1000 * 60 * 60 * 24 * 28,
    lastSeen: NOW - 1000 * 60 * 5,
  },
  {
    id: 'user-sofia',
    phoneHash: sha256('+971501234567'),
    phone: '+971 50 123 4567',
    email: 'sofia@thelizardarmy.com',
    country: 'United Arab Emirates',
    name: 'Sofia Morales',
    about: 'Interaction & motion systems.',
    avatarUrl: '/src/assets/images/avatar_sofia_1798208416940.jpg',
    accountRole: 'member',
    approvalStatus: 'approved',
    createdAt: NOW - 1000 * 60 * 60 * 24 * 19,
    lastSeen: NOW - 1000 * 60 * 18,
  },
  {
    id: 'user-kenji',
    phoneHash: sha256('+966501234567'),
    phone: '+966 50 123 4567',
    email: 'kenji@thelizardarmy.com',
    country: 'Saudi Arabia',
    name: 'Kenji Sato',
    about: 'Applied cryptography & Signal specs.',
    avatarUrl: '/src/assets/images/avatar_kenji_1798208416082.jpg',
    accountRole: 'member',
    approvalStatus: 'approved',
    createdAt: NOW - 1000 * 60 * 60 * 24 * 14,
    lastSeen: NOW - 1000 * 60 * 42,
  },
  {
    id: 'user-pending-nadia',
    phoneHash: sha256('+97466248910'),
    phone: '+974 6624 8910',
    email: 'nadia.althani@example.qa',
    country: 'Qatar',
    name: 'Nadia Al-Thani',
    about: 'Joined via Doha invite link.',
    avatarUrl: '/src/assets/images/avatar_sofia_1798208416940.jpg',
    accountRole: 'member',
    approvalStatus: 'pending',
    createdAt: NOW - 1000 * 60 * 18,
    lastSeen: NOW - 1000 * 60 * 18,
  },
];

for (const u of seedUsers) {
  users.set(u.id, u);
}

function getOnlineUserIds(): string[] {
  return Array.from(presence.entries())
    .filter(([, sockets]) => sockets.size > 0)
    .map(([userId]) => userId);
}

function serializeAdminUser(u: RelayUser) {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    country: u.country,
    about: u.about,
    avatarUrl: u.avatarUrl,
    accountRole: u.accountRole,
    approvalStatus: u.approvalStatus,
    createdAt: u.createdAt,
    lastSeen: u.lastSeen,
    online: (presence.get(u.id)?.size || 0) > 0,
  };
}

function isValidAvatarDataOrUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  if (raw.startsWith('/src/assets/') || raw.startsWith('data:image/') || raw.startsWith('https://')) {
    return raw.slice(0, 2_500_000);
  }
  return '';
}

const app = express();
app.use(express.json({ limit: '12mb' }));
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: { origin: true, credentials: true },
  maxHttpBufferSize: 12 * 1024 * 1024,
});

// Middleware: verify caller is an admin (never permits reading chats/messages!)
function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const verified = token ? verifyJwt(token) : null;
  if (!verified || typeof verified.sub !== 'string') {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const actor = users.get(verified.sub);
  if (!actor || actor.accountRole !== 'admin' || actor.approvalStatus !== 'approved') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

// Health & public platform settings (non-sensitive)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'meetup-by-tla-relay',
    onlineCount: getOnlineUserIds().length,
    uptimeSec: Math.round(process.uptime()),
  });
});

app.get('/api/platform/settings', (_req, res) => {
  res.json({ settings: platformSettings });
});

// No-OTP Registration: Name + Mobile Number + Email + Profile Picture -> Pending Admin Approval
app.post('/api/auth/register', rateLimit(20, 60_000), (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 64) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 120) : '';
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 32) : '';
  const country = typeof req.body?.country === 'string' ? req.body.country.trim().slice(0, 48) : 'Qatar';
  const avatarUrl = isValidAvatarDataOrUrl(req.body?.avatarUrl) || '/src/assets/images/avatar_maya_1798208417058.jpg';
  const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.slice(0, 64) : crypto.randomUUID();
  const keyBundle = req.body?.keyBundle as PublicKeyBundle | undefined;

  const cleanPhone = rawPhone.replace(/[^\d+]/g, '');
  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (cleanPhone.length < 7 || cleanPhone.length > 16) {
    res.status(400).json({ error: 'Please enter a valid mobile number.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const phoneHash = sha256(cleanPhone);
  const existing = Array.from(users.values()).find(
    (u) => u.email.toLowerCase() === email || u.phoneHash === phoneHash
  );

  if (existing) {
    if (existing.approvalStatus === 'approved') {
      const token = signJwt({ sub: existing.id, deviceId, role: existing.accountRole });
      res.json({
        ok: true,
        status: 'approved',
        token,
        user: serializeAdminUser(existing),
      });
      return;
    }
    res.json({
      ok: true,
      status: existing.approvalStatus,
      user: serializeAdminUser(existing),
    });
    return;
  }

  const initialStatus: ApprovalStatus = platformSettings.requireAdminApproval ? 'pending' : 'approved';
  const newUser: RelayUser = {
    id: `user-${crypto.randomUUID().slice(0, 8)}`,
    phoneHash,
    phone: rawPhone,
    email,
    country,
    name,
    about: `Available on Meetup by TLA · ${country}`,
    avatarUrl,
    accountRole: 'member',
    approvalStatus: initialStatus,
    keyBundle,
    createdAt: Date.now(),
    lastSeen: Date.now(),
  };

  users.set(newUser.id, newUser);
  const safeRecord = serializeAdminUser(newUser);
  io.emit('registration:submitted', safeRecord);
  logEvent('info', 'registration_submitted', { userId: newUser.id, status: initialStatus });

  const token =
    initialStatus === 'approved'
      ? signJwt({ sub: newUser.id, deviceId, role: newUser.accountRole })
      : undefined;

  res.status(201).json({
    ok: true,
    status: initialStatus,
    token,
    user: safeRecord,
  });
});

// Direct Login for existing approved accounts (email or phone, no OTP)
app.post('/api/auth/login', rateLimit(25, 60_000), (req, res) => {
  const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().toLowerCase() : '';
  const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.slice(0, 64) : crypto.randomUUID();
  if (!identifier) {
    res.status(400).json({ error: 'Enter your registered email or mobile number.' });
    return;
  }

  const phoneClean = identifier.replace(/[^\d+]/g, '');
  const phoneHash = phoneClean.length >= 7 ? sha256(phoneClean) : '';

  const found = Array.from(users.values()).find(
    (u) =>
      u.email.toLowerCase() === identifier ||
      (phoneHash && u.phoneHash === phoneHash)
  );

  if (!found) {
    res.status(404).json({ error: 'Account not found. Please register first.' });
    return;
  }

  if (found.approvalStatus !== 'approved') {
    res.status(403).json({
      error:
        found.approvalStatus === 'pending'
          ? 'Your registration is awaiting admin approval.'
          : found.approvalStatus === 'rejected'
          ? 'Your registration request was declined by an admin.'
          : 'Your account has been suspended by an admin.',
      status: found.approvalStatus,
      user: serializeAdminUser(found),
    });
    return;
  }

  found.lastSeen = Date.now();
  const token = signJwt({ sub: found.id, deviceId, role: found.accountRole });
  res.json({
    ok: true,
    token,
    user: serializeAdminUser(found),
  });
});

// Demo / Admin quick sign-in helper
app.post('/api/auth/demo-session', rateLimit(30, 60_000), (req, res) => {
  const userId = typeof req.body?.userId === 'string' ? req.body.userId : 'user-maya';
  const user = users.get(userId);
  if (!user) {
    res.status(404).json({ error: 'Demo user not found.' });
    return;
  }
  const token = signJwt({ sub: user.id, deviceId: `demo-${crypto.randomUUID().slice(0, 6)}`, role: user.accountRole });
  res.json({ ok: true, token, user: serializeAdminUser(user) });
});

app.get('/api/auth/status/:userId', (req, res) => {
  const user = users.get(req.params.userId);
  if (!user) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }
  const token =
    user.approvalStatus === 'approved'
      ? signJwt({ sub: user.id, deviceId: `dev-${crypto.randomUUID().slice(0, 6)}`, role: user.accountRole })
      : undefined;
  res.json({
    status: user.approvalStatus,
    token,
    user: serializeAdminUser(user),
  });
});

// Strict Zero-Knowledge Admin Routes (Manage everything EXCEPT private chats/messages!)
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const list = Array.from(users.values());
  res.json({
    stats: {
      totalUsers: list.length,
      pendingApprovals: list.filter((u) => u.approvalStatus === 'pending').length,
      approvedUsers: list.filter((u) => u.approvalStatus === 'approved').length,
      suspendedUsers: list.filter((u) => u.approvalStatus === 'suspended').length,
      onlineNow: getOnlineUserIds().length,
    },
    settings: platformSettings,
    chatAccessPolicy: 'blocked-zero-knowledge',
  });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const list = Array.from(users.values())
    .sort((a, b) => {
      if (a.approvalStatus === 'pending' && b.approvalStatus !== 'pending') return -1;
      if (b.approvalStatus === 'pending' && a.approvalStatus !== 'pending') return 1;
      return b.createdAt - a.createdAt;
    })
    .map(serializeAdminUser);
  res.json({ users: list });
});

app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
  const user = users.get(req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const prevStatus = user.approvalStatus;
  if (typeof req.body?.name === 'string' && req.body.name.trim()) {
    user.name = req.body.name.trim().slice(0, 64);
  }
  if (typeof req.body?.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email.trim())) {
    user.email = req.body.email.trim().toLowerCase().slice(0, 120);
  }
  if (typeof req.body?.phone === 'string' && req.body.phone.trim()) {
    user.phone = req.body.phone.trim().slice(0, 32);
    user.phoneHash = sha256(user.phone.replace(/[^\d+]/g, ''));
  }
  if (typeof req.body?.country === 'string' && req.body.country.trim()) {
    user.country = req.body.country.trim().slice(0, 48);
  }
  if (typeof req.body?.about === 'string') {
    user.about = req.body.about.trim().slice(0, 160);
  }
  if (['member', 'moderator', 'admin'].includes(req.body?.accountRole)) {
    user.accountRole = req.body.accountRole as UserRole;
  }
  if (['pending', 'approved', 'rejected', 'suspended'].includes(req.body?.approvalStatus)) {
    user.approvalStatus = req.body.approvalStatus as ApprovalStatus;
  }

  const safe = serializeAdminUser(user);
  io.emit('user:updated', safe);
  if (prevStatus !== user.approvalStatus) {
    const token =
      user.approvalStatus === 'approved'
        ? signJwt({ sub: user.id, deviceId: `dev-${crypto.randomUUID().slice(0, 6)}`, role: user.accountRole })
        : undefined;
    io.emit('registration:updated', { userId: user.id, status: user.approvalStatus, user: safe, token });
    logEvent('info', 'admin_approval_changed', { targetId: user.id, status: user.approvalStatus });
  }
  res.json({ ok: true, user: safe });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  const user = users.get(req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (user.id === 'user-admin') {
    res.status(400).json({ error: 'Cannot delete the primary admin account.' });
    return;
  }
  users.delete(user.id);
  io.emit('user:deleted', { userId: user.id });
  res.json({ ok: true });
});

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json({ settings: platformSettings });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const body = req.body || {};
  platformSettings = {
    requireAdminApproval:
      typeof body.requireAdminApproval === 'boolean'
        ? body.requireAdminApproval
        : platformSettings.requireAdminApproval,
    announcementBanner:
      typeof body.announcementBanner === 'string'
        ? body.announcementBanner.trim().slice(0, 220)
        : platformSettings.announcementBanner,
    defaultCallProfile: ['gulf-smooth', 'saver', 'hd'].includes(body.defaultCallProfile)
      ? body.defaultCallProfile
      : platformSettings.defaultCallProfile,
    defaultAccentTheme:
      typeof body.defaultAccentTheme === 'string'
        ? body.defaultAccentTheme.slice(0, 24)
        : platformSettings.defaultAccentTheme,
    maxGroupSize:
      typeof body.maxGroupSize === 'number'
        ? Math.min(256, Math.max(2, Math.round(body.maxGroupSize)))
        : platformSettings.maxGroupSize,
    defaultDisappearingSec:
      typeof body.defaultDisappearingSec === 'number'
        ? body.defaultDisappearingSec
        : platformSettings.defaultDisappearingSec,
  };
  io.emit('platform:settings', platformSettings);
  logEvent('info', 'admin_settings_updated');
  res.json({ ok: true, settings: platformSettings });
});

// Explicitly block admin inspection of chats, messages, or encryption keys
app.all('/api/admin/chats*', (_req, res) => {
  res.status(403).json({
    error: 'Zero-Knowledge Policy: Administrators cannot view, search, or decrypt private chats.',
  });
});

app.all('/api/admin/messages*', (_req, res) => {
  res.status(403).json({
    error: 'Zero-Knowledge Policy: Administrators cannot access private message envelopes.',
  });
});

// Key Bundle & Conversation relay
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
  }
  io.emit('keys:updated', { userId, keyBundle: existing?.keyBundle });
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
    .filter((u) => valid.has(u.phoneHash) && u.approvalStatus === 'approved')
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
  if (conv.memberIds.length > platformSettings.maxGroupSize) {
    res.status(400).json({ error: `Groups support up to ${platformSettings.maxGroupSize} members.` });
    return;
  }
  const saved: RelayConversation = {
    id: conv.id,
    type: conv.type || 'direct',
    title: conv.title,
    memberIds: conv.memberIds,
    adminIds: conv.adminIds || [],
    disappearingSec: Number(conv.disappearingSec ?? platformSettings.defaultDisappearingSec),
    createdAt: conv.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  conversations.set(saved.id, saved);
  io.emit('conversation:created', saved);
  res.json({ ok: true, conversation: saved });
});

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

  // WebRTC signaling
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
    if (payload.targetId) emitToUser(payload.targetId, 'call:hangup', payload);
    else socket.broadcast.emit('call:hangup', payload);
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
      plugins: [
        {
          name: 'disable-vite-client-ws',
          transform(code: string, id: string) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return {
                code: code.replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* Vite HMR WebSocket disabled in hosted proxy */'
                ),
                map: null,
              };
            }
            return null;
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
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
