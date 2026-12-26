import React, { useState } from 'react';
import {
  Moon,
  Sun,
  Monitor,
  Shield,
  ShieldCheck,
  Download,
  LogOut,
  Users,
  Lock,
  EyeOff,
  Fingerprint,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { PWAInstallPanel } from '../ui/PWAInstall';
import { ACCENT_THEMES } from '../../design/tokens';
import { useAppStore } from '../../store/useAppStore';
import { encryptBackup } from '../../crypto/e2ee';
import { CALL_PROFILES, type CallQualityProfile } from '../../services/webrtc';
import { Wifi, Smartphone } from 'lucide-react';

export const SettingsScreen: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const themeMode = useAppStore((s) => s.themeMode);
  const accentTheme = useAppStore((s) => s.accentTheme);
  const defaultCallProfile = useAppStore((s) => s.defaultCallProfile);
  const security = useAppStore((s) => s.security);
  const messagesByConv = useAppStore((s) => s.messagesByConv);
  const conversations = useAppStore((s) => s.conversations);

  const setThemeMode = useAppStore((s) => s.setThemeMode);
  const setAccentTheme = useAppStore((s) => s.setAccentTheme);
  const setDefaultCallProfile = useAppStore((s) => s.setDefaultCallProfile);
  const updateSecurity = useAppStore((s) => s.updateSecurity);
  const switchDemoAccount = useAppStore((s) => s.switchDemoAccount);
  const signInAdmin = useAppStore((s) => s.signInAdmin);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const signOut = useAppStore((s) => s.signOut);
  const pushToast = useAppStore((s) => s.pushToast);

  const [backupOpen, setBackupOpen] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [exporting, setExporting] = useState(false);

  const handleExportBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.length < 6) {
      pushToast({ title: 'Use at least 6 characters for your backup passphrase', tone: 'warning' });
      return;
    }
    setExporting(true);
    try {
      const sealed = await encryptBackup({ conversations, messagesByConv, exportedAt: Date.now() }, passphrase);
      const blob = new Blob([sealed], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meetup-tla-backup-${new Date().toISOString().slice(0, 10)}.enc.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupOpen(false);
      setPassphrase('');
      pushToast({
        title: 'Encrypted backup downloaded',
        description: 'Sealed with PBKDF2-SHA256 + AES-256-GCM.',
        tone: 'success',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-10 max-w-4xl mx-auto w-full space-y-6 pb-24 lg:pb-12">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Appearance, privacy shield, encrypted backups, and demo accounts.
        </p>
      </div>

      {/* Account & E2EE Summary */}
      <Card tilt className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar
            src={currentUser?.avatarUrl}
            name={currentUser?.name || 'Member'}
            size="lg"
            ring
          />
          <div className="min-w-0">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate">
              {currentUser?.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {currentUser?.phone} · {currentUser?.about}
            </p>
            <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium mt-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>End-to-end encryption active</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="neu" size="sm" onClick={() => setActiveTab('security')}>
            Security center
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-[#d00000] dark:text-red-300 border border-[#d00000]/25 hover:bg-[#d00000]/10"
            onClick={() => {
              if (currentUser?.accountRole === 'admin') {
                setActiveTab('admin');
              } else {
                signInAdmin();
              }
            }}
          >
            <Shield className="w-3.5 h-3.5" />
            Admin console
          </Button>
        </div>
      </Card>

      {/* Theme Mode & 12 Accent Themes */}
      <Card className="p-6 space-y-6">
        <div className="space-y-3">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Appearance
          </h3>
          <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/[0.05] max-w-sm">
            {(
              [
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'system', label: 'System', icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setThemeMode(id)}
                className={`min-h-[40px] rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  themeMode === id
                    ? 'bg-white dark:bg-[#14231b] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Accent theme (12 choices)
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {ACCENT_THEMES.map((theme) => {
              const selected = theme.id === accentTheme;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setAccentTheme(theme.id)}
                  className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-slate-200/80 dark:border-white/[0.08] hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full shrink-0 shadow-sm"
                    style={{ background: theme.bubbleGradient }}
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {theme.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Mobile App Install + Qatar / Gulf Call Optimization */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Install mobile app
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Choose Android for instant Home Screen installation or iPhone / iPad for guided Safari setup.
          </p>
          <PWAInstallPanel />
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Qatar & Gulf call quality
            </h3>
          </div>
          <div className="space-y-2">
            {(['gulf-smooth', 'saver', 'hd'] as CallQualityProfile[]).map((id) => {
              const cfg = CALL_PROFILES[id];
              const active = defaultCallProfile === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setDefaultCallProfile(id);
                    pushToast({ title: `Default call mode: ${cfg.label}`, tone: 'success' });
                  }}
                  className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-slate-200/80 dark:border-white/[0.08] hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">{cfg.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{cfg.description}</p>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Privacy & Protection toggles */}
      <Card className="p-6 divide-y divide-slate-200/70 dark:divide-white/[0.06]">
        <ToggleRow
          icon={<EyeOff className="w-4 h-4" />}
          title="Privacy shield (app-switcher blur)"
          description="Blurs conversations automatically when this tab loses focus."
          checked={security.privacyShield}
          onChange={(v) => updateSecurity({ privacyShield: v })}
        />
        <ToggleRow
          icon={<Lock className="w-4 h-4" />}
          title="PIN lock on resume"
          description="Require your local passcode (default demo PIN: 2408) to unlock."
          checked={security.pinEnabled}
          onChange={(v) => updateSecurity({ pinEnabled: v })}
        />
        <ToggleRow
          icon={<Fingerprint className="w-4 h-4" />}
          title="Two-step verification"
          description="Protect registration with an extra verification passphrase."
          checked={security.twoStepEnabled}
          onChange={(v) => updateSecurity({ twoStepEnabled: v })}
        />
        <ToggleRow
          icon={<ShieldCheck className="w-4 h-4" />}
          title="Read receipts"
          description="Let verified contacts see when messages have been opened."
          checked={security.readReceipts}
          onChange={(v) => updateSecurity({ readReceipts: v })}
        />
      </Card>

      {/* Encrypted Backup & Demo Account Switcher */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Encrypted chat backup
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Export your local message history sealed with PBKDF2-SHA256 and AES-256-GCM using your own passphrase.
            </p>
          </div>
          <Button variant="neu" onClick={() => setBackupOpen(true)}>
            <Download className="w-4 h-4" />
            Export encrypted backup
          </Button>
        </Card>

        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--accent)]" />
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Demo account switcher
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Open a second browser tab and pick the other account to watch live encrypted Socket.IO messaging.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={currentUser?.id === 'user-maya' ? 'primary' : 'neu'}
              onClick={() => switchDemoAccount('user-maya')}
            >
              Maya Lin
            </Button>
            <Button
              size="sm"
              variant={currentUser?.id === 'user-david' ? 'primary' : 'neu'}
              onClick={() => switchDemoAccount('user-david')}
            >
              David Okafor
            </Button>
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button variant="ghost" className="text-rose-500 hover:bg-rose-500/10" onClick={signOut}>
          <LogOut className="w-4 h-4" />
          Sign out
        </Button>
      </div>

      <Modal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        title="Export encrypted backup"
        subtitle="Your passphrase is never sent to any server."
      >
        <form onSubmit={handleExportBackup} className="space-y-4">
          <Input
            label="Backup passphrase"
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Enter at least 6 characters"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setBackupOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={exporting}>
              {exporting ? 'Encrypting…' : 'Download .enc.json'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const ToggleRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ icon, title, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-[var(--accent)]">{icon}</span>
      <div>
        <p className="text-sm font-medium text-slate-900 dark:text-white">{title}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
        checked ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);
