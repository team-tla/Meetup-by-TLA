import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Users,
  Clock,
  ShieldAlert,
  Settings2,
  Trash2,
  Ban,
  Edit3,
  RefreshCw,
  Lock,
  Save,
  KeyRound,
  LogOut,
  ArrowLeft,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { BrandLogo } from '../ui/BrandLogo';
import { useAppStore } from '../../store/useAppStore';
import { staticBackend } from '../../services/staticBackend';
import { ACCENT_THEMES, type AccentThemeId } from '../../design/tokens';
import { CALL_PROFILES, type CallQualityProfile } from '../../services/webrtc';
import type { AdminUserRecord, ApprovalStatus, PlatformSettings, UserRole } from '../../types';
import { formatShortTime } from '../../utils/format';

export const AdminConsoleScreen: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const activateAdminSession = useAppStore((s) => s.activateAdminSession);
  const setScreen = useAppStore((s) => s.setScreen);
  const signOut = useAppStore((s) => s.signOut);
  const setPlatformSettings = useAppStore((s) => s.setPlatformSettings);
  const setAccentTheme = useAppStore((s) => s.setAccentTheme);
  const setDefaultCallProfile = useAppStore((s) => s.setDefaultCallProfile);
  const pushToast = useAppStore((s) => s.pushToast);

  const [adminConfigured, setAdminConfigured] = useState(() => staticBackend.isAdminConfigured());
  const [loginEmail, setLoginEmail] = useState(() => staticBackend.getAdminEmail() || '');
  const [loginPasscode, setLoginPasscode] = useState('');
  const [loginConfirm, setLoginConfirm] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');

  const [tab, setTab] = useState<'approvals' | 'users' | 'settings'>('approvals');
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    pendingApprovals: 0,
    approvedUsers: 0,
    suspendedUsers: 0,
    onlineNow: 0,
  });
  const [settingsForm, setSettingsForm] = useState<PlatformSettings>({
    requireAdminApproval: true,
    announcementBanner: '',
    defaultCallProfile: 'gulf-smooth',
    defaultAccentTheme: 'tla',
    maxGroupSize: 256,
    defaultDisappearingSec: 0,
  });
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<AdminUserRecord | null>(null);
  const [search, setSearch] = useState('');

  const isAdmin = currentUser?.accountRole === 'admin';

  const fetchAdminData = useCallback(() => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const ov = staticBackend.getOverview();
      setStats(ov.stats);
      setSettingsForm(ov.settings);
      setUsers(staticBackend.listUsers());
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  // Real-time cross-tab sync for incoming registrations & updates
  useEffect(() => {
    if (!isAdmin) return;
    return staticBackend.subscribe((event) => {
      if (event.type === 'registration:submitted') {
        fetchAdminData();
        pushToast({ title: 'New member registration received', tone: 'info' });
      } else if (event.type === 'user:updated' || event.type === 'user:deleted' || event.type === 'registration:updated') {
        fetchAdminData();
      }
    });
  }, [isAdmin, fetchAdminData, pushToast]);

  const patchUser = async (id: string, updates: Partial<AdminUserRecord>, successTitle: string) => {
    if (!isAdmin) return;
    try {
      staticBackend.updateUser(id, updates);
      pushToast({ title: successTitle, tone: 'success' });
      fetchAdminData();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Update failed', tone: 'error' });
    }
  };

  const deleteUser = async (id: string) => {
    if (!isAdmin) return;
    try {
      staticBackend.deleteUser(id);
      pushToast({ title: 'User removed', tone: 'warning' });
      fetchAdminData();
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Could not remove user', tone: 'error' });
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const saved = staticBackend.saveSettings(settingsForm);
    setPlatformSettings(saved);
    setAccentTheme(saved.defaultAccentTheme as AccentThemeId);
    setDefaultCallProfile(saved.defaultCallProfile as CallQualityProfile);
    pushToast({ title: 'Platform settings updated for all users', tone: 'success' });
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSubmittingAuth(true);
    try {
      if (!adminConfigured) {
        if (loginPasscode !== loginConfirm) {
          throw new Error('Passcodes do not match.');
        }
        const { user, token } = await staticBackend.setupAdmin(loginEmail, loginPasscode);
        setAdminConfigured(true);
        setLoginPasscode('');
        setLoginConfirm('');
        await activateAdminSession(user, token);
      } else {
        const { user, token } = await staticBackend.verifyAdminLogin(loginEmail, loginPasscode);
        setLoginPasscode('');
        await activateAdminSession(user, token);
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await staticBackend.changeAdminPasscode(currentPasscode, newPasscode);
      setCurrentPasscode('');
      setNewPasscode('');
      pushToast({ title: 'Admin passcode updated', tone: 'success' });
    } catch (err) {
      pushToast({ title: err instanceof Error ? err.message : 'Could not update passcode', tone: 'error' });
    }
  };

  if (!isAdmin) {
    return (
      <div className="h-full w-full flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-7 space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <BrandLogo height={28} className="text-slate-900 dark:text-white" />
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-500 pt-1">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{adminConfigured ? 'Protected admin area' : 'First-time admin setup'}</span>
            </div>
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              {adminConfigured ? 'Admin sign-in' : 'Set admin passcode'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {adminConfigured
                ? 'Enter your administrator email and passcode to unlock the console.'
                : 'Create your administrator email and passcode (stored securely as a SHA-256 hash) to lock the Admin Console.'}
            </p>
          </div>

          <form onSubmit={handleAdminAuth} className="space-y-3.5">
            <Input
              label="Administrator email"
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="admin@thelizardarmy.com"
              required
            />
            <Input
              label={adminConfigured ? 'Passcode' : 'Create passcode (6+ characters)'}
              type="password"
              value={loginPasscode}
              onChange={(e) => setLoginPasscode(e.target.value)}
              placeholder="••••••••"
              required
            />
            {!adminConfigured && (
              <Input
                label="Confirm passcode"
                type="password"
                value={loginConfirm}
                onChange={(e) => setLoginConfirm(e.target.value)}
                placeholder="••••••••"
                required
              />
            )}
            {loginError && <p className="text-xs text-rose-500">{loginError}</p>}
            <Button type="submit" className="w-full" disabled={submittingAuth}>
              <Lock className="w-4 h-4" />
              {submittingAuth
                ? 'Verifying…'
                : adminConfigured
                ? 'Unlock Admin Console'
                : 'Save & enter Admin Console'}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => setScreen('onboarding')}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer py-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </Card>
      </div>
    );
  }

  const pendingUsers = users.filter((u) => u.approvalStatus === 'pending');
  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q) ||
      u.country.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-10 max-w-6xl mx-auto w-full space-y-6 pb-24 lg:pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <BrandLogo height={26} className="text-slate-900 dark:text-white" />
            <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              Admin Console
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Approve new members, edit accounts, and control platform settings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="neu" size="sm" onClick={fetchAdminData} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="ghost" size="sm" onClick={signOut} className="text-rose-500 hover:bg-rose-500/10">
            <LogOut className="w-4 h-4" />
            Lock & exit
          </Button>
        </div>
      </div>

      {/* Zero-Knowledge & Static GitHub Pages Storage Notice */}
      <div className="flex items-start gap-3 p-4 rounded-2xl border border-emerald-600/25 bg-emerald-600/10 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm">
        <Lock className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
        <div>
          <p className="font-semibold">Zero-knowledge privacy & browser-local mode</p>
          <p className="opacity-85 mt-0.5">
            Private chats, media, and keys remain strictly locked from admins. Because GitHub Pages serves static HTML with no shared database, member approvals and edits are stored privately in this browser until you connect a cloud database.
          </p>
        </div>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pending approvals', value: stats.pendingApprovals, highlight: stats.pendingApprovals > 0 },
          { label: 'Total members', value: stats.totalUsers },
          { label: 'Approved accounts', value: stats.approvedUsers },
          { label: 'Online right now', value: stats.onlineNow },
        ].map((item) => (
          <Card key={item.label} className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
            <p
              className={`font-display font-bold text-3xl mt-1.5 font-mono ${
                item.highlight ? 'text-rose-500' : 'text-slate-900 dark:text-white'
              }`}
            >
              {item.value}
            </p>
          </Card>
        ))}
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/[0.05] w-fit">
        {(
          [
            { id: 'approvals', label: `Approvals (${pendingUsers.length})`, icon: Clock },
            { id: 'users', label: `Users (${users.length})`, icon: Users },
            { id: 'settings', label: 'Platform settings', icon: Settings2 },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
              tab === id
                ? 'bg-white dark:bg-[#14231a] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab: Pending Approvals */}
      {tab === 'approvals' && (
        <Card className="p-5 sm:p-6">
          {pendingUsers.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="w-9 h-9 mx-auto text-emerald-500 opacity-80" />
              <p className="font-display font-semibold text-base text-slate-900 dark:text-white">
                All caught up
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No pending member registrations right now. New signups appear here in real time.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
              {pendingUsers.map((u) => (
                <div
                  key={u.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <Avatar src={u.avatarUrl} name={u.name} size="lg" ring />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                        {u.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {u.email} · <span className="font-mono">{u.phone}</span>
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {u.country} · Requested {formatShortTime(u.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => patchUser(u.id, { approvalStatus: 'approved' }, `${u.name} approved`)}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => patchUser(u.id, { approvalStatus: 'rejected' }, `${u.name} declined`)}
                    >
                      <XCircle className="w-4 h-4" />
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab: User Management */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="max-w-sm">
            <Input
              placeholder="Search name, email, number, country…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Card className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200/70 dark:border-white/[0.07] text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Member</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.05] text-sm">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-100/50 dark:hover:bg-white/[0.02]">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <Avatar src={u.avatarUrl} name={u.name} size="sm" online={u.online} />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{u.country}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="text-slate-700 dark:text-slate-200">{u.email}</p>
                      <p className="font-mono text-slate-500 dark:text-slate-400">{u.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs capitalize text-slate-700 dark:text-slate-300">
                      {u.accountRole}
                    </td>
                    <td className="py-3.5 px-4 text-xs capitalize">
                      <span
                        className={
                          u.approvalStatus === 'approved'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : u.approvalStatus === 'pending'
                            ? 'text-amber-500 font-semibold'
                            : 'text-rose-500 font-semibold'
                        }
                      >
                        {u.approvalStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${u.name}`}
                          onClick={() => setEditing(u)}
                          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {u.id !== 'user-admin' && (
                          <>
                            <button
                              type="button"
                              aria-label={u.approvalStatus === 'suspended' ? `Reactivate ${u.name}` : `Suspend ${u.name}`}
                              onClick={() =>
                                patchUser(
                                  u.id,
                                  { approvalStatus: u.approvalStatus === 'suspended' ? 'approved' : 'suspended' },
                                  u.approvalStatus === 'suspended' ? `${u.name} reactivated` : `${u.name} suspended`
                                )
                              }
                              className="p-2 rounded-xl text-amber-500 hover:bg-amber-500/10 cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${u.name}`}
                              onClick={() => deleteUser(u.id)}
                              className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Tab: Platform Settings */}
      {tab === 'settings' && (
        <Card className="p-6">
          <form onSubmit={saveSettings} className="space-y-5">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-white/[0.06]">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Require admin approval for new signups
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  When enabled, registered accounts wait in the Approvals queue until approved.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settingsForm.requireAdminApproval}
                onClick={() =>
                  setSettingsForm((s) => ({ ...s, requireAdminApproval: !s.requireAdminApproval }))
                }
                className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                  settingsForm.requireAdminApproval ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    settingsForm.requireAdminApproval ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <Input
              label="Global announcement banner (optional)"
              value={settingsForm.announcementBanner}
              onChange={(e) => setSettingsForm((s) => ({ ...s, announcementBanner: e.target.value }))}
              placeholder="e.g. Scheduled Qatar edge upgrade tonight at 02:00 AST"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Default call profile
                </label>
                <select
                  value={settingsForm.defaultCallProfile}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      defaultCallProfile: e.target.value as CallQualityProfile,
                    }))
                  }
                  className="w-full min-h-[44px] rounded-2xl px-4 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                >
                  {Object.values(CALL_PROFILES).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Default brand theme
                </label>
                <select
                  value={settingsForm.defaultAccentTheme}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, defaultAccentTheme: e.target.value as AccentThemeId }))
                  }
                  className="w-full min-h-[44px] rounded-2xl px-4 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                >
                  {ACCENT_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Maximum group size"
                type="number"
                min={2}
                max={256}
                value={String(settingsForm.maxGroupSize)}
                onChange={(e) =>
                  setSettingsForm((s) => ({
                    ...s,
                    maxGroupSize: Math.min(256, Math.max(2, Number(e.target.value || 256))),
                  }))
                }
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Default disappearing timer
                </label>
                <select
                  value={settingsForm.defaultDisappearingSec}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, defaultDisappearingSec: Number(e.target.value) }))
                  }
                  className="w-full min-h-[44px] rounded-2xl px-4 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                >
                  <option value={0}>Off</option>
                  <option value={3600}>1 hour</option>
                  <option value={86400}>24 hours</option>
                  <option value={604800}>7 days</option>
                  <option value={7776000}>90 days</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldAlert className="w-3.5 h-3.5" />
                Chat inspection remains blocked by architecture.
              </span>
              <Button type="submit">
                <Save className="w-4 h-4" />
                Save platform settings
              </Button>
            </div>
          </form>

          <form
            onSubmit={handleChangePasscode}
            className="mt-6 pt-6 border-t border-slate-200/70 dark:border-white/[0.08] space-y-4"
          >
            <div>
              <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                Change administrator passcode
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Stored only as a salted SHA-256 hash in this browser.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Current passcode"
                type="password"
                value={currentPasscode}
                onChange={(e) => setCurrentPasscode(e.target.value)}
                required
              />
              <Input
                label="New passcode (6+ characters)"
                type="password"
                value={newPasscode}
                onChange={(e) => setNewPasscode(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="neu" size="sm">
                <KeyRound className="w-4 h-4" />
                Update passcode
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit member"
        subtitle="Update profile details, role, or account access. Private chats stay invisible."
      >
        {editing && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await patchUser(
                editing.id,
                {
                  name: editing.name,
                  email: editing.email,
                  phone: editing.phone,
                  country: editing.country,
                  about: editing.about,
                  accountRole: editing.accountRole,
                  approvalStatus: editing.approvalStatus,
                },
                `Updated ${editing.name}`
              );
              setEditing(null);
            }}
            className="space-y-4"
          >
            <Input
              label="Full name"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <Input
              label="Email"
              value={editing.email}
              onChange={(e) => setEditing({ ...editing, email: e.target.value })}
            />
            <Input
              label="Mobile number"
              value={editing.phone}
              onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Role
                </label>
                <select
                  value={editing.accountRole}
                  onChange={(e) => setEditing({ ...editing, accountRole: e.target.value as UserRole })}
                  className="w-full min-h-[44px] rounded-2xl px-3 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                >
                  <option value="member">Member</option>
                  <option value="moderator">Moderator</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Status
                </label>
                <select
                  value={editing.approvalStatus}
                  onChange={(e) =>
                    setEditing({ ...editing, approvalStatus: e.target.value as ApprovalStatus })
                  }
                  className="w-full min-h-[44px] rounded-2xl px-3 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Save changes</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
