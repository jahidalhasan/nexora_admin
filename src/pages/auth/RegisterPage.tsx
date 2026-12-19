import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Lock, Mail, User } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getErrorMessage } from '@/lib/errors';
import { registerSchema, type RegisterInput } from '@/schemas/auth';
import { signUpWithEmail } from '@/services/authService';

export function RegisterPage() {
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (values: RegisterInput) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase credentials are not configured in .env yet.');
      return;
    }
    try {
      const result = await signUpWithEmail({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
      });
      if (result.session) {
        toast.success('Account created! Redirecting to onboarding...');
      } else {
        setVerificationEmail(values.email);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registration failed'));
    }
  };

  if (verificationEmail) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-text-primary">Check your email</h1>
        <p className="text-xs text-text-secondary">
          We sent a verification link to <strong>{verificationEmail}</strong>. Confirm your email address to sign in and set up your workspace.
        </p>
        <Link to="/auth/login">
          <Button variant="outline" className="w-full mt-2">
            Back to Sign in
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-primary">Create your account</h1>
        <p className="mt-1 text-xs text-text-secondary">
          Start managing your teams, customers, products, and projects in one place.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Full name"
          placeholder="Jane Doe"
          leftIcon={<User className="h-4 w-4" />}
          {...form.register('fullName')}
          error={form.formState.errors.fullName?.message}
        />

        <Input
          label="Work email"
          type="email"
          placeholder="jane@company.com"
          leftIcon={<Mail className="h-4 w-4" />}
          {...form.register('email')}
          error={form.formState.errors.email?.message}
        />

        <Input
          label="Password"
          type="password"
          placeholder="Min 8 chars, 1 uppercase, 1 number"
          leftIcon={<Lock className="h-4 w-4" />}
          {...form.register('password')}
          error={form.formState.errors.password?.message}
        />

        <Input
          label="Confirm password"
          type="password"
          placeholder="Re-enter your password"
          leftIcon={<Lock className="h-4 w-4" />}
          {...form.register('confirmPassword')}
          error={form.formState.errors.confirmPassword?.message}
        />

        <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
          Create Account
        </Button>
      </form>

      <p className="text-center text-xs text-text-secondary">
        Already have an account?{' '}
        <Link to="/auth/login" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          Sign in
        </Link>
      </p>
    </div>
  );
}
