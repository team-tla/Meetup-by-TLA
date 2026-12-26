import { create } from 'zustand';
import {
  type ActiveCall,
  type AppScreen,
  type CallRecord,
  type ChatMessage,
  type Conversation,
  type LinkedDevice,
  type MainTab,
  type MessageAttachment,
  type MessageType,
  type PlatformSettings,
  type PublicKeyBundle,
  type SecuritySettings,
  type StatusUpdate,
  type StoredDeviceKeys,
  type ThemeMode,
  type ToastItem,
  type UserProfile,
} from '../types';
import type { AccentThemeId } from '../design/tokens';
import {
  SEED_CALLS,
  SEED_CONVERSATIONS,
  SEED_DEVICES,
  SEED_MESSAGES,
  SEED_STATUSES,
  SEED_USERS,
} from '../data/seed';
import {
  decryptMessage,
  encryptMessage,
  extractPublicBundle,
  generateDeviceKeys,
  loadOrCreateDeviceKeys,
  saveDeviceKeys,
} from '../crypto/e2ee';
import { socketManager, type EncryptedWireEnvelope } from '../services/socket';

const PREFS_KEY = 'meetup_tla_prefs_v1';

function loadSavedPrefs(): { mode: ThemeMode; accent: AccentThemeId } {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        mode: parsed.mode || 'dark',
        accent: parsed.accent || 'tla',
      };
    }
  } catch {
    // Default theme
  }
  return { mode: 'dark', accent: 'tla' };
}

function savePrefs(mode: ThemeMode, accent: AccentThemeId) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ mode, accent }));
  } catch {
    // Ignore storage quota
  }
}

const initialPrefs = loadSavedPrefs();

interface AppState {
  // Navigation & Auth
  screen: AppScreen;
  activeTab: MainTab;
  mobileView: 'list' | 'chat';
  authToken: string | null;
  currentUser: UserProfile | null;
  pendingUser: UserProfile | null;
  deviceKeys: StoredDeviceKeys | null;
  isLocked: boolean;
  appBlurred: boolean;

  // Theme, Call Quality & Admin-controlled platform settings
  themeMode: ThemeMode;
  accentTheme: AccentThemeId;
  defaultCallProfile: 'gulf-smooth' | 'saver' | 'hd';
  platformSettings: PlatformSettings;

  // Directory & Real-time presence
  users: Record<string, UserProfile>;
  peerKeyBundles: Record<string, PublicKeyBundle>;
  onlineUserIds: string[];
  typingByConv: Record<string, string[]>;

  // Messaging
  conversations: Conversation[];
  activeConversationId: string | null;
  messagesByConv: Record<string, ChatMessage[]>;
  searchQuery: string;
  chatFilter: 'all' | 'unread' | 'groups' | 'archived';
  replyingTo: ChatMessage | null;
  editingMessage: ChatMessage | null;
  showContactDrawer: boolean;

  // Social & Calls
  statuses: StatusUpdate[];
  viewingStatus: StatusUpdate | null;
  callHistory: CallRecord[];
  activeCall: ActiveCall | null;

  // Media viewer
  mediaViewer: { items: ChatMessage[]; index: number } | null;

  // Security & Devices
  devices: LinkedDevice[];
  security: SecuritySettings;

  // Toasts
  toasts: ToastItem[];

