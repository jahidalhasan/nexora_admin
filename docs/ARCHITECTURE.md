# Nexora Admin Architecture

## 1. Frontend Architecture

- **Design System (`src/styles/index.css`, `src/components/ui/`)**: Semantic CSS custom properties (`--bg-canvas`, `--bg-surface`, `--text-primary`) paired with Tailwind CSS v4 utilities and persisted Light/Dark/System theme state (`useThemeStore`).
- **State Separation**:
  - **Server State**: Managed via TanStack Query (`useWorkspaceCrud`, feature queries) with workspace-scoped query keys (`[entity, workspaceId]`) and automatic cache invalidation on mutations.
  - **Client State**: Managed via Zustand (`authStore`, `workspaceStore`, `themeStore`, `uiStore`).
- **Routing (`src/routes/AppRouter.tsx`)**: All 17 feature modules are code-split via `React.lazy` + `Suspense` and protected by `ProtectedRoute`.

## 2. Backend & Multi-Tenant Isolation

- Every tenant-owned table carries a `workspace_id` foreign key referencing `public.workspaces(id) ON DELETE CASCADE`.
- PostgreSQL RLS policies call `SECURITY DEFINER` helper functions (`is_workspace_member`, `has_workspace_role`) with locked `search_path = public` to enforce strict tenant isolation without recursive policy overhead.
- Edge Functions (`supabase/functions/`) handle server-privileged or secret-bearing operations (`ai-assistant`, `invite-member`).
