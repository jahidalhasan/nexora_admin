import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Workspace, WorkspaceRole } from '@/types/database';

interface WorkspaceState {
  activeWorkspaceId: string | null;
  activeWorkspace: Workspace | null;
  activeRole: WorkspaceRole | null;
  setActiveWorkspace: (workspace: Workspace | null, role?: WorkspaceRole | null) => void;
  setActiveWorkspaceId: (id: string | null) => void;
  clearWorkspace: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      activeWorkspaceId: null,
      activeWorkspace: null,
      activeRole: null,
      setActiveWorkspace: (workspace, role = null) =>
        set({
          activeWorkspace: workspace,
          activeWorkspaceId: workspace?.id ?? null,
          activeRole: role,
        }),
      setActiveWorkspaceId: (id) => set({ activeWorkspaceId: id }),
      clearWorkspace: () =>
        set({ activeWorkspaceId: null, activeWorkspace: null, activeRole: null }),
    }),
    {
      name: 'nexora-workspace',
      partialize: (state) => ({ activeWorkspaceId: state.activeWorkspaceId }),
    },
  ),
);
