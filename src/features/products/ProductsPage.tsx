import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Download, Edit2, FolderPlus, Package, Plus, Trash2, Upload } from 'lucide-react';
import { z } from 'zod';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { CsvImportModal } from '@/components/common/CsvImportModal';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkspaceCrud } from '@/hooks/useWorkspaceCrud';
import { exportToCsv } from '@/lib/csv';
import { formatCurrency, slugify } from '@/lib/utils';
import { productCategorySchema, productSchema, type ProductCategoryInput, type ProductInput } from '@/schemas/commerce';
import { categoryService, productService } from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import type { Product, ProductCategory, ProductStatus } from '@/types/database';

const statusBadge: Record<ProductStatus, BadgeVariant> = {
  active: 'success',
  draft: 'default',
  archived: 'warning',
  out_of_stock: 'danger',
};

const csvProductSchema = z.object({
  name: z.string().trim().min(2),
  sku: z.string().trim().min(2),
  price: z.coerce.number().min(0),
  stock_quantity: z.coerce.number().int().min(0).default(0),
  status: z.enum(['active', 'draft', 'archived', 'out_of_stock']).default('active'),
});

export function ProductsPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);

  const { items, isLoading, error, refetch, createItem, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<Product, Partial<Product> & { name: string; sku: string; price: number }>(
      'products',
      'Product',
      productService,
      (p) => p.name,
    );

  const categoriesCrud = useWorkspaceCrud<
    ProductCategory,
    { name: string; slug: string; description?: string | null }
  >('product_categories', 'Category', categoryService, (c) => c.name);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '',
      sku: '',
      category_id: '',
      description: '',
      price: 0,
      cost_price: 0,
      stock_quantity: 0,
      low_stock_threshold: 10,
      status: 'active',
      image_url: '',
    },
  });

  const catForm = useForm<ProductCategoryInput>({
    resolver: zodResolver(productCategorySchema),
    defaultValues: { name: '', description: '' },
  });

  const filtered = useMemo(
    () =>
      categoryFilter === 'all'
        ? items
        : items.filter((p) => p.category_id === categoryFilter),
    [items, categoryFilter],
  );

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      sku: '',
      category_id: '',
      description: '',
      price: 0,
      cost_price: 0,
      stock_quantity: 0,
      low_stock_threshold: 10,
      status: 'active',
      image_url: '',
    });
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    form.reset({
      name: p.name,
      sku: p.sku,
      category_id: p.category_id ?? '',
      description: p.description ?? '',
      price: Number(p.price),
      cost_price: Number(p.cost_price),
      stock_quantity: p.stock_quantity,
      low_stock_threshold: p.low_stock_threshold,
      status: p.status,
      image_url: p.image_url ?? '',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: ProductInput) => {
    const payload = {
      ...values,
      category_id: values.category_id || null,
      image_url: values.image_url || null,
    };
    if (editing) {
      await updateItem({ id: editing.id, data: payload });
    } else {
      await createItem({ ...payload, created_by: user?.id ?? null });
    }
    setFormOpen(false);
  };

  const onCreateCategory = async (values: ProductCategoryInput) => {
    await categoriesCrud.createItem({
      name: values.name,
      slug: slugify(values.name),
      description: values.description || null,
    });
    catForm.reset();
    setCategoryOpen(false);
  };

  const columns: LegacyColumnDef<Product, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Product',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          {row.original.image_url ? (
            <img
              src={row.original.image_url}
              alt={row.original.name}
              className="h-9 w-9 rounded-lg object-cover border border-border-subtle"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-bg-muted text-text-muted">
              <Package className="h-4 w-4" />
            </div>
          )}
          <div>
            <p className="font-medium text-text-primary">{row.original.name}</p>
            <p className="text-xs font-mono text-text-muted">{row.original.sku}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'category',
      header: 'Category',
      cell: ({ row }) => row.original.category?.name ?? 'Uncategorized',
    },
    {
      accessorKey: 'price',
      header: 'Price',
      cell: ({ row }) => <span className="font-semibold">{formatCurrency(row.original.price)}</span>,
    },
    {
      accessorKey: 'stock_quantity',
      header: 'Inventory',
      cell: ({ row }) => {
        const p = row.original;
        const low = p.stock_quantity > 0 && p.stock_quantity <= p.low_stock_threshold;
        const out = p.stock_quantity === 0;
        return (
          <div className="flex items-center gap-2">
            <span>{p.stock_quantity}</span>
            {out ? (
              <Badge variant="danger">Out</Badge>
            ) : low ? (
              <Badge variant="warning">Low</Badge>
            ) : (
              <Badge variant="success">In Stock</Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <Badge variant={statusBadge[row.original.status]}>{row.original.status.replace('_', ' ')}</Badge>,
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          {can('records.write') && (
            <Button variant="ghost" size="icon" aria-label="Edit product" onClick={() => openEdit(row.original)}>
              <Edit2 className="h-4 w-4" />
            </Button>
          )}
          {can('records.delete') && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete product"
              onClick={() => setDeleting(row.original)}
              className="text-rose-500"
            >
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
        title="Products & Inventory"
        description="Manage product catalog, categories, SKUs, pricing, and stock thresholds."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv('nexora-products', filtered as unknown as Record<string, unknown>[], [
                  { key: 'name', header: 'Name' },
                  { key: 'sku', header: 'SKU' },
                  { key: 'price', header: 'Price' },
                  { key: 'stock_quantity', header: 'Stock' },
                  { key: 'status', header: 'Status' },
                ])
              }
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
            {can('records.write') && (
              <>
                <Button variant="outline" onClick={() => setImportOpen(true)} leftIcon={<Upload className="h-4 w-4" />}>
                  Import CSV
                </Button>
                <Button variant="outline" onClick={() => setCategoryOpen(true)} leftIcon={<FolderPlus className="h-4 w-4" />}>
                  New Category
                </Button>
                <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
                  Add Product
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
        searchPlaceholder="Search products by name or SKU..."
        toolbarExtra={
          <div className="w-44">
            <Select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Categories' },
                ...categoriesCrud.items.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
        }
      />

      {/* Product Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Product' : 'Add Product'}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Product Name" required {...form.register('name')} error={form.formState.errors.name?.message} />
            <Input label="SKU" required {...form.register('sku')} error={form.formState.errors.sku?.message} />
            <Select
              label="Category"
              placeholder="Select category"
              {...form.register('category_id')}
              options={categoriesCrud.items.map((c) => ({ value: c.id, label: c.name }))}
            />
            <Select
              label="Status"
              {...form.register('status')}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'draft', label: 'Draft' },
                { value: 'out_of_stock', label: 'Out of Stock' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
            <Input
              label="Price ($)"
              type="number"
              step="0.01"
              required
              {...form.register('price', { valueAsNumber: true })}
              error={form.formState.errors.price?.message}
            />
            <Input
              label="Cost Price ($)"
              type="number"
              step="0.01"
              {...form.register('cost_price', { valueAsNumber: true })}
              error={form.formState.errors.cost_price?.message}
            />
            <Input
              label="Stock Quantity"
              type="number"
              required
              {...form.register('stock_quantity', { valueAsNumber: true })}
              error={form.formState.errors.stock_quantity?.message}
            />
            <Input
              label="Low Stock Threshold"
              type="number"
              {...form.register('low_stock_threshold', { valueAsNumber: true })}
            />
          </div>
          <Input label="Image URL" placeholder="https://..." {...form.register('image_url')} error={form.formState.errors.image_url?.message} />
          <Textarea label="Description" {...form.register('description')} rows={3} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Save Product' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Category Modal */}
      <Modal open={categoryOpen} onClose={() => setCategoryOpen(false)} title="Create Product Category" size="sm">
        <form onSubmit={catForm.handleSubmit(onCreateCategory)} className="space-y-4">
          <Input label="Category Name" required {...catForm.register('name')} error={catForm.formState.errors.name?.message} />
          <Textarea label="Description" {...catForm.register('description')} rows={2} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCategoryOpen(false)}>Cancel</Button>
            <Button type="submit" loading={catForm.formState.isSubmitting}>Create</Button>
          </div>
        </form>
      </Modal>

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Products from CSV"
        expectedHeaders={['name', 'sku', 'price', 'stock_quantity', 'status']}
        schema={csvProductSchema}
        onImport={async (rows) => {
          for (const row of rows) {
            await createItem({ ...row, created_by: user?.id ?? null });
          }
          toast.success(`Imported ${rows.length} product(s)`);
        }}
      />

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Product"
        description={`Delete "${deleting?.name}" (${deleting?.sku})?`}
        confirmLabel="Delete Product"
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