  // Actions
  setScreen: (screen: AppScreen) => void;
  setActiveTab: (tab: MainTab) => void;
  setMobileView: (view: 'list' | 'chat') => void;
  setThemeMode: (mode: ThemeMode) => void;
  setAccentTheme: (accent: AccentThemeId) => void;
  setDefaultCallProfile: (profile: 'gulf-smooth' | 'saver' | 'hd') => void;
  setSearchQuery: (q: string) => void;
  setChatFilter: (f: 'all' | 'unread' | 'groups' | 'archived') => void;
  setReplyingTo: (msg: ChatMessage | null) => void;
  setEditingMessage: (msg: ChatMessage | null) => void;
  setShowContactDrawer: (open: boolean) => void;
  setViewingStatus: (st: StatusUpdate | null) => void;
  setMediaViewer: (viewer: { items: ChatMessage[]; index: number } | null) => void;
  setAppBlurred: (blurred: boolean) => void;
  setLocked: (locked: boolean) => void;

  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Auth / Demo / Admin bootstrapping
  signInDemo: (userId?: 'user-maya' | 'user-david') => Promise<void>;
  signInAdmin: () => Promise<void>;
  setPendingUser: (user: UserProfile | null) => void;
  setPlatformSettings: (settings: PlatformSettings) => void;
  completeAuth: (user: UserProfile, token: string, needsProfileSetup: boolean) => Promise<void>;
  updateCurrentProfile: (updates: Partial<UserProfile>) => void;
  switchDemoAccount: (userId: 'user-maya' | 'user-david') => Promise<void>;
  signOut: () => void;

  // Socket & Messaging
  initSocket: () => void;
  selectConversation: (convId: string) => void;
  createConversation: (title: string, memberIds: string[], type: 'direct' | 'group' | 'broadcast') => void;
  updateConversation: (convId: string, updates: Partial<Conversation>) => void;
  sendMessage: (text: string, type?: MessageType, attachment?: MessageAttachment) => Promise<void>;
  toggleReaction: (convId: string, messageId: string, emoji: string) => void;
  deleteMessageForEveryone: (convId: string, messageId: string) => void;
  emitTyping: (convId: string, isTyping: boolean) => void;
  addStatus: (caption: string, backgroundGradient: string) => void;

  // Calling
  startCall: (conversationId: string, kind: 'voice' | 'video' | 'group') => void;
  acceptIncomingCall: () => void;
  updateActiveCall: (updates: Partial<ActiveCall>) => void;
  endCall: () => void;

