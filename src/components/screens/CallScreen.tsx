import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Phone,
  MonitorUp,
  SwitchCamera,
  Pause,
  Circle,
  Wifi,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { useAppStore } from '../../store/useAppStore';
import { formatDuration } from '../../utils/format';
import { CALL_PROFILES, CallMediaSession, type CallQualityProfile } from '../../services/webrtc';
import { ASSETS } from '../../data/seed';

export const CallScreen: React.FC = () => {
  const activeCall = useAppStore((s) => s.activeCall);
  const users = useAppStore((s) => s.users);
  const currentUser = useAppStore((s) => s.currentUser);
  const updateActiveCall = useAppStore((s) => s.updateActiveCall);
  const acceptIncomingCall = useAppStore((s) => s.acceptIncomingCall);
  const endCall = useAppStore((s) => s.endCall);
  const pushToast = useAppStore((s) => s.pushToast);

  const [elapsed, setElapsed] = useState(0);
  const [flipCount, setFlipCount] = useState(0);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<CallMediaSession | null>(null);

  useEffect(() => {
    if (!activeCall) {
      setElapsed(0);
      return;
    }
    const timer = window.setInterval(() => {
      if (activeCall.startedAt && !activeCall.onHold) {
        setElapsed(Math.floor((Date.now() - activeCall.startedAt) / 1000));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') return;
    const session = new CallMediaSession();
    sessionRef.current = session;
    const profile: CallQualityProfile = activeCall.qualityProfile || 'gulf-smooth';
    session.acquireMedia(activeCall.kind, activeCall.facingMode, profile).then((stream) => {
      if (stream && localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    });
    return () => {
      session.dispose();
      sessionRef.current = null;
    };
  }, [activeCall?.callId, activeCall?.status]);

  if (!activeCall) return null;

  const primaryRemote = users[activeCall.remoteUserIds[0]] || {
    id: 'remote',
    name: activeCall.callerName || 'David Okafor',
    avatarUrl: ASSETS.david,
  };

  const toggleMute = () => {
    const next = !activeCall.muted;
    sessionRef.current?.setMuted(next);
    updateActiveCall({ muted: next });
  };

  const toggleCamera = () => {
    const next = !activeCall.cameraOff;
    sessionRef.current?.setCameraOff(next);
    updateActiveCall({ cameraOff: next });
  };

  const toggleScreenShare = async () => {
    if (!activeCall.screenSharing) {
      await sessionRef.current?.startScreenShare();
      updateActiveCall({ screenSharing: true });
      pushToast({ title: 'Screen sharing started', tone: 'info' });
    } else {
      updateActiveCall({ screenSharing: false });
    }
  };

  const toggleRecording = () => {
    if (!activeCall.recording) {
      sessionRef.current?.startLocalRecording();
      updateActiveCall({ recording: true });
      pushToast({
        title: 'Local encrypted recording started',
        description: 'Saved strictly on this device.',
        tone: 'warning',
      });
    } else {
      sessionRef.current?.stopLocalRecording();
      updateActiveCall({ recording: false });
      pushToast({ title: 'Recording saved locally', tone: 'success' });
    }
  };

  const handleFlip = () => {
    setFlipCount((c) => c + 1);
    updateActiveCall({ facingMode: activeCall.facingMode === 'user' ? 'environment' : 'user' });
  };

  const cycleVirtualBg = () => {
    const order: Array<'none' | 'blur' | 'indigo'> = ['none', 'blur', 'indigo'];
    const next = order[(order.indexOf(activeCall.virtualBg) + 1) % order.length];
    updateActiveCall({ virtualBg: next });
  };

  const isGroup = activeCall.kind === 'group' || activeCall.remoteUserIds.length > 1;
  const groupTiles = [
    currentUser || { id: 'me', name: 'You', avatarUrl: ASSETS.maya },
    ...activeCall.remoteUserIds.map((id) => users[id] || primaryRemote),
  ];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[65] bg-[#070813] text-white flex flex-col overflow-hidden"
      >
        {/* Blurred atmospheric backdrop */}
        <img
          src={primaryRemote.avatarUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-22 blur-3xl scale-110 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070813]/75 via-[#070813]/45 to-[#070813]/92 pointer-events-none" />

        {/* Call header */}
        <header className="relative z-10 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-200 min-w-0">
            <Lock className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span className="truncate">
              Encrypted · {activeCall.status === 'incoming' ? 'Incoming call' : activeCall.onHold ? 'On hold' : formatDuration(elapsed)}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-slate-300 shrink-0">
            <button
              type="button"
              onClick={() => {
                const order: CallQualityProfile[] = ['gulf-smooth', 'saver', 'hd'];
                const cur = activeCall.qualityProfile || 'gulf-smooth';
                const next = order[(order.indexOf(cur) + 1) % order.length];
                const cfg = CALL_PROFILES[next];
                sessionRef.current?.applyQualityProfile(next).catch(() => {});
                updateActiveCall({
                  qualityProfile: next,
                  lowBandwidth: next === 'saver',
                  bitrateKbps: activeCall.kind === 'voice' ? cfg.maxAudioKbps : cfg.maxVideoKbps,
                });
                pushToast({
                  title: `Call mode: ${cfg.label}`,
                  description: cfg.description,
                  tone: 'info',
                });
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-sans font-medium text-white flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span>{CALL_PROFILES[activeCall.qualityProfile || 'gulf-smooth'].label}</span>
            </button>
            {activeCall.recording && (
              <span className="inline-flex items-center gap-1 text-rose-400">
                <Circle className="w-2.5 h-2.5 fill-rose-400" />
                REC
              </span>
            )}
          </div>
        </header>

        {/* Main stage */}
        <main className="relative z-10 flex-1 flex items-center justify-center p-6">
          {activeCall.status === 'incoming' ? (
            <div className="flex flex-col items-center text-center space-y-6">
              <div className="relative flex items-center justify-center">
                {[0, 1, 2].map((ring) => (
                  <motion.span
                    key={ring}
                    animate={{ scale: [1, 1.8], opacity: [0.55, 0] }}
                    transition={{ duration: 2.1, repeat: Infinity, delay: ring * 0.65 }}
                    className="absolute w-36 h-36 rounded-full border border-[var(--accent)]/60"
                  />
                ))}
                <Avatar src={primaryRemote.avatarUrl} name={primaryRemote.name} size="xl" ring />
              </div>
              <div>
                <h2 className="font-display font-bold text-3xl">{primaryRemote.name}</h2>
                <p className="text-sm text-slate-300 mt-1">
                  Incoming encrypted {activeCall.kind} call
                </p>
              </div>
              <div className="flex items-center gap-6 pt-4">
                <button
                  type="button"
                  aria-label="Decline call"
                  onClick={endCall}
                  className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow-xl cursor-pointer"
                >
                  <PhoneOff className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  aria-label="Accept call"
                  onClick={acceptIncomingCall}
                  className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center shadow-xl cursor-pointer"
                >
                  <Phone className="w-6 h-6" />
                </button>
              </div>
            </div>
          ) : isGroup ? (
            <div className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {groupTiles.map((p, idx) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.06 }}
                  className={`relative aspect-[4/5] rounded-3xl overflow-hidden bg-white/[0.06] border ${
                    idx === 1
                      ? 'border-[var(--accent)] shadow-[0_0_32px_var(--accent-glow)]'
                      : 'border-white/10'
                  } flex items-center justify-center`}
                >
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 flex items-center justify-between">
                    <span className="text-sm font-medium">{idx === 0 ? 'You' : p.name}</span>
                    {idx === 1 && <span className="text-[11px] text-[var(--accent)]">Speaking</span>}
                  </div>
                </motion.div>
              ))}
            </div>
          ) : activeCall.kind === 'video' && !activeCall.cameraOff ? (
            <div className="relative w-full max-w-5xl h-full max-h-[70vh] rounded-3xl overflow-hidden border border-white/10 shadow-2xl">
              <img
                src={primaryRemote.avatarUrl}
                alt={primaryRemote.name}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover transition-all duration-300 ${
                  activeCall.virtualBg === 'blur'
                    ? 'blur-[1px] brightness-95'
                    : activeCall.virtualBg === 'indigo'
                    ? 'hue-rotate-15 saturate-125'
                    : ''
                }`}
              />
              <div className="absolute bottom-5 left-5 bg-black/50 backdrop-blur-md px-4 py-2 rounded-2xl">
                <p className="text-sm font-semibold">{primaryRemote.name}</p>
                <p className="text-xs text-slate-300">
                  {activeCall.screenSharing ? 'Screen sharing active' : 'VP9 · Adaptive bitrate'}
                </p>
              </div>
              {/* 3D Tilt PiP window */}
              <motion.div
                animate={{ rotateY: flipCount * 180 }}
                transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                className="absolute bottom-5 right-5 w-32 sm:w-44 aspect-[3/4] rounded-2xl overflow-hidden border border-white/25 shadow-2xl bg-[#101428]"
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                {currentUser && (
                  <img
                    src={currentUser.avatarUrl}
                    alt="You"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover absolute inset-0 -z-10"
                  />
                )}
              </motion.div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center space-y-6">
              <div className="relative flex items-center justify-center">
                {[0, 1, 2].map((ring) => (
                  <motion.span
                    key={ring}
                    animate={{ scale: [1, 1.9], opacity: [0.45, 0] }}
                    transition={{ duration: 2.4, repeat: Infinity, delay: ring * 0.75 }}
                    className="absolute w-40 h-40 rounded-full border border-[var(--accent)]/55"
                  />
                ))}
                <Avatar src={primaryRemote.avatarUrl} name={primaryRemote.name} size="xl" ring />
              </div>
              <div>
                <h2 className="font-display font-bold text-3xl">{primaryRemote.name}</h2>
                <p className="text-sm text-slate-300 mt-1">
                  {activeCall.onHold ? 'Call on hold' : 'Opus HD Audio · SRTP encrypted'}
                </p>
              </div>
            </div>
          )}
        </main>

        {/* Bottom 3D glass controls bar */}
        {activeCall.status !== 'incoming' && (
          <footer className="relative z-10 px-4 pb-8 pt-2 flex justify-center">
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 px-4 py-3 rounded-3xl bg-white/[0.08] backdrop-blur-2xl border border-white/12 shadow-2xl">
              <ControlButton
                active={activeCall.muted}
                label={activeCall.muted ? 'Unmute' : 'Mute'}
                onClick={toggleMute}
                icon={activeCall.muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              />
              <ControlButton
                active={activeCall.cameraOff}
                label={activeCall.cameraOff ? 'Camera on' : 'Camera off'}
                onClick={toggleCamera}
                icon={activeCall.cameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              />
              <ControlButton
                active={activeCall.screenSharing}
                label="Share"
                onClick={toggleScreenShare}
                icon={<MonitorUp className="w-5 h-5" />}
              />
              <ControlButton
                active={false}
                label="Flip"
                onClick={handleFlip}
                icon={<SwitchCamera className="w-5 h-5" />}
              />
              <ControlButton
                active={activeCall.virtualBg !== 'none'}
                label="Effects"
                onClick={cycleVirtualBg}
                icon={<Sparkles className="w-5 h-5" />}
              />
              <ControlButton
                active={activeCall.onHold}
                label="Hold"
                onClick={() => updateActiveCall({ onHold: !activeCall.onHold })}
                icon={<Pause className="w-5 h-5" />}
              />
              <ControlButton
                active={activeCall.recording}
                label="Record"
                danger={activeCall.recording}
                onClick={toggleRecording}
                icon={<Circle className="w-5 h-5" />}
              />
              <button
                type="button"
                aria-label="End call"
                onClick={endCall}
                className="min-h-[52px] min-w-[52px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-600/30 cursor-pointer transition-transform active:scale-95"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </footer>
        )}
      </motion.div>
    </AnimatePresence>
  );
};

const ControlButton: React.FC<{
  active: boolean;
  danger?: boolean;
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}> = ({ active, danger, label, onClick, icon }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    className={`min-h-[52px] min-w-[52px] rounded-2xl flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
      danger
        ? 'bg-rose-500/25 text-rose-300 border border-rose-400/40'
        : active
        ? 'bg-white text-slate-900'
        : 'bg-white/[0.08] text-white hover:bg-white/[0.16]'
    }`}
  >
    {icon}
  </button>
);
