import { useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Bell,
  Building2,
  CheckCircle2,
  Lock,
  Monitor,
  Moon,
  Palette,
  Plug,
  Shield,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { getErrorMessage } from '@/lib/errors';
import { isSupabaseConfigured } from '@/lib/supabase';
import { profileSchema, resetPasswordSchema, type ProfileInput, type ResetPasswordInput } from '@/schemas/auth';
import { workspaceSchema, type WorkspaceInput } from '@/schemas/workspace';
import { updateProfile, updateUserPassword, uploadUserAvatar } from '@/services/authService';
import { deleteWorkspace, updateWorkspace } from '@/services/workspaceService';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore, type ThemeMode } from '@/stores/themeStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? 'account';
  const setTab = (tab: string) => setSearchParams({ tab });

  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const activeRole = useWorkspaceStore((s) => s.activeRole);
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);
  const clearWorkspace = useWorkspaceStore((s) => s.clearWorkspace);
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const { can } = usePermissions();
  const queryClient = useQueryClient();

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deleteWsOpen, setDeleteWsOpen] = useState(false);
  const [deletingWs, setDeletingWs] = useState(false);

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    values: {
      full_name: profile?.full_name ?? '',
      job_title: profile?.job_title ?? '',
      phone: profile?.phone ?? '',
    },
  });

  const passwordForm = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const workspaceForm = useForm<WorkspaceInput>({
    resolver: zodResolver(workspaceSchema),
    values: {
      name: activeWorkspace?.name ?? '',
      slug: activeWorkspace?.slug ?? '',
      description: activeWorkspace?.description ?? '',
    },
  });

  const handleSaveProfile = async (values: ProfileInput) => {
    if (!user || !isSupabaseConfigured) {
      toast.error('Sign in with Supabase configured to save profile updates.');
      return;
    }
    try {
      const updated = await updateProfile(user.id, {
        full_name: values.full_name,
        job_title: values.job_title || null,
        phone: values.phone || null,
      });
      setProfile(updated);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update profile'));
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !isSupabaseConfigured) return;
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadUserAvatar(user.id, file);
      const updated = await updateProfile(user.id, { avatar_url: publicUrl });
      setProfile(updated);
      toast.success('Avatar updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload avatar'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveWorkspace = async (values: WorkspaceInput) => {
    if (!activeWorkspace || !isSupabaseConfigured) return;
    try {
      const updated = await updateWorkspace(activeWorkspace.id, {
        name: values.name,
        slug: values.slug,
        description: values.description || null,
      });
      setActiveWorkspace(updated, activeRole);
      await queryClient.invalidateQueries({ queryKey: ['user-workspaces'] });
      toast.success('Workspace settings saved');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update workspace'));
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!activeWorkspace) return;
    setDeletingWs(true);
    try {
      await deleteWorkspace(activeWorkspace.id);
      clearWorkspace();
      await queryClient.invalidateQueries({ queryKey: ['user-workspaces'] });
      toast.success('Workspace deleted');
      setDeleteWsOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete workspace'));
    } finally {
      setDeletingWs(false);
    }
  };

  const toggleNotificationPref = async (key: 'email_notifications' | 'in_app_notifications') => {
    if (!user || !profile || !isSupabaseConfigured) {
      toast.error('Sign in with Supabase configured to persist preferences.');
      return;
    }
    const nextPrefs = {
      ...profile.preferences,
      [key]: !(profile.preferences?.[key] ?? true),
    };
    const updated = await updateProfile(user.id, { preferences: nextPrefs });
    setProfile(updated);
    toast.success('Notification preference saved');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account, workspace configuration, theme, security, and integrations."
      />

      <Tabs
        activeTab={activeTab}
        onChange={setTab}
        tabs={[
          { id: 'account', label: 'Account', icon: <UserIcon className="h-3.5 w-3.5" /> },
          { id: 'workspace', label: 'Workspace', icon: <Building2 className="h-3.5 w-3.5" /> },
          { id: 'appearance', label: 'Appearance', icon: <Palette className="h-3.5 w-3.5" /> },
          { id: 'notifications', label: 'Notifications', icon: <Bell className="h-3.5 w-3.5" /> },
          { id: 'security', label: 'Security', icon: <Shield className="h-3.5 w-3.5" /> },
          { id: 'integrations', label: 'Integrations', icon: <Plug className="h-3.5 w-3.5" /> },
        ]}
      />

      {activeTab === 'account' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Profile Information" description="Update your personal details and avatar" />
            <CardContent className="space-y-5">
              <div className="flex items-center gap-4">
                <Avatar src={profile?.avatar_url} name={profile?.full_name || user?.email} size="xl" />
                <div>
                  <label className="inline-flex">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={!isSupabaseConfigured || !user || uploadingAvatar}
                      onChange={handleAvatarUpload}
                    />
                    <span className="inline-flex h-8 items-center rounded-lg border border-border-subtle bg-bg-surface px-3 text-xs font-medium text-text-primary hover:bg-bg-muted cursor-pointer">
                      {uploadingAvatar ? 'Uploading...' : 'Change Avatar'}
                    </span>
                  </label>
                  <p className="mt-1 text-[11px] text-text-muted">PNG, JPG up to 2MB</p>
                </div>
              </div>

              <form onSubmit={profileForm.handleSubmit(handleSaveProfile)} className="space-y-4">
                <Input label="Email" value={user?.email ?? ''} disabled hint="Managed via authentication provider" />
                <Input label="Full Name" required {...profileForm.register('full_name')} error={profileForm.formState.errors.full_name?.message} />
                <Input label="Job Title" {...profileForm.register('job_title')} />
                <Input label="Phone" {...profileForm.register('phone')} />
                <Button type="submit" loading={profileForm.formState.isSubmitting}>Save Profile</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Change Password" description="Update your account password" />
            <CardContent>
              <form
                onSubmit={passwordForm.handleSubmit(async (vals) => {
                  if (!isSupabaseConfigured) {
                    toast.error('Connect Supabase first.');
                    return;
                  }
                  try {
                    await updateUserPassword(vals.password);
                    passwordForm.reset();
                    toast.success('Password updated');
                  } catch (err) {
                    toast.error(getErrorMessage(err, 'Failed to update password'));
                  }
                })}
                className="space-y-4"
              >
                <Input
                  label="New Password"
                  type="password"
                  leftIcon={<Lock className="h-4 w-4" />}
                  {...passwordForm.register('password')}
                  error={passwordForm.formState.errors.password?.message}
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  leftIcon={<Lock className="h-4 w-4" />}
                  {...passwordForm.register('confirmPassword')}
                  error={passwordForm.formState.errors.confirmPassword?.message}
                />
                <Button type="submit" loading={passwordForm.formState.isSubmitting}>Update Password</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'workspace' && (
        <div className="space-y-6 max-w-2xl">
          <Card>
            <CardHeader title="Workspace Details" description="Configure active tenant metadata" />
            <CardContent>
              {!activeWorkspace ? (
                <p className="text-xs text-text-muted">No active workspace selected.</p>
              ) : (
                <form onSubmit={workspaceForm.handleSubmit(handleSaveWorkspace)} className="space-y-4">
                  <Input
                    label="Workspace Name"
                    disabled={!can('workspace.manage')}
                    {...workspaceForm.register('name')}
                    error={workspaceForm.formState.errors.name?.message}
                  />
                  <Input
                    label="Workspace Slug"
                    disabled={!can('workspace.manage')}
                    {...workspaceForm.register('slug')}
                    error={workspaceForm.formState.errors.slug?.message}
                  />
                  <Textarea
                    label="Description"
                    disabled={!can('workspace.manage')}
                    {...workspaceForm.register('description')}
                  />
                  {can('workspace.manage') && (
                    <Button type="submit" loading={workspaceForm.formState.isSubmitting}>
                      Save Workspace
                    </Button>
                  )}
                </form>
              )}
            </CardContent>
          </Card>

          {activeWorkspace && can('workspace.delete') && (
            <Card className="border-rose-500/30">
              <CardHeader title="Danger Zone" description="Irreversible workspace deletion" />
              <CardContent className="flex items-center justify-between gap-4">
                <p className="text-xs text-text-secondary">
                  Deleting <strong>{activeWorkspace.name}</strong> permanently removes all records in this workspace.
                </p>
                <Button variant="danger" size="sm" onClick={() => setDeleteWsOpen(true)}>
                  Delete Workspace
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'appearance' && (
        <Card className="max-w-2xl">
          <CardHeader title="Theme Preferences" description="Choose light, dark, or system-matched appearance" />
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                { id: 'light', label: 'Light Mode', icon: Sun },
                { id: 'dark', label: 'Dark Mode', icon: Moon },
                { id: 'system', label: 'System Default', icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; icon: typeof Sun }>
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTheme(opt.id);
                    toast.success(`Theme set to ${opt.label}`);
                  }}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-xs font-medium cursor-pointer transition-all ${
                    selected
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                      : 'border-border-subtle hover:bg-bg-muted'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </CardContent>
        </Card>
      )}

      {activeTab === 'notifications' && (
        <Card className="max-w-2xl">
          <CardHeader title="Notification Channels" description="Control how Nexora Admin notifies you" />
          <CardContent className="space-y-4 text-sm">
            <label className="flex items-center justify-between rounded-xl border border-border-subtle p-4 cursor-pointer">
              <div>
                <p className="font-medium text-text-primary">Email Notifications</p>
                <p className="text-xs text-text-muted">Receive workspace invites and security alerts via email</p>
              </div>
              <input
                type="checkbox"
                checked={profile?.preferences?.email_notifications ?? true}
                onChange={() => toggleNotificationPref('email_notifications')}
                className="h-4 w-4 rounded"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-border-subtle p-4 cursor-pointer">
              <div>
                <p className="font-medium text-text-primary">In-App Notifications</p>
                <p className="text-xs text-text-muted">Show real-time alerts inside the topbar notification bell</p>
              </div>
              <input
                type="checkbox"
                checked={profile?.preferences?.in_app_notifications ?? true}
                onChange={() => toggleNotificationPref('in_app_notifications')}
                className="h-4 w-4 rounded"
              />
            </label>
          </CardContent>
        </Card>
      )}

      {activeTab === 'security' && (
        <Card className="max-w-2xl">
          <CardHeader title="Session & Access Control" description="Current authentication session and RLS role" />
          <CardContent className="space-y-3 text-xs">
            <div className="flex justify-between rounded-lg border border-border-subtle px-4 py-3">
              <span className="text-text-muted">Authentication State</span>
              <Badge variant={user ? 'success' : 'warning'}>{user ? 'Authenticated' : 'Not Signed In'}</Badge>
            </div>
            <div className="flex justify-between rounded-lg border border-border-subtle px-4 py-3">
              <span className="text-text-muted">User ID</span>
              <span className="font-mono text-text-primary">{user?.id ?? '—'}</span>
            </div>
            <div className="flex justify-between rounded-lg border border-border-subtle px-4 py-3">
              <span className="text-text-muted">Active Workspace Role</span>
              <Badge variant="violet">{activeRole ?? 'None'}</Badge>
            </div>
            <div className="flex justify-between rounded-lg border border-border-subtle px-4 py-3">
              <span className="text-text-muted">Database Enforcement</span>
              <span className="font-medium text-emerald-600 dark:text-emerald-400">PostgreSQL RLS Enabled</span>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'integrations' && (
        <Card className="max-w-2xl">
          <CardHeader title="Connected Services" description="Status of external backend and AI integrations" />
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-border-subtle p-4">
              <div>
                <p className="text-sm font-semibold text-text-primary">Supabase Backend (Auth, Postgres, Storage)</p>
                <p className="text-text-muted">Configured via VITE_SUPABASE_URL &amp; VITE_SUPABASE_ANON_KEY</p>
              </div>
              <Badge variant={isSupabaseConfigured ? 'success' : 'warning'}>
                {isSupabaseConfigured ? (
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> Connected</span>
                ) : (
                  'Setup Required'
                )}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border-subtle p-4">
              <div>
                <p className="text-sm font-semibold text-text-primary">AI Assistant Edge Function</p>
                <p className="text-text-muted">Server-side provider proxy using Edge Function secret AI_API_KEY</p>
              </div>
              <Badge variant="info">Server Secret Managed</Badge>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmationDialog
        open={deleteWsOpen}
        onClose={() => setDeleteWsOpen(false)}
        title="Delete Workspace"
        description={`Permanently delete "${activeWorkspace?.name}" and all associated workspace records?`}
        confirmLabel="Delete Permanently"
        loading={deletingWs}
        onConfirm={handleDeleteWorkspace}
      />
    </div>
  );
}
