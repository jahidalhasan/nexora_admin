import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare,
  Database,
  DollarSign,
  FolderKanban,
  Package,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  UserCog,
  Users,
} from 'lucide-react';
import { subDays, format, parseISO, isAfter } from 'date-fns';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  BreakdownPieChart,
  GrowthLineChart,
  PerformanceBarChart,
  RevenueAreaChart,
  type SeriesDatum,
} from '@/components/charts/AnalyticsCharts';
import { usePermissions } from '@/hooks/usePermissions';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getErrorMessage } from '@/lib/errors';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import {
  customerService,
  orderService,
  productService,
  projectService,
  taskService,
} from '@/services/domainServices';
import { listWorkspaceMembers, seedWorkspaceSampleData } from '@/services/workspaceService';
import { useWorkspaceStore } from '@/stores/workspaceStore';

type DateRangeKey = '7d' | '30d' | '90d' | 'all';

export function DashboardPage() {
  const workspace = useWorkspaceStore((s) => s.activeWorkspace);
  const workspaceId = workspace?.id ?? '';
  const { isAtLeast } = usePermissions();
  const queryClient = useQueryClient();
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [seeding, setSeeding] = useState(false);

  const enabled = Boolean(workspaceId && isSupabaseConfigured);

  const customersQ = useQuery({
    queryKey: ['customers', workspaceId],
    queryFn: () => customerService.list(workspaceId),
    enabled,
  });
  const productsQ = useQuery({
    queryKey: ['products', workspaceId],
    queryFn: () => productService.list(workspaceId),
    enabled,
  });
  const ordersQ = useQuery({
    queryKey: ['orders', workspaceId],
    queryFn: () => orderService.list(workspaceId),
    enabled,
  });
  const tasksQ = useQuery({
    queryKey: ['tasks', workspaceId],
    queryFn: () => taskService.list(workspaceId),
    enabled,
  });
  const projectsQ = useQuery({
    queryKey: ['projects', workspaceId],
    queryFn: () => projectService.list(workspaceId),
    enabled,
  });
  const membersQ = useQuery({
    queryKey: ['workspace-members', workspaceId],
    queryFn: () => listWorkspaceMembers(workspaceId),
    enabled,
  });

  const isLoading =
    customersQ.isLoading ||
    productsQ.isLoading ||
    ordersQ.isLoading ||
    tasksQ.isLoading ||
    projectsQ.isLoading;

  const [anchorDate] = useState(() => new Date());

  const cutoffDate = useMemo(() => {
    if (dateRange === 'all') return null;
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90;
    return subDays(anchorDate, days);
  }, [dateRange, anchorDate]);

  const filteredOrders = useMemo(() => {
    const orders = ordersQ.data ?? [];
    if (!cutoffDate) return orders;
    return orders.filter((o) => isAfter(parseISO(o.ordered_at), cutoffDate));
  }, [ordersQ.data, cutoffDate]);

  const filteredCustomers = useMemo(() => {
    const customers = customersQ.data ?? [];
    if (!cutoffDate) return customers;
    return customers.filter((c) => isAfter(parseISO(c.created_at), cutoffDate));
  }, [customersQ.data, cutoffDate]);

  const totalRevenue = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
        .reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
    [filteredOrders],
  );

  const pendingTasks = useMemo(
    () => (tasksQ.data ?? []).filter((t) => t.status !== 'done').length,
    [tasksQ.data],
  );

  const activeProjects = useMemo(
    () => (projectsQ.data ?? []).filter((p) => p.status === 'active' || p.status === 'planning').length,
    [projectsQ.data],
  );

  const monthlyRevenueData: SeriesDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    filteredOrders.forEach((order) => {
      const month = format(parseISO(order.ordered_at), 'MMM yyyy');
      map.set(month, (map.get(month) ?? 0) + Number(order.total_amount || 0));
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredOrders]);

  const growthData: SeriesDatum[] = useMemo(() => {
    const map = new Map<string, { customers: number; orders: number }>();
    filteredCustomers.forEach((c) => {
      const label = format(parseISO(c.created_at), 'MMM d');
      const cur = map.get(label) ?? { customers: 0, orders: 0 };
      cur.customers += 1;
      map.set(label, cur);
    });
    filteredOrders.forEach((o) => {
      const label = format(parseISO(o.ordered_at), 'MMM d');
      const cur = map.get(label) ?? { customers: 0, orders: 0 };
      cur.orders += 1;
      map.set(label, cur);
    });
    return Array.from(map.entries()).map(([name, vals]) => ({
      name,
      value: vals.customers,
      secondary: vals.orders,
    }));
  }, [filteredCustomers, filteredOrders]);

  const orderStatusData: SeriesDatum[] = useMemo(() => {
    const counts = new Map<string, number>();
    filteredOrders.forEach((o) => {
      counts.set(o.status, (counts.get(o.status) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredOrders]);

  const taskStatusData: SeriesDatum[] = useMemo(() => {
    const counts = new Map<string, number>();
    (tasksQ.data ?? []).forEach((t) => {
      const label = t.status.replace('_', ' ');
      counts.set(label, (counts.get(label) ?? 0) + 1);
    });
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [tasksQ.data]);

  const isEmptyDatabase =
    !isLoading &&
    (customersQ.data?.length ?? 0) === 0 &&
    (productsQ.data?.length ?? 0) === 0 &&
    (ordersQ.data?.length ?? 0) === 0 &&
    (projectsQ.data?.length ?? 0) === 0;

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['customers', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['products', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['orders', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['tasks', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['projects', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['workspace-members', workspaceId] });
    toast.success('Dashboard metrics refreshed');
  };

  const handleSeedSample = async () => {
    if (!workspaceId) return;
    setSeeding(true);
    try {
      await seedWorkspaceSampleData(workspaceId);
      handleRefresh();
      toast.success('Sample dataset added to your workspace');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to seed sample data'));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={workspace ? `${workspace.name} Overview` : 'Nexora Admin Overview'}
        description="Real-time operational metrics calculated directly from your workspace database."
        actions={
          <>
            <div className="w-40">
              <Select
                aria-label="Date range filter"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
                options={[
                  { value: '7d', label: 'Last 7 days' },
                  { value: '30d', label: 'Last 30 days' },
                  { value: '90d', label: 'Last 90 days' },
                  { value: 'all', label: 'All time' },
                ]}
              />
            </div>
            <Button
              variant="outline"
              size="md"
              onClick={handleRefresh}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      {!isSupabaseConfigured && (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Connect Supabase to view live workspace data"
          description="Nexora Admin never displays fake business metrics. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env and apply the SQL migrations in supabase/migrations/."
          action={
            <Link to="/settings?tab=integrations">
              <Button variant="primary" size="sm">
                View Integration Status
              </Button>
            </Link>
          }
        />
      )}

      {isSupabaseConfigured && isEmptyDatabase && (
        <Card className="border-indigo-500/30 bg-indigo-500/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Your workspace is empty</h3>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Create records in any module or optionally load a clearly labeled sample dataset to explore charts and workflows.
                </p>
              </div>
            </div>
            {isAtLeast('admin') && (
              <Button size="sm" loading={seeding} onClick={handleSeedSample}>
                Load Sample Dataset
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <StatCard
          label="Team Members"
          value={formatNumber(membersQ.data?.length ?? 0)}
          icon={<UserCog className="h-5 w-5" />}
          loading={membersQ.isLoading}
        />
        <StatCard
          label="Customers"
          value={formatNumber(filteredCustomers.length)}
          icon={<Users className="h-5 w-5" />}
          loading={customersQ.isLoading}
        />
        <StatCard
          label="Products"
          value={formatNumber(productsQ.data?.length ?? 0)}
          icon={<Package className="h-5 w-5" />}
          loading={productsQ.isLoading}
        />
        <StatCard
          label="Orders"
          value={formatNumber(filteredOrders.length)}
          icon={<ShoppingCart className="h-5 w-5" />}
          loading={ordersQ.isLoading}
        />
        <StatCard
          label="Revenue"
          value={formatCurrency(totalRevenue)}
          icon={<DollarSign className="h-5 w-5" />}
          loading={ordersQ.isLoading}
          accentClass="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          label="Pending Tasks"
          value={formatNumber(pendingTasks)}
          icon={<CheckSquare className="h-5 w-5" />}
          loading={tasksQ.isLoading}
          accentClass="bg-amber-500/10 text-amber-600 dark:text-amber-400"
        />
        <StatCard
          label="Active Projects"
          value={formatNumber(activeProjects)}
          icon={<FolderKanban className="h-5 w-5" />}
          loading={projectsQ.isLoading}
          accentClass="bg-violet-500/10 text-violet-600 dark:text-violet-400"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Revenue Overview" description="Monthly order revenue in selected window" />
          <CardContent>
            {monthlyRevenueData.length === 0 ? (
              <EmptyState title="No revenue data" description="Orders recorded in this period will appear here." />
            ) : (
              <RevenueAreaChart data={monthlyRevenueData} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Customer & Order Growth" description="Daily new customers vs orders" />
          <CardContent>
            {growthData.length === 0 ? (
              <EmptyState title="No growth data" description="Customer and order signups will plot over time." />
            ) : (
              <GrowthLineChart data={growthData} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Task Pipeline Distribution" description="Tasks across workflow stages" />
          <CardContent>
            {taskStatusData.length === 0 ? (
              <EmptyState title="No tasks yet" description="Create tasks in the Tasks board to track execution." />
            ) : (
              <PerformanceBarChart data={taskStatusData} label="Tasks" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Order Status Breakdown" description="Distribution of order fulfillment statuses" />
          <CardContent>
            {orderStatusData.length === 0 ? (
              <EmptyState title="No orders yet" description="Create orders to visualize fulfillment breakdown." />
            ) : (
              <BreakdownPieChart data={orderStatusData} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader
          title="Recent Orders & Transactions"
          description="Latest orders placed inside this workspace"
          action={
            <Link to="/orders" className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              View all orders
            </Link>
          }
        />
        <CardContent className="p-0">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No recent transactions" description="New orders will appear in real time." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-bg-muted/50 text-xs font-semibold uppercase text-text-muted">
                  <tr className="border-b border-border-subtle">
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredOrders.slice(0, 6).map((order) => (
                    <tr key={order.id} className="hover:bg-bg-muted/30">
                      <td className="px-5 py-3 font-medium text-text-primary">{order.order_number}</td>
                      <td className="px-5 py-3 text-text-secondary">{order.customer?.name ?? 'Walk-in'}</td>
                      <td className="px-5 py-3">
                        <Badge variant="primary" dot>{order.status}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <Badge variant={order.payment_status === 'paid' ? 'success' : 'warning'}>
                          {order.payment_status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-text-muted">{formatDate(order.ordered_at)}</td>
                      <td className="px-5 py-3 text-right font-semibold text-text-primary">
                        {formatCurrency(order.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
