import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatDateTime } from '@/lib/utils';
import { listActivityLogs } from '@/services/activityService';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { ActivityLog } from '@/types/database';

const actionBadge: Record<string, BadgeVariant> = {
  create: 'success',
  update: 'primary',
  delete: 'danger',
  seed: 'violet',
};

export function ActivityLogsPage() {
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const [actionFilter, setActionFilter] = useState('all');

  const logsQ = useQuery({
    queryKey: ['activity-logs', workspaceId],
    queryFn: () => listActivityLogs(workspaceId, 200),
    enabled: Boolean(workspaceId && isSupabaseConfigured),
  });

  const filtered = useMemo(() => {
    const items = logsQ.data ?? [];
    return actionFilter === 'all' ? items : items.filter((l) => l.action === actionFilter);
  }, [logsQ.data, actionFilter]);

  const columns: LegacyColumnDef<ActivityLog, unknown>[] = [
    {
      accessorKey: 'actor_name',
      header: 'Actor',
      cell: ({ row }) => (
        <span className="font-medium text-text-primary">
          {row.original.actor_name || 'System'}
        </span>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Action',
      cell: ({ row }) => (
        <Badge variant={actionBadge[row.original.action] ?? 'default'}>
          {row.original.action}
        </Badge>
      ),
    },
    {
      accessorKey: 'entity_type',
      header: 'Module',
      cell: ({ row }) => <span className="capitalize">{row.original.entity_type}</span>,
    },
    {
      accessorKey: 'entity_name',
      header: 'Record',
      cell: ({ row }) => row.original.entity_name || row.original.entity_id || '—',
    },
    {
      accessorKey: 'created_at',
      header: 'Timestamp',
      cell: ({ row }) => <span className="text-text-muted">{formatDateTime(row.original.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Logs"
        description="Chronological workspace audit log tracking create, update, and delete events."
      />

      <DataTable
        data={filtered}
        columns={columns}
        isLoading={logsQ.isLoading}
        onRetry={logsQ.refetch}
        searchPlaceholder="Search actor, module, or record..."
        toolbarExtra={
          <div className="w-40">
            <Select
              aria-label="Filter by action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Actions' },
                { value: 'create', label: 'Create' },
                { value: 'update', label: 'Update' },
                { value: 'delete', label: 'Delete' },
                { value: 'seed', label: 'Seed' },
              ]}
            />
          </div>
        }
      />
    </div>
  );
}
