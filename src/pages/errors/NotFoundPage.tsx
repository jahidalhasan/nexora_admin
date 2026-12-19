import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
        <Compass className="h-7 w-7" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
        404 Error
      </p>
      <h1 className="mt-2 text-2xl font-bold text-text-primary">Page not found</h1>
      <p className="mt-1 max-w-md text-sm text-text-secondary">
        The page you requested could not be located in this workspace.
      </p>
      <Link to="/" className="mt-6">
        <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>Back to Dashboard</Button>
      </Link>
    </div>
  );
}
