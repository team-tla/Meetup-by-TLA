import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, ArrowRight } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Avatar } from '../ui/Avatar';
import { useAppStore } from '../../store/useAppStore';
import { ASSETS } from '../../data/seed';

const AVATAR_CHOICES = [ASSETS.maya, ASSETS.david, ASSETS.sofia, ASSETS.kenji];

export const ProfileSetup: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const updateCurrentProfile = useAppStore((s) => s.updateCurrentProfile);
  const updateSecurity = useAppStore((s) => s.updateSecurity);
  const setScreen = useAppStore((s) => s.setScreen);
  const pushToast = useAppStore((s) => s.pushToast);

  const [name, setName] = useState(currentUser?.name || '');
  const [about, setAbout] = useState(currentUser?.about || 'Private by design. Connected by heart.');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || ASSETS.maya);
  const [pin, setPin] = useState('');

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName = name.trim() || 'TLA Member';
    updateCurrentProfile({ name: displayName, about: about.trim(), avatarUrl });
    if (pin.trim().length >= 4) {
      updateSecurity({ pinEnabled: true, pinCode: pin.trim().slice(0, 6) });
    }
    setScreen('main');
    pushToast({
      title: `Welcome, ${displayName}`,
      description: 'Your encrypted profile is ready.',
      tone: 'success',
    });
  };

  return (
    <div className="min-h-screen w-full tla-backdrop tla-grain flex items-center justify-center p-6">
      <Card tilt className="w-full max-w-lg p-7 sm:p-9">
        <form onSubmit={handleContinue} className="space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              Set up your profile
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Choose how contacts recognize you across chats and calls.
            </p>
          </div>

          {/* 3D Ring Avatar Picker */}
          <div className="flex flex-col items-center gap-4">
            <motion.div
              key={avatarUrl}
              initial={{ scale: 0.9, opacity: 0.8 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            >
              <Avatar src={avatarUrl} name={name || 'You'} size="xl" ring />
            </motion.div>
            <div className="flex items-center gap-3">
              {AVATAR_CHOICES.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setAvatarUrl(url)}
                  className={`rounded-full p-0.5 transition-transform cursor-pointer ${
                    avatarUrl === url
                      ? 'ring-2 ring-[var(--accent)] scale-110'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <Avatar src={url} name="Portrait option" size="sm" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <Input
              label="Display name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Maya Lin"
              required
            />
            <Input
              label="About"
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Private by design."
            />
            <Input
              label="Optional app PIN lock (4–6 digits)"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Leave blank to skip"
              leadingIcon={<Lock className="w-4 h-4" />}
            />
          </div>

          <Button type="submit" size="lg" className="w-full">
            Enter Meetup by TLA
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
};
