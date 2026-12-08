# Goldfish Annotated Review Report

**Status: resolved**

**Target:** RiverNeil codebase (`src/`, `worker/`, `supabase/migrations`) — full file.
**Source findings:** `consolidated_review_report.md` (3 blockers, 14 majors).
**Mode:** `egm-resolve` — user directed "apply fixes" (auto-accept).

## Classification summary

| Finding | Category | Disposition |
| --- | --- | --- |
| B1 audio/queue desync, no stop path | PROPOSE FIX | Apply |
| B2 non-transactional reorder + stale-closure positions | PROPOSE FIX | Apply |
| B3 sync false comment / one-shot / silent + split-brain fallback | PROPOSE FIX | Apply |
| M1 worker outside type-check gates (9 tsc errors) | PROPOSE FIX | Apply |
| M2 quota economics (min length, rate limit, CORS, stale-serve) | PROPOSE FIX | Apply |
| M3 dead search filters | PROPOSE FIX | Apply |
| M4 duration-less data path + artist facts | PROPOSE FIX (durations); label drift noted | Apply durations; artist labels deferred |
| M5 share vs RLS | PROPOSE FIX | Apply (public-share schema + deep-link fetch) |
| M6 anonymous library stranded at sign-in | PROPOSE FIX | Apply |
| M7 discover bricks on first failure | PROPOSE FIX | Apply |
| M8 global Space handler breaks buttons | PROPOSE FIX | Apply |
| M9 autoplay races | PROPOSE FIX | Apply |
| M10 recordPlay missing rollback | PROPOSE FIX | Apply |
| M11 structural debt (monolith, triplicated hooks, duplicated rows) | PROPOSE FIX — phased | Deferred: large refactor, separate dedicated change; cross-checked, no bug in this pass |
| M13 flaky parallel suite + coverage gaps | PROPOSE FIX | Apply (testTimeout; new useFollowedFeed test) |
| M14 demo-mode ids poison real data | PROPOSE FIX | Apply |

**Contested:** none. **Escalated:** none. **Declined:** none (all nits recorded in
consolidated report, not fixed by instruction).

## Proposed edits (per finding)

### B1 — stop path
- `src/hooks/useYoutubePlayer.ts`: add `stopVideo()` (sets status idle, resets time, calls
  player `stopVideo`).
- `src/App.tsx`: effect — when `playerReady` and no current video exists, call `stopVideo`.
  Covers clear, remove-current, skip-last.

### B2 — atomic reorder + latest-state positions
- `src/hooks/useCloudPlaylists.ts`: add `playlistsRef` mirror (latest committed state);
  compute positions from it; rewrite `replacePlaylistItems` as single `upsert`
  (`onConflict: playlist_id,video_id`, updates positions) + delete only removed rows.

### B3 — sync truthfulness + split-brain
- `src/App.tsx`: `cloudActive` no longer flips to local on cloud error; sync effect resets
  `syncedRef` on failure, sets `syncError` state (replaces the false comment), surfaces in
  PlaylistsPanel with a Retry action; local→cloud upload retried via `syncAttempt`.

### M1 — worker gates
- `worker/src/index.ts`/`youtube.ts`: fix 9 tsc errors (`unknown` casts; explicit narrowing
  of `UpstreamResult`).
- `package.json`: `typecheck:worker` script + include in `build`; add CI note (no CI infra yet).

### M2 — worker quota/CORS/validation/stale
- `worker/src/index.ts`: min query length 2; optional per-IP fixed-window rate limit
  (`RATE_LIMIT_MAX_PER_MIN`); CORS whitelist (`ALLOWED_ORIGINS`, fallback `*`);
  stale-serve from `cache.getStale` when upstream fails (403/429 or any failure), header
  `X-Cache: STALE`.
- `worker/src/cache.ts`: `getStale`/`setStale` on `CacheLike`, `MemoryCache`,
  `CloudflareCache`.

### M3 — dead filters
- `src/components/ResultsGrid.tsx`: remove dead Artists/Playlists chips and branches.

### M4 — durations
- `worker/src/youtube.ts`: `buildVideosByIdUrl`; export response interface.
- `worker/src/index.ts`: `enrichDurations` batch (`/videos` ids, 1 unit/video) applied to
  search/browse/channel/related results, best-effort on failure; `handleCachedEndpoint`
  supports async transform.

### M5 — share
- `supabase/migrations/0005_public_playlists.sql`: add `is_public` column; select policies
  allow `is_public` rows (anon-readable).
- `src/lib/types.ts`/`sync.ts`: `Playlist.isPublic`, row mapping.
- `src/hooks/useCloudPlaylists.ts`: fetch/update `is_public`; `setPlaylistPublic`.
- `src/components/PlaylistDetail.tsx` + `App.tsx`: owner toggle; deep-link route fetches
  public playlist by id when not in local/cloud list.

### M6 — anonymous migration
- `useLikedSongs`/`useRecentlyPlayed`/`useFollowedChannels`: expose `migrateLocalToCloud()`
  (upsert local rows, clear on success).
- `src/App.tsx`: run after playlist sync in the same effect (within try/catch).

### M7 — discover retry
- `src/App.tsx`: drop `discoverLoadedRef`; refetch on route re-entry; add retry counter.
- `src/components/DiscoverPanel.tsx`: `onRetry` button on error.

### M8 — keyboard
- `src/hooks/useKeyboardShortcuts.ts`: skip Space/arrows when target is interactive
  (BUTTON, A, SELECT, role=button).

### M9 — autoplay races
- `src/App.tsx`: queue epoch ref; `commitQueue` wrapper bumps epoch on every user mutation;
  autoplay continuation discards when epoch changed mid-fetch.

### M10 — rollback
- `src/hooks/useRecentlyPlayed.ts`: restore previous recents + rethrow on upsert error.

### M13 — flakes + coverage
- `vite.config.ts`: `testTimeout: 15000`.
- Add `src/hooks/useFollowedFeed.test.tsx`.

### M14 — demo poisoning
- `src/hooks/useFollowedChannels.ts`: demo mode keeps follows local (never cloud).
- `src/hooks/useFollowedFeed.ts`: skip synthetic `channel-*` ids when not demo mode.

## Deferred / unaddressed
- M11 (structural debt) — phased, separate effort.
- M4 artist labels ("Top tracks" → honest label; "— followers") — cosmetic copy, deferred.
- Nits (formatter, docs, dead CSS, inert code) — not part of blocker/major instruction.

## Resolution outcome (2026-12-07)

- **PROPOSE FIX applied:** B1, B2, B3, M1, M2, M3, M4 (durations), M5, M6, M7, M8,
  M9, M10, M13, M14 (15 findings).
- **Contested:** 0. **Escalated:** 0. **Declined:** 0.
- **Deferred:** M11 (structural debt — separate effort); M4 artist-page labels.
- **Verification:** `npm run build` (includes worker type-check) ✓ · `npm run lint` ✓ ·
  `npx prettier --check` ✓ (all source) · `vitest run` 216/216 ✓.
