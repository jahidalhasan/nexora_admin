import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getErrorMessage } from '@/lib/errors';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@/schemas/auth';
import { sendPasswordResetEmail } from '@/services/authService';

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase credentials are not configured in .env yet.');
      return;
    }
    try {
      await sendPasswordResetEmail(values.email);
      setSent(true);
      toast.success('Password reset instructions sent');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send reset email'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-primary">Reset your password</h1>
        <p className="mt-1 text-xs text-text-secondary">
          {sent
            ? 'Check your inbox for a secure password reset link.'
            : 'Enter your email address and we will send you a reset link.'}
        </p>
      </div>

      {!sent && (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Email address"
            type="email"
            placeholder="you@company.com"
            leftIcon={<Mail className="h-4 w-4" />}
            {...form.register('email')}
            error={form.formState.errors.email?.message}
          />
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Send Reset Link
          </Button>
        </form>
      )}

      <p className="text-center text-xs text-text-secondary">
        Remembered your password?{' '}
        <Link to="/auth/login" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          Back to Sign in
        </Link>
      </p>
    </div>
  );
}
