-- Only workspace owners and admins may update invitation records.
-- Invitees can accept invitations through the security-definer RPC.
DROP POLICY IF EXISTS "invitations_update_admin_or_invitee" ON public.invitations;
DROP POLICY IF EXISTS "invitations_update_admin" ON public.invitations;

CREATE POLICY "invitations_update_admin"
  ON public.invitations FOR UPDATE
  TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));
