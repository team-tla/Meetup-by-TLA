import React, { useState } from 'react';
import { getInitials } from '../../utils/format';

export interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  ring?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-8 h-8 text-xs',
  sm: 'w-10 h-10 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 'md',
  online = false,
  ring = false,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} rounded-full overflow-hidden flex items-center justify-center font-display font-semibold text-white select-none ${
          ring
            ? 'p-[2.5px] bg-gradient-to-tr from-[var(--accent)] via-purple-400 to-sky-400 shadow-lg shadow-[var(--accent-glow)]'
            : ''
        }`}
      >
        <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-indigo-900 to-slate-800 flex items-center justify-center">
          {src && !failed ? (
            <img
              src={src}
              alt={name}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{getInitials(name)}</span>
          )}
        </div>
      </div>
      {online && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0c1022]"
        />
      )}
    </div>
  );
};
