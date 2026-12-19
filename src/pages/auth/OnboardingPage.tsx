import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, Sparkles, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { getErrorMessage } from '@/lib/errors';
import { slugify } from '@/lib/utils';
import { updateProfile } from '@/services/authService';
import { createWorkspace } from '@/services/workspaceService';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const setActiveWorkspace = useWorkspaceStore((s) => s.setActiveWorkspace);

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [jobTitle, setJobTitle] = useState(profile?.job_title ?? '');
  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceSlug, setWorkspaceSlug] = useState('');
  const [workspaceDesc, setWorkspaceDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!fullName.trim() || !workspaceName.trim()) {
      toast.error('Please enter your name and workspace name.');
      return;
    }

    setSubmitting(true);
    try {
      const updatedProfile = await updateProfile(user.id, {
        full_name: fullName.trim(),
        job_title: jobTitle.trim() || null,
        onboarding_completed: true,
      });
      setProfile(updatedProfile);

      const ws = await createWorkspace({
        name: workspaceName.trim(),
        slug: workspaceSlug.trim() || slugify(workspaceName),
        description: workspaceDesc.trim() || undefined,
      });
      setActiveWorkspace(ws, 'owner');
      await queryClient.invalidateQueries({ queryKey: ['user-workspaces'] });

      toast.success('Your workspace is ready!');
      navigate('/');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to complete onboarding'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-text-primary">Welcome to Nexora Admin</h1>
          <p className="text-xs text-text-secondary">
            Complete your profile and create your first workspace.
          </p>
        </div>
      </div>

      <form onSubmit={handleComplete} className="space-y-4">
        <div className="space-y-3 rounded-xl border border-border-subtle p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
            <UserCheck className="h-3.5 w-3.5 text-indigo-500" /> 1. Your Profile
          </p>
          <Input
            label="Full Name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Morgan"
          />
          <Input
            label="Job Title"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Founder / Operations Lead"
          />
        </div>

        <div className="space-y-3 rounded-xl border border-border-subtle p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
            <Building2 className="h-3.5 w-3.5 text-indigo-500" /> 2. First Workspace
          </p>
          <Input
            label="Workspace Name"
            required
            value={workspaceName}
            onChange={(e) => {
              setWorkspaceName(e.target.value);
              setWorkspaceSlug(slugify(e.target.value));
            }}
            placeholder="Acme Studio"
          />
          <Input
            label="Workspace Slug"
            required
            value={workspaceSlug}
            onChange={(e) => setWorkspaceSlug(slugify(e.target.value))}
            placeholder="acme-studio"
          />
          <Textarea
            label="Description"
            value={workspaceDesc}
            onChange={(e) => setWorkspaceDesc(e.target.value)}
            placeholder="Primary operations hub..."
            rows={2}
          />
        </div>

        <Button type="submit" className="w-full" loading={submitting}>
          Launch Workspace
        </Button>
      </form>
    </div>
  );
}
