import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Phone,
  Video,
  ShieldCheck,
  BellOff,
  Bell,
  Archive,
  Ban,
  Flag,
  FileText,
  Trash2,
  Eraser,
  UserX,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useAppStore } from '../../store/useAppStore';

export const ContactProfileDrawer: React.FC = () => {
  const open = useAppStore((s) => s.showContactDrawer);
  const setOpen = useAppStore((s) => s.setShowContactDrawer);
  const activeConversationId = useAppStore((s) => s.activeConversationId);
  const conversations = useAppStore((s) => s.conversations);
  const users = useAppStore((s) => s.users);
  const currentUser = useAppStore((s) => s.currentUser);
  const messagesByConv = useAppStore((s) => s.messagesByConv);
  const security = useAppStore((s) => s.security);
  const updateConversation = useAppStore((s) => s.updateConversation);
  const deleteConversation = useAppStore((s) => s.deleteConversation);
  const clearChatMessages = useAppStore((s) => s.clearChatMessages);
  const deleteContact = useAppStore((s) => s.deleteContact);
  const startCall = useAppStore((s) => s.startCall);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tab, setTab] = useState<'media' | 'docs'>('media');
  const [confirmAction, setConfirmAction] = useState<'delete-chat' | 'delete-contact' | null>(null);

  const conv = conversations.find((c) => c.id === activeConversationId);
  if (!conv || !currentUser) return null;

  const otherId =
    conv.type === 'direct' ? conv.memberIds.find((id) => id !== currentUser.id) : undefined;
  const other = otherId ? users[otherId] : undefined;
  const displayName = other ? other.name : conv.title;
  const avatarUrl = other ? other.avatarUrl : conv.avatarUrl;
  const messages = messagesByConv[conv.id] || [];
  const mediaMsgs = messages.filter((m) => m.type === 'image' && m.attachment?.dataUrl);
  const docMsgs = messages.filter((m) => m.type === 'document' && m.attachment);
  const verified = otherId ? Boolean(security.verifiedContacts[otherId]) : true;

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 28 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-y-0 right-0 z-40 w-full sm:w-[340px] lg:static lg:z-auto border-l border-slate-200/70 dark:border-white/[0.07] bg-white/95 dark:bg-[#0c1022]/95 backdrop-blur-xl flex flex-col overflow-y-auto p-5 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              {conv.type === 'direct' ? 'Contact info' : 'Group info'}
            </h3>
            <button
              type="button"
              aria-label="Close contact info"
              onClick={() => setOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <Card tilt className="p-5 flex flex-col items-center text-center space-y-3">
            <Avatar src={avatarUrl} name={displayName} size="xl" ring={verified} />
            <div>
              <h4 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {displayName}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {other?.phone || `${conv.memberIds.length} participants`}
              </p>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {other?.about || conv.description || 'End-to-end encrypted conversation.'}
            </p>
            <div className="grid grid-cols-3 gap-2 w-full pt-2">
              <button
                type="button"
                onClick={() => startCall(conv.id, conv.type === 'group' ? 'group' : 'voice')}
                className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Phone className="w-4 h-4 text-[var(--accent)]" />
                <span>Audio</span>
              </button>
              <button
                type="button"
                onClick={() => startCall(conv.id, conv.type === 'group' ? 'group' : 'video')}
                className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Video className="w-4 h-4 text-[var(--accent)]" />
                <span>Video</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setActiveTab('security');
                }}
                className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/70 dark:hover:bg-white/10 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Verify</span>
              </button>
            </div>
          </Card>

          {/* Media & Docs Tabs */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.05]">
              <button
                type="button"
                onClick={() => setTab('media')}
                className={`py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  tab === 'media'
                    ? 'bg-white dark:bg-[#192040] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Media ({mediaMsgs.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('docs')}
                className={`py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  tab === 'docs'
                    ? 'bg-white dark:bg-[#192040] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Docs ({docMsgs.length})
              </button>
            </div>

            {tab === 'media' ? (
              mediaMsgs.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No shared images yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {mediaMsgs.map((m) => (
                    <img
                      key={m.id}
                      src={m.attachment?.dataUrl}
                      alt={m.attachment?.name || 'Media'}
                      referrerPolicy="no-referrer"
                      className="h-24 w-full object-cover rounded-xl"
                    />
                  ))}
                </div>
              )
            ) : docMsgs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No shared documents yet.</p>
            ) : (
              <div className="space-y-2">
                {docMsgs.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.05] text-xs"
                  >
                    <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <span className="truncate text-slate-800 dark:text-slate-200">
                      {m.attachment?.name}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Moderation actions */}
          <div className="space-y-1 pt-2 border-t border-slate-200/70 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => updateConversation(conv.id, { muted: !conv.muted })}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              {conv.muted ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
              <span>{conv.muted ? 'Unmute notifications' : 'Mute notifications'}</span>
            </button>
            <button
              type="button"
              onClick={() => updateConversation(conv.id, { archived: !conv.archived })}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              <span>{conv.archived ? 'Unarchive chat' : 'Archive chat'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                updateConversation(conv.id, { blocked: !conv.blocked });
                pushToast({
                  title: conv.blocked ? 'Contact unblocked' : 'Contact blocked',
                  tone: 'warning',
                });
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Ban className="w-4 h-4" />
              <span>{conv.blocked ? 'Unblock contact' : 'Block contact'}</span>
            </button>
            <button
              type="button"
              onClick={() => clearChatMessages(conv.id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eraser className="w-4 h-4" />
              <span>Clear messages</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('delete-chat')}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete chat</span>
            </button>
            {conv.type === 'direct' && otherId && (
              <button
                type="button"
                onClick={() => setConfirmAction('delete-contact')}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <UserX className="w-4 h-4" />
                <span>Delete contact</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                pushToast({ title: 'Report submitted', description: 'Thanks for keeping Meetup by TLA safe.', tone: 'info' })
              }
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Flag className="w-4 h-4" />
              <span>Report</span>
            </button>
          </div>

          <Modal
            open={Boolean(confirmAction)}
            onClose={() => setConfirmAction(null)}
            title={confirmAction === 'delete-contact' ? 'Delete contact?' : 'Delete chat?'}
            subtitle={
              confirmAction === 'delete-contact'
                ? `Remove ${displayName} from your contacts and delete their direct chat.`
                : `Permanently remove "${displayName}" and its messages from this device.`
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
                  setOpen(false);
                }}
              >
                <Trash2 className="w-4 h-4" />
                {confirmAction === 'delete-contact' ? 'Delete contact' : 'Delete chat'}
              </Button>
            </div>
          </Modal>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
