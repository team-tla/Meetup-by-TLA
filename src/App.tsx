import { useEffect, useState } from 'react';
import {
  MessageSquare,
  CircleDashed,
  Phone,
  Settings,
  ShieldCheck,
  Shield,
  Megaphone,
  X,
} from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import { useAppStore } from './store/useAppStore';
import { getAccentTheme } from './design/tokens';
import { SplashOnboarding } from './components/screens/SplashOnboarding';
import { AuthScreen } from './components/screens/AuthScreen';
import { PendingApprovalScreen } from './components/screens/PendingApprovalScreen';
import { ProfileSetup } from './components/screens/ProfileSetup';
import { ChatListPane } from './components/screens/ChatListPane';
import { ChatViewPane } from './components/screens/ChatViewPane';
import { ContactProfileDrawer } from './components/screens/ContactProfileDrawer';
import { MediaViewerModal } from './components/screens/MediaViewerModal';
import { CallScreen } from './components/screens/CallScreen';
import { StatusPane } from './components/screens/StatusPane';
import { CallsPane } from './components/screens/CallsPane';
import { SettingsScreen } from './components/screens/SettingsScreen';
import { SecurityCenterScreen } from './components/screens/SecurityCenterScreen';
import { AdminConsoleScreen } from './components/screens/AdminConsoleScreen';
import { PinLockOverlay } from './components/screens/PinLockOverlay';
import { ToastContainer } from './components/ui/Toast';
import { OfflineIndicator } from './components/ui/PWAInstall';
import { Avatar } from './components/ui/Avatar';
import { BrandMark } from './components/ui/BrandLogo';
import { staticBackend } from './services/staticBackend';
import type { MainTab } from './types';

