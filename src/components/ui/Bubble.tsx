import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Play,
  Pause,
  Reply,
  Edit3,
  Trash2,
  SmilePlus,
  Lock,
  Download,
} from 'lucide-react';
import type { ChatMessage } from '../../types';
import { QUICK_REACTIONS } from '../../data/seed';
import { formatBytes, formatDuration, formatShortTime } from '../../utils/format';
import { TOKENS } from '../../design/tokens';

interface BubbleProps {
  message: ChatMessage;
  isMine: boolean;
  senderName?: string;
  showSenderName?: boolean;
  replyTarget?: ChatMessage;
  currentUserId: string;
  onReply: (msg: ChatMessage) => void;
  onEdit: (msg: ChatMessage) => void;
  onDelete: (msg: ChatMessage) => void;
  onReact: (emoji: string) => void;
  onOpenMedia: (msg: ChatMessage) => void;
}

/** SVG path-drawn double check receipt indicator */
const ReceiptChecks: React.FC<{ status: ChatMessage['status'] }> = ({ status }) => {
  const isRead = status === 'read';
  const strokeColor = isRead ? '#a5f3fc' : 'rgba(255,255,255,0.68)';

  return (
    <svg width="16" height="12" viewBox="0 0 18 12" fill="none" aria-label={status} className="shrink-0">
      <motion.path
        d="M1.5 6.5L5 10L11.5 2.5"
        stroke={strokeColor}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
      />
      {(status === 'delivered' || status === 'read') && (
        <motion.path
          d="M6.5 6.5L10 10L16.5 2.5"
          stroke={strokeColor}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.28, delay: 0.08, ease: 'easeOut' }}
        />
      )}
    </svg>
  );
};

