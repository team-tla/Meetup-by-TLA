import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ShieldCheck,
  RefreshCw,
  Smartphone,
  Trash2,
  CheckCircle2,
  FlaskConical,
  XCircle,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { useAppStore } from '../../store/useAppStore';
import {
  computeSafetyNumber,
  generateDeviceKeys,
  getKeyFingerprint,
  runCryptoSelfTests,
  type CryptoTestResult,
} from '../../crypto/e2ee';
import { formatShortTime } from '../../utils/format';

export const SecurityCenterScreen: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const deviceKeys = useAppStore((s) => s.deviceKeys);
  const users = useAppStore((s) => s.users);
  const peerKeyBundles = useAppStore((s) => s.peerKeyBundles);
  const devices = useAppStore((s) => s.devices);
  const security = useAppStore((s) => s.security);

  const toggleContactVerified = useAppStore((s) => s.toggleContactVerified);
  const rotateDeviceKeys = useAppStore((s) => s.rotateDeviceKeys);
  const revokeDevice = useAppStore((s) => s.revokeDevice);

  const contacts = Object.values(users).filter((u) => u.id !== currentUser?.id);
  const [selectedId, setSelectedId] = useState(contacts[0]?.id || 'user-david');
  const [safetyGroups, setSafetyGroups] = useState<string[]>([]);
  const [deviceFingerprint, setDeviceFingerprint] = useState('');
  const [testResults, setTestResults] = useState<CryptoTestResult[] | null>(null);
  const [runningTests, setRunningTests] = useState(false);

  useEffect(() => {
    if (!deviceKeys) return;
    getKeyFingerprint(deviceKeys.identityPublicJwk).then(setDeviceFingerprint);
  }, [deviceKeys]);

  useEffect(() => {
    let active = true;
    const compute = async () => {
      if (!deviceKeys) return;
      let peerKey = peerKeyBundles[selectedId]?.identityKey;
      if (!peerKey) {
        // Derive deterministic local preview keypair for offline contacts in demo mode
        const fallback = await generateDeviceKeys(selectedId);
        peerKey = fallback.identityPublicJwk;
      }
      const result = await computeSafetyNumber(deviceKeys.identityPublicJwk, peerKey);
      if (active) setSafetyGroups(result.groups);
    };
    compute();
    return () => {
      active = false;
    };
  }, [deviceKeys, selectedId, peerKeyBundles]);

  const handleRunTests = async () => {
    setRunningTests(true);
    try {
      const res = await runCryptoSelfTests();
      setTestResults(res);
    } finally {
      setRunningTests(false);
    }
  };

  const selectedContact = users[selectedId];
  const isVerified = Boolean(security.verifiedContacts[selectedId]);

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-10 max-w-5xl mx-auto w-full space-y-6 pb-24 lg:pb-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            Security center
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Verify safety numbers, audit linked devices, rotate keys, and test live encryption.
          </p>
        </div>
        <Button variant="neu" size="sm" onClick={rotateDeviceKeys}>
          <RefreshCw className="w-4 h-4" />
          Rotate device keys
        </Button>
      </div>

      {/* Safety Number Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 p-6 flex flex-col items-center text-center space-y-4">
          <div className="p-4 rounded-3xl bg-white shadow-xl">
            <QRCodeSVG
              value={`meetup-tla://verify?peer=${selectedId}&sn=${safetyGroups.join('')}`}
              size={180}
              level="M"
            />
          </div>
          <div>
            <p className="font-display font-semibold text-base text-slate-900 dark:text-white">
              {selectedContact?.name || 'Contact'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Scan this code in person or compare all 60 digits below.
            </p>
          </div>
          <Button
            size="sm"
            variant={isVerified ? 'neu' : 'primary'}
            onClick={() => toggleContactVerified(selectedId)}
          >
            <ShieldCheck className="w-4 h-4" />
            {isVerified ? 'Verified contact' : 'Mark as verified'}
          </Button>
        </Card>

        <Card className="lg:col-span-7 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Safety number
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {contacts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs cursor-pointer transition-colors ${
                    selectedId === c.id
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <Avatar src={c.avatarUrl} name={c.name} size="xs" />
                  <span>{c.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-100/90 dark:bg-[#0b0f22] font-mono text-sm sm:text-base tracking-wider text-slate-800 dark:text-slate-100 text-center">
            {safetyGroups.length > 0
              ? safetyGroups.map((g, idx) => <span key={idx}>{g}</span>)
              : Array.from({ length: 12 }).map((_, idx) => (
                  <span key={idx} className="h-5 rounded tla-shimmer" />
                ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-white/[0.07]">
            <span>This device fingerprint</span>
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {deviceFingerprint || 'Generating…'}
            </span>
          </div>
        </Card>
      </div>

      {/* Linked Devices & Live Crypto Self-Test */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Linked devices
            </h2>
          </div>
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            {devices.map((d) => (
              <div key={d.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {d.name} {d.current && <span className="text-xs text-[var(--accent)]">· This device</span>}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {d.platform} · {formatShortTime(d.lastActive)}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">{d.fingerprint}</p>
                </div>
                {!d.current && (
                  <button
                    type="button"
                    aria-label={`Revoke ${d.name}`}
                    onClick={() => revokeDevice(d.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Encryption verification
              </h2>
            </div>
            <Button size="sm" variant="primary" disabled={runningTests} onClick={handleRunTests}>
              {runningTests ? 'Running…' : 'Run checks'}
            </Button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Runs real in-browser Web Crypto assertions across ECDH P-256 key generation, HKDF ratchet forward secrecy, AES-256-GCM AAD integrity, safety numbers, and encrypted backups.
          </p>

          {testResults && (
            <div className="space-y-2 pt-2">
              {testResults.map((r) => (
                <div
                  key={r.name}
                  className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04]"
                >
                  {r.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {r.name}
                      </p>
                      <span className="text-[11px] font-mono text-slate-400">{r.durationMs}ms</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{r.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
