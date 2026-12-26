export type AccentThemeId =
  | 'indigo'
  | 'violet'
  | 'magenta'
  | 'cyan'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'teal'
  | 'coral'
  | 'cobalt'
  | 'gold';

export interface AccentTheme {
  id: AccentThemeId;
  name: string;
  primary: string;
  secondary: string;
  glow: string;
  softDark: string;
  softLight: string;
  bubbleGradient: string;
}

export const ACCENT_THEMES: AccentTheme[] = [
  {
    id: 'indigo',
    name: 'Deep Indigo',
    primary: '#6366f1',
    secondary: '#8b5cf6',
    glow: 'rgba(99, 102, 241, 0.32)',
    softDark: 'rgba(99, 102, 241, 0.16)',
    softLight: 'rgba(99, 102, 241, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #4f46e5 0%, #6d28d9 100%)',
  },
  {
    id: 'violet',
    name: 'Royal Violet',
    primary: '#8b5cf6',
    secondary: '#a855f7',
    glow: 'rgba(139, 92, 246, 0.32)',
    softDark: 'rgba(139, 92, 246, 0.16)',
    softLight: 'rgba(139, 92, 246, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #7c3aed 0%, #9333ea 100%)',
  },
  {
    id: 'magenta',
    name: 'Prism Magenta',
    primary: '#d946ef',
    secondary: '#ec4899',
    glow: 'rgba(217, 70, 239, 0.30)',
    softDark: 'rgba(217, 70, 239, 0.16)',
    softLight: 'rgba(217, 70, 239, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #c026d3 0%, #db2777 100%)',
  },
  {
    id: 'cyan',
    name: 'Glacier Cyan',
    primary: '#06b6d4',
    secondary: '#3b82f6',
    glow: 'rgba(6, 182, 212, 0.30)',
    softDark: 'rgba(6, 182, 212, 0.16)',
    softLight: 'rgba(6, 182, 212, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #0891b2 0%, #2563eb 100%)',
  },
  {
    id: 'emerald',
    name: 'Vault Emerald',
    primary: '#10b981',
    secondary: '#14b8a6',
    glow: 'rgba(16, 185, 129, 0.30)',
    softDark: 'rgba(16, 185, 129, 0.16)',
    softLight: 'rgba(16, 185, 129, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
  },
  {
    id: 'amber',
    name: 'Warm Amber',
    primary: '#f59e0b',
    secondary: '#ea580c',
    glow: 'rgba(245, 158, 11, 0.28)',
    softDark: 'rgba(245, 158, 11, 0.16)',
    softLight: 'rgba(245, 158, 11, 0.11)',
    bubbleGradient: 'linear-gradient(135deg, #d97706 0%, #c2410c 100%)',
  },
  {
    id: 'rose',
    name: 'Crimson Rose',
    primary: '#f43f5e',
    secondary: '#e11d48',
    glow: 'rgba(244, 63, 94, 0.30)',
    softDark: 'rgba(244, 63, 94, 0.16)',
    softLight: 'rgba(244, 63, 94, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
  },
  {
    id: 'sky',
    name: 'Nordic Sky',
    primary: '#0ea5e9',
    secondary: '#6366f1',
    glow: 'rgba(14, 165, 233, 0.30)',
    softDark: 'rgba(14, 165, 233, 0.16)',
    softLight: 'rgba(14, 165, 233, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
  },
  {
    id: 'teal',
    name: 'Harbor Teal',
    primary: '#14b8a6',
    secondary: '#06b6d4',
    glow: 'rgba(20, 184, 166, 0.30)',
    softDark: 'rgba(20, 184, 166, 0.16)',
    softLight: 'rgba(20, 184, 166, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #0d9488 0%, #0891b2 100%)',
  },
  {
    id: 'coral',
    name: 'Sunset Coral',
    primary: '#fb7185',
    secondary: '#f97316',
    glow: 'rgba(251, 113, 133, 0.28)',
    softDark: 'rgba(251, 113, 133, 0.16)',
    softLight: 'rgba(251, 113, 133, 0.11)',
    bubbleGradient: 'linear-gradient(135deg, #e11d48 0%, #ea580c 100%)',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Pulse',
    primary: '#3b82f6',
    secondary: '#6366f1',
    glow: 'rgba(59, 130, 246, 0.32)',
    softDark: 'rgba(59, 130, 246, 0.16)',
    softLight: 'rgba(59, 130, 246, 0.10)',
    bubbleGradient: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)',
  },
  {
    id: 'gold',
    name: 'Brushed Gold',
    primary: '#eab308',
    secondary: '#b45309',
    glow: 'rgba(234, 179, 8, 0.26)',
    softDark: 'rgba(234, 179, 8, 0.15)',
    softLight: 'rgba(234, 179, 8, 0.11)',
    bubbleGradient: 'linear-gradient(135deg, #ca8a04 0%, #92400e 100%)',
  },
];

export const TOKENS = {
  radii: {
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    full: '9999px',
  },
  spacing: {
    unit: 4,
    touchMin: 44,
    sidebarDesktop: 360,
    railDesktop: 72,
  },
  motion: {
    easeOut: [0.16, 1, 0.3, 1] as const,
    springSnappy: { type: 'spring' as const, stiffness: 420, damping: 30, mass: 0.8 },
    springGentle: { type: 'spring' as const, stiffness: 260, damping: 24, mass: 0.9 },
    springOvershoot: { type: 'spring' as const, stiffness: 360, damping: 20, mass: 0.75 },
    microDuration: 0.18,
  },
  elevation: {
    layer0: '0 1px 2px rgba(0, 0, 0, 0.25)',
    layer1: '0 14px 40px -12px rgba(4, 6, 18, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
    layer2: '0 24px 60px -16px rgba(4, 6, 18, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
  },
  typography: {
    display: '"Plus Jakarta Sans", system-ui, sans-serif',
    body: '"DM Sans", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
  },
} as const;

export function getAccentTheme(id: AccentThemeId): AccentTheme {
  return ACCENT_THEMES.find((t) => t.id === id) || ACCENT_THEMES[0];
}
