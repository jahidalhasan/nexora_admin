import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { NAVIGATION_ITEMS } from '@/constants/navigation';
import { Avatar } from '@/components/ui/Avatar';
import { Dropdown } from '@/components/ui/Dropdown';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatDateTime } from '@/lib/utils';
import { signOut } from '@/services/authService';
import { listNotifications, markAllNotificationsRead } from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';
import { useUiStore } from '@/stores/uiStore';

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const setMobileMenuOpen = useUiStore((s) => s.setMobileMenuOpen);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const currentNav = NAVIGATION_ITEMS.find((n) =>
    n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to),
  );

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => listNotifications(user?.id ?? ''),
    enabled: Boolean(user?.id && isSupabaseConfigured),
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAllRead = async () => {
    if (!user?.id) return;
    await markAllNotificationsRead(user.id);
    queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
    toast.success('All notifications marked as read');
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/auth/login');
      toast.success('Signed out successfully');
    } catch {
      toast.error('Failed to sign out');
    }
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Guest User';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border-subtle bg-bg-surface/90 px-4 backdrop-blur-md sm:px-6 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex lg:hidden rounded-lg p-2 text-text-secondary hover:bg-bg-muted hover:text-text-primary cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs">
          <Link to="/" className="font-medium text-text-muted hover:text-text-primary">
            Nexora
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-text-muted" />
          <span className="font-semibold text-text-primary">
            {currentNav?.label ?? 'Workspace'}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        {/* Global Search trigger */}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-9 items-center gap-2 rounded-lg border border-border-subtle bg-bg-muted/50 px-3 text-xs text-text-muted hover:border-border-strong hover:text-text-primary transition-colors cursor-pointer"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search anything...</span>
          <kbd className="hidden md:inline rounded bg-bg-surface px-1.5 py-0.5 text-[10px] font-mono border border-border-subtle">
            Ctrl K
          </kbd>
        </button>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-bg-surface text-text-secondary hover:bg-bg-muted hover:text-text-primary transition-colors cursor-pointer"
        >
          {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Notification Bell Dropdown */}
        <Dropdown
          trigger={
            <button
              type="button"
              aria-label="Open notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-bg-surface text-text-secondary hover:bg-bg-muted hover:text-text-primary transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
          }
        >
          {(close) => (
            <div className="w-80 p-2">
              <div className="flex items-center justify-between border-b border-border-subtle pb-2 px-1">
                <span className="text-xs font-semibold text-text-primary">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-border-subtle">
                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-text-muted">No notifications yet</p>
                ) : (
                  notifications.slice(0, 6).map((item) => (
                    <div key={item.id} className="px-1.5 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-text-primary">{item.title}</span>
                        {!item.is_read && <span className="h-2 w-2 rounded-full bg-indigo-500" />}
                      </div>
                      <p className="mt-0.5 text-text-secondary line-clamp-2">{item.message}</p>
                      <p className="mt-1 text-[10px] text-text-muted">{formatDateTime(item.created_at)}</p>
                    </div>
                  ))
                )}
              </div>
              <Link
                to="/notifications"
                onClick={close}
                className="mt-1 block rounded-lg bg-bg-muted py-1.5 text-center text-xs font-medium text-text-primary hover:bg-indigo-500/10 hover:text-indigo-600"
              >
                View all notifications
              </Link>
            </div>
          )}
        </Dropdown>

        {/* User Profile Dropdown */}
        <Dropdown
          trigger={
            <button
              type="button"
              className="flex items-center gap-2 rounded-lg border border-border-subtle bg-bg-surface py-1 pl-1.5 pr-2.5 hover:bg-bg-muted transition-colors cursor-pointer"
            >
              <Avatar src={profile?.avatar_url} name={displayName} size="xs" />
              <span className="hidden md:inline max-w-28 truncate text-xs font-medium text-text-primary">
                {displayName}
              </span>
            </button>
          }
          items={[
            {
              label: 'Profile & Account',
              icon: <UserIcon className="h-3.5 w-3.5" />,
              onClick: () => navigate('/settings'),
            },
            {
              label: 'Workspace Settings',
              icon: <Settings className="h-3.5 w-3.5" />,
              onClick: () => navigate('/settings?tab=workspace'),
            },
            {
              label: 'Sign out',
              icon: <LogOut className="h-3.5 w-3.5" />,
              danger: true,
              onClick: handleSignOut,
            },
          ]}
        />
      </div>
    </header>
  );
}
