import { ASSETS } from '../data/seed';
import type {
  AdminUserRecord,
  ApprovalStatus,
  PlatformSettings,
  UserRole,
} from '../types';

const USERS_KEY = 'meetup_tla_static_users_v1';
const SETTINGS_KEY = 'meetup_tla_static_settings_v1';
const CHANNEL_NAME = 'meetup_tla_static_sync_v1';

export type StaticSyncEvent =
  | { type: 'registration:submitted'; user: AdminUserRecord }
  | { type: 'registration:updated'; userId: string; status: ApprovalStatus; user: AdminUserRecord; token?: string }
  | { type: 'user:updated'; user: AdminUserRecord }
  | { type: 'user:deleted'; userId: string }
  | { type: 'platform:settings'; settings: PlatformSettings };

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  requireAdminApproval: true,
  announcementBanner: '',
  defaultCallProfile: 'gulf-smooth',
  defaultAccentTheme: 'tla',
  maxGroupSize: 256,
  defaultDisappearingSec: 0,
};

function createSeedUsers(): AdminUserRecord[] {
  const now = Date.now();
  return [
    {
      id: 'user-admin',
      name: 'TLA Admin',
      email: 'admin@thelizardarmy.com',
      phone: '+974 4400 0000',
      country: 'Qatar',
      about: 'Platform administrator. Private chats remain strictly inaccessible.',
      avatarUrl: ASSETS.shieldHero,
      accountRole: 'admin',
      approvalStatus: 'approved',
      createdAt: now - 30 * 86_400_000,
      lastSeen: now,
      online: true,
    },
    {
      id: 'user-pending-nadia',
      name: 'Nadia Al-Thani',
      email: 'nadia@thelizardarmy.com',
      phone: '+974 5512 3456',
      country: 'Qatar',
      about: 'Requesting access to Meetup by TLA.',
      avatarUrl: ASSETS.sofia,
      accountRole: 'member',
      approvalStatus: 'pending',
      createdAt: now - 12 * 60_000,
      lastSeen: now - 12 * 60_000,
      online: false,
    },
    {
      id: 'user-maya',
      name: 'Maya Lin',
      email: 'maya@thelizardarmy.com',
      phone: '+974 5012 4401',
      country: 'Qatar',
      about: 'Security architecture at TLA. Always verifying safety numbers.',
      avatarUrl: ASSETS.maya,
      accountRole: 'member',
      approvalStatus: 'approved',
      createdAt: now - 14 * 86_400_000,
      lastSeen: now - 2 * 60_000,
      online: true,
    },
    {
      id: 'user-david',
      name: 'David Okafor',
      email: 'david@thelizardarmy.com',
      phone: '+971 50 555 0198',
      country: 'United Arab Emirates',
      about: 'Building calm, private tools for teams and families.',
      avatarUrl: ASSETS.david,
      accountRole: 'moderator',
      approvalStatus: 'approved',
      createdAt: now - 10 * 86_400_000,
      lastSeen: now - 5 * 60_000,
      online: true,
    },
    {
      id: 'user-sofia',
      name: 'Sofia Morales',
      email: 'sofia@thelizardarmy.com',
      phone: '+966 55 555 0174',
      country: 'Saudi Arabia',
      about: 'Interaction & spatial motion systems.',
      avatarUrl: ASSETS.sofia,
      accountRole: 'member',
      approvalStatus: 'approved',
      createdAt: now - 7 * 86_400_000,
      lastSeen: now - 18 * 60_000,
      online: false,
    },
    {
      id: 'user-kenji',
      name: 'Kenji Sato',
      email: 'kenji@thelizardarmy.com',
      phone: '+965 5555 0129',
      country: 'Kuwait',
      about: 'Applied cryptography and Signal protocol reviews.',
      avatarUrl: ASSETS.kenji,
      accountRole: 'member',
      approvalStatus: 'approved',
      createdAt: now - 5 * 86_400_000,
      lastSeen: now - 42 * 60_000,
      online: false,
    },
  ];
}

function readUsers(): AdminUserRecord[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fall back to defaults
  }
  const seeded = createSeedUsers();
  writeUsers(seeded);
  return seeded;
}

function writeUsers(users: AdminUserRecord[]): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage quota errors
  }
}

function readSettings(): PlatformSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_PLATFORM_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Fall back to defaults
  }
  return { ...DEFAULT_PLATFORM_SETTINGS };
}

