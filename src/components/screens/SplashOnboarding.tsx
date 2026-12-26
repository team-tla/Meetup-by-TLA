import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronLeft, Lock, PhoneCall, Shield, ShieldCheck } from 'lucide-react';
import { Shield3D } from '../ui/Shield3D';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { BrandLogo } from '../ui/BrandLogo';
import { useAppStore } from '../../store/useAppStore';
import { getAccentTheme, TOKENS } from '../../design/tokens';
import { ASSETS } from '../../data/seed';
import { PWAInstallPanel } from '../ui/PWAInstall';

const SLIDES = [
  {
    id: 'encrypt',
    eyebrow: 'End-to-end encrypted',
    title: 'Private by design. Connected by heart.',
    description:
      'Every message, voice note, photo, and call is locked on your device with ECDH key agreement and per-message AES-256-GCM encryption. Even our relay never sees a word.',
    icon: ShieldCheck,
    highlights: ['X3DH + ratchet keys', 'Zero-knowledge relay', '60-digit safety numbers'],
  },
  {
    id: 'calls',
    eyebrow: 'Qatar & Gulf optimized',
    title: 'Crystal-clear calling without compromise.',
    description:
      'Tuned for smooth audio and adaptive video across Qatar and Gulf networks — with Opus packet-loss recovery, frame-rate priority, screen sharing, and encrypted group rooms.',
    icon: PhoneCall,
    highlights: ['Gulf smooth Opus audio', 'Adaptive H.264/VP9 video', 'Local encrypted recording'],
  },
  {
    id: 'control',
    eyebrow: 'Admin approved access',
    title: 'Simple sign-up. Zero-knowledge moderation.',
    description:
      'Register in seconds with your name, mobile number, email, and photo — no OTP needed. Admins approve members and manage platform settings while private chats stay locked.',
    icon: Lock,
    highlights: ['No OTP required', 'Admin approval queue', 'Chats hidden from admins'],
  },
];

export const SplashOnboarding: React.FC = () => {
  const [slideIndex, setSlideIndex] = useState(0);
  const setScreen = useAppStore((s) => s.setScreen);
  const signInDemo = useAppStore((s) => s.signInDemo);
  const signInAdmin = useAppStore((s) => s.signInAdmin);
  const accent = useAppStore((s) => s.accentTheme);
  const theme = getAccentTheme(accent);

  const slide = SLIDES[slideIndex];
  const SlideIcon = slide.icon;

  return (
    <div className="min-h-screen w-full tla-backdrop tla-grain flex flex-col">
      {/* Minimal 3-zone header */}
      <header className="w-full max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-6">
        <div className="flex items-center gap-2.5 shrink-0">
          <BrandLogo height={26} className="text-slate-900 dark:text-white" />
        </div>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlideIndex(idx)}
              className={`cursor-pointer whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white ${
                slideIndex === idx
                  ? 'text-[var(--accent)] font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {s.eyebrow}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallPanel compact />
          <Button size="sm" variant="primary" onClick={() => setScreen('auth')}>
            Register
          </Button>
        </div>
      </header>

      {/* Main balanced split viewport */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 lg:px-10 py-8 lg:py-12 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left editorial copy column */}
          <div className="lg:col-span-6 space-y-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={slide.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.34, ease: TOKENS.motion.easeOut }}
                className="space-y-5"
              >
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
                  <SlideIcon className="w-4 h-4" />
                  <span>{slide.eyebrow}</span>
                </div>

                <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[56px] leading-[1.06] tracking-tight text-slate-900 dark:text-white text-balance">
                  {slide.title}
                </h1>

                <p className="text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                  {slide.description}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500 dark:text-slate-400 pt-1">
                  {slide.highlights.map((item, i) => (
                    <React.Fragment key={item}>
                      <span>{item}</span>
                      {i < slide.highlights.length - 1 && (
                        <span aria-hidden="true" className="opacity-50">
                          ·
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Primary & secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button size="lg" variant="primary" onClick={() => setScreen('auth')}>
                Get started
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button size="lg" variant="neu" onClick={() => signInDemo('user-maya')}>
                Try live demo
              </Button>
            </div>

            {/* Direct mobile platform install options */}
            <div className="pt-1 space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Install mobile app on your phone
              </p>
              <PWAInstallPanel />
            </div>

            {/* Slide navigation controls */}
            <div className="flex items-center justify-between max-w-md pt-4 border-t border-slate-200/70 dark:border-white/[0.07]">
              <div className="flex items-center gap-2" role="tablist" aria-label="Onboarding slides">
                {SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={slideIndex === idx}
                    aria-label={`Slide ${idx + 1}: ${s.eyebrow}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      slideIndex === idx
                        ? 'w-8 bg-[var(--accent)]'
                        : 'w-2 bg-slate-300 dark:bg-slate-600 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setSlideIndex((i) => (i - 1 + SLIDES.length) % SLIDES.length)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setSlideIndex((i) => (i + 1) % SLIDES.length)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right 3D interactive showcase card */}
          <div className="lg:col-span-6 flex justify-center">
            <Card tilt className="w-full max-w-lg p-6 sm:p-8">
              <div className="relative rounded-2xl overflow-hidden bg-[#070f0b] border border-emerald-500/15 aspect-[4/3] flex items-center justify-center">
                <img
                  src={ASSETS.shieldHero}
                  alt="Meetup by TLA glass security shield"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-30"
                />
                <div className="relative z-10 flex flex-col items-center">
                  <Shield3D size={230} accentHex={theme.primary} />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    Open Demo & Admin
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Test live encrypted chats or review member approvals
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => signInDemo('user-maya')}
                    className="px-3 py-1.5 text-xs font-medium rounded-xl bg-slate-200/70 dark:bg-white/10 text-slate-800 dark:text-slate-100 hover:bg-slate-300/70 dark:hover:bg-white/15 cursor-pointer whitespace-nowrap"
                  >
                    Maya
                  </button>
                  <button
                    type="button"
                    onClick={() => signInDemo('user-david')}
                    className="px-3 py-1.5 text-xs font-medium rounded-xl bg-slate-200/70 dark:bg-white/10 text-slate-800 dark:text-slate-100 hover:bg-slate-300/70 dark:hover:bg-white/15 cursor-pointer whitespace-nowrap"
                  >
                    David
                  </button>
                  <button
                    type="button"
                    onClick={() => signInAdmin()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#d00000]/15 text-[#d00000] dark:text-red-300 border border-[#d00000]/25 hover:bg-[#d00000]/25 cursor-pointer whitespace-nowrap"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Admin
                  </button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};
