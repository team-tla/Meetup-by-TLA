import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Camera,
  Globe,
  Mail,
  Phone,
  ShieldCheck,
  User,
  Shield,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Avatar } from '../ui/Avatar';
import { BrandLogo } from '../ui/BrandLogo';
import { PWAInstallPanel } from '../ui/PWAInstall';
import { useAppStore } from '../../store/useAppStore';
import { ASSETS } from '../../data/seed';
import { COUNTRIES, DEFAULT_COUNTRY } from '../../data/countries';
import { TOKENS } from '../../design/tokens';

const PRESET_AVATARS = [ASSETS.maya, ASSETS.david, ASSETS.sofia, ASSETS.kenji];

export const AuthScreen: React.FC = () => {
  const setScreen = useAppStore((s) => s.setScreen);
  const setPendingUser = useAppStore((s) => s.setPendingUser);
  const completeAuth = useAppStore((s) => s.completeAuth);
  const signInDemo = useAppStore((s) => s.signInDemo);
  const signInAdmin = useAppStore((s) => s.signInAdmin);
  const pushToast = useAppStore((s) => s.pushToast);

  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState(DEFAULT_COUNTRY.code);
  const [mobileNumber, setMobileNumber] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string>(ASSETS.maya);
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedCountry = useMemo(
    () => COUNTRIES.find((c) => c.code === countryCode) || DEFAULT_COUNTRY,
    [countryCode]
  );

  const gulfCountries = useMemo(() => COUNTRIES.filter((c) => c.region === 'gulf'), []);
  const menaCountries = useMemo(() => COUNTRIES.filter((c) => c.region === 'mena'), []);
  const globalCountries = useMemo(() => COUNTRIES.filter((c) => c.region === 'global'), []);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please pick a valid image file for your profile picture.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const localDigits = mobileNumber.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (localDigits.length < selectedCountry.minDigits || localDigits.length > selectedCountry.maxDigits + 2) {
      setError(`Enter a valid ${selectedCountry.name} mobile number (e.g. ${selectedCountry.placeholder}).`);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const formattedPhone = `${selectedCountry.dialCode} ${mobileNumber.trim()}`;
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          phone: formattedPhone,
          country: selectedCountry.name,
          avatarUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit registration.');

      if (data.status === 'approved' && data.token) {
        await completeAuth(
          {
            id: data.user.id,
            name: data.user.name,
            phone: data.user.phone,
            email: data.user.email,
            country: data.user.country,
            about: data.user.about,
            avatarUrl: data.user.avatarUrl,
            accountRole: data.user.accountRole,
            approvalStatus: 'approved',
            lastSeen: Date.now(),
          },
          data.token,
          false
        );
        pushToast({ title: `Welcome, ${data.user.name}`, tone: 'success' });
      } else {
        setPendingUser({
          id: data.user.id,
          name: data.user.name,
          phone: data.user.phone,
          email: data.user.email,
          country: data.user.country,
          about: data.user.about,
          avatarUrl: data.user.avatarUrl,
          accountRole: data.user.accountRole,
          approvalStatus: data.status || 'pending',
          lastSeen: Date.now(),
          createdAt: data.user.createdAt,
        });
        setScreen('pending-approval');
        pushToast({
          title: 'Registration submitted',
          description: 'Waiting for admin approval. No OTP needed.',
          tone: 'info',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim()) {
      setError('Enter your registered email or mobile number.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.status && data.user) {
          setPendingUser({
            id: data.user.id,
            name: data.user.name,
            phone: data.user.phone,
            email: data.user.email,
            country: data.user.country,
            about: data.user.about,
            avatarUrl: data.user.avatarUrl,
            accountRole: data.user.accountRole,
            approvalStatus: data.status,
            lastSeen: Date.now(),
          });
          setScreen('pending-approval');
          return;
        }
        throw new Error(data.error || 'Could not sign in.');
      }

      await completeAuth(
        {
          id: data.user.id,
          name: data.user.name,
          phone: data.user.phone,
          email: data.user.email,
          country: data.user.country,
          about: data.user.about,
          avatarUrl: data.user.avatarUrl,
          accountRole: data.user.accountRole,
          approvalStatus: 'approved',
          lastSeen: Date.now(),
        },
        data.token,
        false
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full tla-backdrop tla-grain flex items-center justify-center p-5 sm:p-6">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarUpload}
        className="hidden"
      />

      <div className="w-full max-w-lg space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setScreen('onboarding')}
            className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <BrandLogo height={26} className="text-slate-900 dark:text-white" />
          <PWAInstallPanel compact />
        </div>

        <Card tilt className="p-6 sm:p-8 space-y-5">
          {/* Segmented mode switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-[38px] text-xs font-semibold rounded-xl cursor-pointer transition-all ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#132018] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Register (No OTP)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`min-h-[38px] text-xs font-semibold rounded-xl cursor-pointer transition-all ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#132018] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Existing member
            </button>
          </div>

          <AnimatePresence mode="wait">
            {mode === 'register' ? (
              <motion.form
                key="register"
                onSubmit={handleRegister}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: TOKENS.motion.easeOut }}
                className="space-y-4"
              >
                {/* Profile Picture picker */}
                <div className="flex flex-col items-center gap-3 pb-1">
                  <div className="relative">
                    <Avatar src={avatarUrl} name={fullName || 'New Member'} size="xl" ring />
                    <button
                      type="button"
                      aria-label="Upload profile picture"
                      onClick={() => fileRef.current?.click()}
                      className="absolute bottom-0 right-0 w-9 h-9 rounded-full tla-accent-btn text-white flex items-center justify-center shadow-lg cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {PRESET_AVATARS.map((url) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setAvatarUrl(url)}
                        className={`rounded-full p-0.5 cursor-pointer transition-transform ${
                          avatarUrl === url
                            ? 'ring-2 ring-[var(--accent)] scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        <Avatar src={url} name="Preset portrait" size="xs" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-xl border border-slate-300 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                    >
                      Upload photo
                    </button>
                  </div>
                </div>

                <Input
                  label="Full name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nadia Al-Thani"
                  leadingIcon={<User className="w-4 h-4" />}
                  required
                />

                <Input
                  label="Email address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  leadingIcon={<Mail className="w-4 h-4" />}
                  required
                />

                <div className="space-y-1.5">
                  <label
                    htmlFor="country-select"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Country & mobile number
                  </label>
                  <div className="relative flex items-center">
                    <Globe className="pointer-events-none absolute left-3.5 w-4 h-4 text-slate-400" />
                    <select
                      id="country-select"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="w-full min-h-[44px] rounded-2xl pl-10 pr-4 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] cursor-pointer"
                    >
                      <optgroup label="Gulf Cooperation Council">
                        {gulfCountries.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.name} ({c.dialCode})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Middle East & North Africa">
                        {menaCountries.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.name} ({c.dialCode})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="International">
                        {globalCountries.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.name} ({c.dialCode})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="flex items-stretch gap-2 pt-1">
                    <div className="min-h-[44px] px-3.5 rounded-2xl bg-slate-200/75 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 flex items-center gap-1.5 text-sm font-mono font-medium text-slate-800 dark:text-slate-100 shrink-0">
                      <span>{selectedCountry.flag}</span>
                      <span>{selectedCountry.dialCode}</span>
                    </div>
                    <div className="relative flex-1">
                      <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        id="mobile-number"
                        type="tel"
                        inputMode="tel"
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder={selectedCountry.placeholder}
                        required
                        className="w-full min-h-[44px] rounded-2xl pl-10 pr-4 bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                      />
                    </div>
                  </div>
                </div>

                {error && <p className="text-xs text-rose-500">{error}</p>}

                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? 'Submitting request…' : 'Request access (no OTP)'}
                </Button>
                <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                  Your account unlocks as soon as a TLA admin approves your profile.
                </p>
              </motion.form>
            ) : (
              <motion.form
                key="login"
                onSubmit={handleLogin}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                    Welcome back
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sign in with your approved email address or mobile number.
                  </p>
                </div>

                <Input
                  label="Email or mobile number"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="maya@thelizardarmy.com or +974 5512 3456"
                  leadingIcon={<Mail className="w-4 h-4" />}
                  error={error || undefined}
                  required
                />

                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? 'Signing in…' : 'Sign in'}
                </Button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Quick Demo & Admin shortcuts */}
          <div className="pt-4 border-t border-slate-200/70 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => signInDemo('user-maya')}
              className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Try live demo (Maya)
            </button>
            <button
              type="button"
              onClick={() => signInAdmin()}
              className="inline-flex items-center gap-1.5 font-semibold text-rose-500 hover:underline cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Open Admin Console</span>
            </button>
          </div>
        </Card>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Admin approves members · Zero access to private chats</span>
        </div>
      </div>
    </div>
  );
};
