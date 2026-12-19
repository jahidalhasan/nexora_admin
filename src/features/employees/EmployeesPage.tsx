import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Download, Edit2, Eye, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkspaceCrud } from '@/hooks/useWorkspaceCrud';
import { exportToCsv } from '@/lib/csv';
import { formatDate } from '@/lib/utils';
import { employeeSchema, type EmployeeInput } from '@/schemas/operations';
import { employeeService } from '@/services/domainServices';
import type { Employee, EmployeeStatus } from '@/types/database';

const statusVariant: Record<EmployeeStatus, BadgeVariant> = {
  active: 'success',
  on_leave: 'warning',
  terminated: 'danger',
};

export function EmployeesPage() {
  const { can } = usePermissions();
  const { items, isLoading, error, refetch, createItem, updateItem, removeItem, isRemoving } =
    useWorkspaceCrud<
      Employee,
      Partial<Employee> & { full_name: string; email: string; department: string; job_title: string }
    >('employees', 'Employee', employeeService, (e) => e.full_name);

  const [deptFilter, setDeptFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);

  const departments = useMemo(
    () => Array.from(new Set(items.map((e) => e.department))).sort(),
    [items],
  );

  const filtered = useMemo(
    () => (deptFilter === 'all' ? items : items.filter((e) => e.department === deptFilter)),
    [items, deptFilter],
  );

  const form = useForm<EmployeeInput>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      employee_code: '',
      full_name: '',
      email: '',
      phone: '',
      department: 'Engineering',
      job_title: '',
      employment_type: 'full_time',
      status: 'active',
      joining_date: '',
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      employee_code: `EMP-${String(items.length + 1).padStart(3, '0')}`,
      full_name: '',
      email: '',
      phone: '',
      department: 'Engineering',
      job_title: '',
      employment_type: 'full_time',
      status: 'active',
      joining_date: new Date().toISOString().slice(0, 10),
    });
    setFormOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    form.reset({
      employee_code: emp.employee_code ?? '',
      full_name: emp.full_name,
      email: emp.email,
      phone: emp.phone ?? '',
      department: emp.department,
      job_title: emp.job_title,
      employment_type: emp.employment_type,
      status: emp.status,
      joining_date: emp.joining_date,
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: EmployeeInput) => {
    if (editing) {
      await updateItem({ id: editing.id, data: values });
    } else {
      await createItem(values);
    }
    setFormOpen(false);
  };

  const columns: LegacyColumnDef<Employee, unknown>[] = [
    {
      accessorKey: 'full_name',
      header: 'Employee',
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <Avatar src={row.original.avatar_url} name={row.original.full_name} size="sm" />
          <div>
            <p className="font-medium text-text-primary">{row.original.full_name}</p>
            <p className="text-xs text-text-muted">{row.original.email}</p>
          </div>
        </div>
      ),
    },
    { accessorKey: 'department', header: 'Department' },
    { accessorKey: 'job_title', header: 'Job Title' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge variant={statusVariant[row.original.status]} dot>
          {row.original.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      accessorKey: 'joining_date',
      header: 'Joined',
      cell: ({ row }) => formatDate(row.original.joining_date),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" aria-label="View employee" onClick={() => setSelected(row.original)}>
            <Eye className="h-4 w-4" />
          </Button>
          {can('employees.write') && (
            <Button variant="ghost" size="icon" aria-label="Edit employee" onClick={() => openEdit(row.original)}>
              <Edit2 className="h-4 w-4" />
            </Button>
          )}
          {can('employees.delete') && (
            <Button variant="ghost" size="icon" aria-label="Delete employee" onClick={() => setDeleting(row.original)} className="text-rose-500">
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
        title="Employees"
        description="Manage employee directory, departments, job titles, and employment status."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCsv('nexora-employees', filtered as unknown as Record<string, unknown>[], [
                  { key: 'employee_code', header: 'Code' },
                  { key: 'full_name', header: 'Name' },
                  { key: 'email', header: 'Email' },
                  { key: 'department', header: 'Department' },
                  { key: 'job_title', header: 'Job Title' },
                  { key: 'status', header: 'Status' },
                  { key: 'joining_date', header: 'Joining Date' },
                ])
              }
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export CSV
            </Button>
            {can('employees.write') && (
              <Button onClick={openCreate} leftIcon={<Plus className="h-4 w-4" />}>
                Add Employee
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
        searchPlaceholder="Search employees by name, email, or title..."
        toolbarExtra={
          <div className="w-44">
            <Select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Departments' },
                ...departments.map((d) => ({ value: d, label: d })),
              ]}
            />
          </div>
        }
      />

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Employee' : 'Add Employee'}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Employee Code" {...form.register('employee_code')} />
            <Input label="Full Name" required {...form.register('full_name')} error={form.formState.errors.full_name?.message} />
            <Input label="Email" type="email" required {...form.register('email')} error={form.formState.errors.email?.message} />
            <Input label="Phone" {...form.register('phone')} />
            <Input label="Department" required {...form.register('department')} error={form.formState.errors.department?.message} />
            <Input label="Job Title" required {...form.register('job_title')} error={form.formState.errors.job_title?.message} />
            <Select
              label="Employment Type"
              {...form.register('employment_type')}
              options={[
                { value: 'full_time', label: 'Full-time' },
                { value: 'part_time', label: 'Part-time' },
                { value: 'contract', label: 'Contract' },
                { value: 'intern', label: 'Intern' },
              ]}
            />
            <Select
              label="Status"
              {...form.register('status')}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'on_leave', label: 'On Leave' },
                { value: 'terminated', label: 'Terminated' },
              ]}
            />
            <DatePicker label="Joining Date" required {...form.register('joining_date')} error={form.formState.errors.joining_date?.message} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>
              {editing ? 'Save Employee' : 'Add Employee'}
            </Button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.full_name ?? ''}
        description={selected?.job_title}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <Avatar src={selected.avatar_url} name={selected.full_name} size="lg" />
              <div>
                <p className="text-sm font-semibold text-text-primary">{selected.full_name}</p>
                <p className="text-text-muted">{selected.email}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border-subtle p-4">
              <div><p className="text-text-muted">Code</p><p className="font-medium">{selected.employee_code || '—'}</p></div>
              <div><p className="text-text-muted">Department</p><p className="font-medium">{selected.department}</p></div>
              <div><p className="text-text-muted">Type</p><p className="font-medium capitalize">{selected.employment_type.replace('_', ' ')}</p></div>
              <div><p className="text-text-muted">Joined</p><p className="font-medium">{formatDate(selected.joining_date)}</p></div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remove Employee"
        description={`Remove "${deleting?.full_name}" from the directory?`}
        confirmLabel="Remove Employee"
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
