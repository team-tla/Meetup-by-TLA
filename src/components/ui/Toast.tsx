import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const ToastContainer: React.FC = () => {
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);

  return (
    <div
      aria-live="polite"
      className="fixed top-4 right-4 z-[80] flex flex-col gap-2.5 w-[min(92vw,360px)] pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon =
            t.tone === 'success'
              ? CheckCircle2
              : t.tone === 'warning'
              ? AlertTriangle
              : t.tone === 'error'
              ? XCircle
              : Info;
          const color =
            t.tone === 'success'
              ? 'text-emerald-400'
              : t.tone === 'warning'
              ? 'text-amber-400'
              : t.tone === 'error'
              ? 'text-rose-400'
              : 'text-[var(--accent)]';
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 32, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.94 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-auto flex items-start gap-3 p-4 rounded-2xl bg-white/95 dark:bg-[#121730]/95 backdrop-blur-xl border border-slate-200/80 dark:border-white/10 shadow-2xl"
            >
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${color}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
