import { z } from 'zod';

export const workspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(80),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug must be at least 2 characters')
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'),
  description: z.string().trim().max(300).optional().or(z.literal('')),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  role: z.enum(['admin', 'manager', 'member', 'viewer']),
});

export type WorkspaceInput = z.infer<typeof workspaceSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
