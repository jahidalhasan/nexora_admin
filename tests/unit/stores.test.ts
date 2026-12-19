import { beforeEach, describe, expect, it } from 'vitest';
import { useThemeStore } from '@/stores/themeStore';
import { useUiStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

describe('Zustand stores', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('toggles and persists theme state', () => {
    useThemeStore.getState().setTheme('dark');
    expect(useThemeStore.getState().resolvedTheme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    useThemeStore.getState().toggleTheme();
    expect(useThemeStore.getState().resolvedTheme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('manages active workspace state', () => {
    useWorkspaceStore.getState().setActiveWorkspace(
      {
        id: 'ws-1',
        name: 'Acme',
        slug: 'acme',
        description: null,
        logo_url: null,
        owner_id: 'u-1',
        settings: {},
        created_at: '',
        updated_at: '',
      },
      'owner',
    );
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe('ws-1');
    expect(useWorkspaceStore.getState().activeRole).toBe('owner');

    useWorkspaceStore.getState().clearWorkspace();
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBeNull();
  });

  it('toggles sidebar collapse state', () => {
    const initial = useUiStore.getState().sidebarCollapsed;
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarCollapsed).toBe(!initial);
  });
});
