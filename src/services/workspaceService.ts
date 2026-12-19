import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Invitation, Workspace, WorkspaceMember, WorkspaceRole } from '@/types/database';

export interface WorkspaceWithRole {
  workspace: Workspace;
  role: WorkspaceRole;
}

export async function listUserWorkspaces(userId: string): Promise<WorkspaceWithRole[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_members')
    .select('role, workspace:workspaces(*)')
    .eq('user_id', userId)
    .eq('status', 'active');

  if (error) throw error;

  return ((data ?? []) as unknown as Array<{ role: WorkspaceRole; workspace: Workspace | null }>)
    .filter((row): row is { role: WorkspaceRole; workspace: Workspace } => row.workspace !== null);
}

export async function createWorkspace(params: {
  name: string;
  slug: string;
  description?: string;
}): Promise<Workspace> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_workspace_with_owner', {
    p_name: params.name,
    p_slug: params.slug,
    p_description: params.description ?? null,
  });

  if (error) throw error;
  return data as Workspace;
}

export async function updateWorkspace(
  workspaceId: string,
  updates: Partial<Pick<Workspace, 'name' | 'slug' | 'description' | 'logo_url' | 'settings'>>,
): Promise<Workspace> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspaces')
    .update(updates)
    .eq('id', workspaceId)
    .select('*')
    .single();

  if (error) throw error;
  return data as Workspace;
}

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('workspaces').delete().eq('id', workspaceId);
  if (error) throw error;
}

export async function listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_members')
    .select('*, profile:profiles(*)')
    .eq('workspace_id', workspaceId)
    .order('joined_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as WorkspaceMember[];
}

export async function updateMemberRole(
  memberId: string,
  role: Exclude<WorkspaceRole, 'owner'>,
): Promise<WorkspaceMember> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('workspace_members')
    .update({ role })
    .eq('id', memberId)
    .select('*, profile:profiles(*)')
    .single();

  if (error) throw error;
  return data as WorkspaceMember;
}

export async function removeWorkspaceMember(memberId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('workspace_members').delete().eq('id', memberId);
  if (error) throw error;
}

export async function listInvitations(workspaceId: string): Promise<Invitation[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('invitations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Invitation[];
}

export async function inviteWorkspaceMember(params: {
  workspaceId: string;
  email: string;
  role: Exclude<WorkspaceRole, 'owner'>;
  invitedBy: string;
}): Promise<Invitation> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('invitations')
    .insert({
      workspace_id: params.workspaceId,
      email: params.email.trim().toLowerCase(),
      role: params.role,
      invited_by: params.invitedBy,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as Invitation;
}

export async function revokeInvitation(invitationId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('invitations')
    .update({ status: 'revoked' })
    .eq('id', invitationId);
  if (error) throw error;
}

export async function seedWorkspaceSampleData(workspaceId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('seed_workspace_sample_data', {
    p_workspace_id: workspaceId,
  });
  if (error) throw error;
}
