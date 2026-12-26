import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useAppStore } from '../../store/useAppStore';

export const PinLockOverlay: React.FC = () => {
  const isLocked = useAppStore((s) => s.isLocked);
  const security = useAppStore((s) => s.security);
  const setLocked = useAppStore((s) => s.setLocked);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!isLocked || !security.pinEnabled) return null;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === security.pinCode) {
      setPin('');
      setError('');
      setLocked(false);
    } else {
      setError(`Incorrect PIN. (Hint: ${security.pinCode})`);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-slate-950/90 backdrop-blur-2xl flex items-center justify-center p-6">
      <Card className="w-full max-w-sm p-7 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent)] mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <div>
          <h2 className="font-display font-bold text-xl text-white">Meetup by TLA is locked</h2>
          <p className="text-xs text-slate-400 mt-1">Enter your local PIN to reveal messages.</p>
        </div>
        <form onSubmit={handleUnlock} className="space-y-4">
          <Input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter PIN"
            error={error || undefined}
            className="text-center font-mono tracking-[0.4em]"
          />
          <Button type="submit" className="w-full">
            Unlock
          </Button>
        </form>
      </Card>
    </div>
  );
};