function writeSettings(settings: PlatformSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

let channel: BroadcastChannel | null = null;
const listeners = new Set<(event: StaticSyncEvent) => void>();

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (msg) => {
      if (msg?.data?.type) {
        listeners.forEach((fn) => fn(msg.data as StaticSyncEvent));
      }
    };
  }
  return channel;
}

function emitEvent(event: StaticSyncEvent): void {
  listeners.forEach((fn) => fn(event));
  getChannel()?.postMessage(event);
}

function makeLocalToken(userId: string, role: UserRole): string {
  const payload = btoa(
    JSON.stringify({ sub: userId, role, mode: 'static', iat: Date.now() })
  );
  return `static.${payload}`;
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export const staticBackend = {
  subscribe(listener: (event: StaticSyncEvent) => void): () => void {
    getChannel();
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === SETTINGS_KEY) {
        listener({ type: 'platform:settings', settings: readSettings() });
      }
      if (e.key === USERS_KEY) {
        const users = readUsers();
        if (users[0]) listener({ type: 'user:updated', user: users[0] });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  },

  getSettings(): PlatformSettings {
    return readSettings();
  },

  saveSettings(updates: Partial<PlatformSettings>): PlatformSettings {
    const current = readSettings();
    const next: PlatformSettings = {
      requireAdminApproval:
        typeof updates.requireAdminApproval === 'boolean'
          ? updates.requireAdminApproval
          : current.requireAdminApproval,
      announcementBanner:
        typeof updates.announcementBanner === 'string'
          ? updates.announcementBanner.trim().slice(0, 220)
          : current.announcementBanner,
      defaultCallProfile:
        updates.defaultCallProfile && ['gulf-smooth', 'saver', 'hd'].includes(updates.defaultCallProfile)
          ? updates.defaultCallProfile
          : current.defaultCallProfile,
      defaultAccentTheme:
        typeof updates.defaultAccentTheme === 'string'
          ? (updates.defaultAccentTheme.slice(0, 24) as PlatformSettings['defaultAccentTheme'])
          : current.defaultAccentTheme,
      maxGroupSize:
        typeof updates.maxGroupSize === 'number'
          ? Math.min(256, Math.max(2, Math.round(updates.maxGroupSize)))
          : current.maxGroupSize,
      defaultDisappearingSec:
        typeof updates.defaultDisappearingSec === 'number'
          ? updates.defaultDisappearingSec
          : current.defaultDisappearingSec,
    };
    writeSettings(next);
    emitEvent({ type: 'platform:settings', settings: next });
    return next;
  },

  listUsers(): AdminUserRecord[] {
    return [...readUsers()].sort((a, b) => {
      if (a.approvalStatus === 'pending' && b.approvalStatus !== 'pending') return -1;
      if (b.approvalStatus === 'pending' && a.approvalStatus !== 'pending') return 1;
      return b.createdAt - a.createdAt;
    });
  },

  getOverview() {
    const users = readUsers();
    const stats = {
      totalUsers: users.length,
      pendingApprovals: users.filter((u) => u.approvalStatus === 'pending').length,
      approvedUsers: users.filter((u) => u.approvalStatus === 'approved').length,
      suspendedUsers: users.filter((u) => u.approvalStatus === 'suspended').length,
      onlineNow: users.filter((u) => u.online).length,
    };
    return { stats, settings: readSettings() };
  },

  registerUser(input: {
    name: string;
    email: string;
    phone: string;
    country: string;
    avatarUrl?: string;
  }): { user: AdminUserRecord; status: ApprovalStatus; token?: string } {
    const users = readUsers();
    const settings = readSettings();
    const email = input.email.trim().toLowerCase();
    const phoneNorm = normalizePhone(input.phone);

    const existing = users.find(
      (u) => u.email.toLowerCase() === email || normalizePhone(u.phone) === phoneNorm
    );
    if (existing) {
      if (existing.approvalStatus === 'approved') {
        throw new Error('An approved account with this email or mobile number already exists. Sign in as an existing member.');
      }
      return { user: existing, status: existing.approvalStatus };
    }

    const now = Date.now();
    const status: ApprovalStatus = settings.requireAdminApproval ? 'pending' : 'approved';
    const user: AdminUserRecord = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim().slice(0, 64),
      email,
      phone: input.phone.trim().slice(0, 32),
      country: input.country.trim().slice(0, 48),
      about: 'Private by design. Connected by heart.',
      avatarUrl: input.avatarUrl || ASSETS.maya,
      accountRole: 'member',
      approvalStatus: status,
      createdAt: now,
      lastSeen: now,
      online: true,
    };

    users.unshift(user);
    writeUsers(users);
    emitEvent({ type: 'registration:submitted', user });

    return {
      user,
      status,
      token: status === 'approved' ? makeLocalToken(user.id, user.accountRole) : undefined,
    };
  },

  loginUser(identifier: string): { ok: true; user: AdminUserRecord; token: string } | { ok: false; error: string; status?: ApprovalStatus; user?: AdminUserRecord } {
    const trimmed = identifier.trim().toLowerCase();
    const phoneDigits = normalizePhone(identifier);
    const users = readUsers();
    const user = users.find(
      (u) =>
        u.email.toLowerCase() === trimmed ||
        (phoneDigits.length >= 6 && normalizePhone(u.phone) === phoneDigits)
    );

    if (!user) {
      return { ok: false, error: 'No account found with that email or mobile number. Please register first.' };
    }
    if (user.approvalStatus !== 'approved') {
      return {
        ok: false,
        error:
          user.approvalStatus === 'pending'
            ? 'Your registration is still awaiting admin approval.'
            : user.approvalStatus === 'suspended'
            ? 'This account is currently suspended.'
            : 'This registration was declined by an administrator.',
        status: user.approvalStatus,
        user,
      };
    }

    user.lastSeen = Date.now();
    user.online = true;
    writeUsers(users);
    return {
      ok: true,
      user,
      token: makeLocalToken(user.id, user.accountRole),
    };
  },

  getRegistrationStatus(userId: string): { status: ApprovalStatus; user: AdminUserRecord; token?: string } | null {
    const user = readUsers().find((u) => u.id === userId);
    if (!user) return null;
    return {
      status: user.approvalStatus,
      user,
      token: user.approvalStatus === 'approved' ? makeLocalToken(user.id, user.accountRole) : undefined,
    };
  },

  createAdminSession(): { user: AdminUserRecord; token: string } {
    const users = readUsers();
    let admin = users.find((u) => u.id === 'user-admin');
    if (!admin) {
      admin = createSeedUsers()[0];
      users.unshift(admin);
      writeUsers(users);
    }
    return { user: admin, token: makeLocalToken(admin.id, 'admin') };
  },

  updateUser(id: string, updates: Partial<AdminUserRecord>): AdminUserRecord {
    const users = readUsers();
    const user = users.find((u) => u.id === id);
    if (!user) {
      throw new Error('User not found.');
    }
    const prevStatus = user.approvalStatus;
    if (typeof updates.name === 'string' && updates.name.trim()) {
      user.name = updates.name.trim().slice(0, 64);
    }
    if (typeof updates.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email.trim())) {
      user.email = updates.email.trim().toLowerCase().slice(0, 120);
    }
    if (typeof updates.phone === 'string' && updates.phone.trim()) {
      user.phone = updates.phone.trim().slice(0, 32);
    }
    if (typeof updates.country === 'string' && updates.country.trim()) {
      user.country = updates.country.trim().slice(0, 48);
    }
    if (typeof updates.about === 'string') {
      user.about = updates.about.trim().slice(0, 160);
    }
    if (updates.accountRole && ['member', 'moderator', 'admin'].includes(updates.accountRole)) {
      user.accountRole = updates.accountRole;
    }
    if (updates.approvalStatus && ['pending', 'approved', 'rejected', 'suspended'].includes(updates.approvalStatus)) {
      user.approvalStatus = updates.approvalStatus;
    }
    writeUsers(users);
    emitEvent({ type: 'user:updated', user });
    if (prevStatus !== user.approvalStatus) {
      emitEvent({
        type: 'registration:updated',
        userId: user.id,
        status: user.approvalStatus,
        user,
        token: user.approvalStatus === 'approved' ? makeLocalToken(user.id, user.accountRole) : undefined,
      });
    }
    return user;
  },

  deleteUser(id: string): void {
    if (id === 'user-admin') {
      throw new Error('Cannot delete the primary admin account.');
    }
    const users = readUsers().filter((u) => u.id !== id);
    writeUsers(users);
    emitEvent({ type: 'user:deleted', userId: id });
  },
};
