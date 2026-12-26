import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Phone,
  Video,
  ShieldCheck,
  Clock,
  Paperclip,
  Smile,
  Mic,
  Send,
  X,
  Info,
  Image as ImageIcon,
  FileText,
  Square,
  Lock,
  MoreVertical,
  Trash2,
  Eraser,
  UserX,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { Bubble } from '../ui/Bubble';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useAppStore } from '../../store/useAppStore';
import { STICKERS } from '../../data/seed';
import { disappearingLabel, formatLastSeen } from '../../utils/format';
import { encryptMediaBytes } from '../../crypto/e2ee';

export const ChatViewPane: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const users = useAppStore((s) => s.users);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const conversations = useAppStore((s) => s.conversations);
  const activeConversationId = useAppStore((s) => s.activeConversationId);
  const messagesByConv = useAppStore((s) => s.messagesByConv);
  const typingByConv = useAppStore((s) => s.typingByConv);
  const replyingTo = useAppStore((s) => s.replyingTo);
  const editingMessage = useAppStore((s) => s.editingMessage);
  const showContactDrawer = useAppStore((s) => s.showContactDrawer);

  const setMobileView = useAppStore((s) => s.setMobileView);
  const setReplyingTo = useAppStore((s) => s.setReplyingTo);
  const setEditingMessage = useAppStore((s) => s.setEditingMessage);
  const setShowContactDrawer = useAppStore((s) => s.setShowContactDrawer);
  const setMediaViewer = useAppStore((s) => s.setMediaViewer);
  const sendMessage = useAppStore((s) => s.sendMessage);
  const toggleReaction = useAppStore((s) => s.toggleReaction);
  const deleteMessageForEveryone = useAppStore((s) => s.deleteMessageForEveryone);
  const emitTyping = useAppStore((s) => s.emitTyping);
  const updateConversation = useAppStore((s) => s.updateConversation);
  const deleteConversation = useAppStore((s) => s.deleteConversation);
  const clearChatMessages = useAppStore((s) => s.clearChatMessages);
  const deleteContact = useAppStore((s) => s.deleteContact);
  const startCall = useAppStore((s) => s.startCall);
  const pushToast = useAppStore((s) => s.pushToast);

  const [draft, setDraft] = useState('');
  const [showStickers, setShowStickers] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showTimerMenu, setShowTimerMenu] = useState(false);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'delete-chat' | 'delete-contact' | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const recordIntervalRef = useRef<number | null>(null);

  const conv = conversations.find((c) => c.id === activeConversationId);
  const messages = conv ? messagesByConv[conv.id] || [] : [];
  const typingIds = conv ? typingByConv[conv.id] || [] : [];

  useEffect(() => {
    if (editingMessage) setDraft(editingMessage.text);
  }, [editingMessage]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, activeConversationId]);

  useEffect(() => {
    return () => {
      if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  if (!conv || !currentUser) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-10 text-center space-y-3">
        <div className="w-16 h-16 rounded-3xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)]">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
          Select a conversation
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">
          Your messages, media, and calls stay end-to-end encrypted between participants.
        </p>
      </div>
    );
  }

  const otherId =
    conv.type === 'direct' ? conv.memberIds.find((id) => id !== currentUser.id) : undefined;
  const otherUser = otherId ? users[otherId] : undefined;
  const title = conv.type === 'direct' && otherUser ? otherUser.name : conv.title;
  const avatarUrl = conv.type === 'direct' && otherUser ? otherUser.avatarUrl : conv.avatarUrl;
  const isOnline = otherId ? onlineUserIds.includes(otherId) : false;

  const statusLine =
    typingIds.length > 0
      ? 'Typing…'
      : conv.type === 'direct' && otherUser
      ? isOnline
        ? 'Online · Encrypted'
        : `${formatLastSeen(otherUser.lastSeen)} · Encrypted`
      : `${conv.memberIds.length} members · ${conv.type === 'broadcast' ? 'Broadcast' : 'Group'}`;

  const handleDraftChange = (val: string) => {
    setDraft(val);
    emitTyping(conv.id, true);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => emitTyping(conv.id, false), 1400);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft('');
    setShowStickers(false);
    emitTyping(conv.id, false);
    await sendMessage(text, 'text');
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setShowAttachMenu(false);
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const buf = new Uint8Array(await file.arrayBuffer());
      const { fingerprint } = await encryptMediaBytes(buf.slice(0, 64_000));
      const isImage = file.type.startsWith('image/');
      await sendMessage(isImage ? '' : file.name, isImage ? 'image' : 'document', {
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl,
        encryptedKeyFingerprint: fingerprint,
      });
      pushToast({
        title: 'Encrypted attachment sent',
        description: `AES-256-GCM key ${fingerprint}`,
        tone: 'success',
      });
    };
    reader.readAsDataURL(file);
  };

  const toggleRecording = async () => {
    if (!recording) {
      setRecording(true);
      setRecordSec(0);
      recordIntervalRef.current = window.setInterval(() => setRecordSec((s) => s + 1), 1000);
    } else {
      if (recordIntervalRef.current) clearInterval(recordIntervalRef.current);
      const dur = Math.max(1, recordSec);
      setRecording(false);
      setRecordSec(0);
      const wave = Array.from({ length: 22 }, () => Math.floor(20 + Math.random() * 78));
      await sendMessage('Voice note', 'voice', {
        name: `voice-note-${Date.now().toString().slice(-4)}.webm`,
        mimeType: 'audio/webm',
        sizeBytes: dur * 8_200,
        dataUrl: '',
        durationSec: dur,
        waveform: wave,
      });
    }
  };

  const openMediaGallery = (clicked: (typeof messages)[number]) => {
    const items = messages.filter((m) => m.type === 'image' && m.attachment?.dataUrl);
    const index = Math.max(
      0,
      items.findIndex((i) => i.id === clicked.id)
    );
    if (items.length > 0) setMediaViewer({ items, index });
  };

  return (
    <div className="h-full flex flex-col relative">
      {/* Hidden file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf,.txt,.doc,.docx"
        onChange={handleFilePick}
        className="hidden"
      />

      {/* Chat header */}
      <header className="h-[68px] px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/[0.07] bg-white/75 dark:bg-[#0d1124]/70 backdrop-blur-xl shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            aria-label="Back to chats"
            onClick={() => setMobileView('list')}
            className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setShowContactDrawer(!showContactDrawer)}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            <Avatar src={avatarUrl} name={title} size="sm" online={isOnline} />
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {statusLine}
                {conv.disappearingSec > 0 && ` · Timer ${disappearingLabel(conv.disappearingSec)}`}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0 relative">
          <button
            type="button"
            aria-label="Disappearing messages timer"
            onClick={() => setShowTimerMenu((p) => !p)}
            className={`min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
              conv.disappearingSec > 0
                ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                : 'text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10'
            }`}
          >
            <Clock className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Start voice call"
            onClick={() => startCall(conv.id, conv.type === 'group' ? 'group' : 'voice')}
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
          >
            <Phone className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Start video call"
            onClick={() => startCall(conv.id, conv.type === 'group' ? 'group' : 'video')}
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
          >
            <Video className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Contact details"
            onClick={() => setShowContactDrawer(!showContactDrawer)}
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
          >
            <Info className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Chat actions"
            onClick={() => {
              setShowChatMenu((p) => !p);
              setShowTimerMenu(false);
            }}
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
          >
            <MoreVertical className="w-[18px] h-[18px]" />
          </button>

          <AnimatePresence>
            {showTimerMenu && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                className="absolute right-0 top-12 z-30 w-48 rounded-2xl p-1.5 bg-white dark:bg-[#141933] border border-slate-200/80 dark:border-white/10 shadow-2xl"
              >
                <p className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Disappearing messages
                </p>
                {[0, 3600, 86400, 604800, 7776000].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      updateConversation(conv.id, { disappearingSec: sec });
                      setShowTimerMenu(false);
                      pushToast({
                        title: sec === 0 ? 'Disappearing timer turned off' : `Timer set to ${disappearingLabel(sec)}`,
                        tone: 'info',
                      });
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                      conv.disappearingSec === sec
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
                    }`}
                  >
                    {disappearingLabel(sec)}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showChatMenu && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                className="absolute right-0 top-12 z-30 w-52 rounded-2xl p-1.5 bg-white dark:bg-[#0f1c15] border border-slate-200/80 dark:border-white/10 shadow-2xl space-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    clearChatMessages(conv.id);
                    setShowChatMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 text-left px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Eraser className="w-4 h-4" />
                  <span>Clear messages</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowChatMenu(false);
                    setConfirmAction('delete-chat');
                  }}
                  className="w-full flex items-center gap-2.5 text-left px-3 py-2 rounded-xl text-xs font-medium text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete chat</span>
                </button>
                {conv.type === 'direct' && otherId && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowChatMenu(false);
                      setConfirmAction('delete-contact');
                    }}
                    className="w-full flex items-center gap-2.5 text-left px-3 py-2 rounded-xl text-xs font-medium text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <UserX className="w-4 h-4" />
                    <span>Delete contact</span>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <Modal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction === 'delete-contact' ? 'Delete contact?' : 'Delete chat?'}
        subtitle={
          confirmAction === 'delete-contact'
            ? `Remove ${title} from your contacts and delete this conversation.`
            : `Permanently remove "${title}" and its messages from this device.`
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmAction(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (confirmAction === 'delete-contact' && otherId) {
                deleteContact(otherId);
              } else if (confirmAction === 'delete-chat') {
                deleteConversation(conv.id);
              }
              setConfirmAction(null);
            }}
          >
            <Trash2 className="w-4 h-4" />
            {confirmAction === 'delete-contact' ? 'Delete contact' : 'Delete chat'}
          </Button>
        </div>
      </Modal>

      {/* Message list */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5">
        {/* Quiet E2EE banner */}
        <div className="flex justify-center mb-5">
          <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2 px-4 rounded-2xl bg-slate-200/50 dark:bg-white/[0.04]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span>
              Messages and calls are end-to-end encrypted. No one outside this chat can read them.
            </span>
          </div>
        </div>

        {messages.map((msg) => {
          const replyTarget = msg.replyToId
            ? messages.find((m) => m.id === msg.replyToId)
            : undefined;
          return (
            <Bubble
              key={msg.id}
              message={msg}
              isMine={msg.senderId === currentUser.id}
              showSenderName={conv.type === 'group'}
              senderName={users[msg.senderId]?.name}
              replyTarget={replyTarget}
              currentUserId={currentUser.id}
              onReply={(m) => setReplyingTo(m)}
              onEdit={(m) => setEditingMessage(m)}
              onDelete={(m) => deleteMessageForEveryone(conv.id, m.id)}
              onReact={(emoji) => toggleReaction(conv.id, msg.id, emoji)}
              onOpenMedia={openMediaGallery}
            />
          );
        })}

        {/* Typing bounce dots */}
        <AnimatePresence>
          {typingIds.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl rounded-bl-md bg-white dark:bg-[#141933] border border-slate-200/70 dark:border-white/10 mb-2"
            >
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  animate={{ y: [0, -5, 0] }}
                  transition={{ duration: 0.65, repeat: Infinity, delay: i * 0.14 }}
                  className="w-2 h-2 rounded-full bg-[var(--accent)]"
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Composer area */}
      <div className="px-4 sm:px-6 pb-4 pt-2 border-t border-slate-200/60 dark:border-white/[0.06] bg-white/75 dark:bg-[#0d1124]/75 backdrop-blur-xl relative shrink-0">
        {/* Reply / Edit preview */}
        <AnimatePresence>
          {(replyingTo || editingMessage) && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="mb-2.5 flex items-center justify-between gap-3 px-4 py-2 rounded-2xl bg-slate-100 dark:bg-white/[0.06] text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[var(--accent)]">
                  {editingMessage ? 'Editing message' : `Replying to ${users[replyingTo!.senderId]?.name || 'message'}`}
                </p>
                <p className="text-slate-600 dark:text-slate-300 truncate mt-0.5">
                  {(editingMessage || replyingTo)?.text}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cancel"
                onClick={() => {
                  setReplyingTo(null);
                  setEditingMessage(null);
                  setDraft('');
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sticker tray */}
        <AnimatePresence>
          {showStickers && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-[78px] left-4 right-4 sm:right-auto sm:w-80 rounded-3xl p-3 bg-white dark:bg-[#141933] border border-slate-200/80 dark:border-white/10 shadow-2xl grid grid-cols-3 gap-2 z-20"
            >
              {STICKERS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    sendMessage(s.emoji, 'sticker');
                    setShowStickers(false);
                  }}
                  className="p-3 rounded-2xl hover:bg-slate-100 dark:hover:bg-white/10 flex flex-col items-center gap-1 cursor-pointer transition-transform hover:scale-105"
                >
                  <span className="text-3xl">{s.emoji}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                    {s.label}
                  </span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Attachment popup */}
        <AnimatePresence>
          {showAttachMenu && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-[78px] left-4 rounded-2xl p-1.5 bg-white dark:bg-[#141933] border border-slate-200/80 dark:border-white/10 shadow-2xl z-20 w-48 space-y-0.5"
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 text-[var(--accent)]" />
                <span>Photo or image</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-emerald-500" />
                <span>Encrypted document</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Attach file"
            onClick={() => {
              setShowAttachMenu((p) => !p);
              setShowStickers(false);
            }}
            className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <Paperclip className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Open stickers"
            onClick={() => {
              setShowStickers((p) => !p);
              setShowAttachMenu(false);
            }}
            className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <Smile className="w-5 h-5" />
          </button>

          {recording ? (
            <div className="flex-1 min-h-[44px] px-4 rounded-2xl bg-rose-500/12 border border-rose-500/30 flex items-center justify-between text-sm text-rose-500 font-medium">
              <span>Recording encrypted voice note…</span>
              <span className="font-mono">0:{String(recordSec).padStart(2, '0')}</span>
            </div>
          ) : (
            <input
              type="text"
              value={draft}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder="Write an encrypted message…"
              className="flex-1 min-h-[44px] px-4 rounded-2xl bg-slate-100 dark:bg-[#131832] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
            />
          )}

          {draft.trim() ? (
            <Button type="submit" size="icon" variant="primary" aria-label="Send message">
              <Send className="w-5 h-5" />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              variant={recording ? 'danger' : 'primary'}
              aria-label={recording ? 'Stop and send voice note' : 'Record voice note'}
              onClick={toggleRecording}
            >
              {recording ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
            </Button>
          )}
        </form>
      </div>
    </div>
  );
};
