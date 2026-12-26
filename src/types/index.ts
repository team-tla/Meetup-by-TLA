import type { AccentThemeId } from '../design/tokens';

export type ThemeMode = 'dark' | 'light' | 'system';

export type AppScreen =
  | 'onboarding'
  | 'auth'
  | 'pending-approval'
  | 'profile-setup'
  | 'main';

export type MainTab = 'chats' | 'status' | 'calls' | 'settings' | 'security' | 'admin';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type UserRole = 'member' | 'moderator' | 'admin';

export interface PublicKeyBundle {
  identityKey: JsonWebKey;
  signedPreKey: JsonWebKey;
  signedPreKeyId: number;
  deviceId: string;
  updatedAt: number;
}

export interface StoredDeviceKeys {
  userId: string;
  deviceId: string;
  identityPublicJwk: JsonWebKey;
  identityPrivateJwk: JsonWebKey;
  signedPreKeyPublicJwk: JsonWebKey;
  signedPreKeyPrivateJwk: JsonWebKey;
  signedPreKeyId: number;
  createdAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email?: string;
  country?: string;
  about: string;
  avatarUrl: string;
  role?: string;
  accountRole?: UserRole;
  approvalStatus?: ApprovalStatus;
  verified?: boolean;
  lastSeen: number;
  createdAt?: number;
  keyBundle?: PublicKeyBundle;
}

export interface PlatformSettings {
  requireAdminApproval: boolean;
  announcementBanner: string;
  defaultCallProfile: 'gulf-smooth' | 'saver' | 'hd';
  defaultAccentTheme: AccentThemeId;
  maxGroupSize: number;
  defaultDisappearingSec: number;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  country: string;
  about: string;
  avatarUrl: string;
  accountRole: UserRole;
  approvalStatus: ApprovalStatus;
  createdAt: number;
  lastSeen: number;
  online: boolean;
}

export type MessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'voice'
  | 'document'
  | 'sticker'
  | 'system';

export interface MessageAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  durationSec?: number;
  waveform?: number[];
  encryptedKeyFingerprint?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  type: MessageType;
  /** Decrypted plaintext held strictly in client memory / local encrypted store */
  text: string;
  attachment?: MessageAttachment;
  /** Encrypted wire envelope fields */
  ciphertext?: string;
  iv?: string;
  ratchetIndex: number;
  ephemeralPublicKey?: JsonWebKey;
  replyToId?: string;
  forwarded?: boolean;
  disappearsAt?: number;
  reactions: Record<string, string[]>;
  status: 'sending' | 'sent' | 'delivered' | 'read';
  edited?: boolean;
  deleted?: boolean;
  timestamp: number;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group' | 'broadcast';
  title: string;
  avatarUrl?: string;
  memberIds: string[];
  adminIds: string[];
  unreadCount: number;
  pinned?: boolean;
  muted?: boolean;
  archived?: boolean;
  blocked?: boolean;
  disappearingSec: number; // 0 = off, 3600, 86400, 604800, 7776000
  description?: string;
  updatedAt: number;
}

export interface StatusUpdate {
  id: string;
  userId: string;
  caption: string;
  mediaUrl?: string;
  backgroundGradient: string;
  createdAt: number;
  expiresAt: number;
  viewed: boolean;
}

export interface CallRecord {
  id: string;
  conversationId: string;
  participantIds: string[];
  kind: 'voice' | 'video' | 'group';
  direction: 'incoming' | 'outgoing' | 'missed';
  durationSec: number;
  timestamp: number;
}

export interface ActiveCall {
  callId: string;
  conversationId: string;
  kind: 'voice' | 'video' | 'group';
  status: 'ringing' | 'incoming' | 'connecting' | 'connected' | 'ended';
  isCaller: boolean;
  remoteUserIds: string[];
  callerName?: string;
  startedAt?: number;
  muted: boolean;
  cameraOff: boolean;
  speakerOn: boolean;
  onHold: boolean;
  screenSharing: boolean;
  lowBandwidth: boolean;
  virtualBg: 'none' | 'blur' | 'indigo';
  recording: boolean;
  facingMode: 'user' | 'environment';
  networkQuality: 'excellent' | 'good' | 'fair' | 'poor';
  bitrateKbps: number;
  qualityProfile?: 'gulf-smooth' | 'saver' | 'hd';
}

export interface LinkedDevice {
  id: string;
  name: string;
  platform: string;
  lastActive: number;
  current?: boolean;
  fingerprint: string;
}

export interface SecuritySettings {
  pinEnabled: boolean;
  pinCode: string;
  twoStepEnabled: boolean;
  biometricUnlock: boolean;
  privacyShield: boolean; // blurs app when tab loses focus
  screenshotAlert: boolean;
  readReceipts: boolean;
  typingIndicators: boolean;
  verifiedContacts: Record<string, boolean>;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface ThemePreferences {
  mode: ThemeMode;
  accent: AccentThemeId;
}
