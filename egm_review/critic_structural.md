# Structural Review — RiverNeil Codebase

**Reviewer:** Structural Goldfish (EGM)
**Scope:** entire codebase — `src/` (components, hooks, api, lib), `worker/`, `supabase/migrations`, root config/`package.json`, `vite.config.ts`, tsconfig files.
**Method:** read-only inspection; every finding grounded in file path + line number.
**Baseline intent:** `spotfeature.md`, `youtube-player-implementation-plan.md`, `README.md`, `AGENTS.md`.

---

## Executive summary

The codebase is coherent at the coarse grain — worker/app/Supabase separation is real, the worker router is cleanly decomposed, queue logic lives in pure functions, and tests are colocated. But the fine-grained structure is eroded in five ways: (1) the Worker is outside every build and type-check gate the repo documents, (2) the app↔worker type contract is duplicated instead of shared, (3) `App.tsx` is a 969-line monolith that owns all state and threads 20–34 props into every surface, (4) the four Supabase-backed hooks are near-identical copies of one skeleton with schema knowledge embedded in each, and (5) two sortable-list components are ~90% the same code. These are structural debt, not cosmetic issues: every future feature will add state+handlers to `App.tsx` and another copy of the hook/list skeleton.

---

## Findings

### 1. [Major] The Worker is outside every type-check and build gate

- `tsconfig.json` references only `tsconfig.app.json` and `tsconfig.node.json` — `worker/tsconfig.json` exists but is orphaned (not referenced).
- `package.json` `build` = `tsc -b && vite build`: `tsc -b` walks the root project references, so `worker/src/**` is never type-checked by the documented `npm run build`. There is no `typecheck`/`build:worker` script.
- No CI exists at all (no `.github/workflows`), so nothing type-checks or lints the worker on any hook. `wrangler dev/deploy` transpile (esbuild) without type-checking.
- Practical effect: a type error in `worker/src/index.ts` or `worker/src/youtube.ts` ships silently; the worker can rot independently of the app's quality gates.

### 2. [Major] The app↔worker type contract is duplicated, not shared

- `Video` and `Channel` are declared identically in `src/lib/types.ts:1-17` and independently in `worker/src/youtube.ts:1-13`. No shared module, schema, or generated client links them.
- The worker escapes type safety at the boundary: `handleCachedEndpoint` transforms via `(data: unknown) => unknown` (`worker/src/index.ts:277`), and the frontend casts raw JSON with `as Video[]` / `as SearchSuggestion` (`src/api/youtube.ts:52, 112, 128, 146`). The wire contract is enforced only by convention and tests.
- Drift is already visible: the worker's browse endpoint returns `{ category, items }` (`worker/src/index.ts:127`), but `fetchBrowse` reshapes to `{ category, title, videos }` client-side (`src/api/youtube.ts:124-129`) — an app-side correction of a worker shape, with no shared type to make the mismatch a compile error.
- Risk: adding a field to `Video` (e.g., `channelId` was added this way) requires editing two disconnected files; the contract can silently diverge.

### 3. [Major] `App.tsx` is a 969-line monolith — all state and all wiring live there

- `src/App.tsx` (969 lines) owns: queue, settings, local playlists, search state, discover state, volume, five modal open-flags, all handlers (~25 `useCallback`s), routing, and rendering of ~10 top-level surfaces.
- Six synchronization refs exist purely to manage side effects inside this one component: `queueRef`, `cloudPlaylistsRef`, `prevUserIdRef`, `syncedRef`, `restoredRef`, `discoverLoadedRef` (`src/App.tsx:210-217`). That is the tell of a component that has outgrown one responsibility.
- Prop drilling is extreme: `NowPlayingDialog` receives 34 props (`src/components/NowPlayingDialog.tsx:25-55`), `NowPlayingBar` ~20 (`src/components/NowPlayingBar.tsx:23-42`), plus `QueueDrawer`, `HomeView`, `ArtistRoute`, `PlaylistRoute` each get 8–15. The same eight playback handlers are re-listed in every consumer.
- Structural consequence: any new feature (e.g., a future collaborative queue or lyrics) must add state + handlers + props to this one file. There is no state container, context, or reducer to contain the growth.

### 4. [Major] The Supabase-backed hooks are three-to-four copies of the same skeleton

- `useLikedSongs.ts` (161), `useRecentlyPlayed.ts` (123), `useFollowedChannels.ts` (138) each re-implement: local-vs-cloud dual state with an `isAnonymous` branch, the same fetch/loading/error state machine, a row→model mapper (`mapRowsToVideos`, `mapRowsToChannels`, inline map in `useLikedSongs.ts:98-108`), and the same optimistic-update-with-rollback write pattern. ~420 lines of near-duplicate orchestration.
- `useCloudPlaylists.ts` (305) is a fourth variant of the same pattern and adds a second kind of duplication: the video→DB-row insert mapping appears four times in one file (`src/hooks/useCloudPlaylists.ts:155-156, 198-199, 235, 270`), and the dedupe-by-video-id + append business rule is re-implemented in `App.tsx` for the local path (`handleSaveToPlaylist`, `handleAddSongsToPlaylist`, `persistPlaylistItems`, `src/App.tsx:476-640`).
- A single `useCloudCollection<T>` hook or per-table repository layer would collapse the four skeletons and the four insert mappers into one definition each. Absent that, schema columns and RLS semantics are copied by hand five times.

