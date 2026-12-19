# Contributing to Nexora Admin

Thank you for contributing to **Nexora Admin**!

## Development Workflow

1. Fork the repository and create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies and verify checks pass before making changes:
   ```bash
   npm install
   npm run typecheck
   npm run lint
   npm test
   ```
3. Follow project conventions:
   - Keep TypeScript strict; avoid `any`.
   - Keep database/API queries inside `src/services/`, never directly inside UI components.
   - Validate all user forms and CSV imports with Zod schemas in `src/schemas/`.
   - Ensure any new Supabase table enables RLS and includes workspace isolation policies in `supabase/migrations/`.
4. Add unit/integration tests in `tests/` for new utilities, schemas, services, or components.
5. Verify everything passes before opening a Pull Request:
   ```bash
   npm run typecheck && npm run lint && npm test && npm run build
   ```
