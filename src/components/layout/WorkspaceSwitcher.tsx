import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Check, ChevronsUpDown, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Dropdown } from '@/components/ui/Dropdown';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getErrorMessage } from '@/lib/errors';
import { slugify } from '@/lib/utils';
import { workspaceSchema, type WorkspaceInput } from '@/schemas/workspace';
import { createWorkspace, listUserWorkspaces } from '@/services/workspaceService';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function WorkspaceSwitcher({ collapsed = false }: { collapsed?: boolean }) {
  const user = useAuthStore((s) => s.user);
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const activeRole = useWorkspaceStore((s) => s.activeRole);
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const { data: workspaces = [] } = useQuery({
    queryKey: ['user-workspaces', user?.id],
    queryFn: () => listUserWorkspaces(user?.id ?? ''),
    enabled: Boolean(user?.id && isSupabaseConfigured),
  });

  const form = useForm<WorkspaceInput>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: { name: '', slug: '', description: '' },
  });

  const handleCreate = async (values: WorkspaceInput) => {
    try {
      const ws = await createWorkspace(values);
      setActiveWorkspace(ws, 'owner');
      await queryClient.invalidateQueries({ queryKey: ['user-workspaces'] });
      toast.success(`Workspace "${ws.name}" created`);
      setCreateOpen(false);
      form.reset();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create workspace'));
    }
  };

  return (
    <>
      <Dropdown
        align="left"
        className="w-full"
        trigger={
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-muted/40 px-2.5 py-2 text-left hover:bg-bg-muted transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                <Building2 className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-text-primary">
                    {activeWorkspace?.name ?? 'No Workspace'}
                  </p>
                  <p className="truncate text-[10px] capitalize text-text-muted">
                    {activeRole ?? (isSupabaseConfigured ? 'Select or create' : 'Setup required')}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />}
          </button>
        }
      >
        {(close) => (
          <div className="w-60 space-y-1 p-1">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Workspaces
            </p>
            {workspaces.length === 0 ? (
              <p className="px-2 py-2 text-xs text-text-muted">
                {user ? 'No workspaces yet.' : 'Sign in to load workspaces.'}
              </p>
            ) : (
              workspaces.map(({ workspace, role }) => {
                const selected = workspace.id === activeWorkspace?.id;
                return (
                  <button
                    key={workspace.id}
                    type="button"
                    onClick={() => {
                      setActiveWorkspace(workspace, role);
                      queryClient.invalidateQueries();
                      close();
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-bg-muted cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-text-primary">{workspace.name}</p>
                      <Badge variant="default" className="mt-0.5 text-[10px] px-1.5 py-0">
                        {role}
                      </Badge>
                    </div>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0 text-indigo-500" />}
                  </button>
                );
              })
            )}
            <div className="my-1 border-t border-border-subtle" />
            <button
              type="button"
              disabled={!user || !isSupabaseConfigured}
              onClick={() => {
                close();
                setCreateOpen(true);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400 cursor-pointer disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Workspace</span>
            </button>
          </div>
        )}
      </Dropdown>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Workspace"
        description="Workspaces isolate customers, products, orders, projects, and team permissions."
      >
        <form onSubmit={form.handleSubmit(handleCreate)} className="space-y-4">
          <Input
            label="Workspace Name"
            placeholder="Acme Operations"
            required
            {...form.register('name', {
              onChange: (e) => {
                if (!form.formState.dirtyFields.slug) {
                  form.setValue('slug', slugify(e.target.value));
                }
              },
            })}
            error={form.formState.errors.name?.message}
          />
          <Input
            label="Workspace Slug"
            placeholder="acme-operations"
            required
            {...form.register('slug')}
            error={form.formState.errors.slug?.message}
          />
          <Textarea
            label="Description"
            placeholder="Optional description for this workspace..."
            {...form.register('description')}
            error={form.formState.errors.description?.message}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              Create Workspace
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
