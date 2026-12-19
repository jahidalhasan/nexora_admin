-- =============================================================================
-- Nexora Admin - 004 Optional Sample Data Seeder RPC
-- Clearly labeled optional seeder for empty workspaces.
-- Does NOT run automatically; invoked explicitly by a workspace admin/owner.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.seed_workspace_sample_data(p_workspace_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_cat_saas uuid;
  v_cat_hw uuid;
  v_cust_1 uuid;
  v_cust_2 uuid;
  v_cust_3 uuid;
  v_prod_1 uuid;
  v_prod_2 uuid;
  v_prod_3 uuid;
  v_ord_1 uuid;
  v_ord_2 uuid;
  v_proj_1 uuid;
  v_proj_2 uuid;
BEGIN
  IF v_user_id IS NULL OR NOT public.has_workspace_role(p_workspace_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only workspace owners or admins can seed sample data';
  END IF;

  -- Categories
  INSERT INTO public.product_categories (workspace_id, name, slug, description)
  VALUES (p_workspace_id, 'Cloud Subscriptions', 'cloud-subscriptions', 'Recurring SaaS licenses and enterprise tiers')
  ON CONFLICT (workspace_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_saas;

  INSERT INTO public.product_categories (workspace_id, name, slug, description)
  VALUES (p_workspace_id, 'Hardware Devices', 'hardware-devices', 'Enterprise security keys and edge appliances')
  ON CONFLICT (workspace_id, slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO v_cat_hw;

  -- Customers
  INSERT INTO public.customers (workspace_id, name, email, phone, company, status, country, total_spent, notes, created_by)
  VALUES (p_workspace_id, 'Elena Vance', 'elena@acmecloud.io', '+1-555-0142', 'Acme Cloud Inc.', 'active', 'United States', 12450.00, 'Enterprise annual plan customer', v_user_id)
  RETURNING id INTO v_cust_1;

  INSERT INTO public.customers (workspace_id, name, email, phone, company, status, country, total_spent, notes, created_by)
  VALUES (p_workspace_id, 'Marcus Thorne', 'm.thorne@nordicops.se', '+46-70-123-4567', 'NordicOps AB', 'active', 'Sweden', 6890.00, 'Interested in API add-on', v_user_id)
  RETURNING id INTO v_cust_2;

  INSERT INTO public.customers (workspace_id, name, email, phone, company, status, country, total_spent, notes, created_by)
  VALUES (p_workspace_id, 'Priya Nair', 'priya@veloxlabs.in', '+91-98100-44210', 'Velox Labs', 'lead', 'India', 0.00, 'Evaluating Q3 rollout', v_user_id)
  RETURNING id INTO v_cust_3;

  -- Products
  INSERT INTO public.products (workspace_id, category_id, name, sku, description, price, cost_price, stock_quantity, low_stock_threshold, status, created_by)
  VALUES (p_workspace_id, v_cat_saas, 'Nexora Enterprise Seat', 'NX-ENT-001', 'Annual enterprise seat with SSO and audit logs', 499.00, 50.00, 500, 20, 'active', v_user_id)
  ON CONFLICT (workspace_id, sku) DO UPDATE SET price = EXCLUDED.price
  RETURNING id INTO v_prod_1;

  INSERT INTO public.products (workspace_id, category_id, name, sku, description, price, cost_price, stock_quantity, low_stock_threshold, status, created_by)
  VALUES (p_workspace_id, v_cat_hw, 'Nexora Hardware Key Pro', 'NX-HW-102', 'FIDO2/WebAuthn hardware authenticator', 65.00, 22.00, 8, 15, 'active', v_user_id)
  ON CONFLICT (workspace_id, sku) DO UPDATE SET price = EXCLUDED.price
  RETURNING id INTO v_prod_2;

  INSERT INTO public.products (workspace_id, category_id, name, sku, description, price, cost_price, stock_quantity, low_stock_threshold, status, created_by)
  VALUES (p_workspace_id, v_cat_saas, 'Analytics API Pack', 'NX-API-205', '1M monthly event ingestion pack', 199.00, 25.00, 200, 10, 'active', v_user_id)
  ON CONFLICT (workspace_id, sku) DO UPDATE SET price = EXCLUDED.price
  RETURNING id INTO v_prod_3;

  -- Orders
  INSERT INTO public.orders (workspace_id, order_number, customer_id, status, payment_status, subtotal, tax_amount, total_amount, ordered_at, created_by)
  VALUES (p_workspace_id, 'ORD-2026-1001', v_cust_1, 'delivered', 'paid', 4990.00, 0.00, 4990.00, now() - interval '12 days', v_user_id)
  ON CONFLICT (workspace_id, order_number) DO UPDATE SET status = EXCLUDED.status
  RETURNING id INTO v_ord_1;

  INSERT INTO public.order_items (workspace_id, order_id, product_id, product_name, sku, quantity, unit_price, total_price)
  VALUES (p_workspace_id, v_ord_1, v_prod_1, 'Nexora Enterprise Seat', 'NX-ENT-001', 10, 499.00, 4990.00);

  INSERT INTO public.orders (workspace_id, order_number, customer_id, status, payment_status, subtotal, tax_amount, total_amount, ordered_at, created_by)
  VALUES (p_workspace_id, 'ORD-2026-1002', v_cust_2, 'processing', 'paid', 1990.00, 0.00, 1990.00, now() - interval '3 days', v_user_id)
  ON CONFLICT (workspace_id, order_number) DO UPDATE SET status = EXCLUDED.status
  RETURNING id INTO v_ord_2;

  INSERT INTO public.order_items (workspace_id, order_id, product_id, product_name, sku, quantity, unit_price, total_price)
  VALUES (p_workspace_id, v_ord_2, v_prod_3, 'Analytics API Pack', 'NX-API-205', 10, 199.00, 1990.00);

  -- Employees
  INSERT INTO public.employees (workspace_id, employee_code, full_name, email, department, job_title, employment_type, status, joining_date)
  VALUES
    (p_workspace_id, 'EMP-001', 'Sophia Lin', 'sophia@nexora.dev', 'Engineering', 'Staff Platform Engineer', 'full_time', 'active', CURRENT_DATE - 365),
    (p_workspace_id, 'EMP-002', 'Daniel Okafor', 'daniel@nexora.dev', 'Design', 'Lead Product Designer', 'full_time', 'active', CURRENT_DATE - 210),
    (p_workspace_id, 'EMP-003', 'Hannah Brooks', 'hannah@nexora.dev', 'Operations', 'Operations Manager', 'full_time', 'on_leave', CURRENT_DATE - 120);

  -- Projects
  INSERT INTO public.projects (workspace_id, name, description, status, priority, start_date, end_date, progress, budget, owner_id, milestones)
  VALUES (
    p_workspace_id,
    'Q4 Platform Modernization',
    'Upgrade multi-tenant telemetry pipeline and SSO workflows',
    'active',
    'high',
    CURRENT_DATE - 30,
    CURRENT_DATE + 60,
    65,
    45000.00,
    v_user_id,
    '[{"id":"m1","title":"Schema Audit","completed":true},{"id":"m2","title":"SSO Rollout","completed":false}]'::jsonb
  )
  RETURNING id INTO v_proj_1;

  INSERT INTO public.projects (workspace_id, name, description, status, priority, start_date, end_date, progress, budget, owner_id)
  VALUES (
    p_workspace_id,
    'Enterprise Portal Redesign',
    'Launch accessible dark-mode UI and custom report builder',
    'planning',
    'medium',
    CURRENT_DATE + 7,
    CURRENT_DATE + 90,
    15,
    28000.00,
    v_user_id
  )
  RETURNING id INTO v_proj_2;

  -- Tasks
  INSERT INTO public.tasks (workspace_id, project_id, title, description, status, priority, assignee_id, due_date, tags, created_by)
  VALUES
    (p_workspace_id, v_proj_1, 'Finalize RLS verification suite', 'Verify workspace isolation across all 25 tables', 'in_progress', 'high', v_user_id, now() + interval '3 days', ARRAY['security','database'], v_user_id),
    (p_workspace_id, v_proj_1, 'Audit API rate limits', 'Ensure edge functions enforce per-workspace throttling', 'todo', 'medium', v_user_id, now() + interval '7 days', ARRAY['backend'], v_user_id),
    (p_workspace_id, v_proj_2, 'Approve design system tokens', 'Review Indigo/Violet palette contrast ratios', 'done', 'low', v_user_id, now() - interval '1 day', ARRAY['design'], v_user_id);

  -- Events & Notes
  INSERT INTO public.events (workspace_id, title, description, event_type, start_time, end_time, location, created_by)
  VALUES
    (p_workspace_id, 'Weekly Architecture Sync', 'Review Q4 platform milestones and open PRs', 'meeting', now() + interval '1 day', now() + interval '1 day 1 hour', 'Google Meet', v_user_id),
    (p_workspace_id, 'Security Audit Deadline', 'Complete penetration test checklist', 'deadline', now() + interval '5 days', now() + interval '5 days 2 hours', 'Security Tracker', v_user_id);

  INSERT INTO public.notes (workspace_id, title, content, category, is_pinned, author_id)
  VALUES
    (p_workspace_id, 'Deployment Checklist', '1. Run migrations\n2. Verify RLS policies\n3. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY', 'operations', true, v_user_id),
    (p_workspace_id, 'Q4 Growth Ideas', 'Focus on self-serve onboarding and CSV import tooling.', 'strategy', false, v_user_id);

  INSERT INTO public.activity_logs (workspace_id, actor_id, action, entity_type, entity_name, metadata)
  VALUES (p_workspace_id, v_user_id, 'seed', 'workspace', 'Sample Dataset', '{"note":"Explicitly seeded sample records"}'::jsonb);
END;
$$;
