
-- =============================================================================
-- Nexora Admin - 002 Row Level Security (RLS) & RBAC Policies
-- Enforces strict workspace isolation and role-based permissions in PostgreSQL.
-- =============================================================================

-- Security-definer helper functions (prevent RLS recursion while checking membership)

CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_workspace_role(p_workspace_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT wm.role
  FROM public.workspace_members wm
  WHERE wm.workspace_id = p_workspace_id
    AND wm.user_id = auth.uid()
    AND wm.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_role(p_workspace_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND wm.role = ANY(p_roles)
  );
$$;

-- Enable RLS on every table

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- Profiles
-- -----------------------------------------------------------------------------

CREATE POLICY "profiles_select_own_or_shared_workspace"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm1
      JOIN public.workspace_members wm2 ON wm1.workspace_id = wm2.workspace_id
      WHERE wm1.user_id = auth.uid()
        AND wm2.user_id = profiles.id
        AND wm1.status = 'active'
    )
  );

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- -----------------------------------------------------------------------------
-- Roles & Permissions
-- -----------------------------------------------------------------------------

CREATE POLICY "roles_select_authenticated"
  ON public.roles FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "permissions_select_authenticated"
  ON public.permissions FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "role_permissions_select_authenticated"
  ON public.role_permissions FOR SELECT
  TO authenticated USING (true);

-- -----------------------------------------------------------------------------
-- Workspaces
-- -----------------------------------------------------------------------------

CREATE POLICY "workspaces_select_member"
  ON public.workspaces FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(id) OR owner_id = auth.uid());

CREATE POLICY "workspaces_insert_authenticated"
  ON public.workspaces FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "workspaces_update_admin"
  ON public.workspaces FOR UPDATE
  TO authenticated
  USING (public.has_workspace_role(id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_workspace_role(id, ARRAY['owner', 'admin']));

CREATE POLICY "workspaces_delete_owner"
  ON public.workspaces FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Workspace Members
-- -----------------------------------------------------------------------------

CREATE POLICY "workspace_members_select_member"
  ON public.workspace_members FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "workspace_members_insert_admin_or_bootstrap"
  ON public.workspace_members FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      user_id = auth.uid()
      AND role = 'owner'
      AND EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = workspace_id AND w.owner_id = auth.uid()
      )
    )
  );

CREATE POLICY "workspace_members_update_admin"
  ON public.workspace_members FOR UPDATE
  TO authenticated
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    AND role <> 'owner'
  )
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    AND role IN ('admin', 'manager', 'member', 'viewer')
  );

CREATE POLICY "workspace_members_delete_admin_or_self"
  ON public.workspace_members FOR DELETE
  TO authenticated
  USING (
    (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']) AND role <> 'owner')
    OR (user_id = auth.uid() AND role <> 'owner')
  );

-- -----------------------------------------------------------------------------
-- Invitations
-- -----------------------------------------------------------------------------

CREATE POLICY "invitations_select_member_or_invitee"
  ON public.invitations FOR SELECT
  TO authenticated
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager'])
    OR lower(email) = lower((SELECT email FROM public.profiles WHERE id = auth.uid()))
  );

CREATE POLICY "invitations_insert_admin"
  ON public.invitations FOR INSERT
  TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

CREATE POLICY "invitations_update_admin_or_invitee"
  ON public.invitations FOR UPDATE
  TO authenticated
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR lower(email) = lower((SELECT email FROM public.profiles WHERE id = auth.uid()))
  );

CREATE POLICY "invitations_delete_admin"
  ON public.invitations FOR DELETE
  TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

-- -----------------------------------------------------------------------------
-- Customers
-- -----------------------------------------------------------------------------

CREATE POLICY "customers_select" ON public.customers FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "customers_insert" ON public.customers FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "customers_update" ON public.customers FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "customers_delete" ON public.customers FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

-- -----------------------------------------------------------------------------
-- Product Categories
-- -----------------------------------------------------------------------------

CREATE POLICY "product_categories_select" ON public.product_categories FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "product_categories_insert" ON public.product_categories FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "product_categories_update" ON public.product_categories FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "product_categories_delete" ON public.product_categories FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

-- -----------------------------------------------------------------------------
-- Products
-- -----------------------------------------------------------------------------

CREATE POLICY "products_select" ON public.products FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "products_insert" ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "products_update" ON public.products FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "products_delete" ON public.products FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

