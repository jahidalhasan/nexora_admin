import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  delta?: string;
  trend?: 'up' | 'down' | 'neutral';
  loading?: boolean;
  accentClass?: string;
}

export function StatCard({
  label,
  value,
  icon,
  delta,
  trend = 'neutral',
  loading = false,
  accentClass = 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
}: StatCardProps) {
  return (
    <Card className="p-5 hover:border-border-strong transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-text-muted">{label}</p>
          {loading ? (
            <Skeleton className="h-7 w-24" />
          ) : (
            <p className="text-2xl font-bold tracking-tight text-text-primary">{value}</p>
          )}
        </div>
        <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl shrink-0', accentClass)}>
          {icon}
        </div>
      </div>
      {delta && !loading && (
        <div className="mt-3 flex items-center gap-1 text-xs">
          {trend === 'up' && <ArrowUpRight className="h-3.5 w-3.5 text-emerald-500" />}
          {trend === 'down' && <ArrowDownRight className="h-3.5 w-3.5 text-rose-500" />}
          <span
            className={cn(
              'font-medium',
              trend === 'up' && 'text-emerald-600 dark:text-emerald-400',
              trend === 'down' && 'text-rose-600 dark:text-rose-400',
              trend === 'neutral' && 'text-text-muted',
            )}
          >
            {delta}
          </span>
        </div>
      )}
    </Card>
  );
}
