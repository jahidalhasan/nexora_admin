import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Download, Edit2, Eye, Plus, Trash2, Upload } from 'lucide-react';
import { z } from 'zod';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { CsvImportModal } from '@/components/common/CsvImportModal';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkspaceCrud } from '@/hooks/useWorkspaceCrud';
import { exportToCsv } from '@/lib/csv';
import { formatCurrency, formatDate } from '@/lib/utils';
import { customerSchema, type CustomerInput } from '@/schemas/commerce';
import { customerService, orderService } from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { Customer, CustomerStatus } from '@/types/database';

const statusBadge: Record<CustomerStatus, BadgeVariant> = {
  active: 'success',
  lead: 'primary',
  inactive: 'default',
  churned: 'danger',
};

const csvCustomerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().optional(),
  company: z.string().optional(),
  country: z.string().optional(),
  status: z.enum(['active', 'inactive', 'lead', 'churned']).default('active'),
});

export function CustomersPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';

  const { items, isLoading, error, refetch, createItem, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<Customer, Partial<Customer> & { name: string; email: string }>(
      'customers',
      'Customer',
      customerService,
      (c) => c.name,
    );

  const ordersQ = useQuery({
    queryKey: ['orders', workspaceId],
    queryFn: () => orderService.list(workspaceId),
    enabled: Boolean(workspaceId),
  });

  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);

  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      company: '',
      status: 'active',
      country: '',
      address: '',
      notes: '',
    },
  });

  const filtered = useMemo(
    () => (statusFilter === 'all' ? items : items.filter((c) => c.status === statusFilter)),
    [items, statusFilter],
  );

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      email: '',
      phone: '',
      company: '',
      status: 'active',
      country: '',
      address: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (customer: Customer) => {
    setEditing(customer);
    form.reset({
      name: customer.name,
      email: customer.email,
      phone: customer.phone ?? '',
      company: customer.company ?? '',
      status: customer.status,
      country: customer.country ?? '',
      address: customer.address ?? '',
      notes: customer.notes ?? '',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: CustomerInput) => {
    if (editing) {
      await updateItem({ id: editing.id, data: values });
    } else {
      await createItem({ ...values, created_by: user?.id ?? null });
    }
    setFormOpen(false);
  };

  const handleBulkImport = async (rows: Array<z.infer<typeof csvCustomerSchema>>) => {
    for (const row of rows) {
      await createItem({ ...row, created_by: user?.id ?? null });
    }
    toast.success(`Imported ${rows.length} customer(s)`);
  };

  const columns: LegacyColumnDef<Customer, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Customer',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-text-primary">{row.original.name}</p>
          <p className="text-xs text-text-muted">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'company',
      header: 'Company',
      cell: ({ row }) => row.original.company || '—',
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge variant={statusBadge[row.original.status]} dot>
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: 'total_spent',
      header: 'Total Spent',
      cell: ({ row }) => (
        <span className="font-medium">{formatCurrency(row.original.total_spent)}</span>
      ),
    },
    {
      accessorKey: 'created_at',
      header: 'Added',
      cell: ({ row }) => <span className="text-text-muted">{formatDate(row.original.created_at)}</span>,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="icon"
            aria-label="View customer details"
            onClick={() => setSelected(row.original)}
          >
            <Eye className="h-4 w-4" />
          </Button>
          {can('records.write') && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Edit customer"
              onClick={() => openEdit(row.original)}
            >
              <Edit2 className="h-4 w-4" />
            </Button>
          )}
          {can('records.delete') && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete customer"
              onClick={() => setDeleting(row.original)}
              className="text-rose-500 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const customerOrders = useMemo(
    () => (selected ? (ordersQ.data ?? []).filter((o) => o.customer_id === selected.id) : []),
    [ordersQ.data, selected],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage customer directory, contact records, notes, and lifetime spend."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv('nexora-customers', filtered as unknown as Record<string, unknown>[], [
                  { key: 'name', header: 'Name' },
                  { key: 'email', header: 'Email' },
                  { key: 'phone', header: 'Phone' },
                  { key: 'company', header: 'Company' },
                  { key: 'status', header: 'Status' },
                  { key: 'country', header: 'Country' },
                  { key: 'total_spent', header: 'Total Spent' },
                ])
              }
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
            {can('records.write') && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setImportOpen(true)}
                  leftIcon={<Upload className="h-4 w-4" />}
                >
                  Import CSV
                </Button>
                <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
                  Add Customer
                </Button>
              </>
            )}
          </>
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        onRowClick={setSelected}
        searchPlaceholder="Search customers by name, email, company..."
        toolbarExtra={
          <div className="w-40">
            <Select
              aria-label="Filter by customer status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'active', label: 'Active' },
                { value: 'lead', label: 'Lead' },
                { value: 'inactive', label: 'Inactive' },
                { value: 'churned', label: 'Churned' },
              ]}
            />
          </div>
        }
      />

      {/* Create/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Customer' : 'Add Customer'}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Full Name"
              required
              {...form.register('name')}
              error={form.formState.errors.name?.message}
            />
            <Input
              label="Email"
              type="email"
              required
              {...form.register('email')}
              error={form.formState.errors.email?.message}
            />
            <Input label="Phone" {...form.register('phone')} />
            <Input label="Company" {...form.register('company')} />
            <Select
              label="Status"
              {...form.register('status')}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'lead', label: 'Lead' },
                { value: 'inactive', label: 'Inactive' },
                { value: 'churned', label: 'Churned' },
              ]}
            />
            <Input label="Country" {...form.register('country')} />
          </div>
          <Input label="Address" {...form.register('address')} />
          <Textarea label="Notes" {...form.register('notes')} rows={3} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Save Changes' : 'Create Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Details Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        description={selected?.email}
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border-subtle p-4 text-xs">
              <div>
                <p className="text-text-muted">Company</p>
                <p className="mt-0.5 font-medium text-text-primary">{selected.company || '—'}</p>
              </div>
              <div>
                <p className="text-text-muted">Phone</p>
                <p className="mt-0.5 font-medium text-text-primary">{selected.phone || '—'}</p>
              </div>
              <div>
                <p className="text-text-muted">Country</p>
                <p className="mt-0.5 font-medium text-text-primary">{selected.country || '—'}</p>
              </div>
              <div>
                <p className="text-text-muted">Lifetime Spend</p>
                <p className="mt-0.5 font-semibold text-indigo-600 dark:text-indigo-400">
                  {formatCurrency(selected.total_spent)}
                </p>
              </div>
            </div>

            {selected.notes && (
              <div>
                <p className="text-xs font-semibold text-text-muted uppercase mb-1">Notes</p>
                <p className="rounded-xl bg-bg-muted/50 p-3 text-xs text-text-secondary whitespace-pre-wrap">
                  {selected.notes}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-text-muted uppercase mb-2">
                Order History ({customerOrders.length})
              </p>
              {customerOrders.length === 0 ? (
                <p className="text-xs text-text-muted">No orders linked to this customer yet.</p>
              ) : (
                <div className="space-y-2">
                  {customerOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between rounded-lg border border-border-subtle px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-text-primary">{ord.order_number}</p>
                        <p className="text-text-muted">{formatDate(ord.ordered_at)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{formatCurrency(ord.total_amount)}</p>
                        <Badge variant="primary">{ord.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Customers from CSV"
        expectedHeaders={['name', 'email', 'phone', 'company', 'country', 'status']}
        schema={csvCustomerSchema}
        onImport={handleBulkImport}
      />

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Customer"
        description={`Are you sure you want to delete "${deleting?.name}"? This action cannot be undone.`}
        confirmLabel="Delete Customer"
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
