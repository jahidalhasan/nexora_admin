import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Columns3, Edit2, List, MessageSquare, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { DatePicker } from '@/components/ui/DatePicker';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkspaceCrud } from '@/hooks/useWorkspaceCrud';
import { formatDate, formatDateTime } from '@/lib/utils';
import { taskSchema, type TaskInput } from '@/schemas/operations';
import { addTaskComment, listTaskComments, projectService, taskService } from '@/services/domainServices';
import { listWorkspaceMembers } from '@/services/workspaceService';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { PriorityLevel, Task, TaskStatus } from '@/types/database';

const KANBAN_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'in_review', label: 'In Review' },
  { id: 'done', label: 'Done' },
];

const priorityVariant: Record<PriorityLevel, BadgeVariant> = {
  low: 'default',
  medium: 'info',
  high: 'warning',
  urgent: 'danger',
};

export function TasksPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const queryClient = useQueryClient();

  const { items, isLoading, error, refetch, createItem, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<Task, Partial<Task> & { title: string }>(
      'tasks',
      'Task',
      taskService,
      (t) => t.title,
    );

  const projectsQ = useQuery({
    queryKey: ['projects', workspaceId],
    queryFn: () => projectService.list(workspaceId),
    enabled: Boolean(workspaceId),
  });
  const membersQ = useQuery({
    queryKey: ['workspace-members', workspaceId],
    queryFn: () => listWorkspaceMembers(workspaceId),
    enabled: Boolean(workspaceId),
  });

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [selected, setSelected] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [commentText, setCommentText] = useState('');

  const commentsQ = useQuery({
    queryKey: ['task-comments', selected?.id],
    queryFn: () => listTaskComments(selected?.id ?? ''),
    enabled: Boolean(selected?.id),
  });

  const filtered = useMemo(
    () => (priorityFilter === 'all' ? items : items.filter((t) => t.priority === priorityFilter)),
    [items, priorityFilter],
  );

  const form = useForm<TaskInput>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: '',
      description: '',
      project_id: '',
      assignee_id: '',
      status: 'todo',
      priority: 'medium',
      due_date: '',
    },
  });

  const openCreate = (defaultStatus: TaskStatus = 'todo') => {
    setEditing(null);
    form.reset({
      title: '',
      description: '',
      project_id: '',
      assignee_id: '',
      status: defaultStatus,
      priority: 'medium',
      due_date: '',
    });
    setFormOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditing(t);
    form.reset({
      title: t.title,
      description: t.description ?? '',
      project_id: t.project_id ?? '',
      assignee_id: t.assignee_id ?? '',
      status: t.status,
      priority: t.priority,
      due_date: t.due_date ? t.due_date.slice(0, 10) : '',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: TaskInput) => {
    const payload = {
      ...values,
      project_id: values.project_id || null,
      assignee_id: values.assignee_id || null,
      due_date: values.due_date ? new Date(values.due_date).toISOString() : null,
    };
    if (editing) {
      await updateItem({ id: editing.id, data: payload });
    } else {
      await createItem({ ...payload, created_by: user?.id ?? null });
    }
    setFormOpen(false);
  };

  const handleMoveStatus = async (task: Task, status: TaskStatus) => {
    if (task.status === status) return;
    await updateItem({ id: task.id, data: { status } });
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !user || !commentText.trim()) return;
    await addTaskComment({
      workspaceId,
      taskId: selected.id,
      authorId: user.id,
      content: commentText.trim(),
    });
    setCommentText('');
    await queryClient.invalidateQueries({ queryKey: ['task-comments', selected.id] });
    toast.success('Comment posted');
  };

  const columns: LegacyColumnDef<Task, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Task',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-text-primary">{row.original.title}</p>
          {row.original.project?.name && (
            <p className="text-xs text-text-muted">{row.original.project.name}</p>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <Badge variant="primary">{row.original.status.replace('_', ' ')}</Badge>,
    },
    {
      accessorKey: 'priority',
      header: 'Priority',
      cell: ({ row }) => <Badge variant={priorityVariant[row.original.priority]}>{row.original.priority}</Badge>,
    },
    {
      accessorKey: 'assignee',
      header: 'Assignee',
      cell: ({ row }) =>
        row.original.assignee ? (
          <div className="flex items-center gap-2">
            <Avatar src={row.original.assignee.avatar_url} name={row.original.assignee.full_name} size="xs" />
            <span className="text-xs">{row.original.assignee.full_name}</span>
          </div>
        ) : (
          'Unassigned'
        ),
    },
    {
      accessorKey: 'due_date',
      header: 'Due',
      cell: ({ row }) => formatDate(row.original.due_date),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label="Task comments" onClick={() => setSelected(row.original)}>
            <MessageSquare className="h-4 w-4" />
          </Button>
          {can('records.write') && (
            <Button variant="ghost" size="icon" aria-label="Edit task" onClick={() => openEdit(row.original)}>
              <Edit2 className="h-4 w-4" />
            </Button>
          )}
          {can('records.delete') && (
            <Button variant="ghost" size="icon" aria-label="Delete task" onClick={() => setDeleting(row.original)} className="text-rose-500">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Coordinate work across Kanban stages, priorities, assignees, and task comments."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-border-subtle bg-bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  viewMode === 'kanban' ? 'bg-indigo-600 text-white' : 'text-text-secondary'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" /> Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-text-secondary'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
            </div>
            <div className="w-36">
              <Select
                aria-label="Filter tasks by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Priorities' },
                  { value: 'urgent', label: 'Urgent' },
                  { value: 'high', label: 'High' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'low', label: 'Low' },
                ]}
              />
            </div>
            {can('records.write') && (
              <Button onClick={() => openCreate('todo')} leftIcon={<Plus className="h-4 w-4" />}>
                New Task
              </Button>
            )}
          </>
        }
      />

      {viewMode === 'list' ? (
        <DataTable
          data={filtered}
          columns={columns}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          onRowClick={setSelected}
          searchPlaceholder="Search tasks..."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="flex flex-col rounded-xl border border-border-subtle bg-bg-muted/40 p-3 min-h-[340px]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      {col.label}
                    </h3>
                    <span className="rounded-full bg-bg-surface px-2 py-0.5 text-[11px] font-semibold text-text-muted border border-border-subtle">
                      {colTasks.length}
                    </span>
                  </div>
                  {can('records.write') && (
                    <button
                      type="button"
                      onClick={() => openCreate(col.id)}
                      aria-label={`Add task to ${col.label}`}
                      className="rounded-md p-1 text-text-muted hover:bg-bg-surface hover:text-text-primary cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-2.5 flex-1">
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => setSelected(task)}
                      className="rounded-xl border border-border-subtle bg-bg-surface p-3 shadow-xs hover:border-indigo-500/40 transition-all cursor-pointer space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant={priorityVariant[task.priority]}>{task.priority}</Badge>
                        {task.due_date && (
                          <span className="text-[11px] text-text-muted">{formatDate(task.due_date)}</span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-text-primary">{task.title}</p>
                      {task.project?.name && (
                        <p className="text-[11px] text-indigo-600 dark:text-indigo-400">
                          {task.project.name}
                        </p>
                      )}
                      {can('records.write') && (
                        <div onClick={(e) => e.stopPropagation()} className="pt-1">
                          <Select
                            aria-label={`Move ${task.title} status`}
                            value={task.status}
                            onChange={(e) => handleMoveStatus(task, e.target.value as TaskStatus)}
                            options={KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Task Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Task' : 'New Task'} size="lg">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Title" required {...form.register('title')} error={form.formState.errors.title?.message} />
          <Textarea label="Description" {...form.register('description')} rows={3} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Status"
              {...form.register('status')}
              options={KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))}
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
            <Select
              label="Project"
              placeholder="No project"
              {...form.register('project_id')}
              options={(projectsQ.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
            />
            <Select
              label="Assignee"
              placeholder="Unassigned"
              {...form.register('assignee_id')}
              options={(membersQ.data ?? []).map((m) => ({
                value: m.user_id,
                label: m.profile?.full_name || m.profile?.email || m.user_id,
              }))}
            />
            <DatePicker label="Due Date" {...form.register('due_date')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Save Task' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Task Details & Comments Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title ?? ''}
        description={selected?.project?.name ?? 'Task Details & Discussion'}
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">{selected.status.replace('_', ' ')}</Badge>
              <Badge variant={priorityVariant[selected.priority]}>{selected.priority}</Badge>
              {selected.due_date && (
                <span className="text-text-muted">Due {formatDate(selected.due_date)}</span>
              )}
            </div>
            {selected.description && (
              <p className="rounded-xl bg-bg-muted/50 p-3 text-text-secondary whitespace-pre-wrap">
                {selected.description}
              </p>
            )}
            <div className="flex gap-2">
              {can('records.write') && (
                <Button size="sm" variant="outline" onClick={() => { setSelected(null); openEdit(selected); }}>
                  Edit Task
                </Button>
              )}
              {can('records.delete') && (
                <Button size="sm" variant="danger" onClick={() => { setDeleting(selected); setSelected(null); }}>
                  Delete
                </Button>
              )}
            </div>

            <div className="border-t border-border-subtle pt-4">
              <p className="font-semibold uppercase text-text-muted mb-3">
                Comments ({commentsQ.data?.length ?? 0})
              </p>
              <div className="space-y-2.5 max-h-72 overflow-y-auto mb-3">
                {(commentsQ.data ?? []).map((c) => (
                  <div key={c.id} className="rounded-lg border border-border-subtle p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-text-primary">
                        {c.author?.full_name || c.author?.email || 'Member'}
                      </span>
                      <span className="text-[10px] text-text-muted">{formatDateTime(c.created_at)}</span>
                    </div>
                    <p className="mt-1 text-text-secondary">{c.content}</p>
                  </div>
                ))}
              </div>
              {can('records.write') && (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <Input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment..."
                  />
                  <Button type="submit" size="sm" leftIcon={<Send className="h-3.5 w-3.5" />}>
                    Post
                  </Button>
                </form>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Task"
        description={`Delete task "${deleting?.title}"?`}
        confirmLabel="Delete Task"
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
