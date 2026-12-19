import { Database, ExternalLink } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export function SupabaseSetupBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div
      role="status"
      className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            <strong>Supabase not configured:</strong> Set{' '}
            <code className="rounded bg-amber-500/20 px-1 py-0.5 font-mono">VITE_SUPABASE_URL</code> and{' '}
            <code className="rounded bg-amber-500/20 px-1 py-0.5 font-mono">VITE_SUPABASE_ANON_KEY</code>{' '}
            in <code className="rounded bg-amber-500/20 px-1 py-0.5 font-mono">.env</code> and run SQL migrations from{' '}
            <code className="rounded bg-amber-500/20 px-1 py-0.5 font-mono">supabase/migrations/</code> to connect your live backend.
          </span>
        </div>
        <a
          href="https://supabase.com/dashboard"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-semibold underline hover:no-underline"
        >
          Supabase Dashboard <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
