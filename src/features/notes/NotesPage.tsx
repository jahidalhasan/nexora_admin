import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit2, Pin, PinOff, Plus, Search, StickyNote, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkspaceCrud } from '@/hooks/useWorkspaceCrud';
import { formatDateTime } from '@/lib/utils';
import { noteSchema, type NoteInput } from '@/schemas/operations';
import { noteService } from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import type { Note } from '@/types/database';

export function NotesPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);

  const { items, createItem, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<Note, Partial<Note> & { title: string }>('notes', 'Note', noteService, (n) => n.title);

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);

  const form = useForm<NoteInput>({
    resolver: zodResolver(noteSchema),
    defaultValues: { title: '', content: '', category: 'general', is_pinned: false },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q),
      );
  }, [items, search]);

  const openCreate = () => {
    setEditing(null);
    form.reset({ title: '', content: '', category: 'general', is_pinned: false });
    setFormOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditing(note);
    form.reset({
      title: note.title,
      content: note.content,
      category: note.category,
      is_pinned: note.is_pinned,
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: NoteInput) => {
    if (editing) {
      await updateItem({ id: editing.id, data: values });
    } else {
      await createItem({ ...values, author_id: user?.id ?? null });
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notes"
        description="Capture team memos, meeting notes, and pin critical operational checklists."
        actions={
          can('records.write') && (
            <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
              New Note
            </Button>
          )
        }
      />

      <div className="max-w-sm">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search notes by title, content, or category..."
          leftIcon={<Search className="h-4 w-4" />}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<StickyNote className="h-6 w-6" />}
          title="No notes found"
          description="Create a workspace note or pin important operational reminders."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((note) => (
            <Card
              key={note.id}
              className={`flex flex-col justify-between p-5 ${
                note.is_pinned ? 'border-indigo-500/40 ring-1 ring-indigo-500/15' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <Badge variant={note.is_pinned ? 'primary' : 'default'}>{note.category}</Badge>
                  <div className="flex items-center gap-1">
                    {can('records.write') && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={note.is_pinned ? 'Unpin note' : 'Pin note'}
                          onClick={() => updateItem({ id: note.id, data: { is_pinned: !note.is_pinned } })}
                        >
                          {note.is_pinned ? (
                            <PinOff className="h-3.5 w-3.5 text-indigo-500" />
                          ) : (
                            <Pin className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Edit note" onClick={() => openEdit(note)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                    {can('records.delete') && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete note"
                        onClick={() => setDeleting(note)}
                        className="text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <h3 className="text-sm font-semibold text-text-primary">{note.title}</h3>
                <p className="mt-2 text-xs text-text-secondary whitespace-pre-wrap line-clamp-6">
                  {note.content}
                </p>
              </div>
              <p className="mt-4 text-[11px] text-text-muted">Updated {formatDateTime(note.updated_at)}</p>
            </Card>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Note' : 'New Note'}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Title" required {...form.register('title')} error={form.formState.errors.title?.message} />
          <Input label="Category" required {...form.register('category')} error={form.formState.errors.category?.message} />
          <Textarea label="Content" {...form.register('content')} rows={5} />
          <label className="flex items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
            <input type="checkbox" {...form.register('is_pinned')} className="rounded" />
            Pin this note to the top
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Save Note' : 'Create Note'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Note"
        description={`Delete note "${deleting?.title}"?`}
        confirmLabel="Delete Note"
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
