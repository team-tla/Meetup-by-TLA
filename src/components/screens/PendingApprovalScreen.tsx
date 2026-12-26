import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, RefreshCw, Shield, XCircle, Ban, ArrowLeft } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { BrandLogo } from '../ui/BrandLogo';
import { useAppStore } from '../../store/useAppStore';
import { socketManager } from '../../services/socket';

export const PendingApprovalScreen: React.FC = () => {
  const pendingUser = useAppStore((s) => s.pendingUser);
  const setPendingUser = useAppStore((s) => s.setPendingUser);
  const completeAuth = useAppStore((s) => s.completeAuth);
  const signInAdmin = useAppStore((s) => s.signInAdmin);
  const setScreen = useAppStore((s) => s.setScreen);
  const pushToast = useAppStore((s) => s.pushToast);

  const [checking, setChecking] = useState(false);

  const checkStatus = async (silent = false) => {
    if (!pendingUser) return;
    if (!silent) setChecking(true);
    try {
      const res = await fetch(`/api/auth/status/${pendingUser.id}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.status === 'approved' && data.token) {
        await completeAuth(
          {
            ...pendingUser,
            ...data.user,
            approvalStatus: 'approved',
          },
          data.token,
          false
        );
        pushToast({
          title: 'Approved! Welcome to Meetup by TLA',
          description: 'Your end-to-end encryption keys are now active.',
          tone: 'success',
        });
      } else if (data.status !== pendingUser.approvalStatus) {
        setPendingUser({ ...pendingUser, approvalStatus: data.status });
      }
    } finally {
      if (!silent) setChecking(false);
    }
  };

  // Real-time Socket.IO listener + gentle status poll
  useEffect(() => {
    if (!pendingUser) return;
    const socket = socketManager.connect(undefined, pendingUser.id, pendingUser.name);
    const onRegUpdate = async (payload: {
      userId: string;
      status: string;
      user: typeof pendingUser;
      token?: string;
    }) => {
      if (payload.userId !== pendingUser.id) return;
      if (payload.status === 'approved' && payload.token) {
        await completeAuth({ ...pendingUser, ...payload.user, approvalStatus: 'approved' }, payload.token, false);
        pushToast({ title: 'Approved by Admin!', tone: 'success' });
      } else {
        setPendingUser({ ...pendingUser, approvalStatus: payload.status as typeof pendingUser.approvalStatus });
      }
    };
    socket.on('registration:updated', onRegUpdate);
    const interval = window.setInterval(() => checkStatus(true), 4000);
    return () => {
      socket.off('registration:updated', onRegUpdate);
      clearInterval(interval);
    };
  }, [pendingUser?.id, pendingUser?.approvalStatus]);

  if (!pendingUser) {
    return null;
  }

  const isRejected = pendingUser.approvalStatus === 'rejected';
  const isSuspended = pendingUser.approvalStatus === 'suspended';

  return (
    <div className="min-h-screen w-full tla-backdrop tla-grain flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <BrandLogo height={30} className="text-slate-900 dark:text-white" />
        </div>

        <Card tilt className="p-7 text-center space-y-5">
          <div className="flex justify-center">
            <motion.div
              animate={!isRejected && !isSuspended ? { scale: [1, 1.04, 1] } : {}}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              <Avatar src={pendingUser.avatarUrl} name={pendingUser.name} size="xl" ring />
            </motion.div>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
              {isRejected ? (
                <>
                  <XCircle className="w-4 h-4 text-rose-500" />
                  <span className="text-rose-500">Registration declined</span>
                </>
              ) : isSuspended ? (
                <>
                  <Ban className="w-4 h-4 text-rose-500" />
                  <span className="text-rose-500">Account suspended</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4" />
                  <span>Awaiting admin approval</span>
                </>
              )}
            </div>

            <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              {isRejected
                ? 'Request not approved'
                : isSuspended
                ? 'Access paused'
                : `You’re in the queue, ${pendingUser.name}`}
            </h1>

            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {isRejected
                ? 'Contact a Meetup by TLA administrator if you believe this was a mistake.'
                : isSuspended
                ? 'An administrator temporarily suspended this account.'
                : 'No OTP is required. Once a TLA administrator approves your profile, this screen unlocks automatically.'}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-100/90 dark:bg-white/[0.04] p-4 text-left text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
            <p>
              <span className="text-slate-400">Name:</span> <strong>{pendingUser.name}</strong>
            </p>
            <p>
              <span className="text-slate-400">Email:</span> {pendingUser.email}
            </p>
            <p>
              <span className="text-slate-400">Mobile:</span>{' '}
              <span className="font-mono">{pendingUser.phone}</span> ({pendingUser.country})
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            {!isRejected && !isSuspended && (
              <Button onClick={() => checkStatus(false)} disabled={checking} className="w-full">
                <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Checking status…' : 'Check approval status'}
              </Button>
            )}

            <Button variant="neu" onClick={() => signInAdmin()} className="w-full">
              <Shield className="w-4 h-4 text-rose-500" />
              Switch to Admin Console to approve
            </Button>

            <Button
              variant="ghost"
              onClick={() => {
                setPendingUser(null);
                setScreen('auth');
              }}
              className="w-full"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to registration
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
