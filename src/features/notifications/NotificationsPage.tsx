import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatDateTime } from '@/lib/utils';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';

export function NotificationsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all');

  const notificationsQ = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => listNotifications(user?.id ?? ''),
    enabled: Boolean(user?.id && isSupabaseConfigured),
  });

  const items = notificationsQ.data ?? [];
  const filtered = filter === 'unread' ? items.filter((n) => !n.is_read) : items;

  const handleMarkAll = async () => {
    if (!user?.id) return;
    await markAllNotificationsRead(user.id);
    await queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
    toast.success('All notifications marked as read');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Stay informed on workspace invites, task updates, and system alerts."
        actions={
          <Button
            variant="outline"
            onClick={handleMarkAll}
            disabled={items.every((i) => i.is_read)}
            leftIcon={<CheckCheck className="h-4 w-4" />}
          >
            Mark All Read
          </Button>
        }
      />

      <Tabs
        activeTab={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: 'All', badge: items.length },
          { id: 'unread', label: 'Unread', badge: items.filter((i) => !i.is_read).length },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications"
          description="You are all caught up."
        />
      ) : (
        <Card className="divide-y divide-border-subtle">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${
                !n.is_read ? 'bg-indigo-500/5' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-text-primary">{n.title}</span>
                  <Badge variant={n.is_read ? 'default' : 'primary'}>
                    {n.is_read ? 'Read' : 'Unread'}
                  </Badge>
                </div>
                <p className="text-xs text-text-secondary">{n.message}</p>
                <p className="text-[11px] text-text-muted">{formatDateTime(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await markNotificationRead(n.id);
                    await queryClient.invalidateQueries({ queryKey: ['notifications', user?.id] });
                  }}
                >
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
