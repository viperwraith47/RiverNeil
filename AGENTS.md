# Repository Guidelines

## Project Overview

This repo contains **RiverNeil**, a browser-based YouTube music player. The stack: React + Vite + TypeScript SPA (Cloudflare Pages), a Cloudflare Worker that proxies the YouTube Data API v3, and Supabase for auth and synced playlists. See `youtube-player-implementation-plan.md` for the full architecture and roadmap.

## Project Structure

```
src/              # React source code
  components/     # UI components (Player, SearchBar, Queue, Playlists)
  hooks/          # Custom React hooks
  api/            # Client wrappers for the Worker and Supabase
  lib/            # Types, constants, formatting utilities
worker/           # Cloudflare Worker (search proxy + caching)
supabase/         # Schema SQL and migrations
public/           # Static assets
```

**Key rule:** the frontend never calls YouTube directly — it always goes through the Worker, which holds the API key server-side. Secrets never go in the repo.

## Build, Test, and Development Commands

- `npm install` — install dependencies.
- `npm run dev` — start the Vite dev server (`http://localhost:5173`).
- `npm run build` — type-check and produce a production build.
- `npm run preview` — serve the production build locally.
- `npm test` — run the test suite.
- `npx wrangler dev` — run the Worker locally for API work.

## Coding Style & Naming Conventions

- TypeScript strict mode; avoid `any` unless unavoidable.
- 2-space indentation, single quotes, semicolons (Prettier defaults).
- Components in PascalCase (`SearchBar.tsx`); hooks prefixed `use`; constants in `UPPER_SNAKE_CASE`; non-component modules in kebab-case.
- Format with `npx prettier --write .` and lint with `npm run lint` before committing.

## Testing Guidelines

- Vitest + React Testing Library for unit and component tests.
- Colocate tests with source: `SearchBar.test.tsx`.
- Name tests descriptively: `describe('SearchBar')` / `it('shows results after search')`.
- Add tests for new logic; keep the queue and worker proxy covered.

## Commit & Pull Request Guidelines

- Use Conventional Commits: `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:` (e.g., `feat: add queue shuffle`).
- Keep commits small and focused; reference issue numbers in the body.
- PRs need a clear description, linked issues, and a screenshot or screen recording for UI changes.

## Security & Configuration Tips

- Never commit `.env` files or API keys; commit `.env.example` with placeholders.
- The YouTube API key lives only in Worker secrets; cache aggressively to stay within the daily quota.
- The Supabase anon key is public by design — keep RLS policies enabled and make schema changes via migrations in `supabase/migrations`.
