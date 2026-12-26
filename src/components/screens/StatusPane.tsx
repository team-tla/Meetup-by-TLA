import React, { useState } from 'react';
import { Plus, Lock, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Card } from '../ui/Card';
import { useAppStore } from '../../store/useAppStore';
import { formatShortTime } from '../../utils/format';

const GRADIENTS = [
  'linear-gradient(135deg, #312e81 0%, #581c87 100%)',
  'linear-gradient(135deg, #0f172a 0%, #4338ca 55%, #7e22ce 100%)',
  'linear-gradient(135deg, #064e3b 0%, #0f766e 100%)',
  'linear-gradient(135deg, #701a75 0%, #be185d 100%)',
];

export const StatusPane: React.FC = () => {
  const statuses = useAppStore((s) => s.statuses);
  const users = useAppStore((s) => s.users);
  const currentUser = useAppStore((s) => s.currentUser);
  const viewingStatus = useAppStore((s) => s.viewingStatus);
  const setViewingStatus = useAppStore((s) => s.setViewingStatus);
  const addStatus = useAppStore((s) => s.addStatus);

  const [composeOpen, setComposeOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [gradIdx, setGradIdx] = useState(0);

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    addStatus(caption.trim(), GRADIENTS[gradIdx]);
    setCaption('');
    setComposeOpen(false);
  };

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-10 max-w-4xl mx-auto w-full space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            Status updates
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Encrypted stories that disappear automatically after 24 hours.
          </p>
        </div>
        <Button onClick={() => setComposeOpen(true)}>
          <Plus className="w-4 h-4" />
          New update
        </Button>
      </div>

      {/* Status grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statuses.map((st) => {
          const author = users[st.userId] || currentUser;
          return (
            <Card
              key={st.id}
              tilt
              onClick={() => setViewingStatus(st)}
              className="group relative aspect-[3/4] p-0"
            >
              <div
                className="w-full h-full flex flex-col justify-between p-5 relative"
                style={{ background: st.backgroundGradient }}
              >
                {st.mediaUrl && (
                  <img
                    src={st.mediaUrl}
                    alt={st.caption}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-65 transition-transform duration-500 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/35" />

                <div className="relative z-10 flex items-center gap-3">
                  <Avatar
                    src={author?.avatarUrl}
                    name={author?.name || 'Member'}
                    size="sm"
                    ring={!st.viewed}
                  />
                  <div className="min-w-0 text-white">
                    <p className="text-sm font-semibold truncate">{author?.name || 'Member'}</p>
                    <p className="text-[11px] font-mono text-white/75">
                      {formatShortTime(st.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 text-white space-y-2">
                  <p className="text-sm leading-relaxed">{st.caption}</p>
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-white/75">
                    <Lock className="w-3 h-3" />
                    <span>End-to-end encrypted</span>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Create Status Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Share encrypted status"
        subtitle="Visible only to your verified contacts for 24 hours."
      >
        <form onSubmit={handlePost} className="space-y-4">
          <div
            className="rounded-3xl p-6 min-h-[180px] flex items-center justify-center"
            style={{ background: GRADIENTS[gradIdx] }}
          >
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a brief update…"
              maxLength={180}
              className="w-full bg-transparent text-white text-center font-display text-lg font-medium placeholder:text-white/55 focus:outline-none resize-none"
              rows={3}
            />
          </div>

          <div className="flex items-center gap-2.5">
            {GRADIENTS.map((g, i) => (
              <button
                key={g}
                type="button"
                aria-label={`Background gradient ${i + 1}`}
                onClick={() => setGradIdx(i)}
                className={`w-9 h-9 rounded-full cursor-pointer transition-transform ${
                  gradIdx === i ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-transparent scale-110' : ''
                }`}
                style={{ background: g }}
              />
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!caption.trim()}>
              Post status
            </Button>
          </div>
        </form>
      </Modal>

      {/* Fullscreen status viewer */}
      <AnimatePresence>
        {viewingStatus && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-slate-950/95 flex items-center justify-center p-6"
          >
            <div
              className="relative w-full max-w-md aspect-[9/16] max-h-[88vh] rounded-3xl overflow-hidden flex flex-col justify-between p-6 text-white shadow-2xl"
              style={{ background: viewingStatus.backgroundGradient }}
            >
              {viewingStatus.mediaUrl && (
                <img
                  src={viewingStatus.mediaUrl}
                  alt={viewingStatus.caption}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-65"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/45" />
              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar
                    src={users[viewingStatus.userId]?.avatarUrl}
                    name={users[viewingStatus.userId]?.name || 'Member'}
                    size="sm"
                  />
                  <div>
                    <p className="text-sm font-semibold">
                      {users[viewingStatus.userId]?.name || 'Member'}
                    </p>
                    <p className="text-xs text-white/75 font-mono">
                      {formatShortTime(viewingStatus.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close status"
                  onClick={() => setViewingStatus(null)}
                  className="p-2 rounded-xl bg-black/30 hover:bg-black/50 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="relative z-10 text-lg font-display font-medium leading-snug text-center pb-6">
                {viewingStatus.caption}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
