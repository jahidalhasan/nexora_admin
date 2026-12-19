import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getErrorMessage } from '@/lib/errors';
import { resetPasswordSchema, type ResetPasswordInput } from '@/schemas/auth';
import { updateUserPassword } from '@/services/authService';

export function ResetPasswordPage() {
  const navigate = useNavigate();

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: ResetPasswordInput) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase credentials are not configured.');
      return;
    }
    try {
      await updateUserPassword(values.password);
      toast.success('Password updated successfully');
      navigate('/auth/login');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update password'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-primary">Set a new password</h1>
        <p className="mt-1 text-xs text-text-secondary">
          Choose a strong password for your Nexora Admin account.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="New password"
          type="password"
          leftIcon={<Lock className="h-4 w-4" />}
          {...form.register('password')}
          error={form.formState.errors.password?.message}
        />
        <Input
          label="Confirm new password"
          type="password"
          leftIcon={<Lock className="h-4 w-4" />}
          {...form.register('confirmPassword')}
          error={form.formState.errors.confirmPassword?.message}
        />
        <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
          Update Password
        </Button>
      </form>
    </div>
  );
}
