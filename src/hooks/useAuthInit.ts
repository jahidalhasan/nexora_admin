import { useEffect } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { fetchProfile } from '@/services/authService';
import { listUserWorkspaces } from '@/services/workspaceService';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function useAuthInit() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const setProfile = useAuthStore((s) => s.setProfile);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const resetAuth = useAuthStore((s) => s.reset);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  const clearWorkspace = useWorkspaceStore((s) => s.clearWorkspace);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setInitialized(true);
      return;
    }

    let mounted = true;

    const hydrateUser = async (userId: string) => {
      try {
        const [profile, workspaces] = await Promise.all([
          fetchProfile(userId),
          listUserWorkspaces(userId),
        ]);
        if (!mounted) return;
        setProfile(profile);

        if (workspaces.length > 0) {
          const matched =
            workspaces.find((w) => w.workspace.id === activeWorkspaceId) ?? workspaces[0];
          setActiveWorkspace(matched.workspace, matched.role);
        } else {
          clearWorkspace();
        }
      } catch {
        // Ignore hydration errors if user is signing out
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const session = data.session;
      setAuth(session?.user ?? null, session ?? null);
      if (session?.user) {
        hydrateUser(session.user.id).finally(() => {
          if (mounted) setInitialized(true);
        });
      } else {
        setInitialized(true);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setAuth(session?.user ?? null, session ?? null);
      if (session?.user) {
        hydrateUser(session.user.id);
      } else {
        resetAuth();
        clearWorkspace();
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
