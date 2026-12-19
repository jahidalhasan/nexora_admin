-- =============================================================================
-- Nexora Admin - RLS Isolation & RBAC Verification Script
-- Run against a local/test Supabase PostgreSQL instance (`supabase test db`).
-- =============================================================================

BEGIN;

-- Verify RLS is enabled on all critical multi-tenant tables
DO $$
DECLARE
  tbl text;
  rls_enabled boolean;
  required_tables text[] := ARRAY[
    'profiles', 'workspaces', 'workspace_members', 'invitations',
    'customers', 'product_categories', 'products', 'orders', 'order_items',
    'employees', 'projects', 'project_members', 'tasks', 'task_comments',
    'events', 'notes', 'notifications', 'activity_logs', 'files', 'reports',
    'ai_conversations', 'ai_messages'
  ];
BEGIN
  FOREACH tbl IN ARRAY required_tables LOOP
    SELECT c.relrowsecurity INTO rls_enabled
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = tbl;

    IF rls_enabled IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'RLS is NOT enabled on public.%', tbl;
    END IF;
  END LOOP;
END;
$$;

-- Verify authenticated users can access their own profile and avatar bucket policies exist.
DO $$
BEGIN
  IF NOT has_table_privilege('authenticated', 'public.profiles', 'SELECT')
    OR NOT has_table_privilege('authenticated', 'public.profiles', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated role is missing profile SELECT or UPDATE privileges';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'profiles_select_own'
  ) THEN
    RAISE EXCEPTION 'Missing policy: profiles_select_own';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'avatars' AND public
  ) THEN
    RAISE EXCEPTION 'Missing public avatars bucket';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'avatars_user_upload'
  ) THEN
    RAISE EXCEPTION 'Missing policy: avatars_user_upload';
  END IF;
END;
$$;

-- Verify helper security-definer functions exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'is_workspace_member') THEN
    RAISE EXCEPTION 'Missing function: is_workspace_member';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'has_workspace_role') THEN
    RAISE EXCEPTION 'Missing function: has_workspace_role';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_workspace_with_owner') THEN
    RAISE EXCEPTION 'Missing function: create_workspace_with_owner';
  END IF;
END;
$$;

-- Invitees must not be able to change invitation roles directly.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'invitations'
      AND policyname = 'invitations_update_admin'
      AND cmd = 'UPDATE'
      AND qual ILIKE '%has_workspace_role%'
      AND with_check ILIKE '%has_workspace_role%'
      AND qual NOT ILIKE '%email%'
      AND with_check NOT ILIKE '%email%'
  ) THEN
    RAISE EXCEPTION 'Invitation updates must be restricted to workspace owners and admins';
  END IF;
END;
$$;

ROLLBACK;
