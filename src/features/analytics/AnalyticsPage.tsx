import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  BreakdownPieChart,
  GrowthLineChart,
  PerformanceBarChart,
  RevenueAreaChart,
} from '@/components/charts/AnalyticsCharts';
import { exportToCsv } from '@/lib/csv';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatCurrency } from '@/lib/utils';
import { customerService, orderService, productService } from '@/services/domainServices';
import { listWorkspaceMembers } from '@/services/workspaceService';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function AnalyticsPage() {
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const [tab, setTab] = useState('revenue');
  const enabled = Boolean(workspaceId && isSupabaseConfigured);

  const ordersQ = useQuery({ queryKey: ['orders', workspaceId], queryFn: () => orderService.list(workspaceId), enabled });
  const customersQ = useQuery({ queryKey: ['customers', workspaceId], queryFn: () => customerService.list(workspaceId), enabled });
  const productsQ = useQuery({ queryKey: ['products', workspaceId], queryFn: () => productService.list(workspaceId), enabled });
  const membersQ = useQuery({ queryKey: ['workspace-members', workspaceId], queryFn: () => listWorkspaceMembers(workspaceId), enabled });

  const revenueByMonth = useMemo(() => {
    const map = new Map<string, number>();
    (ordersQ.data ?? []).forEach((o) => {
      const m = format(parseISO(o.ordered_at), 'MMM yyyy');
      map.set(m, (map.get(m) ?? 0) + Number(o.total_amount));
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [ordersQ.data]);

  const productStockData = useMemo(
    () =>
      (productsQ.data ?? []).slice(0, 10).map((p) => ({
        name: p.sku,
        value: p.stock_quantity,
      })),
    [productsQ.data],
  );

  const customerStatusData = useMemo(() => {
    const counts = new Map<string, number>();
    (customersQ.data ?? []).forEach((c) => counts.set(c.status, (counts.get(c.status) ?? 0) + 1));
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [customersQ.data]);

  const roleData = useMemo(() => {
    const counts = new Map<string, number>();
    (membersQ.data ?? []).forEach((m) => counts.set(m.role, (counts.get(m.role) ?? 0) + 1));
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [membersQ.data]);

  const handleExport = () => {
    exportToCsv('nexora-analytics-revenue', revenueByMonth, [
      { key: 'name', header: 'Month' },
      { key: 'value', header: 'Revenue' },
    ]);
  };

  const totalRev = (ordersQ.data ?? []).reduce((s, o) => s + Number(o.total_amount), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Deep-dive metrics across revenue, users, products, customers, and orders."
        actions={
          <Button variant="outline" onClick={handleExport} leftIcon={<Download className="h-4 w-4" />}>
            Export Summary CSV
          </Button>
        }
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'revenue', label: 'Revenue' },
          { id: 'users', label: 'Users' },
          { id: 'products', label: 'Products' },
          { id: 'customers', label: 'Customers' },
          { id: 'orders', label: 'Orders' },
        ]}
      />

      {tab === 'revenue' && (
        <Card>
          <CardHeader
            title={`Total Recorded Revenue: ${formatCurrency(totalRev)}`}
            description="Revenue trajectory grouped by order month"
          />
          <CardContent>
            {revenueByMonth.length === 0 ? (
              <EmptyState title="No revenue data yet" description="Orders will generate monthly revenue analytics." />
            ) : (
              <RevenueAreaChart data={revenueByMonth} height={340} />
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'users' && (
        <Card>
          <CardHeader title="Workspace Member Roles" description="Distribution of active team permissions" />
          <CardContent>
            {roleData.length === 0 ? (
              <EmptyState title="No team members" description="Invite team members to inspect role distribution." />
            ) : (
              <BreakdownPieChart data={roleData} height={340} />
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'products' && (
        <Card>
          <CardHeader title="Product Inventory Levels" description="Current stock quantities by SKU" />
          <CardContent>
            {productStockData.length === 0 ? (
              <EmptyState title="No products yet" description="Add products to analyze stock availability." />
            ) : (
              <PerformanceBarChart data={productStockData} height={340} label="Stock Units" />
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'customers' && (
        <Card>
          <CardHeader title="Customer Lifecycle Status" description="Active, lead, inactive, and churned segments" />
          <CardContent>
            {customerStatusData.length === 0 ? (
              <EmptyState title="No customers yet" description="Add customers to analyze segmentation." />
            ) : (
              <BreakdownPieChart data={customerStatusData} height={340} />
            )}
          </CardContent>
        </Card>
      )}

      {tab === 'orders' && (
        <Card>
          <CardHeader title="Order Volume Trend" description="Monthly revenue and order performance" />
          <CardContent>
            {revenueByMonth.length === 0 ? (
              <EmptyState title="No orders yet" description="Create orders to analyze order trends." />
            ) : (
              <GrowthLineChart data={revenueByMonth} height={340} />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
