# Security Policy

## Architecture & Security Controls

Nexora Admin is designed with defense-in-depth across the frontend, API layer, and PostgreSQL database:

1. **PostgreSQL Row Level Security (RLS)**
   - RLS is enabled on all 25 workspace and user tables (`supabase/migrations/002_rls_policies.sql`).
   - Multi-tenant isolation is enforced via security-definer membership checks (`is_workspace_member`, `has_workspace_role`).
   - Users cannot read, insert, update, or delete records belonging to any workspace where they do not hold an active membership.

2. **Role-Based Access Control (RBAC)**
   - Roles: `owner`, `admin`, `manager`, `member`, `viewer`.
   - `viewer` accounts have read-only access at both the UI layer (`usePermissions`) and PostgreSQL RLS policy layer.
   - Workspace deletion and ownership protection are restricted to `owner`.

3. **Zero Client-Side Secrets**
   - Only `VITE_SUPABASE_URL` and the public `VITE_SUPABASE_ANON_KEY` (publishable key) are used in browser code.
   - `SUPABASE_SERVICE_ROLE_KEY` and `AI_API_KEY` are never referenced in frontend code.
   - AI Assistant requests flow through `supabase/functions/ai-assistant` where provider keys are read exclusively from server-side Deno environment secrets.

4. **Storage Security**
   - `workspace-files` is a private bucket protected by storage RLS policies verifying workspace membership (`storage.foldername(name)[1] = workspace_id`).
   - Downloads and previews use short-lived signed URLs.

5. **CSV Formula Injection Protection**
   - `src/lib/csv.ts` neutralizes leading `=`, `+`, `-`, `@` characters in exported cells to prevent spreadsheet formula injection.

## Supported Versions

| Version | Supported |
| --- | --- |
| `main` (latest) | Yes |

## Reporting a Vulnerability

If you discover a security vulnerability in Nexora Admin, please **do not** open a public GitHub issue. Instead, report it privately to the project maintainers with steps to reproduce, impact assessment, and any suggested remediation.
