import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Download, Edit2, Eye, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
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
import { getErrorMessage } from '@/lib/errors';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { orderSchema, type OrderInput } from '@/schemas/commerce';
import { createOrderWithItems, customerService, orderService, productService } from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { Order, OrderStatus, PaymentStatus } from '@/types/database';

const orderStatusBadge: Record<OrderStatus, BadgeVariant> = {
  pending: 'warning',
  processing: 'primary',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'danger',
  refunded: 'default',
};

const paymentBadge: Record<PaymentStatus, BadgeVariant> = {
  paid: 'success',
  unpaid: 'warning',
  partially_paid: 'info',
  refunded: 'default',
  failed: 'danger',
};

interface DraftLineItem {
  productId: string;
  quantity: number;
}

export function OrdersPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const queryClient = useQueryClient();

  const { items, isLoading, error, refetch, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<Order, Partial<Order> & { order_number: string }>(
      'orders',
      'Order',
      orderService,
      (o) => o.order_number,
    );

  const customersQ = useQuery({
    queryKey: ['customers', workspaceId],
    queryFn: () => customerService.list(workspaceId),
    enabled: Boolean(workspaceId),
  });
  const productsQ = useQuery({
    queryKey: ['products', workspaceId],
    queryFn: () => productService.list(workspaceId),
    enabled: Boolean(workspaceId),
  });

  const [statusFilter, setStatusFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Order | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState<Order | null>(null);
  const [draftItems, setDraftItems] = useState<DraftLineItem[]>([]);

  const form = useForm<OrderInput>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      order_number: '',
      customer_id: '',
      status: 'pending',
      payment_status: 'unpaid',
      tax_amount: 0,
      discount_amount: 0,
      shipping_address: '',
      notes: '',
    },
  });

  const filtered = useMemo(
    () => (statusFilter === 'all' ? items : items.filter((o) => o.status === statusFilter)),
    [items, statusFilter],
  );

  const openCreate = () => {
    setEditing(null);
    setDraftItems([]);
    form.reset({
      order_number: `ORD-${new Date().getFullYear()}-${String(items.length + 1001)}`,
      customer_id: '',
      status: 'pending',
      payment_status: 'unpaid',
      tax_amount: 0,
      discount_amount: 0,
      shipping_address: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (order: Order) => {
    setEditing(order);
    form.reset({
      order_number: order.order_number,
      customer_id: order.customer_id ?? '',
      status: order.status,
      payment_status: order.payment_status,
      tax_amount: Number(order.tax_amount),
      discount_amount: Number(order.discount_amount),
      shipping_address: order.shipping_address ?? '',
      notes: order.notes ?? '',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: OrderInput) => {
    if (editing) {
      const total = Math.max(0, Number(editing.subtotal) + values.tax_amount - values.discount_amount);
      await updateItem({
        id: editing.id,
        data: {
          ...values,
          customer_id: values.customer_id || null,
          total_amount: total,
        },
      });
      setFormOpen(false);
      return;
    }

    try {
      const products = productsQ.data ?? [];
      const lineItems = draftItems
        .map((d) => {
          const prod = products.find((p) => p.id === d.productId);
          if (!prod || d.quantity <= 0) return null;
          return {
            product_id: prod.id,
            product_name: prod.name,
            sku: prod.sku,
            quantity: d.quantity,
            unit_price: Number(prod.price),
            total_price: Number(prod.price) * d.quantity,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      await createOrderWithItems({
        workspaceId,
        order: {
          ...values,
          customer_id: values.customer_id || null,
          created_by: user?.id ?? null,
        },
        items: lineItems,
      });

      await queryClient.invalidateQueries({ queryKey: ['orders', workspaceId] });
      toast.success('Order created');
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create order'));
    }
  };

  const columns: LegacyColumnDef<Order, unknown>[] = [
    {
      accessorKey: 'order_number',
      header: 'Order #',
      cell: ({ row }) => <span className="font-semibold text-text-primary">{row.original.order_number}</span>,
    },
    {
      accessorKey: 'customer',
      header: 'Customer',
      cell: ({ row }) => row.original.customer?.name ?? 'Walk-in / Direct',
    },
    {
      accessorKey: 'status',
      header: 'Fulfillment',
      cell: ({ row }) => <Badge variant={orderStatusBadge[row.original.status]} dot>{row.original.status}</Badge>,
    },
    {
      accessorKey: 'payment_status',
      header: 'Payment',
      cell: ({ row }) => (
        <Badge variant={paymentBadge[row.original.payment_status]}>
          {row.original.payment_status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      accessorKey: 'total_amount',
      header: 'Total',
      cell: ({ row }) => <span className="font-semibold">{formatCurrency(row.original.total_amount)}</span>,
    },
    {
      accessorKey: 'ordered_at',
      header: 'Ordered At',
      cell: ({ row }) => <span className="text-text-muted">{formatDateTime(row.original.ordered_at)}</span>,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label="View order" onClick={() => setSelected(row.original)}>
            <Eye className="h-4 w-4" />
          </Button>
          {can('records.write') && (
            <Button variant="ghost" size="icon" aria-label="Edit order" onClick={() => openEdit(row.original)}>
              <Edit2 className="h-4 w-4" />
            </Button>
          )}
          {can('records.delete') && (
            <Button variant="ghost" size="icon" aria-label="Delete order" onClick={() => setDeleting(row.original)} className="text-rose-500">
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
        title="Orders"
        description="Track customer orders, line items, fulfillment workflows, and payment statuses."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv('nexora-orders', filtered as unknown as Record<string, unknown>[], [
                  { key: 'order_number', header: 'Order Number' },
                  { key: 'status', header: 'Status' },
                  { key: 'payment_status', header: 'Payment Status' },
                  { key: 'total_amount', header: 'Total Amount' },
                  { key: 'ordered_at', header: 'Ordered At' },
                ])
              }
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
            {can('records.write') && (
              <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
                Create Order
              </Button>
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
        searchPlaceholder="Search by order number..."
        toolbarExtra={
          <div className="w-40">
            <Select
              aria-label="Filter orders by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Orders' },
                { value: 'pending', label: 'Pending' },
                { value: 'processing', label: 'Processing' },
                { value: 'shipped', label: 'Shipped' },
                { value: 'delivered', label: 'Delivered' },
                { value: 'cancelled', label: 'Cancelled' },
                { value: 'refunded', label: 'Refunded' },
              ]}
            />
          </div>
        }
      />

      {/* Order Create/Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.order_number}` : 'Create New Order'}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Order Number"
              required
              {...form.register('order_number')}
              error={form.formState.errors.order_number?.message}
            />
            <Select
              label="Customer"
              placeholder="Walk-in / No customer"
              {...form.register('customer_id')}
              options={(customersQ.data ?? []).map((c) => ({ value: c.id, label: `${c.name} (${c.email})` }))}
            />
            <Select
              label="Order Status"
              {...form.register('status')}
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'processing', label: 'Processing' },
                { value: 'shipped', label: 'Shipped' },
                { value: 'delivered', label: 'Delivered' },
                { value: 'cancelled', label: 'Cancelled' },
                { value: 'refunded', label: 'Refunded' },
              ]}
            />
            <Select
              label="Payment Status"
              {...form.register('payment_status')}
              options={[
                { value: 'unpaid', label: 'Unpaid' },
                { value: 'paid', label: 'Paid' },
                { value: 'partially_paid', label: 'Partially Paid' },
                { value: 'refunded', label: 'Refunded' },
                { value: 'failed', label: 'Failed' },
              ]}
            />
            <Input label="Tax ($)" type="number" step="0.01" {...form.register('tax_amount', { valueAsNumber: true })} />
            <Input label="Discount ($)" type="number" step="0.01" {...form.register('discount_amount', { valueAsNumber: true })} />
          </div>

          {!editing && (
            <div className="space-y-2 rounded-xl border border-border-subtle p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-text-primary">Order Line Items</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraftItems((prev) => [
                      ...prev,
                      { productId: productsQ.data?.[0]?.id ?? '', quantity: 1 },
                    ])
                  }
                >
                  Add Item
                </Button>
              </div>
              {draftItems.length === 0 ? (
                <p className="text-xs text-text-muted">No products added yet.</p>
              ) : (
                <div className="space-y-2">
                  {draftItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-7">
                        <Select
                          value={item.productId}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, productId: e.target.value } : x)),
                            )
                          }
                          options={(productsQ.data ?? []).map((p) => ({
                            value: p.id,
                            label: `${p.name} (${formatCurrency(p.price)})`,
                          }))}
                        />
                      </div>
                      <div className="col-span-3">
                        <Input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-500"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <Input label="Shipping Address" {...form.register('shipping_address')} />
          <Textarea label="Notes" {...form.register('notes')} rows={2} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Update Order' : 'Place Order'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Order Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.order_number ?? 'Order Details'}
        description={selected ? formatDateTime(selected.ordered_at) : ''}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <Badge variant={orderStatusBadge[selected.status]} dot>{selected.status}</Badge>
              <Badge variant={paymentBadge[selected.payment_status]}>{selected.payment_status.replace('_', ' ')}</Badge>
            </div>
            <div className="rounded-xl border border-border-subtle p-3 space-y-1">
              <p className="text-text-muted">Customer</p>
              <p className="font-semibold text-text-primary">{selected.customer?.name ?? 'Direct Order'}</p>
              {selected.customer?.email && <p className="text-text-secondary">{selected.customer.email}</p>}
            </div>
            <div>
              <p className="font-semibold uppercase text-text-muted mb-2">Line Items</p>
              {(selected.items ?? []).length === 0 ? (
                <p className="text-text-muted">No line items recorded.</p>
              ) : (
                <div className="space-y-2">
                  {(selected.items ?? []).map((item) => (
                    <div key={item.id} className="flex justify-between rounded-lg border border-border-subtle px-3 py-2">
                      <div>
                        <p className="font-medium text-text-primary">{item.product_name}</p>
                        <p className="text-text-muted">Qty: {item.quantity} × {formatCurrency(item.unit_price)}</p>
                      </div>
                      <span className="font-semibold">{formatCurrency(item.total_price)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="border-t border-border-subtle pt-3 space-y-1 text-sm">
              <div className="flex justify-between text-text-secondary">
                <span>Subtotal</span><span>{formatCurrency(selected.subtotal)}</span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span>Tax</span><span>{formatCurrency(selected.tax_amount)}</span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span>Discount</span><span>-{formatCurrency(selected.discount_amount)}</span>
              </div>
              <div className="flex justify-between font-bold text-text-primary pt-1">
                <span>Total</span><span>{formatCurrency(selected.total_amount)}</span>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Order"
        description={`Delete order "${deleting?.order_number}"?`}
        confirmLabel="Delete Order"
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
