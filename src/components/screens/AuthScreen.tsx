import React, { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Check, Globe, KeyRound, Phone, ShieldCheck, User } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { PWAInstallPanel } from '../ui/PWAInstall';
import { useAppStore } from '../../store/useAppStore';
import { ASSETS } from '../../data/seed';
import { COUNTRIES, DEFAULT_COUNTRY } from '../../data/countries';
import { TOKENS } from '../../design/tokens';

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  angle: (i / 18) * Math.PI * 2,
  dist: 60 + (i % 3) * 26,
  color: ['#6366f1', '#a855f7', '#06b6d4', '#10b981', '#f43f5e'][i % 5],
}));

export const AuthScreen: React.FC = () => {
  const setScreen = useAppStore((s) => s.setScreen);
  const completeAuth = useAppStore((s) => s.completeAuth);
  const signInDemo = useAppStore((s) => s.signInDemo);
  const pushToast = useAppStore((s) => s.pushToast);

  const [step, setStep] = useState<'register' | 'otp' | 'verified'>('register');
  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState(DEFAULT_COUNTRY.code);
  const [mobileNumber, setMobileNumber] = useState('');
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const selectedCountry = useMemo(
    () => COUNTRIES.find((c) => c.code === countryCode) || DEFAULT_COUNTRY,
    [countryCode]
  );

  const fullPhone = `${selectedCountry.dialCode}${mobileNumber.replace(/\D/g, '')}`;
  const formattedPhone = `${selectedCountry.dialCode} ${mobileNumber.trim()}`;

  const gulfCountries = useMemo(() => COUNTRIES.filter((c) => c.region === 'gulf'), []);
  const menaCountries = useMemo(() => COUNTRIES.filter((c) => c.region === 'mena'), []);
  const globalCountries = useMemo(() => COUNTRIES.filter((c) => c.region === 'global'), []);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    const localDigits = mobileNumber.replace(/\D/g, '');
    if (localDigits.length < selectedCountry.minDigits || localDigits.length > selectedCountry.maxDigits + 2) {
      setError(
        `Enter a valid ${selectedCountry.name} mobile number (${selectedCountry.minDigits} digits, e.g. ${selectedCountry.placeholder}).`
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: fullPhone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not request verification code.');
      setDemoOtp(data.demoOtp || '240816');
      setStep('otp');
      setTimeout(() => inputRefs.current[0]?.focus(), 180);
      pushToast({
        title: 'Verification code issued',
        description: `Local test code: ${data.demoOtp || '240816'}`,
        tone: 'info',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send code.');
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (code: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: fullPhone,
          code,
          name: fullName.trim(),
          countryName: selectedCountry.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid code.');
      setStep('verified');
      window.setTimeout(() => {
        completeAuth(
          {
            id: data.user.id,
            name: data.user.name || fullName.trim(),
            phone: formattedPhone,
            about: data.user.about || `Available on Meetup by TLA · ${selectedCountry.name}`,
            avatarUrl: data.user.avatarUrl || ASSETS.maya,
            lastSeen: Date.now(),
          },
          data.token,
          !fullName.trim()
        );
      }, 1050);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const val = raw.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = val;
    setDigits(next);
    if (val && idx < 5) inputRefs.current[idx + 1]?.focus();
    const joined = next.join('');
    if (joined.length === 6) verifyCode(joined);
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const fillDemoCode = () => {
    if (!demoOtp) return;
    const arr = demoOtp.split('').slice(0, 6);
    setDigits(arr);
    verifyCode(arr.join(''));
  };

  return (
    <div className="min-h-screen w-full tla-backdrop tla-grain flex items-center justify-center p-5 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (step === 'otp' ? setStep('register') : setScreen('onboarding'))}
            className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{step === 'otp' ? 'Edit details' : 'Back to overview'}</span>
          </button>
          <PWAInstallPanel compact />
        </div>

        <Card tilt className="p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {step === 'register' && (
              <motion.form
                key="register"
                onSubmit={handleRequestOtp}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.24, ease: TOKENS.motion.easeOut }}
                className="space-y-5"
              >
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)] mb-2">
                    <User className="w-6 h-6" />
                  </div>
                  <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                    Create your account
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Register with your name, country, and mobile number. Tuned for smooth calling across Qatar and the Gulf.
                  </p>
                </div>

                <Input
                  label="Full name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name"
                  leadingIcon={<User className="w-4 h-4" />}
                  required
                />

                {/* Country selector (Qatar default, GCC/Gulf at top) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="country-select"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Country
                  </label>
                  <div className="relative flex items-center">
                    <Globe className="pointer-events-none absolute left-3.5 w-4 h-4 text-slate-400 dark:text-slate-500" />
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
                </div>

                {/* Mobile number with dial code prefix */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="mobile-number"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Mobile number
                  </label>
                  <div className="flex items-stretch gap-2">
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
                  {error && <p className="text-xs text-rose-500 pt-1">{error}</p>}
                </div>

                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? 'Sending code…' : 'Continue & verify number'}
                </Button>

                <div className="pt-4 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Want to explore first?</span>
                  <button
                    type="button"
                    onClick={() => signInDemo('user-maya')}
                    className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Open Demo Mode
                  </button>
                </div>
              </motion.form>
            )}

            {step === 'otp' && (
              <motion.div
                key="otp"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)] mb-2">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                    Enter 6-digit code
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Welcome, <strong className="text-slate-800 dark:text-slate-100">{fullName}</strong>. Enter the code for{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {selectedCountry.flag} {formattedPhone}
                    </span>.
                  </p>
                </div>

                <div className="grid grid-cols-6 gap-2.5">
                  {digits.map((digit, i) => (
                    <motion.input
                      key={i}
                      ref={(el) => {
                        inputRefs.current[i] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      aria-label={`Digit ${i + 1}`}
                      value={digit}
                      onChange={(e) => handleDigitChange(i, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(i, e)}
                      initial={{ scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ ...TOKENS.motion.springOvershoot, delay: i * 0.04 }}
                      className="h-14 w-full text-center font-mono text-xl font-semibold rounded-2xl bg-slate-100 dark:bg-[#0d1124] border border-slate-300/80 dark:border-white/12 text-slate-900 dark:text-white focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                    />
                  ))}
                </div>

                {error && <p className="text-xs text-rose-500">{error}</p>}

                {demoOtp && (
                  <div className="flex items-center justify-between text-xs px-4 py-3 rounded-2xl bg-[var(--accent-soft)] text-slate-700 dark:text-slate-200">
                    <span>
                      Verification code: <strong className="font-mono">{demoOtp}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={fillDemoCode}
                      className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Autofill
                    </button>
                  </div>
                )}

                <Button
                  size="lg"
                  className="w-full"
                  disabled={loading || digits.join('').length < 6}
                  onClick={() => verifyCode(digits.join(''))}
                >
                  {loading ? 'Verifying…' : 'Verify & enter Meetup'}
                </Button>
              </motion.div>
            )}

            {step === 'verified' && (
              <motion.div
                key="verified"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-10 flex flex-col items-center text-center relative"
              >
                <div className="relative flex items-center justify-center mb-5">
                  {CONFETTI.map((c, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                      animate={{
                        x: Math.cos(c.angle) * c.dist,
                        y: Math.sin(c.angle) * c.dist,
                        scale: 1,
                        opacity: 0,
                      }}
                      transition={{ duration: 0.75, ease: 'easeOut' }}
                      className="absolute w-2 h-2 rounded-full"
                      style={{ backgroundColor: c.color }}
                    />
                  ))}
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={TOKENS.motion.springOvershoot}
                    className="w-20 h-20 rounded-full flex items-center justify-center text-white tla-accent-btn"
                  >
                    <Check className="w-10 h-10" strokeWidth={2.5} />
                  </motion.div>
                </div>
                <h2 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                  Welcome, {fullName.trim() || 'Member'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Setting up your encrypted keys and Gulf smooth-call profile…
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Phone numbers are hashed privately · Device-bound encryption</span>
        </div>
      </div>
    </div>
  );
};
