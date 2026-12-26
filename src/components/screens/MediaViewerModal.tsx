import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, Lock } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatShortTime } from '../../utils/format';

export const MediaViewerModal: React.FC = () => {
  const mediaViewer = useAppStore((s) => s.mediaViewer);
  const setMediaViewer = useAppStore((s) => s.setMediaViewer);
  const [zoom, setZoom] = useState(1);

  if (!mediaViewer) return null;
  const { items, index } = mediaViewer;
  const current = items[index];
  if (!current) return null;

  const go = (delta: number) => {
    setZoom(1);
    setMediaViewer({ items, index: (index + delta + items.length) % items.length });
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] bg-slate-950/92 backdrop-blur-xl flex flex-col">
        <div className="h-16 px-6 flex items-center justify-between border-b border-white/10 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <Lock className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {current.attachment?.name || 'Encrypted media'}
              </p>
              <p className="text-xs text-slate-400 font-mono">
                {index + 1} / {items.length} · {formatShortTime(current.timestamp)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(1, z - 0.35))}
              className="p-2.5 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <ZoomOut className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(2.4, z + 0.35))}
              className="p-2.5 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <ZoomIn className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Close media viewer"
              onClick={() => {
                setZoom(1);
                setMediaViewer(null);
              }}
              className="p-2.5 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 relative flex items-center justify-center p-6 overflow-hidden">
          {items.length > 1 && (
            <button
              type="button"
              aria-label="Previous media"
              onClick={() => go(-1)}
              className="absolute left-6 z-10 p-3 rounded-2xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <motion.img
            key={current.id}
            src={current.attachment?.dataUrl}
            alt={current.attachment?.name || 'Shared media'}
            referrerPolicy="no-referrer"
            initial={{ opacity: 0, scale: 0.92, rotateY: 8 }}
            animate={{ opacity: 1, scale: zoom, rotateY: 0 }}
            transition={{ duration: 0.28 }}
            className="max-h-[76vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
          />
          {items.length > 1 && (
            <button
              type="button"
              aria-label="Next media"
              onClick={() => go(1)}
              className="absolute right-6 z-10 p-3 rounded-2xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
        </div>

        {current.text && (
          <div className="px-6 py-4 text-center text-sm text-slate-200 border-t border-white/10">
            {current.text}
          </div>
        )}
      </div>
    </AnimatePresence>
  );
};
