import React from 'react';
import { Phone, Video, Users, ArrowDownLeft, ArrowUpRight, PhoneMissed } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { useAppStore } from '../../store/useAppStore';
import { formatDuration, formatShortTime } from '../../utils/format';

export const CallsPane: React.FC = () => {
  const callHistory = useAppStore((s) => s.callHistory);
  const conversations = useAppStore((s) => s.conversations);
  const users = useAppStore((s) => s.users);
  const startCall = useAppStore((s) => s.startCall);

  return (
    <div className="h-full overflow-y-auto p-6 lg:p-10 max-w-4xl mx-auto w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            Calls
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Peer-to-peer SRTP voice, adaptive video, and encrypted group rooms.
          </p>
        </div>
        <Button onClick={() => startCall('conv-tla-arch', 'group')}>
          <Users className="w-4 h-4" />
          Start group call
        </Button>
      </div>

      <Card className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
        {callHistory.map((call) => {
          const conv = conversations.find((c) => c.id === call.conversationId);
          const primaryUser = users[call.participantIds[0]];
          const label = call.kind === 'group' ? conv?.title || 'Group Call' : primaryUser?.name || conv?.title || 'Call';
          const avatar = call.kind === 'group' ? conv?.avatarUrl : primaryUser?.avatarUrl;
          const DirectionIcon =
            call.direction === 'missed'
              ? PhoneMissed
              : call.direction === 'incoming'
              ? ArrowDownLeft
              : ArrowUpRight;

          return (
            <div
              key={call.id}
              className="flex items-center justify-between gap-4 p-4 sm:px-6 hover:bg-slate-100/60 dark:hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <Avatar src={avatar} name={label} size="md" />
                <div className="min-w-0">
                  <p
                    className={`font-display font-semibold text-sm truncate ${
                      call.direction === 'missed'
                        ? 'text-rose-500'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {label}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <DirectionIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="capitalize">{call.direction}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatShortTime(call.timestamp)}</span>
                    {call.durationSec > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{formatDuration(call.durationSec)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label={`Voice call ${label}`}
                  onClick={() => startCall(call.conversationId, call.kind === 'group' ? 'group' : 'voice')}
                  className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Video call ${label}`}
                  onClick={() => startCall(call.conversationId, call.kind === 'group' ? 'group' : 'video')}
                  className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
};
