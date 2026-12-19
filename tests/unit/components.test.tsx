import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { DataTable } from '@/components/tables/DataTable';

interface SampleRow {
  id: string;
  name: string;
  role: string;
}

describe('UI components', () => {
  it('renders Button loading and disabled states', () => {
    render(<Button loading>Saving</Button>);
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();
  });

  it('renders Badge and EmptyState', () => {
    render(
      <>
        <Badge variant="success" dot>Active</Badge>
        <EmptyState title="No items" description="Create an item to begin." />
      </>,
    );
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('No items')).toBeInTheDocument();
  });

  it('handles ConfirmationDialog confirm callback', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmationDialog
        open
        onClose={vi.fn()}
        onConfirm={onConfirm}
        title="Delete record"
        description="Cannot be undone"
        confirmLabel="Yes, Delete"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Yes, Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders DataTable and filters rows by search input', async () => {
    const user = userEvent.setup();
    const columns: LegacyColumnDef<SampleRow, unknown>[] = [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'role', header: 'Role' },
    ];
    const data: SampleRow[] = [
      { id: '1', name: 'Elena Vance', role: 'Admin' },
      { id: '2', name: 'Marcus Thorne', role: 'Member' },
    ];
    render(<DataTable data={data} columns={columns} searchPlaceholder="Filter rows" />);
    expect(screen.getByText('Elena Vance')).toBeInTheDocument();
    expect(screen.getByText('Marcus Thorne')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Filter rows'), 'Elena');
    expect(screen.getByText('Elena Vance')).toBeInTheDocument();
    expect(screen.queryByText('Marcus Thorne')).not.toBeInTheDocument();
  });
});
