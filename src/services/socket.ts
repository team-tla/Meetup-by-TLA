import { io, Socket } from 'socket.io-client';
import type { PublicKeyBundle } from '../types';

export interface EncryptedWireEnvelope {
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

class SocketManager {
  private socket: Socket | null = null;
  private pendingQueue: Array<{ event: string; payload: unknown }> = [];
  private currentUserId: string | null = null;
  private currentKeyBundle: PublicKeyBundle | undefined;

  connect(token: string | undefined, userId: string, name: string, keyBundle?: PublicKeyBundle): Socket | null {
    this.currentUserId = userId;
    this.currentKeyBundle = keyBundle;

    const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
    if (!apiUrl) {
      return null;
    }

    if (this.socket && this.socket.connected) {
      this.socket.emit('presence:join', { userId, name, keyBundle });
      return this.socket;
    }

    if (this.socket) {
      this.socket.disconnect();
    }

    this.socket = io(apiUrl, {
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 12,
    });

    this.socket.on('connect', () => {
      if (this.currentUserId) {
        this.socket?.emit('presence:join', {
          userId: this.currentUserId,
          name,
          keyBundle: this.currentKeyBundle,
        });
      }
      // Flush offline pending message queue on reconnect
      while (this.pendingQueue.length > 0 && this.socket?.connected) {
        const item = this.pendingQueue.shift()!;
        this.socket.emit(item.event, item.payload);
      }
    });

    return this.socket;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  emitReliable(event: string, payload: unknown, ack?: (res: unknown) => void): void {
    if (this.socket?.connected) {
      if (ack) this.socket.emit(event, payload, ack);
      else this.socket.emit(event, payload);
    } else {
      this.pendingQueue.push({ event, payload });
    }
  }

  joinConversation(conversationId: string): void {
    this.socket?.emit('conversation:join', conversationId);
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
  }
}

export const socketManager = new SocketManager();