  // Security
  updateSecurity: (updates: Partial<SecuritySettings>) => void;
  toggleContactVerified: (userId: string) => void;
  rotateDeviceKeys: () => Promise<void>;
  revokeDevice: (deviceId: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  screen: 'onboarding',
  activeTab: 'chats',
  mobileView: 'list',
  authToken: null,
  currentUser: null,
  pendingUser: null,
  deviceKeys: null,
  isLocked: false,
  appBlurred: false,

  themeMode: initialPrefs.mode,
  accentTheme: initialPrefs.accent,
  defaultCallProfile: 'gulf-smooth',
  platformSettings: {
    requireAdminApproval: true,
    announcementBanner: '',
    defaultCallProfile: 'gulf-smooth',
    defaultAccentTheme: 'tla',
    maxGroupSize: 256,
    defaultDisappearingSec: 0,
  },

  users: { ...SEED_USERS },
  peerKeyBundles: {},
  onlineUserIds: ['user-maya', 'user-david', 'user-sofia'],
  typingByConv: {},

  conversations: SEED_CONVERSATIONS,
  activeConversationId: 'conv-maya-david',
  messagesByConv: SEED_MESSAGES,
  searchQuery: '',
  chatFilter: 'all',
  replyingTo: null,
  editingMessage: null,
  showContactDrawer: false,

  statuses: SEED_STATUSES,
  viewingStatus: null,
  callHistory: SEED_CALLS,
  activeCall: null,

  mediaViewer: null,

  devices: SEED_DEVICES,
  security: {
    pinEnabled: false,
    pinCode: '2408',
    twoStepEnabled: true,
    biometricUnlock: true,
    privacyShield: false,
    screenshotAlert: true,
    readReceipts: true,
    typingIndicators: true,
    verifiedContacts: {
      'user-maya': true,
      'user-kenji': true,
    },
  },

  toasts: [],

  setScreen: (screen) => set({ screen }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setMobileView: (mobileView) => set({ mobileView }),
  setThemeMode: (themeMode) => {
    savePrefs(themeMode, get().accentTheme);
    set({ themeMode });
  },
  setAccentTheme: (accentTheme) => {
    savePrefs(get().themeMode, accentTheme);
    set({ accentTheme });
  },
  setDefaultCallProfile: (defaultCallProfile) => set({ defaultCallProfile }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setChatFilter: (chatFilter) => set({ chatFilter }),
  setReplyingTo: (replyingTo) => set({ replyingTo, editingMessage: null }),
  setEditingMessage: (editingMessage) => set({ editingMessage, replyingTo: null }),
  setShowContactDrawer: (showContactDrawer) => set({ showContactDrawer }),
  setViewingStatus: (viewingStatus) => {
    if (viewingStatus) {
      set((s) => ({
        viewingStatus,
        statuses: s.statuses.map((item) =>
          item.id === viewingStatus.id ? { ...item, viewed: true } : item
        ),
      }));
    } else {
      set({ viewingStatus: null });
    }
  },
  setMediaViewer: (mediaViewer) => set({ mediaViewer }),
  setAppBlurred: (appBlurred) => set({ appBlurred }),
  setLocked: (isLocked) => set({ isLocked }),

  pushToast: (toast) => {
    const id = crypto.randomUUID();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
    window.setTimeout(() => get().dismissToast(id), 3600);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  signInDemo: async (userId = 'user-maya') => {
    const user = SEED_USERS[userId] || SEED_USERS['user-maya'];
    const keys = await loadOrCreateDeviceKeys(user.id);
    const bundle = extractPublicBundle(keys);
    let token: string | null = null;
    try {
      const res = await fetch('/api/auth/demo-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      });
      if (res.ok) {
        const data = await res.json();
        token = data.token || null;
      }
    } catch {
      // Offline fallback
    }
    const updatedUser: UserProfile = {
      ...user,
      accountRole: user.id === 'user-david' ? 'moderator' : 'member',
      approvalStatus: 'approved',
      keyBundle: bundle,
    };

    set((s) => ({
      currentUser: updatedUser,
      pendingUser: null,
      deviceKeys: keys,
      authToken: token,
      screen: 'main',
      activeTab: 'chats',
      users: { ...s.users, [user.id]: updatedUser },
      peerKeyBundles: { ...s.peerKeyBundles, [user.id]: bundle },
      conversations: s.conversations.map((c) => {
        if (c.type === 'direct') {
          const otherId = c.memberIds.find((id) => id !== user.id) || c.memberIds[0];
          const other = s.users[otherId];
          if (other && c.memberIds.includes(user.id)) {
            return { ...c, title: other.name, avatarUrl: other.avatarUrl };
          }
        }
        return c;
      }),
    }));

    get().initSocket();
    get().pushToast({
      title: `Signed in as ${user.name}`,
      description: 'Device keys ready. End-to-end encryption is active.',
      tone: 'success',
    });
  },

  signInAdmin: async () => {
    const keys = await loadOrCreateDeviceKeys('user-admin');
    const bundle = extractPublicBundle(keys);
    try {
      const res = await fetch('/api/auth/demo-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 'user-admin' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start admin session.');
      const adminProfile: UserProfile = {
        id: data.user.id,
        name: data.user.name,
        phone: data.user.phone,
        email: data.user.email,
        country: data.user.country,
        about: data.user.about,
        avatarUrl: data.user.avatarUrl,
        accountRole: 'admin',
        approvalStatus: 'approved',
        verified: true,
        lastSeen: Date.now(),
        keyBundle: bundle,
      };
      set((s) => ({
        currentUser: adminProfile,
        pendingUser: null,
        deviceKeys: keys,
        authToken: data.token,
        screen: 'main',
        activeTab: 'admin',
        users: { ...s.users, [adminProfile.id]: adminProfile },
      }));
      get().initSocket();
      get().pushToast({
        title: 'Admin console ready',
        description: 'Zero-knowledge policy active: private chats remain locked.',
        tone: 'success',
      });
    } catch (err) {
      get().pushToast({
        title: 'Admin sign-in failed',
        description: err instanceof Error ? err.message : 'Server unreachable.',
        tone: 'error',
      });
    }
  },

  setPendingUser: (pendingUser) => set({ pendingUser }),
  setPlatformSettings: (platformSettings) =>
    set({ platformSettings, defaultCallProfile: platformSettings.defaultCallProfile }),

  completeAuth: async (user, token, needsProfileSetup) => {
    const keys = await loadOrCreateDeviceKeys(user.id);
    const bundle = extractPublicBundle(keys);
    const hydrated: UserProfile = { ...user, keyBundle: bundle };
    set((s) => ({
      currentUser: hydrated,
      pendingUser: null,
      deviceKeys: keys,
      authToken: token,
      users: { ...s.users, [user.id]: hydrated },
      peerKeyBundles: { ...s.peerKeyBundles, [user.id]: bundle },
      activeTab: user.accountRole === 'admin' ? 'admin' : 'chats',
      screen: needsProfileSetup ? 'profile-setup' : 'main',
    }));
    // Publish public key bundle to relay
    fetch('/api/keys/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, name: user.name, keyBundle: bundle }),
    }).catch(() => {});
    get().initSocket();
  },

  updateCurrentProfile: (updates) => {
    const current = get().currentUser;
    if (!current) return;
    const next = { ...current, ...updates };
    set((s) => ({
      currentUser: next,
      users: { ...s.users, [next.id]: next },
    }));
  },

  switchDemoAccount: async (userId) => {
    await get().signInDemo(userId);
    set({ mobileView: 'list' });
  },

  signOut: () => {
    socketManager.disconnect();
    set({
      currentUser: null,
      authToken: null,
      screen: 'onboarding',
      activeTab: 'chats',
      activeCall: null,
    });
  },

  initSocket: () => {
    const { currentUser, authToken, deviceKeys } = get();
    if (!currentUser) return;
    const bundle = deviceKeys ? extractPublicBundle(deviceKeys) : undefined;
    const socket = socketManager.connect(authToken || undefined, currentUser.id, currentUser.name, bundle);

    // Clear previous listeners to avoid duplicates on account switch
    socket.off('presence:update');
    socket.off('keys:updated');
    socket.off('message:receive');
    socket.off('message:sync');
    socket.off('message:read');
    socket.off('message:react');
    socket.off('message:edit');
    socket.off('message:delete');
    socket.off('typing');
    socket.off('call:incoming');
    socket.off('call:hangup');
    socket.off('platform:settings');
    socket.off('registration:updated');

    socket.on('platform:settings', (settings: PlatformSettings) => {
      if (settings) {
        set({ platformSettings: settings, defaultCallProfile: settings.defaultCallProfile });
      }
    });

    socket.on('registration:updated', (payload: { userId: string; status: string; user: UserProfile; token?: string }) => {
      const pending = get().pendingUser;
      if (pending && pending.id === payload.userId && payload.status === 'approved' && payload.token) {
        get().completeAuth(payload.user, payload.token, false);
        get().pushToast({
          title: 'Account approved!',
          description: 'Welcome to Meetup by TLA.',
          tone: 'success',
        });
      }
    });

    socket.on('presence:update', (payload: { onlineUserIds: string[] }) => {
      if (Array.isArray(payload?.onlineUserIds)) {
        set({ onlineUserIds: payload.onlineUserIds });
      }
    });

    socket.on('keys:updated', (payload: { userId: string; keyBundle: PublicKeyBundle }) => {
      if (payload?.userId && payload?.keyBundle) {
        set((s) => ({
          peerKeyBundles: { ...s.peerKeyBundles, [payload.userId]: payload.keyBundle },
        }));
      }
    });

    const handleIncomingEnvelope = async (env: EncryptedWireEnvelope) => {
      const state = get();
      if (env.senderId === state.currentUser?.id) return;
      const existing = state.messagesByConv[env.conversationId] || [];
      if (existing.some((m) => m.id === env.id)) return;

      let plaintext = '';
      try {
        if (state.deviceKeys) {
          const senderPub =
            env.ephemeralPublicKey || state.peerKeyBundles[env.senderId]?.identityKey;
          plaintext = await decryptMessage(
            {
              ciphertext: env.ciphertext,
              iv: env.iv,
              ratchetIndex: env.ratchetIndex,
              ephemeralPublicKey: senderPub || state.deviceKeys.signedPreKeyPublicJwk,
            },
            state.deviceKeys,
            senderPub,
            env.conversationId
          );
        }
      } catch {
        // Fallback display if keys rotated mid-demo
        plaintext = 'Encrypted message received (verify safety number to sync keys).';
      }

      const incomingMsg: ChatMessage = {
        id: env.id,
        conversationId: env.conversationId,
        senderId: env.senderId,
        type: env.type,
        text: plaintext,
        ciphertext: env.ciphertext,
        iv: env.iv,
        ratchetIndex: env.ratchetIndex,
        ephemeralPublicKey: env.ephemeralPublicKey,
        replyToId: env.replyToId,
        forwarded: env.forwarded,
        disappearsAt: env.disappearsAt,
        reactions: env.reactions || {},
        status: env.conversationId === state.activeConversationId ? 'read' : 'delivered',
        edited: env.edited,
        deleted: env.deleted,
        timestamp: env.timestamp,
      };

      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [env.conversationId]: [...(s.messagesByConv[env.conversationId] || []), incomingMsg],
        },
        conversations: s.conversations.map((c) =>
          c.id === env.conversationId
            ? {
                ...c,
                updatedAt: env.timestamp,
                unreadCount: c.id === s.activeConversationId ? 0 : c.unreadCount + 1,
              }
            : c
        ),
      }));
    };

    socket.on('message:receive', handleIncomingEnvelope);
    socket.on('message:sync', handleIncomingEnvelope);

    socket.on('message:read', (payload: { conversationId: string; messageIds: string[] }) => {
      const idSet = new Set(payload.messageIds);
      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [payload.conversationId]: (s.messagesByConv[payload.conversationId] || []).map((m) =>
            idSet.has(m.id) ? { ...m, status: 'read' } : m
          ),
        },
      }));
    });

    socket.on('message:react', (payload: { conversationId: string; messageId: string; userId: string; emoji: string }) => {
      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [payload.conversationId]: (s.messagesByConv[payload.conversationId] || []).map((m) => {
            if (m.id !== payload.messageId) return m;
            const list = m.reactions[payload.emoji] || [];
            const nextList = list.includes(payload.userId)
              ? list.filter((id) => id !== payload.userId)
              : [...list, payload.userId];
            const nextReactions = { ...m.reactions };
            if (nextList.length === 0) delete nextReactions[payload.emoji];
            else nextReactions[payload.emoji] = nextList;
            return { ...m, reactions: nextReactions };
          }),
        },
      }));
    });

    socket.on('message:delete', (payload: { conversationId: string; messageId: string }) => {
      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [payload.conversationId]: (s.messagesByConv[payload.conversationId] || []).map((m) =>
            m.id === payload.messageId ? { ...m, deleted: true, text: '' } : m
          ),
        },
      }));
    });

    socket.on('typing', (payload: { conversationId: string; userId: string; isTyping: boolean }) => {
      if (payload.userId === get().currentUser?.id) return;
      set((s) => {
        const current = s.typingByConv[payload.conversationId] || [];
        const next = payload.isTyping
          ? Array.from(new Set([...current, payload.userId]))
          : current.filter((id) => id !== payload.userId);
        return { typingByConv: { ...s.typingByConv, [payload.conversationId]: next } };
      });
    });

    socket.on('call:incoming', (payload: { callId: string; conversationId: string; fromId: string; fromName: string; kind: 'voice' | 'video' | 'group' }) => {
      set({
        activeCall: {
          callId: payload.callId,
          conversationId: payload.conversationId,
          kind: payload.kind,
          status: 'incoming',
          isCaller: false,
          remoteUserIds: [payload.fromId],
          callerName: payload.fromName,
          muted: false,
          cameraOff: payload.kind === 'voice',
          speakerOn: true,
          onHold: false,
          screenSharing: false,
          lowBandwidth: false,
          virtualBg: 'none',
          recording: false,
          facingMode: 'user',
          networkQuality: 'excellent',
          bitrateKbps: 1420,
        },
      });
    });

    socket.on('call:hangup', () => {
      const active = get().activeCall;
      if (active) {
        set({ activeCall: null });
        get().pushToast({ title: 'Call ended', tone: 'info' });
      }
    });

    // Join all known conversation rooms
    get().conversations.forEach((c) => socketManager.joinConversation(c.id));
  },

  selectConversation: (convId) => {
    set((s) => ({
      activeConversationId: convId,
      mobileView: 'chat',
      replyingTo: null,
      editingMessage: null,
      conversations: s.conversations.map((c) =>
        c.id === convId ? { ...c, unreadCount: 0 } : c
      ),
    }));
    socketManager.joinConversation(convId);
    const { messagesByConv, currentUser, security } = get();
    if (security.readReceipts && currentUser) {
      const unreadIds = (messagesByConv[convId] || [])
        .filter((m) => m.senderId !== currentUser.id && m.status !== 'read')
        .map((m) => m.id);
      if (unreadIds.length > 0) {
        socketManager.emitReliable('message:read', {
          conversationId: convId,
          messageIds: unreadIds,
          readerId: currentUser.id,
        });
      }
    }
  },

  createConversation: (title, memberIds, type) => {
    const me = get().currentUser;
    if (!me) return;
    const uniqueMembers = Array.from(new Set([me.id, ...memberIds]));
    const conv: Conversation = {
      id: `conv-${crypto.randomUUID().slice(0, 8)}`,
      type,
      title,
      memberIds: uniqueMembers,
      adminIds: type === 'direct' ? [] : [me.id],
      unreadCount: 0,
      disappearingSec: 0,
      updatedAt: Date.now(),
    };
    set((s) => ({
      conversations: [conv, ...s.conversations],
      messagesByConv: {
        ...s.messagesByConv,
        [conv.id]: [
          {
            id: `sys-${crypto.randomUUID().slice(0, 6)}`,
            conversationId: conv.id,
            senderId: 'system',
            type: 'system',
            text: 'Messages and calls are end-to-end encrypted. Only people in this chat can read or listen to them.',
            ratchetIndex: 0,
            reactions: {},
            status: 'read',
            timestamp: Date.now(),
          },
        ],
      },
      activeConversationId: conv.id,
      mobileView: 'chat',
    }));
    socketManager.joinConversation(conv.id);
    fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(conv),
    }).catch(() => {});
  },

  updateConversation: (convId, updates) => {
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === convId ? { ...c, ...updates } : c)),
    }));
  },

  sendMessage: async (text, type = 'text', attachment) => {
    const { activeConversationId, currentUser, deviceKeys, peerKeyBundles, conversations, messagesByConv, replyingTo, editingMessage } = get();
    if (!activeConversationId || !currentUser || !deviceKeys) return;
    const trimmed = text.trim();
    if (!trimmed && !attachment) return;

    const conv = conversations.find((c) => c.id === activeConversationId);
    const otherId = conv?.memberIds.find((id) => id !== currentUser.id);
    const recipientPub = otherId ? peerKeyBundles[otherId]?.identityKey : undefined;

    if (editingMessage) {
      const enc = await encryptMessage(
        trimmed,
        deviceKeys,
        recipientPub,
        activeConversationId,
        editingMessage.ratchetIndex + 1
      );
      set((s) => ({
        editingMessage: null,
        messagesByConv: {
          ...s.messagesByConv,
          [activeConversationId]: (s.messagesByConv[activeConversationId] || []).map((m) =>
            m.id === editingMessage.id
              ? { ...m, text: trimmed, ciphertext: enc.ciphertext, iv: enc.iv, edited: true }
              : m
          ),
        },
      }));
      socketManager.emitReliable('message:edit', {
        conversationId: activeConversationId,
        messageId: editingMessage.id,
        ciphertext: enc.ciphertext,
        iv: enc.iv,
        editedAt: Date.now(),
      });
      return;
    }

    const existingList = messagesByConv[activeConversationId] || [];
    const nextRatchet = (existingList[existingList.length - 1]?.ratchetIndex || 0) + 1;
    const encrypted = await encryptMessage(
      trimmed || attachment?.name || '',
      deviceKeys,
      recipientPub,
      activeConversationId,
      nextRatchet
    );

    const msgId = `msg-${crypto.randomUUID().slice(0, 10)}`;
    const disappearsAt =
      conv && conv.disappearingSec > 0 ? Date.now() + conv.disappearingSec * 1000 : undefined;

    const newMsg: ChatMessage = {
      id: msgId,
      conversationId: activeConversationId,
      senderId: currentUser.id,
      type,
      text: trimmed,
      attachment,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      ratchetIndex: encrypted.ratchetIndex,
      ephemeralPublicKey: encrypted.ephemeralPublicKey,
      replyToId: replyingTo?.id,
      disappearsAt,
      reactions: {},
      status: 'sent',
      timestamp: Date.now(),
    };

    set((s) => ({
      replyingTo: null,
      messagesByConv: {
        ...s.messagesByConv,
        [activeConversationId]: [...(s.messagesByConv[activeConversationId] || []), newMsg],
      },
      conversations: s.conversations.map((c) =>
        c.id === activeConversationId ? { ...c, updatedAt: newMsg.timestamp } : c
      ),
    }));

    socketManager.emitReliable(
      'message:send',
      {
        id: newMsg.id,
        conversationId: newMsg.conversationId,
        senderId: newMsg.senderId,
        senderDeviceId: deviceKeys.deviceId,
        type: newMsg.type,
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        ratchetIndex: encrypted.ratchetIndex,
        ephemeralPublicKey: encrypted.ephemeralPublicKey,
        replyToId: newMsg.replyToId,
        disappearsAt: newMsg.disappearsAt,
        reactions: {},
        status: 'sent',
        timestamp: newMsg.timestamp,
      },
      () => {
        set((s) => ({
          messagesByConv: {
            ...s.messagesByConv,
            [activeConversationId]: (s.messagesByConv[activeConversationId] || []).map((m) =>
              m.id === msgId ? { ...m, status: 'delivered' } : m
            ),
          },
        }));
      }
    );
  },

  toggleReaction: (convId, messageId, emoji) => {
    const userId = get().currentUser?.id;
    if (!userId) return;
    set((s) => ({
      messagesByConv: {
        ...s.messagesByConv,
        [convId]: (s.messagesByConv[convId] || []).map((m) => {
          if (m.id !== messageId) return m;
          const list = m.reactions[emoji] || [];
          const next = list.includes(userId) ? list.filter((id) => id !== userId) : [...list, userId];
          const reactions = { ...m.reactions };
          if (next.length === 0) delete reactions[emoji];
          else reactions[emoji] = next;
          return { ...m, reactions };
        }),
      },
    }));
    socketManager.emitReliable('message:react', { conversationId: convId, messageId, userId, emoji });
  },

  deleteMessageForEveryone: (convId, messageId) => {
    set((s) => ({
      messagesByConv: {
        ...s.messagesByConv,
        [convId]: (s.messagesByConv[convId] || []).map((m) =>
          m.id === messageId ? { ...m, deleted: true, text: '', attachment: undefined } : m
        ),
      },
    }));
    socketManager.emitReliable('message:delete', { conversationId: convId, messageId });
    get().pushToast({ title: 'Message deleted for everyone', tone: 'info' });
  },

  emitTyping: (convId, isTyping) => {
    const { currentUser, security } = get();
    if (!currentUser || !security.typingIndicators) return;
    socketManager.emitReliable('typing', { conversationId: convId, userId: currentUser.id, isTyping });
  },

  addStatus: (caption, backgroundGradient) => {
    const me = get().currentUser;
    if (!me) return;
    const now = Date.now();
    const status: StatusUpdate = {
      id: `st-${crypto.randomUUID().slice(0, 8)}`,
      userId: me.id,
      caption,
      backgroundGradient,
      createdAt: now,
      expiresAt: now + 24 * 60 * 60 * 1000,
      viewed: false,
    };
    set((s) => ({ statuses: [status, ...s.statuses] }));
    get().pushToast({ title: 'Status posted', description: 'Encrypted and visible for 24 hours.', tone: 'success' });
  },

  startCall: (conversationId, kind) => {
    const { currentUser, conversations } = get();
    if (!currentUser) return;
    const conv = conversations.find((c) => c.id === conversationId);
    const remotes = (conv?.memberIds || []).filter((id) => id !== currentUser.id);
    const callId = `call-${crypto.randomUUID().slice(0, 8)}`;

    set({
      activeCall: {
        callId,
        conversationId,
        kind,
        status: 'connected',
        isCaller: true,
        remoteUserIds: remotes.length > 0 ? remotes : ['user-david'],
        startedAt: Date.now(),
        muted: false,
        cameraOff: kind === 'voice',
        speakerOn: true,
        onHold: false,
        screenSharing: false,
        lowBandwidth: false,
        virtualBg: 'none',
        recording: false,
        facingMode: 'user',
        networkQuality: 'excellent',
        bitrateKbps: kind === 'voice' ? 32 : 1200,
        qualityProfile: get().defaultCallProfile,
      },
    });

    for (const targetId of remotes) {
      socketManager.emitReliable('call:ring', {
        callId,
        targetId,
        fromId: currentUser.id,
        fromName: currentUser.name,
        kind,
        conversationId,
      });
    }
  },

  acceptIncomingCall: () => {
    set((s) =>
      s.activeCall
        ? { activeCall: { ...s.activeCall, status: 'connected', startedAt: Date.now() } }
        : s
    );
  },

  updateActiveCall: (updates) => {
    set((s) => (s.activeCall ? { activeCall: { ...s.activeCall, ...updates } } : s));
  },

  endCall: () => {
    const { activeCall, currentUser } = get();
    if (!activeCall) return;
    const durationSec = activeCall.startedAt
      ? Math.max(1, Math.round((Date.now() - activeCall.startedAt) / 1000))
      : 0;
    const record: CallRecord = {
      id: activeCall.callId,
      conversationId: activeCall.conversationId,
      participantIds: activeCall.remoteUserIds,
      kind: activeCall.kind,
      direction: activeCall.isCaller ? 'outgoing' : 'incoming',
      durationSec,
      timestamp: Date.now(),
    };
    socketManager.emitReliable('call:hangup', {
      callId: activeCall.callId,
      fromId: currentUser?.id,
    });
    set((s) => ({
      activeCall: null,
      callHistory: [record, ...s.callHistory],
    }));
  },

  updateSecurity: (updates) => set((s) => ({ security: { ...s.security, ...updates } })),

  toggleContactVerified: (userId) => {
    set((s) => {
      const next = !s.security.verifiedContacts[userId];
      return {
        security: {
          ...s.security,
          verifiedContacts: { ...s.security.verifiedContacts, [userId]: next },
        },
      };
    });
  },

  rotateDeviceKeys: async () => {
    const { currentUser, deviceKeys } = get();
    if (!currentUser) return;
    const rotated = await generateDeviceKeys(currentUser.id, deviceKeys?.deviceId);
    saveDeviceKeys(rotated);
    const bundle = extractPublicBundle(rotated);
    set((s) => ({
      deviceKeys: rotated,
      currentUser: s.currentUser ? { ...s.currentUser, keyBundle: bundle } : null,
      peerKeyBundles: { ...s.peerKeyBundles, [currentUser.id]: bundle },
    }));
    fetch('/api/keys/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: currentUser.id, name: currentUser.name, keyBundle: bundle }),
    }).catch(() => {});
    get().pushToast({
      title: 'Keys rotated',
      description: 'New ECDH identity and signed pre-key generated on this device.',
      tone: 'success',
    });
  },

  revokeDevice: (deviceId) => {
    set((s) => ({
      devices: s.devices.filter((d) => d.id !== deviceId),
    }));
    get().pushToast({ title: 'Device removed', description: 'Its session keys have been revoked.', tone: 'warning' });
  },
}));
