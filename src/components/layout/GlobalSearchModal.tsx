import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Search } from 'lucide-react';
import { NAVIGATION_ITEMS } from '@/constants/navigation';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { useUiStore } from '@/stores/uiStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { Customer, Order, Product, Project, Task } from '@/types/database';

export function GlobalSearchModal() {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = NAVIGATION_ITEMS.filter(
      (item) =>
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.keywords?.some((kw) => kw.includes(q)),
    ).map((item) => ({
      id: `nav-${item.to}`,
      title: item.label,
      subtitle: `${item.group} Module`,
      to: item.to,
      badge: 'Page',
    }));

    if (!q || !workspaceId) return pages.slice(0, 8);

    const customers = (queryClient.getQueryData<Customer[]>(['customers', workspaceId]) ?? [])
      .filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q))
      .slice(0, 3)
      .map((c) => ({
        id: `cust-${c.id}`,
        title: c.name,
        subtitle: c.email,
        to: '/customers',
        badge: 'Customer',
      }));

    const products = (queryClient.getQueryData<Product[]>(['products', workspaceId]) ?? [])
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 3)
      .map((p) => ({
        id: `prod-${p.id}`,
        title: p.name,
        subtitle: `SKU: ${p.sku}`,
        to: '/products',
        badge: 'Product',
      }));

    const orders = (queryClient.getQueryData<Order[]>(['orders', workspaceId]) ?? [])
      .filter((o) => o.order_number.toLowerCase().includes(q))
      .slice(0, 3)
      .map((o) => ({
        id: `ord-${o.id}`,
        title: o.order_number,
        subtitle: `Status: ${o.status}`,
        to: '/orders',
        badge: 'Order',
      }));

    const projects = (queryClient.getQueryData<Project[]>(['projects', workspaceId]) ?? [])
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 3)
      .map((p) => ({
        id: `proj-${p.id}`,
        title: p.name,
        subtitle: `Project (${p.status})`,
        to: '/projects',
        badge: 'Project',
      }));

    const tasks = (queryClient.getQueryData<Task[]>(['tasks', workspaceId]) ?? [])
      .filter((t) => t.title.toLowerCase().includes(q))
      .slice(0, 3)
      .map((t) => ({
        id: `task-${t.id}`,
        title: t.title,
        subtitle: `Task (${t.status})`,
        to: '/tasks',
        badge: 'Task',
      }));

    return [...pages.slice(0, 5), ...customers, ...products, ...orders, ...projects, ...tasks];
  }, [query, workspaceId, queryClient]);

  const handleSelect = (to: string) => {
    setOpen(false);
    setQuery('');
    navigate(to);
  };

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Global Search"
      description="Quickly jump to modules or search loaded workspace records."
    >
      <div className="space-y-3">
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type a module, customer, SKU, order #, project, or task..."
          leftIcon={<Search className="h-4 w-4" />}
        />
        <div className="max-h-72 overflow-y-auto divide-y divide-border-subtle">
          {results.length === 0 ? (
            <p className="py-8 text-center text-xs text-text-muted">No matching pages or records found.</p>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.to)}
                className="flex w-full items-center justify-between gap-3 px-2 py-2.5 text-left hover:bg-bg-muted rounded-lg transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-primary">{item.title}</p>
                  <p className="truncate text-xs text-text-muted">{item.subtitle}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="primary">{item.badge}</Badge>
                  <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
