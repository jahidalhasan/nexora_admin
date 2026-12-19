import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailPlus, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { getErrorMessage } from '@/lib/errors';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatDate } from '@/lib/utils';
import { inviteMemberSchema, type InviteMemberInput } from '@/schemas/workspace';
import {
  inviteWorkspaceMember,
  listInvitations,
  listWorkspaceMembers,
  removeWorkspaceMember,
  revokeInvitation,
  updateMemberRole,
} from '@/services/workspaceService';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { WorkspaceMember, WorkspaceRole } from '@/types/database';

export function UsersPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const queryClient = useQueryClient();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [removingMember, setRemovingMember] = useState<WorkspaceMember | null>(null);

  const membersQ = useQuery({
    queryKey: ['workspace-members', workspaceId],
    queryFn: () => listWorkspaceMembers(workspaceId),
    enabled: Boolean(workspaceId && isSupabaseConfigured),
  });

  const invitesQ = useQuery({
    queryKey: ['workspace-invitations', workspaceId],
    queryFn: () => listInvitations(workspaceId),
    enabled: Boolean(workspaceId && isSupabaseConfigured),
  });

  const form = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: '', role: 'member' },
  });

  const handleInvite = async (values: InviteMemberInput) => {
    if (!workspaceId || !user) return;
    try {
      await inviteWorkspaceMember({
        workspaceId,
        email: values.email,
        role: values.role,
        invitedBy: user.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['workspace-invitations', workspaceId] });
      toast.success(`Invitation created for ${values.email}`);
      form.reset();
      setInviteOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to invite member'));
    }
  };

  const handleRoleChange = async (member: WorkspaceMember, role: Exclude<WorkspaceRole, 'owner'>) => {
    try {
      await updateMemberRole(member.id, role);
      await queryClient.invalidateQueries({ queryKey: ['workspace-members', workspaceId] });
      toast.success('Member role updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update role'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users & Roles"
        description="Manage workspace members, RBAC role assignments, and pending invitations."
        actions={
          can('members.manage') && (
            <Button onClick={() => setInviteOpen(true)} leftIcon={<UserPlus className="h-4 w-4" />}>
              Invite Member
            </Button>
          )
        }
      />

      <Card>
        <CardHeader title="Workspace Members" description="Active members with access to this workspace" />
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-bg-muted/50 text-xs font-semibold uppercase text-text-muted">
                <tr className="border-b border-border-subtle">
                  <th className="px-5 py-3">User</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {(membersQ.data ?? []).map((member) => {
                  const name = member.profile?.full_name || member.profile?.email || member.user_id;
                  return (
                    <tr key={member.id}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar src={member.profile?.avatar_url} name={name} size="sm" />
                          <div>
                            <p className="font-medium text-text-primary">{name}</p>
                            <p className="text-xs text-text-muted">{member.profile?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        {member.role === 'owner' || !can('members.manage') ? (
                          <Badge variant="violet">{member.role}</Badge>
                        ) : (
                          <div className="w-32">
                            <Select
                              aria-label={`Change role for ${name}`}
                              value={member.role}
                              onChange={(e) =>
                                handleRoleChange(member, e.target.value as Exclude<WorkspaceRole, 'owner'>)
                              }
                              options={[
                                { value: 'admin', label: 'Admin' },
                                { value: 'manager', label: 'Manager' },
                                { value: 'member', label: 'Member' },
                                { value: 'viewer', label: 'Viewer' },
                              ]}
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={member.status === 'active' ? 'success' : 'warning'} dot>
                          {member.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-text-muted">{formatDate(member.joined_at)}</td>
                      <td className="px-5 py-3 text-right">
                        {can('members.manage') && member.role !== 'owner' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Remove member"
                            onClick={() => setRemovingMember(member)}
                            className="text-rose-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Invitations" description="Pending and historical workspace invitations" />
        <CardContent>
          {(invitesQ.data ?? []).length === 0 ? (
            <p className="text-xs text-text-muted">No invitations found.</p>
          ) : (
            <div className="space-y-2">
              {(invitesQ.data ?? []).map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <MailPlus className="h-4 w-4 text-indigo-500" />
                    <span className="font-medium text-text-primary">{inv.email}</span>
                    <Badge variant="primary">{inv.role}</Badge>
                    <Badge variant={inv.status === 'pending' ? 'warning' : 'default'}>{inv.status}</Badge>
                  </div>
                  {inv.status === 'pending' && can('members.manage') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await revokeInvitation(inv.id);
                        await queryClient.invalidateQueries({ queryKey: ['workspace-invitations', workspaceId] });
                        toast.success('Invitation revoked');
                      }}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member" size="sm">
        <form onSubmit={form.handleSubmit(handleInvite)} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            required
            placeholder="teammate@company.com"
            {...form.register('email')}
            error={form.formState.errors.email?.message}
          />
          <Select
            label="Role"
            {...form.register('role')}
            options={[
              { value: 'admin', label: 'Admin — Full workspace & team control' },
              { value: 'manager', label: 'Manager — Manage records & team tasks' },
              { value: 'member', label: 'Member — Create & edit records' },
              { value: 'viewer', label: 'Viewer — Read-only access' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>Send Invite</Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        title="Remove Workspace Member"
        description="Remove this member from the workspace? Their access will be revoked immediately by RLS."
        confirmLabel="Remove Member"
        onConfirm={async () => {
          if (removingMember) {
            await removeWorkspaceMember(removingMember.id);
            await queryClient.invalidateQueries({ queryKey: ['workspace-members', workspaceId] });
            toast.success('Member removed');
            setRemovingMember(null);
          }
        }}
      />
    </div>
  );
}