const NAV_ITEMS: Array<{ id: MainTab; label: string; icon: typeof MessageSquare }> = [
  { id: 'chats', label: 'Chats', icon: MessageSquare },
  { id: 'status', label: 'Status', icon: CircleDashed },
  { id: 'calls', label: 'Calls', icon: Phone },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'admin', label: 'Admin', icon: Shield },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const screen = useAppStore((s) => s.screen);
  const activeTab = useAppStore((s) => s.activeTab);
  const mobileView = useAppStore((s) => s.mobileView);
  const themeMode = useAppStore((s) => s.themeMode);
  const accentTheme = useAppStore((s) => s.accentTheme);
  const currentUser = useAppStore((s) => s.currentUser);
  const security = useAppStore((s) => s.security);
  const appBlurred = useAppStore((s) => s.appBlurred);
  const platformSettings = useAppStore((s) => s.platformSettings);

  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setAppBlurred = useAppStore((s) => s.setAppBlurred);
  const setLocked = useAppStore((s) => s.setLocked);
  const setPlatformSettings = useAppStore((s) => s.setPlatformSettings);

  const [dismissedBanner, setDismissedBanner] = useState<string>('');

  // Load and subscribe to static platform settings (works 100% on GitHub Pages)
  useEffect(() => {
    setPlatformSettings(staticBackend.getSettings());
    return staticBackend.subscribe((event) => {
      if (event.type === 'platform:settings') {
        setPlatformSettings(event.settings);
      }
    });
  }, [setPlatformSettings]);

  // Sync Tailwind dark class and 12 accent CSS custom properties
  useEffect(() => {
    const root = document.documentElement;
    const applyDark = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
      root.classList.toggle('light-surface', !isDark);
    };

    if (themeMode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      applyDark(mq.matches);
      const handler = (e: MediaQueryListEvent) => applyDark(e.matches);
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
    applyDark(themeMode === 'dark');
    return undefined;
  }, [themeMode]);

  useEffect(() => {
    const theme = getAccentTheme(accentTheme);
    const root = document.documentElement;
    root.style.setProperty('--accent', theme.primary);
    root.style.setProperty('--accent-secondary', theme.secondary);
    root.style.setProperty('--accent-glow', theme.glow);
    root.style.setProperty(
      '--accent-soft',
      themeMode === 'light' ? theme.softLight : theme.softDark
    );
    root.style.setProperty('--accent-bubble', theme.bubbleGradient);
  }, [accentTheme, themeMode]);

  // Privacy Shield: blur app when tab loses focus or switches away
  useEffect(() => {
    const onBlur = () => {
      if (security.privacyShield) setAppBlurred(true);
      if (security.pinEnabled && screen === 'main') setLocked(true);
    };
    const onFocus = () => setAppBlurred(false);
    const onVis = () => {
      if (document.hidden) onBlur();
      else onFocus();
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [security.privacyShield, security.pinEnabled, screen, setAppBlurred, setLocked]);

  const showMobileBottomNav = !(activeTab === 'chats' && mobileView === 'chat');
  const isAdminUser = currentUser?.accountRole === 'admin';
  const visibleNavItems = isAdminUser
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id !== 'admin');

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="pageContent"
        className={appBlurred ? 'blur-2xl transition-all duration-150 h-full' : 'transition-all duration-150 h-full'}
      >
        {screen === 'onboarding' && <SplashOnboarding />}
        {screen === 'auth' && <AuthScreen />}
        {screen === 'pending-approval' && <PendingApprovalScreen />}
        {screen === 'profile-setup' && <ProfileSetup />}

        {screen === 'main' && (
          <div className="h-screen w-full tla-backdrop tla-grain flex overflow-hidden">
            {/* Desktop Left Navigation Rail */}
            <aside
              aria-label="Primary navigation"
              className="hidden lg:flex flex-col items-center justify-between w-[74px] py-5 border-r border-slate-200/70 dark:border-white/[0.07] bg-white/75 dark:bg-[#070f0b]/85 backdrop-blur-xl shrink-0"
            >
              <button
                type="button"
                aria-label="Meetup by TLA"
                onClick={() => setActiveTab('chats')}
                className="w-11 h-11 rounded-2xl bg-[#0d1812] border border-emerald-500/25 shadow-sm hover:border-emerald-400/50 flex items-center justify-center cursor-pointer transition-colors"
              >
                <BrandMark size={28} />
              </button>

              <nav className="flex flex-col items-center gap-2">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={item.label}
                      title={item.label}
                      onClick={() => setActiveTab(item.id)}
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] shadow-inner'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                aria-label="Account settings"
                onClick={() => setActiveTab('settings')}
                className="cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Avatar
                  src={currentUser?.avatarUrl}
                  name={currentUser?.name || 'You'}
                  size="sm"
                  online
                />
              </button>
            </aside>

            {/* Primary Content Area */}
            <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
              {platformSettings.announcementBanner &&
                platformSettings.announcementBanner !== dismissedBanner && (
                  <div className="shrink-0 px-4 py-2 bg-emerald-900/90 dark:bg-[#0e2217] border-b border-emerald-600/30 text-emerald-50 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Megaphone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span className="truncate font-medium">
                        {platformSettings.announcementBanner}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Dismiss announcement"
                      onClick={() => setDismissedBanner(platformSettings.announcementBanner)}
                      className="p-1 rounded-lg hover:bg-white/10 text-emerald-200 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

              <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
                {activeTab === 'chats' && (
                  <>
                    <section
                      aria-label="Conversations"
                      className={`w-full lg:w-[350px] xl:w-[376px] border-r border-slate-200/70 dark:border-white/[0.07] bg-white/55 dark:bg-[#0b1510]/70 backdrop-blur-xl shrink-0 h-full ${
                        mobileView === 'chat' ? 'hidden lg:flex lg:flex-col' : 'flex flex-col'
                      }`}
                    >
                      <ChatListPane />
                    </section>

                    <section
                      aria-label="Active conversation"
                      className={`flex-1 min-w-0 h-full ${
                        mobileView === 'list' ? 'hidden lg:flex lg:flex-col' : 'flex flex-col'
                      }`}
                    >
                      <ChatViewPane />
                    </section>

                    <ContactProfileDrawer />
                  </>
                )}

                {activeTab === 'status' && <StatusPane />}
                {activeTab === 'calls' && <CallsPane />}
                {activeTab === 'security' && <SecurityCenterScreen />}
                {activeTab === 'admin' && <AdminConsoleScreen />}
                {activeTab === 'settings' && <SettingsScreen />}
              </div>
            </main>

            {/* Mobile Bottom Navigation Bar */}
            {showMobileBottomNav && (
              <nav
                aria-label="Mobile navigation"
                className={`lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 px-1.5 grid ${
                  isAdminUser ? 'grid-cols-6' : 'grid-cols-5'
                } items-center bg-white/92 dark:bg-[#0a130e]/92 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/[0.08]`}
              >
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                        active
                          ? 'text-[var(--accent)]'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-[10px] font-medium whitespace-nowrap">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        )}

        {/* Global Overlays */}
        <CallScreen />
        <MediaViewerModal />
        <PinLockOverlay />
        <OfflineIndicator />
        <ToastContainer />
      </div>
    </MotionConfig>
  );
}