-- -----------------------------------------------------------------------------
-- Orders & Order Items
-- -----------------------------------------------------------------------------

CREATE POLICY "orders_select" ON public.orders FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "orders_insert" ON public.orders FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "orders_update" ON public.orders FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "orders_delete" ON public.orders FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

CREATE POLICY "order_items_select" ON public.order_items FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "order_items_insert" ON public.order_items FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "order_items_update" ON public.order_items FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "order_items_delete" ON public.order_items FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

-- -----------------------------------------------------------------------------
-- Employees
-- -----------------------------------------------------------------------------

CREATE POLICY "employees_select" ON public.employees FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "employees_insert" ON public.employees FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

CREATE POLICY "employees_update" ON public.employees FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

CREATE POLICY "employees_delete" ON public.employees FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

-- -----------------------------------------------------------------------------
-- Projects & Project Members
-- -----------------------------------------------------------------------------

CREATE POLICY "projects_select" ON public.projects FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "projects_insert" ON public.projects FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "projects_update" ON public.projects FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "projects_delete" ON public.projects FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

CREATE POLICY "project_members_select" ON public.project_members FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "project_members_insert" ON public.project_members FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "project_members_delete" ON public.project_members FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']));

-- -----------------------------------------------------------------------------
-- Tasks & Task Comments
-- -----------------------------------------------------------------------------

CREATE POLICY "tasks_select" ON public.tasks FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "tasks_insert" ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "tasks_update" ON public.tasks FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "tasks_delete" ON public.tasks FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']) OR created_by = auth.uid());

CREATE POLICY "task_comments_select" ON public.task_comments FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "task_comments_insert" ON public.task_comments FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']) AND author_id = auth.uid());

CREATE POLICY "task_comments_update" ON public.task_comments FOR UPDATE TO authenticated
  USING (author_id = auth.uid());

CREATE POLICY "task_comments_delete" ON public.task_comments FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

-- -----------------------------------------------------------------------------
-- Events & Notes
-- -----------------------------------------------------------------------------

CREATE POLICY "events_select" ON public.events FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "events_insert" ON public.events FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "events_update" ON public.events FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "events_delete" ON public.events FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']) OR created_by = auth.uid());

CREATE POLICY "notes_select" ON public.notes FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "notes_insert" ON public.notes FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "notes_update" ON public.notes FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "notes_delete" ON public.notes FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']) OR author_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Notifications
-- -----------------------------------------------------------------------------

CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notifications_insert_member" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id)));

CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "notifications_delete_own" ON public.notifications FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Activity Logs
-- -----------------------------------------------------------------------------

CREATE POLICY "activity_logs_select" ON public.activity_logs FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "activity_logs_insert" ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

-- -----------------------------------------------------------------------------
-- Files & Reports
-- -----------------------------------------------------------------------------

CREATE POLICY "files_select" ON public.files FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "files_insert" ON public.files FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member']));

CREATE POLICY "files_delete" ON public.files FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager']) OR uploaded_by = auth.uid());

CREATE POLICY "reports_select" ON public.reports FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- FIXED: is_workspace_role -> has_workspace_role

CREATE POLICY "reports_insert" ON public.reports FOR INSERT TO authenticated
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'manager', 'member'])
  );

CREATE POLICY "reports_delete" ON public.reports FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']) OR generated_by = auth.uid());

-- -----------------------------------------------------------------------------
-- AI Conversations & Messages
-- -----------------------------------------------------------------------------

CREATE POLICY "ai_conversations_select" ON public.ai_conversations FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id) AND user_id = auth.uid());

CREATE POLICY "ai_conversations_insert" ON public.ai_conversations FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id) AND user_id = auth.uid());

CREATE POLICY "ai_conversations_update" ON public.ai_conversations FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id) AND user_id = auth.uid());

CREATE POLICY "ai_conversations_delete" ON public.ai_conversations FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id) AND user_id = auth.uid());

CREATE POLICY "ai_messages_select" ON public.ai_messages FOR SELECT TO authenticated
  USING (
    public.is_workspace_member(workspace_id)
    AND EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = ai_messages.conversation_id
        AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "ai_messages_insert" ON public.ai_messages FOR INSERT TO authenticated
  WITH CHECK (
    public.is_workspace_member(workspace_id)
    AND EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = ai_messages.conversation_id
        AND c.user_id = auth.uid()
    )
  );
