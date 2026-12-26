import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, Plus, Lock, Users, Radio, Archive, VolumeX, Pin } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useAppStore } from '../../store/useAppStore';
import { formatShortTime } from '../../utils/format';

export const ChatListPane: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const users = useAppStore((s) => s.users);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const conversations = useAppStore((s) => s.conversations);
  const activeConversationId = useAppStore((s) => s.activeConversationId);
  const messagesByConv = useAppStore((s) => s.messagesByConv);
  const searchQuery = useAppStore((s) => s.searchQuery);
  const chatFilter = useAppStore((s) => s.chatFilter);
  const typingByConv = useAppStore((s) => s.typingByConv);

  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setChatFilter = useAppStore((s) => s.setChatFilter);
  const selectConversation = useAppStore((s) => s.selectConversation);
  const createConversation = useAppStore((s) => s.createConversation);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeMode, setComposeMode] = useState<'direct' | 'group' | 'broadcast'>('direct');
  const [newTitle, setNewTitle] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  const otherUsers = useMemo(
    () => Object.values(users).filter((u) => u.id !== currentUser?.id),
    [users, currentUser?.id]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...conversations]
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt)
      .filter((c) => {
        if (chatFilter === 'archived') return Boolean(c.archived);
        if (c.archived) return false;
        if (chatFilter === 'unread') return c.unreadCount > 0;
        if (chatFilter === 'groups') return c.type === 'group' || c.type === 'broadcast';
        return true;
      })
      .filter((c) => {
        if (!q) return true;
        if (c.title.toLowerCase().includes(q)) return true;
        // Client-side encrypted index search across decrypted local messages
        const msgs = messagesByConv[c.id] || [];
        return msgs.some((m) => !m.deleted && m.text.toLowerCase().includes(q));
      });
  }, [conversations, chatFilter, searchQuery, messagesByConv]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (composeMode === 'direct') {
      const targetId = selectedMembers[0];
      if (!targetId) return;
      const target = users[targetId];
      createConversation(target?.name || 'Direct Chat', [targetId], 'direct');
    } else {
      if (!newTitle.trim() || selectedMembers.length === 0) return;
      createConversation(newTitle.trim(), selectedMembers, composeMode);
    }
    setComposeOpen(false);
    setNewTitle('');
    setSelectedMembers([]);
  };

  const toggleMember = (id: string) => {
    if (composeMode === 'direct') {
      setSelectedMembers([id]);
    } else {
      setSelectedMembers((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    }
  };

  return (
    <div className="relative h-full flex flex-col">
      {/* Header */}
      <div className="px-5 pt-5 pb-3 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              Chats
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {conversations.length} conversations · Encrypted
            </p>
          </div>
          <Button
            size="icon"
            variant="neu"
            aria-label="New chat or group"
            onClick={() => setComposeOpen(true)}
          >
            <Plus className="w-5 h-5" />
          </Button>
        </div>

        <Input
          placeholder="Search chats or messages…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          leadingIcon={<Search className="w-4 h-4" />}
        />

        {/* Interactive segmented filter bar */}
        <div
          role="tablist"
          aria-label="Filter conversations"
          className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/[0.05]"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
              { id: 'groups', label: 'Groups' },
              { id: 'archived', label: 'Archived' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={chatFilter === tab.id}
              onClick={() => setChatFilter(tab.id)}
              className={`min-h-[34px] text-xs font-medium rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                chatFilter === tab.id
                  ? 'bg-white dark:bg-[#192040] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-3 pb-24 lg:pb-6 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-2">
            <Lock className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No matching conversations
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Try another filter or start a new encrypted chat.
            </p>
          </div>
        ) : (
          filtered.map((conv, idx) => {
            const isActive = conv.id === activeConversationId;
            const msgs = messagesByConv[conv.id] || [];
            const lastMsg = msgs[msgs.length - 1];
            const otherId =
              conv.type === 'direct'
                ? conv.memberIds.find((id) => id !== currentUser?.id)
                : undefined;
            const otherUser = otherId ? users[otherId] : undefined;
            const isOnline = otherId ? onlineUserIds.includes(otherId) : false;
            const displayName = conv.type === 'direct' && otherUser ? otherUser.name : conv.title;
            const displayAvatar =
              conv.type === 'direct' && otherUser ? otherUser.avatarUrl : conv.avatarUrl;
            const isTyping = (typingByConv[conv.id] || []).length > 0;

            return (
              <motion.button
                key={conv.id}
                type="button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.035, 0.25) }}
                onClick={() => selectConversation(conv.id)}
                className={`w-full flex items-center gap-3.5 px-3 py-3 rounded-2xl text-left transition-all cursor-pointer min-h-[68px] ${
                  isActive
                    ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/25'
                    : 'border border-transparent hover:bg-slate-200/55 dark:hover:bg-white/[0.04]'
                }`}
              >
                <Avatar
                  src={displayAvatar}
                  name={displayName}
                  size="md"
                  online={isOnline}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {conv.type === 'group' && (
                        <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      {conv.type === 'broadcast' && (
                        <Radio className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                        {displayName}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {lastMsg ? formatShortTime(lastMsg.timestamp) : ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <p
                      className={`text-xs truncate ${
                        isTyping
                          ? 'text-[var(--accent)] font-medium'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isTyping
                        ? 'Typing…'
                        : lastMsg
                        ? lastMsg.deleted
                          ? 'Message deleted'
                          : lastMsg.type === 'voice'
                          ? 'Voice note'
                          : lastMsg.type === 'image'
                          ? 'Photo · ' + (lastMsg.text || lastMsg.attachment?.name || '')
                          : lastMsg.type === 'document'
                          ? 'Document · ' + (lastMsg.attachment?.name || '')
                          : lastMsg.text
                        : 'No messages yet'}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {conv.pinned && <Pin className="w-3 h-3 text-slate-400" />}
                      {conv.muted && <VolumeX className="w-3 h-3 text-slate-400" />}
                      {conv.archived && <Archive className="w-3 h-3 text-slate-400" />}
                      {conv.unreadCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--accent)] text-white text-[11px] font-mono font-semibold flex items-center justify-center">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </motion.button>
            );
          })
        )}
      </div>

      {/* New Chat / Group / Broadcast modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Start encrypted conversation"
        subtitle="Select contacts for a direct chat, group (up to 256), or broadcast list."
      >
        <form onSubmit={handleCreate} className="space-y-5">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-white/[0.06]">
            {(
              [
                { id: 'direct', label: 'Direct' },
                { id: 'group', label: 'Group' },
                { id: 'broadcast', label: 'Broadcast' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setComposeMode(m.id);
                  setSelectedMembers([]);
                }}
                className={`min-h-[38px] text-xs font-medium rounded-xl cursor-pointer transition-colors ${
                  composeMode === m.id
                    ? 'bg-white dark:bg-[#192040] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {composeMode !== 'direct' && (
            <Input
              label={composeMode === 'group' ? 'Group name' : 'Broadcast list name'}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={composeMode === 'group' ? 'Security Working Group' : 'Release Notes'}
              required
            />
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {otherUsers.map((u) => {
              const checked = selectedMembers.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => toggleMember(u.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer text-left ${
                    checked
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-slate-200/70 dark:border-white/[0.08] hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <Avatar src={u.avatarUrl} name={u.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{u.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.about}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={selectedMembers.length === 0 || (composeMode !== 'direct' && !newTitle.trim())}
            >
              Create chat
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
