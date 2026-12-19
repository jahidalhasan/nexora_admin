import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import { Skeleton } from '@/components/ui/Skeleton';

export function ProtectedRoute() {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const initialized = useAuthStore((s) => s.initialized);
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const location = useLocation();

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-canvas p-6">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  // Enforce strict authentication whenever Supabase is configured
  if (isSupabaseConfigured && !user) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  if (
    isSupabaseConfigured &&
    user &&
    profile &&
    (!profile.onboarding_completed || !activeWorkspace) &&
    location.pathname !== '/onboarding'
  ) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}
