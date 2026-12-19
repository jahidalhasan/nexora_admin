import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-rose-600 dark:text-rose-400">
        403 Unauthorized
      </p>
      <h1 className="mt-2 text-2xl font-bold text-text-primary">Access restricted</h1>
      <p className="mt-1 max-w-md text-sm text-text-secondary">
        Your current workspace role does not have permission to access this resource. Contact a workspace administrator if you need elevated access.
      </p>
      <Link to="/" className="mt-6">
        <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>Return to Dashboard</Button>
      </Link>
    </div>
  );
}
