import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  trailingSlot?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  leadingIcon,
  trailingSlot,
  className = '',
  id,
  ...props
}) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-slate-600 dark:text-slate-300">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leadingIcon && (
          <span className="pointer-events-none absolute left-3.5 text-slate-400 dark:text-slate-500">
            {leadingIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full min-h-[44px] rounded-2xl bg-slate-100/90 dark:bg-[#0d1124]/80 border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-all focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] ${
            leadingIcon ? 'pl-10' : 'pl-4'
          } ${trailingSlot ? 'pr-12' : 'pr-4'} ${className}`}
          {...props}
        />
        {trailingSlot && <div className="absolute right-2 flex items-center">{trailingSlot}</div>}
      </div>
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </div>
  );
};
