import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { exportToCsv } from '@/lib/csv';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatDateTime } from '@/lib/utils';
import {
  customerService,
  employeeService,
  orderService,
  productService,
  projectService,
  reportService,
  taskService,
} from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

type ReportModule = 'customers' | 'products' | 'orders' | 'employees' | 'projects' | 'tasks';

export function ReportsPage() {
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [moduleType, setModuleType] = useState<ReportModule>('orders');
  const [reportName, setReportName] = useState('Monthly Operations Report');
  const [generating, setGenerating] = useState(false);

  const historyQ = useQuery({
    queryKey: ['reports', workspaceId],
    queryFn: () => reportService.list(workspaceId),
    enabled: Boolean(workspaceId && isSupabaseConfigured),
  });

  const handleGenerate = async (formatType: 'csv' | 'pdf') => {
    if (!workspaceId || !isSupabaseConfigured) {
      toast.error('Connect Supabase and select a workspace to generate reports.');
      return;
    }

    setGenerating(true);
    try {
      let rowCount = 0;
      if (moduleType === 'customers') {
        const rows = await customerService.list(workspaceId);
        rowCount = rows.length;
        if (formatType === 'csv') {
          exportToCsv(`report-customers`, rows as unknown as Record<string, unknown>[], [
            { key: 'name', header: 'Name' },
            { key: 'email', header: 'Email' },
            { key: 'company', header: 'Company' },
            { key: 'status', header: 'Status' },
            { key: 'total_spent', header: 'Total Spent' },
          ]);
        }
      } else if (moduleType === 'products') {
        const rows = await productService.list(workspaceId);
        rowCount = rows.length;
        if (formatType === 'csv') {
          exportToCsv(`report-products`, rows as unknown as Record<string, unknown>[], [
            { key: 'name', header: 'Product' },
            { key: 'sku', header: 'SKU' },
            { key: 'price', header: 'Price' },
            { key: 'stock_quantity', header: 'Stock' },
            { key: 'status', header: 'Status' },
          ]);
        }
      } else if (moduleType === 'orders') {
        const rows = await orderService.list(workspaceId);
        rowCount = rows.length;
        if (formatType === 'csv') {
          exportToCsv(`report-orders`, rows as unknown as Record<string, unknown>[], [
            { key: 'order_number', header: 'Order Number' },
            { key: 'status', header: 'Status' },
            { key: 'payment_status', header: 'Payment Status' },
            { key: 'total_amount', header: 'Total Amount' },
            { key: 'ordered_at', header: 'Ordered At' },
          ]);
        }
      } else if (moduleType === 'employees') {
        const rows = await employeeService.list(workspaceId);
        rowCount = rows.length;
        if (formatType === 'csv') {
          exportToCsv(`report-employees`, rows as unknown as Record<string, unknown>[], [
            { key: 'full_name', header: 'Full Name' },
            { key: 'email', header: 'Email' },
            { key: 'department', header: 'Department' },
            { key: 'job_title', header: 'Job Title' },
            { key: 'status', header: 'Status' },
          ]);
        }
      } else if (moduleType === 'projects') {
        const rows = await projectService.list(workspaceId);
        rowCount = rows.length;
        if (formatType === 'csv') {
          exportToCsv(`report-projects`, rows as unknown as Record<string, unknown>[], [
            { key: 'name', header: 'Project' },
            { key: 'status', header: 'Status' },
            { key: 'priority', header: 'Priority' },
            { key: 'progress', header: 'Progress %' },
          ]);
        }
      } else {
        const rows = await taskService.list(workspaceId);
        rowCount = rows.length;
        if (formatType === 'csv') {
          exportToCsv(`report-tasks`, rows as unknown as Record<string, unknown>[], [
            { key: 'title', header: 'Task' },
            { key: 'status', header: 'Status' },
            { key: 'priority', header: 'Priority' },
            { key: 'due_date', header: 'Due Date' },
          ]);
        }
      }

      await reportService.create({
        workspace_id: workspaceId,
        name: reportName.trim() || `${moduleType} report`,
        report_type: moduleType,
        filters: {},
        format: formatType,
        row_count: rowCount,
        generated_by: user?.id ?? null,
      });

      await queryClient.invalidateQueries({ queryKey: ['reports', workspaceId] });

      if (formatType === 'pdf') {
        window.print();
      }
      toast.success(`Generated ${formatType.toUpperCase()} report (${rowCount} records)`);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Build exportable CSV and print-ready PDF operational reports with audit history."
      />

      <Card>
        <CardHeader title="Generate New Report" description="Select module dataset and export format" />
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Input
              label="Report Title"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
            />
            <Select
              label="Dataset Module"
              value={moduleType}
              onChange={(e) => setModuleType(e.target.value as ReportModule)}
              options={[
                { value: 'orders', label: 'Orders & Revenue' },
                { value: 'customers', label: 'Customers Directory' },
                { value: 'products', label: 'Products & Inventory' },
                { value: 'employees', label: 'Employee Directory' },
                { value: 'projects', label: 'Projects Portfolio' },
                { value: 'tasks', label: 'Tasks Backlog' },
              ]}
            />
            <div className="flex items-end gap-2">
              <Button
                loading={generating}
                onClick={() => handleGenerate('csv')}
                leftIcon={<Download className="h-4 w-4" />}
              >
                Export CSV
              </Button>
              <Button
                variant="outline"
                loading={generating}
                onClick={() => handleGenerate('pdf')}
                leftIcon={<Printer className="h-4 w-4" />}
              >
                Print / PDF
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Report History" description="Previously generated reports in this workspace" />
        <CardContent>
          {(historyQ.data ?? []).length === 0 ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title="No reports generated yet"
              description="Generate a CSV or PDF report above to track export history."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-bg-muted/50 text-xs font-semibold uppercase text-text-muted">
                  <tr className="border-b border-border-subtle">
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Module</th>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Rows</th>
                    <th className="px-4 py-3">Generated At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {(historyQ.data ?? []).map((rep) => (
                    <tr key={rep.id}>
                      <td className="px-4 py-3 font-medium text-text-primary">{rep.name}</td>
                      <td className="px-4 py-3 capitalize text-text-secondary">{rep.report_type}</td>
                      <td className="px-4 py-3">
                        <Badge variant="primary">{rep.format.toUpperCase()}</Badge>
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{rep.row_count}</td>
                      <td className="px-4 py-3 text-text-muted">{formatDateTime(rep.created_at)}</td>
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
