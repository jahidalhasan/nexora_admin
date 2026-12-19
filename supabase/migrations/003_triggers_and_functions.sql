-- =============================================================================
-- Nexora Admin - 003 Triggers, Functions, RBAC Seed & Storage Policies
-- =============================================================================

-- 1. Automatic updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'profiles', 'workspaces', 'workspace_members', 'invitations',
    'customers', 'product_categories', 'products', 'orders',
    'employees', 'projects', 'tasks', 'task_comments',
    'events', 'notes', 'files', 'ai_conversations'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- 2. Auto-create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Secure Workspace Creation RPC (atomically creates workspace + owner membership)
CREATE OR REPLACE FUNCTION public.create_workspace_with_owner(
  p_name text,
  p_slug text,
  p_description text DEFAULT NULL
)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_workspace public.workspaces;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.workspaces (name, slug, description, owner_id)
  VALUES (trim(p_name), lower(trim(p_slug)), p_description, v_user_id)
  RETURNING * INTO v_workspace;

  INSERT INTO public.workspace_members (workspace_id, user_id, role, status)
  VALUES (v_workspace.id, v_user_id, 'owner', 'active');

  INSERT INTO public.activity_logs (workspace_id, actor_id, action, entity_type, entity_id, entity_name)
  VALUES (v_workspace.id, v_user_id, 'create', 'workspace', v_workspace.id::text, v_workspace.name);

  RETURN v_workspace;
END;
$$;

-- 4. Accept workspace invitation RPC
CREATE OR REPLACE FUNCTION public.accept_workspace_invitation(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_inv public.invitations;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_user_email FROM public.profiles WHERE id = v_user_id;

  SELECT * INTO v_inv
  FROM public.invitations
  WHERE token = p_token
    AND status = 'pending'
    AND expires_at > now()
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invitation';
  END IF;

  IF lower(v_inv.email) <> lower(v_user_email) THEN
    RAISE EXCEPTION 'Invitation email does not match your account';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role, status)
  VALUES (v_inv.workspace_id, v_user_id, v_inv.role, 'active')
  ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = EXCLUDED.role, status = 'active';

  UPDATE public.invitations SET status = 'accepted' WHERE id = v_inv.id;

  RETURN v_inv.workspace_id;
END;
$$;

-- 5. Initial Roles & Permissions Catalog Seed
INSERT INTO public.roles (name, description, level) VALUES
  ('owner', 'Full workspace ownership including billing and workspace deletion', 100),
  ('admin', 'Administrative control over members, settings, and all modules', 80),
  ('manager', 'Operational management across projects, orders, and team tasks', 60),
  ('member', 'Standard contributor access to create and update workspace records', 40),
  ('viewer', 'Read-only access across authorized workspace modules', 20)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.permissions (key, module, description) VALUES
  ('workspace.manage', 'workspace', 'Manage workspace settings and danger zone'),
  ('members.manage', 'users', 'Invite, update roles, and remove workspace members'),
  ('customers.write', 'customers', 'Create and edit customers'),
  ('customers.delete', 'customers', 'Delete customers'),
  ('products.write', 'products', 'Create and edit products and categories'),
  ('products.delete', 'products', 'Delete products'),
  ('orders.write', 'orders', 'Create and update orders'),
  ('orders.delete', 'orders', 'Delete orders'),
  ('employees.write', 'employees', 'Create and update employees'),
  ('employees.delete', 'employees', 'Delete employees'),
  ('projects.write', 'projects', 'Create and update projects and tasks'),
  ('projects.delete', 'projects', 'Delete projects and tasks'),
  ('files.write', 'files', 'Upload and manage workspace files'),
  ('files.delete', 'files', 'Delete workspace files'),
  ('reports.export', 'reports', 'Generate and export reports')
ON CONFLICT (key) DO NOTHING;

-- 6. Storage Buckets (avatars + workspace-files)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('workspace-files', 'workspace-files', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS for avatars (path: <user_id>/<filename>)
DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_user_upload" ON storage.objects;
CREATE POLICY "avatars_user_upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "avatars_user_update" ON storage.objects;
CREATE POLICY "avatars_user_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "avatars_user_delete" ON storage.objects;
CREATE POLICY "avatars_user_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Storage RLS for workspace-files (path: <workspace_id>/<filename>)
DROP POLICY IF EXISTS "workspace_files_member_read" ON storage.objects;
CREATE POLICY "workspace_files_member_read"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'workspace-files'
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "workspace_files_member_upload" ON storage.objects;
CREATE POLICY "workspace_files_member_upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'workspace-files'
    AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'admin', 'manager', 'member'])
  );

DROP POLICY IF EXISTS "workspace_files_member_delete" ON storage.objects;
CREATE POLICY "workspace_files_member_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'workspace-files'
    AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'admin', 'manager'])
  );
