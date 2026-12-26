import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Plus,
  Lock,
  Users,
  Radio,
  Archive,
  VolumeX,
  Pin,
  Trash2,
  UserPlus,
  MessageSquare,
  Globe,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useAppStore } from '../../store/useAppStore';
import { COUNTRIES, DEFAULT_COUNTRY } from '../../data/countries';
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
  const deleteConversation = useAppStore((s) => s.deleteConversation);
  const deleteAllConversations = useAppStore((s) => s.deleteAllConversations);
  const addContact = useAppStore((s) => s.addContact);
  const deleteContact = useAppStore((s) => s.deleteContact);

  const [composeOpen, setComposeOpen] = useState(false);
  const [composeMode, setComposeMode] = useState<'direct' | 'group' | 'broadcast'>('direct');
  const [newTitle, setNewTitle] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  const [contactsOpen, setContactsOpen] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactCountryCode, setContactCountryCode] = useState(DEFAULT_COUNTRY.code);
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [startChatOnAdd, setStartChatOnAdd] = useState(true);

  const [confirmDeleteConv, setConfirmDeleteConv] = useState<{ id: string; title: string } | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [confirmDeleteContact, setConfirmDeleteContact] = useState<{ id: string; name: string } | null>(null);

  const selectedContactCountry = useMemo(
    () => COUNTRIES.find((c) => c.code === contactCountryCode) || DEFAULT_COUNTRY,
    [contactCountryCode]
  );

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

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (contactName.trim().length < 2 || !contactPhone.trim()) return;
    addContact({
      name: contactName.trim(),
      phone: `${selectedContactCountry.dialCode} ${contactPhone.trim()}`,
      email: contactEmail.trim() || undefined,
      country: selectedContactCountry.name,
      startChat: startChatOnAdd,
    });
    setContactName('');
    setContactPhone('');
    setContactEmail('');
    if (startChatOnAdd) setContactsOpen(false);
  };

  return (
    <div className="relative h-full flex flex-col">
      {/* Header */}
      <div className="px-5 pt-5 pb-3 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              Chats
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {conversations.length} conversations · Encrypted
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {conversations.length > 0 && (
              <Button
                size="icon"
                variant="ghost"
                aria-label="Delete all chats"
                title="Delete all chats"
                onClick={() => setConfirmDeleteAll(true)}
                className="text-rose-500 hover:bg-rose-500/10"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
            <Button
              size="icon"
              variant="neu"
              aria-label="Manage contacts"
              title="Add or delete contacts"
              onClick={() => setContactsOpen(true)}
            >
              <UserPlus className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="neu"
              aria-label="New chat or group"
              title="New chat or group"
              onClick={() => setComposeOpen(true)}
            >
              <Plus className="w-5 h-5" />
            </Button>
          </div>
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
              <motion.div
                key={conv.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.035, 0.25) }}
                className={`group w-full flex items-center gap-2 px-3 py-2.5 rounded-2xl transition-all min-h-[68px] ${
                  isActive
                    ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/25'
                    : 'border border-transparent hover:bg-slate-200/55 dark:hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer"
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
                </button>
                <button
                  type="button"
                  aria-label={`Delete chat ${displayName}`}
                  title="Delete chat"
                  onClick={() => setConfirmDeleteConv({ id: conv.id, title: displayName })}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </motion.div>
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

      {/* Add & Manage Contacts modal */}
      <Modal
        open={contactsOpen}
        onClose={() => setContactsOpen(false)}
        title="Contacts"
        subtitle="Add a new contact or remove existing contacts and their direct chats."
      >
        <div className="space-y-5">
          <form onSubmit={handleAddContact} className="space-y-3 pb-4 border-b border-slate-200/70 dark:border-white/[0.08]">
            <Input
              label="Contact name"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Khalid Al-Mansoor"
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Country
                </label>
                <div className="relative flex items-center">
                  <Globe className="pointer-events-none absolute left-3 w-4 h-4 text-slate-400" />
                  <select
                    value={contactCountryCode}
                    onChange={(e) => setContactCountryCode(e.target.value)}
                    className="w-full min-h-[42px] rounded-2xl pl-9 pr-3 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name} ({c.dialCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Input
                label={`Mobile (${selectedContactCountry.dialCode})`}
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder={selectedContactCountry.placeholder}
                required
              />
            </div>
            <Input
              label="Email (optional)"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="contact@example.com"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={startChatOnAdd}
                onChange={(e) => setStartChatOnAdd(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Open a direct encrypted chat right after adding</span>
            </label>
            <Button type="submit" size="sm" className="w-full">
              <UserPlus className="w-4 h-4" />
              Add contact
            </Button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Saved contacts ({otherUsers.length})
            </p>
            {otherUsers.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No contacts yet.</p>
            ) : (
              otherUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-slate-200/70 dark:border-white/[0.08]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={u.avatarUrl} name={u.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {u.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {u.phone}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Message ${u.name}`}
                      onClick={() => {
                        const existing = conversations.find(
                          (c) => c.type === 'direct' && c.memberIds.includes(u.id)
                        );
                        if (existing) selectConversation(existing.id);
                        else createConversation(u.name, [u.id], 'direct');
                        setContactsOpen(false);
                      }}
                      className="p-2 rounded-xl text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete contact ${u.name}`}
                      onClick={() => setConfirmDeleteContact({ id: u.id, name: u.name })}
                      className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Confirm delete single chat */}
      <Modal
        open={Boolean(confirmDeleteConv)}
        onClose={() => setConfirmDeleteConv(null)}
        title="Delete chat?"
        subtitle={confirmDeleteConv ? `This will permanently remove "${confirmDeleteConv.title}" and its messages.` : undefined}
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDeleteConv(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (confirmDeleteConv) deleteConversation(confirmDeleteConv.id);
              setConfirmDeleteConv(null);
            }}
          >
            <Trash2 className="w-4 h-4" />
            Delete chat
          </Button>
        </div>
      </Modal>

      {/* Confirm delete ALL chats */}
      <Modal
        open={confirmDeleteAll}
        onClose={() => setConfirmDeleteAll(false)}
        title="Delete all chats?"
        subtitle="All direct, group, and broadcast conversations and their messages will be removed from this device."
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDeleteAll(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              deleteAllConversations();
              setConfirmDeleteAll(false);
            }}
          >
            <Trash2 className="w-4 h-4" />
            Delete all
          </Button>
        </div>
      </Modal>

      {/* Confirm delete contact */}
      <Modal
        open={Boolean(confirmDeleteContact)}
        onClose={() => setConfirmDeleteContact(null)}
        title="Delete contact?"
        subtitle={
          confirmDeleteContact
            ? `Remove ${confirmDeleteContact.name} from your contacts and delete their direct chat.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDeleteContact(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (confirmDeleteContact) deleteContact(confirmDeleteContact.id);
              setConfirmDeleteContact(null);
            }}
          >
            <Trash2 className="w-4 h-4" />
            Delete contact
          </Button>
        </div>
      </Modal>
    </div>
  );
};
