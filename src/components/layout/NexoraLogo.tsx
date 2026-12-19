import { cn } from '@/lib/utils';

export function NexoraLogo({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M5 18V6l7 8 7-8v12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {!collapsed && (
        <div className="leading-none">
          <span className="block text-sm font-bold tracking-tight text-text-primary">
            Nexora Admin
          </span>
          <span className="block text-[10px] font-medium text-text-muted">
            One Platform. Every Possibility.
          </span>
        </div>
      )}
    </div>
  );
}
