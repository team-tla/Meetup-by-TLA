import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  Smartphone,
  Share,
  PlusSquare,
  CheckCircle2,
  X,
  WifiOff,
  MoreVertical,
} from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../../hooks/usePWAInstall';
import { Button } from './Button';

interface PWAInstallPanelProps {
  compact?: boolean;
  className?: string;
}

/**
 * Gives users an explicit option to select Android or iPhone/iPad installation.
 * - Android triggers the native `beforeinstallprompt` flow (or shows Chrome manual steps if unavailable).
 * - iPhone/iPad opens a blurred-backdrop step-by-step Safari guide popup that resets scroll to top
 *   and closes cleanly when tapping the overlay.
 */
export const PWAInstallPanel: React.FC<PWAInstallPanelProps> = ({
  compact = false,
  className = '',
}) => {
  const { canPromptAndroid, isInstalled, isIOS, isAndroid, installAndroid } = usePWAInstall();
  const [showIphonePopup, setShowIphonePopup] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const iphoneContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showIphonePopup && iphoneContentRef.current) {
      iphoneContentRef.current.scrollTop = 0;
    }
  }, [showIphonePopup]);

  useEffect(() => {
    if (!showIphonePopup && !showAndroidGuide && !showPicker) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIphonePopup(false);
        setShowAndroidGuide(false);
        setShowPicker(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showIphonePopup, showAndroidGuide, showPicker]);

  const handleAndroidClick = async () => {
    setShowPicker(false);
    const outcome = await installAndroid();
    if (outcome === 'accepted') {
      setStatusMessage('Meetup by TLA is installed on your device.');
    } else if (outcome === 'manual') {
      setShowAndroidGuide(true);
    }
  };

  const handleIphoneClick = () => {
    setShowPicker(false);
    setShowIphonePopup(true);
  };

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {compact ? (
        <Button
          size="sm"
          variant="neu"
          onClick={() => setShowPicker(true)}
          className={className}
        >
          <Download className="w-3.5 h-3.5" />
          Install app
        </Button>
      ) : (
        <div className={`space-y-3 ${className}`}>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              id="installAndroid"
              type="button"
              onClick={handleAndroidClick}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
                canPromptAndroid || isAndroid
                  ? 'tla-accent-btn text-white'
                  : 'tla-neu bg-white/90 dark:bg-[#141933]/90 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-white/10 hover:bg-white dark:hover:bg-[#1a2142]'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Install on Android</span>
            </button>

            <button
              id="installiPhone"
              type="button"
              onClick={handleIphoneClick}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-all whitespace-nowrap ${
                isIOS
                  ? 'tla-accent-btn text-white'
                  : 'tla-neu bg-white/90 dark:bg-[#141933]/90 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-white/10 hover:bg-white dark:hover:bg-[#1a2142]'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Install on iPhone</span>
            </button>
          </div>
          {statusMessage && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-500">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{statusMessage}</span>
            </p>
          )}
        </div>
      )}

      {/* Platform Picker Modal (opened from compact header button) */}
      <AnimatePresence>
        {showPicker && (
          <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPicker(false)}
              className="absolute inset-0 bg-slate-950/65 backdrop-blur-md"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Choose mobile platform to install"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              className="relative z-10 w-full max-w-sm rounded-3xl bg-white dark:bg-[#101428]/95 border border-slate-200/80 dark:border-white/10 shadow-2xl p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="Meetup by TLA icon"
                    className="w-11 h-11 rounded-2xl shadow-md"
                  />
                  <div>
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      Install Meetup TLA
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select your phone platform
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close install picker"
                  onClick={() => setShowPicker(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleAndroidClick}
                  className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
                >
                  <div className="flex items-center gap-3">
                    <Download className="w-5 h-5 text-[var(--accent)]" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Android & Chrome
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {canPromptAndroid ? 'Ready for instant install' : 'Add to Home Screen'}
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleIphoneClick}
                  className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] flex items-center justify-between gap-3 cursor-pointer transition-all text-left"
                >
                  <div className="flex items-center gap-3">
                    <Smartphone className="w-5 h-5 text-[var(--accent)]" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        iPhone & iPad (Safari)
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Guided Home Screen setup
                      </p>
                    </div>
                  </div>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* iPhone Install Popup (overlay click closes + scroll resets to top) */}
      <AnimatePresence>
        {showIphonePopup && (
          <div id="iphonePopup" className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <motion.div
              id="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowIphonePopup(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-md"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Install Meetup by TLA on iPhone"
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              className="relative z-10 w-full max-w-sm rounded-3xl bg-white dark:bg-[#101428] border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden"
            >
              <div
                ref={iphoneContentRef}
                className="popup-content max-h-[80vh] overflow-y-auto p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src="/apple-touch-icon.png"
                      alt="Meetup TLA icon"
                      className="w-12 h-12 rounded-2xl shadow-lg"
                    />
                    <div>
                      <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                        Install on iPhone / iPad
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Opens full-screen like a native app
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close popup"
                    onClick={() => setShowIphonePopup(false)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                  <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.05]">
                    <span className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-semibold text-xs flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="space-y-1">
                      <p className="font-semibold">Open in Safari</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Make sure you are viewing Meetup by TLA inside Apple Safari.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.05]">
                    <span className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-semibold text-xs flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        Tap the Share button <Share className="w-4 h-4 text-[var(--accent)]" />
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Located at the bottom bar on iPhone or top bar on iPad.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.05]">
                    <span className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-semibold text-xs flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="space-y-1">
                      <p className="font-semibold flex items-center gap-1.5">
                        Add to Home Screen <PlusSquare className="w-4 h-4 text-[var(--accent)]" />
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Scroll down the share sheet, select Add to Home Screen, then tap Add.
                      </p>
                    </div>
                  </li>
                </ol>

                <Button className="w-full" onClick={() => setShowIphonePopup(false)}>
                  Done
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Android manual fallback guide (when browser has not emitted beforeinstallprompt yet) */}
      <AnimatePresence>
        {showAndroidGuide && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAndroidGuide(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-md"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Install Meetup by TLA on Android"
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              className="relative z-10 w-full max-w-sm rounded-3xl bg-white dark:bg-[#101428] border border-slate-200/80 dark:border-white/10 shadow-2xl p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="Meetup TLA icon"
                    className="w-12 h-12 rounded-2xl shadow-lg"
                  />
                  <div>
                    <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      Install on Android
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Add Meetup TLA via Chrome menu
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close popup"
                  onClick={() => setShowAndroidGuide(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-200">
                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.05]">
                  <span className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-semibold text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div className="space-y-1">
                    <p className="font-semibold flex items-center gap-1.5">
                      Tap the menu icon <MoreVertical className="w-4 h-4 text-[var(--accent)]" />
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Top-right corner of Chrome, Edge, or Samsung Internet.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.05]">
                  <span className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-semibold text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div className="space-y-1">
                    <p className="font-semibold">Tap Install app or Add to Home screen</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Confirm to place Meetup TLA directly on your home screen.
                    </p>
                  </div>
                </li>
              </ol>

              <Button className="w-full" onClick={() => setShowAndroidGuide(false)}>
                Got it
              </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-[80] flex items-center gap-2 rounded-2xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-xl">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline mode — cached data is active.</span>
    </div>
  );
};
