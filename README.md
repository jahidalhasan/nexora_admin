# Nexora Admin

**One Platform. Every Possibility.**

Nexora Admin is an open-source, production-oriented, multi-tenant SaaS administration dashboard built with **React**, **TypeScript**, **Vite**, **Tailwind CSS v4**, and **Supabase** (Auth, PostgreSQL with Row Level Security, Storage, and Edge Functions).

---

## Key Features

- **Multi-Tenant Workspaces & RBAC**
  - Create, edit, switch, and delete workspaces.
  - 5-tier role system (`owner`, `admin`, `manager`, `member`, `viewer`) enforced both in UI permissions and PostgreSQL Row Level Security (RLS).
  - Member directory, role assignment, and email invitations.
- **Authentication & Onboarding**
  - Email/password login, registration with email verification, forgot/reset password, Google OAuth, and guided 2-step workspace onboarding.
  - Profile management with Supabase Storage avatar upload.
- **Dashboard Overview & Analytics**
  - Real-time KPIs calculated directly from live PostgreSQL records (zero fake metrics).
  - Date range filters (`7d`, `30d`, `90d`, `all`), interactive Recharts visualizations (Area, Line, Bar, Pie), and optional clearly labeled sample dataset seeding.
- **17 Full-Featured Operational Modules**
  - **Customers**: Directory, status filters, detail drawer with order history, CSV export & Zod-validated CSV import.
  - **Products & Inventory**: Catalog, categories, SKU tracking, low/out-of-stock indicators, CSV import/export.
  - **Orders**: Line-item order builder, fulfillment & payment statuses, order detail drawer, CSV export.
  - **Employees**: Employee directory, departments, job titles, employment types, joining dates.
  - **Projects**: Milestones checklist, progress tracking, budgets, and linked tasks.
  - **Tasks**: Interactive Kanban board + sortable List view, priorities, assignees, due dates, and live task comments.
  - **Calendar**: Monthly grid merging workspace events, meetings, and task deadlines.
  - **Notes**: Searchable notes with categories and pin-to-top support.
  - **Files**: Supabase Storage upload, signed URL download, inline image/PDF preview, and deletion.
  - **Reports**: Multi-module CSV and print-to-PDF generator with persisted report history.
  - **Notifications**: In-app notification center, unread badge, mark-as-read actions, and channel preferences.
  - **Activity Logs**: Workspace audit trail recording create, update, and delete actions.
  - **AI Assistant**: Provider-independent chat UI backed by a secure server-side Supabase Edge Function (requires `AI_API_KEY` server secret; never exposes keys in the browser).
  - **Settings**: Account, Workspace, Appearance (Light / Dark / System), Notifications, Security, and Integrations.
- **Global Search (`Ctrl+K`)** & Responsive Mobile Navigation Drawer.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide React
- **State & Data**: TanStack Query, TanStack Table, Zustand, React Hook Form, Zod
- **Charts & UI**: Recharts, Sonner, date-fns
- **Backend**: Supabase (Authentication, PostgreSQL + RLS, Storage, Deno Edge Functions)
- **Testing**: Vitest, React Testing Library, Playwright

---

## Screenshots

> Add screenshots of your deployed Light Mode, Dark Mode, Kanban Board, and Analytics views in `docs/screenshots/` and link them here when publishing to GitHub.

---

## Local Setup & Installation

### 1. Clone and install dependencies

```bash
git clone https://github.com/your-org/nexora-admin.git
cd nexora-admin
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in your Supabase project details (from **Supabase Dashboard -> Settings -> API**):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
VITE_APP_NAME="Nexora Admin"
VITE_APP_URL="http://localhost:5173"
VITE_ENABLE_GOOGLE_OAUTH=true
```

> **Security Note:** Never place `SUPABASE_SERVICE_ROLE_KEY` or any AI provider key in `.env` or any `VITE_*` variable.

### 3. Apply Supabase Database Migrations

Run the SQL migrations in `supabase/migrations/` in order using the Supabase CLI or the SQL Editor in your Supabase Dashboard:

1. `supabase/migrations/001_initial_schema.sql` — 25 normalized tables & performance indexes
2. `supabase/migrations/002_rls_policies.sql` — Security-definer membership helpers & strict RLS policies
3. `supabase/migrations/003_triggers_and_functions.sql` — `updated_at` triggers, profile creation trigger, workspace RPCs, RBAC seed, and Storage bucket policies
4. `supabase/migrations/004_seed_sample_data.sql` — Optional sample data seeder RPC (`seed_workspace_sample_data`)
5. `supabase/migrations/005_profile_and_avatar_access.sql` — Explicit profile permissions and avatar Storage policies
6. `supabase/migrations/006_restrict_invitation_updates.sql` — Restricts invitation updates to workspace owners and admins

With Supabase CLI:

```bash
supabase link --project-ref your-project-ref
supabase db push
```

### 4. Deploy Edge Functions (Optional: AI Assistant & Invitations)

```bash
supabase functions deploy ai-assistant
supabase functions deploy invite-member
supabase secrets set AI_API_KEY=your_server_side_provider_key
```

### 5. Run Development Server

```bash
npm run dev
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run typecheck` | Run strict TypeScript verification |
| `npm run lint` | Run `oxlint` across `src` and `tests` |
| `npm test` | Run Vitest unit and integration tests |
| `npm run test:coverage` | Run Vitest with V8 coverage report |
| `npm run test:e2e` | Run Playwright end-to-end tests |

---

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Vercel, Netlify, and Supabase production deployment instructions.

---

## Contributing & Security

- Read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a pull request.
- Read [SECURITY.md](SECURITY.md) for our security architecture and vulnerability disclosure policy.

---

## License

Licensed under the [MIT License](LICENSE).
# nexora_admin
