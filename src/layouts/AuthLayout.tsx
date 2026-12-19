import { Outlet } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { NexoraLogo } from '@/components/layout/NexoraLogo';
import { SupabaseSetupBanner } from '@/components/common/SupabaseSetupBanner';
import { useThemeStore } from '@/stores/themeStore';

export function AuthLayout() {
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);

  return (
    <div className="flex min-h-screen flex-col bg-bg-canvas">
      <SupabaseSetupBanner />
      <div className="flex items-center justify-between px-6 py-4">
        <NexoraLogo />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-bg-surface text-text-secondary hover:bg-bg-muted cursor-pointer"
        >
          {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-xl sm:p-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
