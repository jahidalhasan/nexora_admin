import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { CheckSquare, Edit2, Eye, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { DatePicker } from '@/components/ui/DatePicker';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkspaceCrud } from '@/hooks/useWorkspaceCrud';
import { formatCurrency, formatDate } from '@/lib/utils';
import { projectSchema, type ProjectInput } from '@/schemas/operations';
import { projectService, taskService } from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { PriorityLevel, Project, ProjectMilestone, ProjectStatus } from '@/types/database';

const statusBadge: Record<ProjectStatus, BadgeVariant> = {
  planning: 'info',
  active: 'primary',
  on_hold: 'warning',
  completed: 'success',
  cancelled: 'danger',
};

const priorityBadge: Record<PriorityLevel, BadgeVariant> = {
  low: 'default',
  medium: 'info',
  high: 'warning',
  urgent: 'danger',
};

export function ProjectsPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';

  const { items, isLoading, error, refetch, createItem, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<Project, Partial<Project> & { name: string }>(
      'projects',
      'Project',
      projectService,
      (p) => p.name,
    );

  const tasksQ = useQuery({
    queryKey: ['tasks', workspaceId],
    queryFn: () => taskService.list(workspaceId),
    enabled: Boolean(workspaceId),
  });

  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [selected, setSelected] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');

  const filtered = useMemo(
    () => (statusFilter === 'all' ? items : items.filter((p) => p.status === statusFilter)),
    [items, statusFilter],
  );

  const form = useForm<ProjectInput>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: '',
      description: '',
      status: 'planning',
      priority: 'medium',
      start_date: '',
      end_date: '',
      progress: 0,
      budget: 0,
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      description: '',
      status: 'planning',
      priority: 'medium',
      start_date: '',
      end_date: '',
      progress: 0,
      budget: 0,
    });
    setFormOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    form.reset({
      name: p.name,
      description: p.description ?? '',
      status: p.status,
      priority: p.priority,
      start_date: p.start_date ?? '',
      end_date: p.end_date ?? '',
      progress: p.progress,
      budget: p.budget ?? 0,
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: ProjectInput) => {
    const payload = {
      ...values,
      start_date: values.start_date || null,
      end_date: values.end_date || null,
      budget: values.budget ?? null,
    };
    if (editing) {
      await updateItem({ id: editing.id, data: payload });
    } else {
      await createItem({ ...payload, owner_id: user?.id ?? null });
    }
    setFormOpen(false);
  };

  const toggleMilestone = async (project: Project, milestoneId: string) => {
    const nextMilestones = (project.milestones ?? []).map((m) =>
      m.id === milestoneId ? { ...m, completed: !m.completed } : m,
    );
    const updated = await updateItem({ id: project.id, data: { milestones: nextMilestones } });
    setSelected(updated);
  };

  const addMilestone = async () => {
    if (!selected || !milestoneTitle.trim()) return;
    const next: ProjectMilestone[] = [
      ...(selected.milestones ?? []),
      { id: crypto.randomUUID(), title: milestoneTitle.trim(), completed: false },
    ];
    const updated = await updateItem({ id: selected.id, data: { milestones: next } });
    setSelected(updated);
    setMilestoneTitle('');
  };

  const columns: LegacyColumnDef<Project, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Project',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-text-primary">{row.original.name}</p>
          {row.original.description && (
            <p className="max-w-xs truncate text-xs text-text-muted">{row.original.description}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <Badge variant={statusBadge[row.original.status]} dot>{row.original.status.replace('_', ' ')}</Badge>,
    },
    {
      accessorKey: 'priority',
      header: 'Priority',
      cell: ({ row }) => <Badge variant={priorityBadge[row.original.priority]}>{row.original.priority}</Badge>,
    },
    {
      accessorKey: 'progress',
      header: 'Progress',
      cell: ({ row }) => (
        <div className="flex items-center gap-2 min-w-28">
          <div className="h-2 flex-1 rounded-full bg-bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600"
              style={{ width: `${row.original.progress}%` }}
            />
          </div>
          <span className="text-xs font-medium text-text-secondary">{row.original.progress}%</span>
        </div>
      ),
    },
    {
      accessorKey: 'end_date',
      header: 'Target End',
      cell: ({ row }) => formatDate(row.original.end_date),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label="View project" onClick={() => setSelected(row.original)}>
            <Eye className="h-4 w-4" />
          </Button>
          {can('records.write') && (
            <Button variant="ghost" size="icon" aria-label="Edit project" onClick={() => openEdit(row.original)}>
              <Edit2 className="h-4 w-4" />
            </Button>
          )}
          {can('records.delete') && (
            <Button variant="ghost" size="icon" aria-label="Delete project" onClick={() => setDeleting(row.original)} className="text-rose-500">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const linkedTasks = useMemo(
    () => (selected ? (tasksQ.data ?? []).filter((t) => t.project_id === selected.id) : []),
    [tasksQ.data, selected],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Track project progress, milestones, budgets, timelines, and linked tasks."
        actions={
          can('records.write') && (
            <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
              New Project
            </Button>
          )
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        onRowClick={setSelected}
        searchPlaceholder="Search projects..."
        toolbarExtra={
          <div className="w-40">
            <Select
              aria-label="Filter by project status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'planning', label: 'Planning' },
                { value: 'active', label: 'Active' },
                { value: 'on_hold', label: 'On Hold' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
          </div>
        }
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Project' : 'New Project'} size="lg">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Project Name" required {...form.register('name')} error={form.formState.errors.name?.message} />
          <Textarea label="Description" {...form.register('description')} rows={3} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Status"
              {...form.register('status')}
              options={[
                { value: 'planning', label: 'Planning' },
                { value: 'active', label: 'Active' },
                { value: 'on_hold', label: 'On Hold' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
            <Select
              label="Priority"
              {...form.register('priority')}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'urgent', label: 'Urgent' },
              ]}
            />
            <DatePicker label="Start Date" {...form.register('start_date')} />
            <DatePicker label="End Date" {...form.register('end_date')} />
            <Input label="Progress (%)" type="number" min={0} max={100} {...form.register('progress', { valueAsNumber: true })} />
            <Input label="Budget ($)" type="number" step="0.01" {...form.register('budget', { valueAsNumber: true })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Save Project' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        description={selected?.description ?? undefined}
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border-subtle p-3">
              <div><p className="text-text-muted">Status</p><Badge className="mt-1" variant={statusBadge[selected.status]}>{selected.status}</Badge></div>
              <div><p className="text-text-muted">Budget</p><p className="mt-1 font-semibold">{selected.budget ? formatCurrency(selected.budget) : '—'}</p></div>
              <div><p className="text-text-muted">Start</p><p className="mt-1 font-medium">{formatDate(selected.start_date)}</p></div>
              <div><p className="text-text-muted">Target End</p><p className="mt-1 font-medium">{formatDate(selected.end_date)}</p></div>
            </div>

            <div>
              <p className="font-semibold uppercase text-text-muted mb-2">Milestones</p>
              <div className="space-y-1.5">
                {(selected.milestones ?? []).map((m) => (
                  <label
                    key={m.id}
                    className="flex items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 cursor-pointer hover:bg-bg-muted/40"
                  >
                    <input
                      type="checkbox"
                      checked={m.completed}
                      disabled={!can('records.write')}
                      onChange={() => toggleMilestone(selected, m.id)}
                      className="rounded border-border-strong text-indigo-600"
                    />
                    <span className={m.completed ? 'line-through text-text-muted' : 'text-text-primary font-medium'}>
                      {m.title}
                    </span>
                  </label>
                ))}
              </div>
              {can('records.write') && (
                <div className="mt-2 flex gap-2">
                  <Input
                    value={milestoneTitle}
                    onChange={(e) => setMilestoneTitle(e.target.value)}
                    placeholder="Add milestone..."
                  />
                  <Button size="sm" onClick={addMilestone}>Add</Button>
                </div>
              )}
            </div>

            <div>
              <p className="font-semibold uppercase text-text-muted mb-2 flex items-center gap-1.5">
                <CheckSquare className="h-3.5 w-3.5" /> Linked Tasks ({linkedTasks.length})
              </p>
              {linkedTasks.length === 0 ? (
                <p className="text-text-muted">No tasks assigned to this project.</p>
              ) : (
                <div className="space-y-1.5">
                  {linkedTasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg border border-border-subtle px-3 py-2">
                      <span className="font-medium text-text-primary">{t.title}</span>
                      <Badge variant="primary">{t.status.replace('_', ' ')}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Project"
        description={`Delete project "${deleting?.name}"?`}
        confirmLabel="Delete Project"
        loading={isRemoving}
        onConfirm={async () => {
          if (deleting) {
            await removeItem(deleting);
            setDeleting(null);
          }
        }}
      />
    </div>
  );
}
