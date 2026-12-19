# Deployment Guide

## 1. Backend (Supabase)

1. Create a new project on [Supabase](https://supabase.com).
2. Run all SQL migrations in `supabase/migrations/` (`001` through `006`) via `supabase db push` or the SQL Editor.
3. In **Authentication -> URL Configuration**, add your production frontend URL (e.g. `https://nexora.yourdomain.com`) to **Site URL** and **Redirect URLs**.
4. Optional: Enable Google OAuth under **Authentication -> Providers -> Google**.
5. Optional: Deploy Edge Functions and set the AI secret:
   ```bash
   supabase functions deploy ai-assistant
   supabase functions deploy invite-member
   supabase secrets set AI_API_KEY=sk-...
   ```

## 2. Frontend (Vercel or Netlify)

Both `vercel.json` and `netlify.toml` are preconfigured for SPA client-side routing.

### Environment Variables to Configure in Hosting Provider

- `VITE_SUPABASE_URL` — Your Supabase Project URL
- `VITE_SUPABASE_ANON_KEY` — Your Supabase Publishable / Anon Key
- `VITE_APP_NAME` — `Nexora Admin`
- `VITE_APP_URL` — Your production URL
- `VITE_ENABLE_GOOGLE_OAUTH` — `true` or `false`

### Build Settings

- **Build Command**: `npm run build`
- **Output Directory**: `dist`