### 5. [Major] Near-duplicate sortable list components

- `QueueList.tsx` (239 lines) and `TrackList.tsx` (298 lines) are the same component family: `DndContext` + `SortableContext` + `useSortable` row + `MoreHoriz` menu (Play next / Move to top / Remove) + `HeartButton` + `PlayingIndicator` (see `src/components/QueueList.tsx:211-237` vs `src/components/TrackList.tsx:267-296`). They share zero code; each maintains its own drag handle, row layout, and context menu.
- `UpNext.tsx` and `UpNextStrip.tsx` likewise duplicate the per-item "Play next / Add to queue" affordances in two layouts.
- Maintenance surface is effectively doubled for the most interaction-heavy pieces of the UI (drag reorder logic and media-row actions).

### 6. [Major] Schema knowledge is embedded across four frontend files — no data layer

- Table names, column names, and select strings are hard-coded inside `useCloudPlaylists`, `useLikedSongs`, `useRecentlyPlayed`, `useFollowedChannels` (e.g., `supabase.from("playlist_items")`, `supabase.from("liked_songs")`, `.select("video_id, title, channel, ...")`).
- The four migrations (`supabase/migrations/0001-0004.sql`) are internally coherent (numbered, RLS per table, indexes, triggers), but nothing in the frontend centralizes their contract. A column rename or new table requires touching 4+ disconnected files.
- The `PlaylistRow`/`PlaylistItemRow` shapes in `src/lib/types.ts` are the only partial boundary, and they are only used for the cloud playlist mapper.

### 7. [Minor] Build-pipeline integration gaps beyond the worker

- `vite.config.ts` sets `environment: "jsdom"` globally; worker suites opt back into Node per-file via `// @vitest-environment node` (`worker/src/index.test.ts:1`). This works but means one Vitest instance spans two runtimes, and the worker is only ever executed/environment-checked when `npm test` happens to include it.
- `eslint.config.js` merges browser and node globals for all `**/*.{ts,tsx}`; acceptable, but the worker gets no distinct lint profile (e.g., no `@cloudflare/workers-types`-specific rules).
- No CI configuration exists, so the documented "auto-deploys from main" (`README.md:100`) is aspirational — there is nothing in the repo that runs `npm run build` + `npm test` + `npm run lint` on a push.

### 8. [Minor] Document/roadmap drift

- README badge contains a literal placeholder `TypeScript-strict-3178c6` (`README.md:10`) — broken badge markup committed to the repo.
- `spotfeature.md` states the target stack is MUI v7; the code and README use MUI v9 (`@mui/material ^9.6.0` in `package.json`).
- `spotfeature.md:13` names `design-like-spotify.md` as the "Design source of truth"; that file does not exist in the repository.
- `spotfeature.md` status flags (59/59, 98/98, 144/144, 205/205 passing) are historical; no automated record in the repo confirms current counts.

### 9. [Nit] Implementation details that widen the structural risk

- `useLocalStorage` writes on every value change via `useEffect` (`src/hooks/useLocalStorage.ts:19-26`) — eager serialization of possibly-large arrays on each update; fine at current scale, but there is no debounce/batching.
- Several `App.tsx` handlers use closure state instead of functional updates (`handlePlayVideo`, `handleAddToQueue`, `handleJumpTo`, `handleRemoveAt` at `src/App.tsx:422-486`) while others use functional updates — an inconsistent pattern that is one batched-update away from dropping a change.
- `useBrowse` manages cancellation via a `mountedRef` boolean rather than a cancel token (`src/hooks/useBrowse.ts:22-70`); safe today, but the ref-flag pattern is another hand-rolled lifecycle.

---

## What is structurally sound (context for the fixes)

- The worker router (`worker/src/index.ts`) is cleanly decomposed: route table, `validateQuery`/`clampMaxResults` guards, shared `handleCachedEndpoint`/`fetchUpstreamJson`, and URL builders/mappers separated into `worker/src/youtube.ts`.
- Queue logic lives in pure, unit-tested functions (`src/lib/queue.ts`) — the model for where the playlist/collection logic should live.
- `TransportControls` is correctly extracted and reused by both `NowPlayingBar` and `NowPlayingDialog` — the model for the list-row extraction called out in Finding 5.
- Migrations are numbered, RLS is per-table and coherent, and the `users` trigger/upsert pattern is correct.
- Tests are colocated and named per AGENTS.md conventions.

---

## Priority remediation order

1. Wire `worker/tsconfig.json` into the root build (`tsc -b` references) and add a `typecheck:worker` script; add a minimal CI workflow running build/test/lint for both workspaces.
2. Extract shared `Video`/`Channel` (and response envelope) types into a module both the worker and app import — or generate the client contract — and type the worker's response objects instead of `unknown`.
3. Extract a `useCloudCollection<T>`/repository abstraction and collapse the four library hooks; move the playlists collection logic out of `App.tsx` into a hook, shrinking the monolith.
4. Factor the sortable media row into one shared component (`SortableMediaList`/`MediaRow`) used by `QueueList`, `TrackList`, and the UpNext pair.

