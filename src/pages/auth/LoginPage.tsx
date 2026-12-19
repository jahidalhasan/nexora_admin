import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getErrorMessage } from '@/lib/errors';
import { loginSchema, type LoginInput } from '@/schemas/auth';
import { signInWithEmail, signInWithGoogle } from '@/services/authService';

export function LoginPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginInput) => {
    if (!isSupabaseConfigured) {
      toast.error('Supabase credentials are not configured in .env yet.');
      return;
    }
    try {
      await signInWithEmail(values.email, values.password);
      toast.success('Welcome back to Nexora Admin');
      navigate('/');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid email or password'));
    }
  };

  const handleGoogle = async () => {
    if (!isSupabaseConfigured) {
      toast.error('Configure Supabase credentials and Google OAuth provider to sign in with Google.');
      return;
    }
    setOauthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Google sign-in failed'));
      setOauthLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-primary">Sign in to Nexora</h1>
        <p className="mt-1 text-xs text-text-secondary">
          Enter your credentials to access your workspace.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Email address"
          type="email"
          placeholder="you@company.com"
          leftIcon={<Mail className="h-4 w-4" />}
          {...form.register('email')}
          error={form.formState.errors.email?.message}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="••••••••"
          leftIcon={<Lock className="h-4 w-4" />}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="text-text-muted hover:text-text-primary cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...form.register('password')}
          error={form.formState.errors.password?.message}
        />

        <div className="flex items-center justify-end">
          <Link
            to="/auth/forgot-password"
            className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
          Sign in
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border-subtle" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-bg-surface px-2 text-text-muted">Or continue with</span>
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full"
        loading={oauthLoading}
        onClick={handleGoogle}
      >
        Continue with Google
      </Button>

      <p className="text-center text-xs text-text-secondary">
        Don&apos;t have an account?{' '}
        <Link to="/auth/register" className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          Create an account
        </Link>
      </p>
    </div>
  );
}