export const Bubble: React.FC<BubbleProps> = ({
  message,
  isMine,
  senderName,
  showSenderName,
  replyTarget,
  currentUserId,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onOpenMedia,
}) => {
  const [showActions, setShowActions] = useState(false);
  const [playingVoice, setPlayingVoice] = useState(false);

  if (message.type === 'system') {
    return (
      <div className="flex justify-center my-4 px-4">
        <div className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 text-center max-w-md py-2 px-4 rounded-2xl bg-slate-200/50 dark:bg-white/[0.04]">
          <Lock className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
          <span>{message.text}</span>
        </div>
      </div>
    );
  }

  const reactionEntries = Object.entries(message.reactions || {});

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.88, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={TOKENS.motion.springOvershoot}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
      className={`group relative flex flex-col ${isMine ? 'items-end' : 'items-start'} mb-3`}
    >
      <div className={`relative flex items-end gap-2 max-w-[85%] sm:max-w-[70%] lg:max-w-[62%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
        <div
          className={`relative rounded-[22px] px-4 py-2.5 text-[15px] leading-relaxed ${
            isMine
              ? 'text-white rounded-br-md shadow-lg shadow-[var(--accent-glow)]'
              : 'bg-white dark:bg-[#141933]/90 text-slate-900 dark:text-slate-100 rounded-bl-md border border-slate-200/70 dark:border-white/[0.08] shadow-sm'
          }`}
          style={isMine ? { background: 'var(--accent-bubble)' } : undefined}
        >
          {showSenderName && senderName && !isMine && (
            <p className="text-xs font-semibold text-[var(--accent)] mb-1">{senderName}</p>
          )}

          {replyTarget && (
            <div
              className={`mb-2 px-3 py-1.5 rounded-xl text-xs ${
                isMine
                  ? 'bg-black/18 text-white/90'
                  : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
              }`}
            >
              <p className="truncate font-medium opacity-85">
                {replyTarget.deleted ? 'Message deleted' : replyTarget.text || replyTarget.attachment?.name}
              </p>
            </div>
          )}

          {message.deleted ? (
            <p className="italic opacity-70 text-sm">This message was deleted for everyone.</p>
          ) : (
            <>
              {message.type === 'sticker' && (
                <div className="text-5xl py-2 px-2 text-center select-none">{message.text}</div>
              )}

              {message.type === 'image' && message.attachment?.dataUrl && (
                <button
                  type="button"
                  onClick={() => onOpenMedia(message)}
                  className="block mb-2 rounded-2xl overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <img
                    src={message.attachment.dataUrl}
                    alt={message.attachment.name}
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                  />
                </button>
              )}

              {message.type === 'voice' && message.attachment && (
                <div className="flex items-center gap-3 py-1 min-w-[210px]">
                  <button
                    type="button"
                    aria-label={playingVoice ? 'Pause voice note' : 'Play voice note'}
                    onClick={() => setPlayingVoice((p) => !p)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 ${
                      isMine
                        ? 'bg-white/20 text-white hover:bg-white/30'
                        : 'bg-[var(--accent)] text-white hover:brightness-110'
                    }`}
                  >
                    {playingVoice ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <div className="flex-1 flex items-center gap-[3px] h-8">
                    {(message.attachment.waveform || [20, 40, 70, 50, 80, 45, 65, 35, 60, 40, 30]).map(
                      (amp, i) => (
                        <motion.span
                          key={i}
                          animate={playingVoice ? { scaleY: [0.6, 1.15, 0.7] } : { scaleY: 1 }}
                          transition={
                            playingVoice
                              ? { duration: 0.55, repeat: Infinity, delay: i * 0.04 }
                              : { duration: 0.2 }
                          }
                          className={`w-[3px] rounded-full ${
                            isMine ? 'bg-white/80' : 'bg-[var(--accent)]/80'
                          }`}
                          style={{ height: `${Math.max(20, amp)}%` }}
                        />
                      )
                    )}
                  </div>
                  <span className="text-xs font-mono opacity-80 shrink-0">
                    {formatDuration(message.attachment.durationSec || 12)}
                  </span>
                </div>
              )}

              {message.type === 'document' && message.attachment && (
                <div
                  className={`flex items-center gap-3 p-2.5 rounded-2xl mb-1.5 ${
                    isMine ? 'bg-black/15' : 'bg-slate-100 dark:bg-white/[0.06]'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-[var(--accent)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{message.attachment.name}</p>
                    <p className="text-xs opacity-70 font-mono">
                      {formatBytes(message.attachment.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Open document details"
                    onClick={() => onOpenMedia(message)}
                    className="p-2 rounded-xl hover:bg-white/15 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              )}

              {message.type !== 'sticker' && message.type !== 'voice' && message.text && (
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
              )}
            </>
          )}

          <div
            className={`mt-1 flex items-center justify-end gap-1.5 text-[11px] font-mono ${
              isMine ? 'text-white/75' : 'text-slate-400 dark:text-slate-400'
            }`}
          >
            {message.edited && !message.deleted && <span>edited</span>}
            <span>{formatShortTime(message.timestamp)}</span>
            {isMine && !message.deleted && <ReceiptChecks status={message.status} />}
          </div>
        </div>

        {/* Hover action toolbar */}
        <AnimatePresence>
          {showActions && !message.deleted && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.14 }}
              className="hidden sm:flex items-center gap-0.5 rounded-2xl p-1 bg-white dark:bg-[#171d38] border border-slate-200/80 dark:border-white/10 shadow-lg shrink-0"
            >
              <button
                type="button"
                aria-label="React"
                onClick={() => onReact(QUICK_REACTIONS[0])}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <SmilePlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Reply"
                onClick={() => onReply(message)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Reply className="w-4 h-4" />
              </button>
              {isMine && message.type === 'text' && (
                <button
                  type="button"
                  aria-label="Edit message"
                  onClick={() => onEdit(message)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
              {isMine && (
                <button
                  type="button"
                  aria-label="Delete for everyone"
                  onClick={() => onDelete(message)}
                  className="p-1.5 rounded-xl hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Quick reaction strip when hovering */}
      <AnimatePresence>
        {showActions && !message.deleted && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="hidden sm:flex items-center gap-1 mt-1 px-2 py-1 rounded-full bg-white/95 dark:bg-[#171d38]/95 border border-slate-200/80 dark:border-white/10 shadow-md"
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(emoji)}
                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition-transform hover:scale-125 cursor-pointer text-sm"
              >
                {emoji}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active reactions */}
      {reactionEntries.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {reactionEntries.map(([emoji, userIds]) => {
            const active = userIds.includes(currentUserId);
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(emoji)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/40'
                    : 'bg-white dark:bg-[#171d38] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10'
                }`}
              >
                <span>{emoji}</span>
                {userIds.length > 1 && <span className="font-mono text-[11px]">{userIds.length}</span>}
              </button>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};
