import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { DatePicker } from '@/components/ui/DatePicker';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkspaceCrud } from '@/hooks/useWorkspaceCrud';
import { cn, formatDateTime } from '@/lib/utils';
import { eventSchema, type EventInput } from '@/schemas/operations';
import { eventService, taskService } from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { CalendarEvent } from '@/types/database';

export function CalendarPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';

  const { items: events, createItem, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<CalendarEvent, Partial<CalendarEvent> & { title: string; start_time: string; end_time: string }>(
      'events',
      'Event',
      eventService,
      (e) => e.title,
    );

  const tasksQ = useQuery({
    queryKey: ['tasks', workspaceId],
    queryFn: () => taskService.list(workspaceId),
    enabled: Boolean(workspaceId),
  });

  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [deleting, setDeleting] = useState<CalendarEvent | null>(null);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth));
    const end = endOfWeek(endOfMonth(currentMonth));
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const form = useForm<EventInput>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: '',
      description: '',
      event_type: 'meeting',
      start_time: '',
      end_time: '',
      location: '',
      color: '#6366f1',
    },
  });

  const openCreate = (day?: Date) => {
    setEditing(null);
    const base = day ?? new Date();
    const startIso = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 9, 0)
      .toISOString()
      .slice(0, 16);
    const endIso = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 10, 0)
      .toISOString()
      .slice(0, 16);
    form.reset({
      title: '',
      description: '',
      event_type: 'meeting',
      start_time: startIso,
      end_time: endIso,
      location: '',
      color: '#6366f1',
    });
    setFormOpen(true);
  };

  const openEdit = (ev: CalendarEvent) => {
    setEditing(ev);
    form.reset({
      title: ev.title,
      description: ev.description ?? '',
      event_type: ev.event_type,
      start_time: ev.start_time.slice(0, 16),
      end_time: ev.end_time.slice(0, 16),
      location: ev.location ?? '',
      color: ev.color,
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: EventInput) => {
    const payload = {
      ...values,
      start_time: new Date(values.start_time).toISOString(),
      end_time: new Date(values.end_time).toISOString(),
    };
    if (editing) {
      await updateItem({ id: editing.id, data: payload });
    } else {
      await createItem({ ...payload, created_by: user?.id ?? null });
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="Schedule meetings, milestones, and view upcoming task deadlines."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-32 text-center text-sm font-semibold text-text-primary">
              {format(currentMonth, 'MMMM yyyy')}
            </span>
            <Button variant="outline" size="icon" aria-label="Next month" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            {can('records.write') && (
              <Button onClick={() => openCreate()} leftIcon={<Plus className="h-4 w-4" />}>
                New Event
              </Button>
            )}
          </div>
        }
      />

      <Card className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border-subtle bg-bg-muted/50 text-center text-xs font-semibold text-text-muted">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-2.5">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 divide-x divide-y divide-border-subtle">
          {days.map((day) => {
            const inMonth = isSameMonth(day, currentMonth);
            const isToday = isSameDay(day, new Date());
            const dayEvents = events.filter((e) => isSameDay(parseISO(e.start_time), day));
            const dayDeadlines = (tasksQ.data ?? []).filter(
              (t) => t.due_date && isSameDay(parseISO(t.due_date), day),
            );

            return (
              <div
                key={day.toISOString()}
                onClick={() => can('records.write') && openCreate(day)}
                className={cn(
                  'min-h-24 p-2 text-xs transition-colors',
                  !inMonth && 'bg-bg-muted/30 text-text-muted',
                  can('records.write') && 'cursor-pointer hover:bg-bg-muted/40',
                )}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 items-center justify-center rounded-full font-medium',
                      isToday && 'bg-indigo-600 text-white',
                    )}
                  >
                    {format(day, 'd')}
                  </span>
                </div>
                <div className="space-y-1">
                  {dayEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEdit(ev);
                      }}
                      className="block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium text-white cursor-pointer"
                      style={{ backgroundColor: ev.color || '#6366f1' }}
                    >
                      {ev.title}
                    </button>
                  ))}
                  {dayDeadlines.map((t) => (
                    <div
                      key={t.id}
                      className="truncate rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                    >
                      Due: {t.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Upcoming list */}
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-text-primary mb-3">Scheduled Events</h3>
        {events.length === 0 ? (
          <p className="text-xs text-text-muted">No events scheduled yet.</p>
        ) : (
          <div className="space-y-2">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle px-4 py-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ev.color }} />
                    <span className="font-semibold text-text-primary">{ev.title}</span>
                    <Badge variant="default">{ev.event_type}</Badge>
                  </div>
                  <p className="mt-0.5 text-text-muted">
                    {formatDateTime(ev.start_time)} {ev.location ? `• ${ev.location}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {can('records.write') && (
                    <Button variant="ghost" size="sm" onClick={() => openEdit(ev)}>
                      Edit
                    </Button>
                  )}
                  {can('records.delete') && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete event"
                      onClick={() => setDeleting(ev)}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Event' : 'Create Event'}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Event Title" required {...form.register('title')} error={form.formState.errors.title?.message} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Event Type"
              {...form.register('event_type')}
              options={[
                { value: 'meeting', label: 'Meeting' },
                { value: 'deadline', label: 'Deadline' },
                { value: 'reminder', label: 'Reminder' },
                { value: 'milestone', label: 'Milestone' },
                { value: 'other', label: 'Other' },
              ]}
            />
            <Input label="Color" type="color" {...form.register('color')} />
            <DatePicker label="Start" mode="datetime-local" required {...form.register('start_time')} />
            <DatePicker label="End" mode="datetime-local" required {...form.register('end_time')} />
          </div>
          <Input label="Location / Meeting Link" {...form.register('location')} />
          <Textarea label="Description" {...form.register('description')} rows={2} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Update Event' : 'Create Event'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Event"
        description={`Delete event "${deleting?.title}"?`}
        confirmLabel="Delete Event"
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
