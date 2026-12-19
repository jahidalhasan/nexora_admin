import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/errors';
import { logActivity } from '@/services/activityService';
import type { WorkspaceCrudService } from '@/services/crudService';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function useWorkspaceCrud<
  TRow extends { id: string },
  TInsert extends Record<string, unknown>,
  TUpdate extends Record<string, unknown> = Partial<TInsert>,
>(
  entityKey: string,
  entityLabel: string,
  service: WorkspaceCrudService<TRow, TInsert, TUpdate>,
  getRecordName?: (row: TRow) => string,
) {
  const queryClient = useQueryClient();
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);

  const queryKey = [entityKey, workspaceId] as const;

  const listQuery = useQuery({
    queryKey,
    queryFn: () => service.list(workspaceId ?? ''),
    enabled: Boolean(workspaceId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: ['activity-logs', workspaceId] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: TInsert) => {
      if (!workspaceId) throw new Error('No active workspace selected.');
      return service.create({ ...payload, workspace_id: workspaceId });
    },
    onSuccess: (created) => {
      toast.success(`${entityLabel} created`);
      if (workspaceId) {
        logActivity({
          workspaceId,
          actorId: user?.id,
          actorName: profile?.full_name || user?.email,
          action: 'create',
          entityType: entityKey,
          entityId: created.id,
          entityName: getRecordName ? getRecordName(created) : created.id,
        });
      }
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err, `Failed to create ${entityLabel.toLowerCase()}`)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: TUpdate }) => {
      if (!workspaceId) throw new Error('No active workspace selected.');
      return service.update(id, workspaceId, data);
    },
    onSuccess: (updated) => {
      toast.success(`${entityLabel} updated`);
      if (workspaceId) {
        logActivity({
          workspaceId,
          actorId: user?.id,
          actorName: profile?.full_name || user?.email,
          action: 'update',
          entityType: entityKey,
          entityId: updated.id,
          entityName: getRecordName ? getRecordName(updated) : updated.id,
        });
      }
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err, `Failed to update ${entityLabel.toLowerCase()}`)),
  });

  const removeMutation = useMutation({
    mutationFn: (row: TRow) => {
      if (!workspaceId) throw new Error('No active workspace selected.');
      return service.remove(row.id, workspaceId);
    },
    onSuccess: (_data, row) => {
      toast.success(`${entityLabel} deleted`);
      if (workspaceId) {
        logActivity({
          workspaceId,
          actorId: user?.id,
          actorName: profile?.full_name || user?.email,
          action: 'delete',
          entityType: entityKey,
          entityId: row.id,
          entityName: getRecordName ? getRecordName(row) : row.id,
        });
      }
      invalidate();
    },
    onError: (err) => toast.error(getErrorMessage(err, `Failed to delete ${entityLabel.toLowerCase()}`)),
  });

  return {
    items: listQuery.data ?? [],
    isLoading: listQuery.isLoading,
    error: listQuery.error ? getErrorMessage(listQuery.error) : null,
    refetch: listQuery.refetch,
    createItem: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateItem: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    removeItem: removeMutation.mutateAsync,
    isRemoving: removeMutation.isPending,
  };
}
