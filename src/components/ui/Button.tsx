import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { TOKENS } from '../../design/tokens';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'neu' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  disabled,
  ...props
}) => {
  const variantClasses: Record<string, string> = {
    primary: 'tla-accent-btn text-white hover:brightness-110',
    neu: 'tla-neu bg-white/90 dark:bg-[#141933]/90 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-white/10 hover:bg-white dark:hover:bg-[#1a2142]',
    ghost: 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/8',
    danger: 'bg-rose-600 text-white shadow-lg shadow-rose-600/25 hover:bg-rose-500',
    outline: 'bg-transparent border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/5',
  };

  const sizeClasses: Record<string, string> = {
    sm: 'min-h-[38px] px-3.5 py-2 text-xs rounded-xl gap-1.5',
    md: 'min-h-[44px] px-5 py-2.5 text-sm rounded-2xl gap-2',
    lg: 'min-h-[50px] px-7 py-3 text-sm font-semibold rounded-2xl gap-2.5',
    icon: 'min-h-[44px] min-w-[44px] p-2.5 rounded-2xl justify-center',
  };

  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.96, y: 0 }}
      transition={{ duration: TOKENS.motion.microDuration, ease: TOKENS.motion.easeOut }}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent disabled:opacity-45 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
};
