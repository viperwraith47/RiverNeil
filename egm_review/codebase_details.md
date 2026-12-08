# RiverNeil — Codebase-Details Deep Dive (EGM Goldfish, Stage 9)

**Reviewer:** Codebase Details Goldfish
**Mode:** REVIEW (document/code audit) — READ-ONLY; no files modified.
**Scope:** `worker/src/*`, `src/api/supabase.ts`, `src/hooks/useCloudPlaylists.ts`,
`useLikedSongs.ts`, `useRecentlyPlayed.ts`, `useFollowedChannels.ts`,
`useYoutubePlayer.ts`, `src/App.tsx`, `supabase/migrations/*`, `src/api/youtube.ts`,
`src/lib/{queue,sync,format}.ts`, `package.json`, tsconfigs.
**Independent verification performed:** full-file reads with line refs; `npx tsc -b`
(app: passes); `npx tsc -p worker/tsconfig.json` (worker: **fails, 9 errors**);
two full `npm test` runs (first: 195/209 with 14 timeouts in 6 files under load;
second: 209/209 in 49s); isolated rerun of a representative timed-out test; `git log` scan.

---

## A. Worker (`worker/src`) — proxy, cache, quota, error mapping, CORS, validation

### A1. [Blocker] The Worker does not type-check, and its errors ship to production
- **Scope:** `worker/src/index.ts:96,111,145,194,203,325-326,347,359`; `package.json` `build` script; `tsconfig.json` (root) vs `worker/tsconfig.json`.
- **Evidence (fresh run):** `npx tsc -p worker/tsconfig.json` fails with 9 errors:
  - `TS2345`: `unknown` not assignable to `YouTubeSearchResponse`/`YouTubeVideoResponse` at `index.ts:96` (`/api/search`), `:111` (`/api/discover`), `:145` (`/api/browse`), `:194` (`/api/related`), `:203` (related fallback). `fetchUpstreamJson` returns `UpstreamResult` whose `data` is `unknown`; `handleCachedEndpoint` receives it as `unknown` and passes it to `mapSearchItems(data)`/`mapPopularItems(data)` without a cast.
  - `TS2339`: `Property 'data' does not exist on type 'UpstreamResult'` at `:325-326` (`handleSuggest`) and `:347,359` (`handleChannel`). After a `for` loop over `[videoResult, channelResult]`, TypeScript cannot narrow the union `{status:"config"}|{status:"upstream"}|{status:"ok"}` (narrowing only applies inside the loop body), so `result.data` is illegal outside it.
- **Why it ships:** the root `tsconfig.json` references only `tsconfig.app.json`/`tsconfig.node.json`; `package.json` `build` = `tsc -b && vite build` never invokes the worker project. `wrangler deploy` bundles with esbuild, which strips types without checking. The worker currently **cannot** be proven type-correct, and the failure mode is silent.
- **Impact:** a future worker edit that type-brokenly changes `UpstreamResult` or the mapper signatures deploys to production unnoticed; the "build clean" claim in `README.md`/`spotfeature.md` is false for the worker half of the repo.

### A2. [Major] No rate limiting; no minimum query length; public wildcard-CORS quota-burn surface
- **Scope:** `worker/src/index.ts:57-67` (`OPTIONS` wildcard), `:61,410` (`Access-Control-Allow-Origin: *` on every response), `:218-242` (`validateQuery` accepts any 1–255 char string), `:303-328` (`handleSuggest`).
- `validateQuery` rejects only empty or >255 chars. A 1-character query fires 2 upstream searches (video + channel) = ~200 units; scripted clients bypass the 300ms client debounce entirely.
- `handleSuggest` runs both upstream fetches with `Promise.all` (`:316-319`): if either fails, the whole suggest request fails even though the other half succeeded.
- No IP/global throttle exists anywhere in `worker/`; the implementation plan's "Worker-side caching + rate limit" mitigation is half-realized (caching only).

### A3. [Major] Upstream errors are flattened to 502, raw YouTube error text is leaked, and no stale-serve fallback exists
- **Scope:** `worker/src/index.ts:374-391` (`upstreamError`), `worker/src/youtube.ts:189-202` (`extractUpstreamError`), `:249-277` (`fetchUpstreamJson`).
- Every non-2xx upstream response (including quota 403/429, 400 bad request, 404) becomes `502` with `code: "UPSTREAM_ERROR"`; the client cannot distinguish quota exhaustion from a typo'd videoId.
- `extractUpstreamError` echoes YouTube's raw error message (e.g., `rateLimitExceeded` detail) to **any** origin because CORS is `*` — internal API state is public.
- The plan promises a "stale-results note" on quota failure; no TTL metadata is stored with cached values and no stale-serve path exists (`fetchUpstreamJson` returns `{status:"upstream"}` on any miss+non-OK). When the 10k-unit daily budget is exhausted, every endpoint hard-fails for the rest of the day.

### A4. [Major] Related-video failure silently falls back to a second expensive title search
- **Scope:** `worker/src/index.ts:186-209`; `src/api/youtube.ts:129-140` (`fetchRelated` always sends `q = video.title`); `src/hooks/useRelatedVideos.ts:23` (`fetchRelated(video.id, video.title)`).
- When `/api/related` fails (quota, bad videoId, or just "no related results"), the worker automatically runs a brand-new 100-unit title search and returns it as if it were related content. A failed related fetch therefore costs **200 units** and silently substitutes broad, low-relevance results for "related", with no flag to the client. Combined with A2, one listening session can spend 200 units per track transition on the cold path.

### A5. [Major] `/api/browse` cold cost is paid on every app load, not just Home
- **Scope:** `src/App.tsx:252` (`const browse = useBrowse();` inside `AppRoutes`), `src/hooks/useBrowse.ts:23-40` (`Promise.all` over all 8 categories).
- `useBrowse` executes at the `AppRoutes` level, so **any** route load (`/search`, `/playlist/:id`, …) fires all 8 category searches in parallel ≈ 800 units on a cold cache. It is not gated on the Home route. That is 8% of the daily quota per cold app open.

### A6. [Nit] Cache mechanics
- `json()` always sets `Cache-Control: no-store` (`index.ts:411`), so the `cf-cache-status: HIT` header (`:299`) is decorative; manual-cache hits are served from `caches.default`/MemoryCache, which is fine but means zero CDN-level caching of the API surface.
- `CloudflareCache` stores the parsed JSON object; `MemoryCache` shares the same object reference across callers (`cache.ts:10-30`). Transforms (`mapSearchItems` etc.) do not mutate, so this is safe today, but a future in-place transform would corrupt shared cache state.
- No cache-stampede protection: 8 parallel `/api/browse` requests on a cold cache each miss and hit YouTube simultaneously.

### A7. [Nit] Validation details
- `/api/channel` and `/api/related` accept any `channelId`/`videoId` string with no format check (`index.ts:153-190`) — demo-mode synthetic ids like `channel-lofi-girl` (`src/api/youtube.ts:171`) flow to the real worker when demo mode is off and surface as generic 502s in the followed feed.
- `clampMaxResults` (`:393-399`) silently falls back on NaN/<1 but does not reject oversized raw values pre-cap; acceptable but undocumented.

---

## B. Supabase layer — RLS, optimistic updates, rollback, races, data-loss windows

### B1. [Blocker] Playlist drag-reorder is delete-all + insert-all, non-transactional, and the failure is swallowed
- **Scope:** `src/hooks/useCloudPlaylists.ts:173-214` (`replacePlaylistItems`), `src/App.tsx:592-605` (`persistPlaylistItems` swallows via `.catch(() => {})`).
- Sequence: optimistic UI update → `DELETE FROM playlist_items WHERE playlist_id = $1` → `INSERT` all rows. If the INSERT fails (network drop, unique violation, RLS hiccup), the server playlist is left **empty**, the optimistic UI still shows the full list, and the caller swallows the error (`App.tsx:595`) so the user gets no feedback. On next fetch/reload the playlist silently empties. There is no transaction, no `position`-safe single-statement rewrite (e.g., `DELETE ... RETURNING` + reinsert in one transaction, or upsert-by-position), and no retry.

### B2. [Major] Stale-closure position math and whole-snapshot rollbacks clobber concurrent optimistic updates
- **Scope:** `useCloudPlaylists.ts:132-171` (`appendToPlaylist` uses `target.items.length + index` from the render snapshot at `:161`), `:216-249` (`saveToPlaylist` uses `target.items.length` at `:240`), `:87-105`/`:107-130` (`deletePlaylist`/`renamePlaylist` capture `previous = playlists`), `src/hooks/useLikedSongs.ts:93-126` (`toggleLikedCloud`), `src/hooks/useFollowedChannels.ts:100-124` (`toggleFollow`).
- Two rapid "add song" actions before a re-render both read the same `target.items`; they compute identical `position` values and the second insert of the same video violates the `(playlist_id, video_id)` unique constraint (`0001_cloud_playlists.sql:46`), failing the entire batch. The rollback then restores the *pre-first-op* snapshot, so even the first add visually disappears.
- Same pattern in `toggleLikedCloud`/`toggleFollow`: rollback restores `previous`, which predates any other concurrent toggle; one failed operation can erase a sibling's successful optimistic update from the UI while the DB row exists.

### B3. [Major] `recordPlay` (cloud) never rolls back its optimistic update — phantom Recently Played entries
- **Scope:** `src/hooks/useRecentlyPlayed.ts:86-113`, specifically `:108-110`.
- On upsert error, only `setError(...)` runs; the optimistic prepend at `:92` stays in `recents`. The UI shows a song as recently played that never persisted; it vanishes on next refresh. The sibling hooks (`toggleLikedCloud`, `toggleFollow`) roll back **and** rethrow; `recordPlay` does neither. Divergent error semantics in the triplicated hooks, now with a concrete phantom-row consequence.

### B4. [Major] Split-brain dual-store fallback while signed in
- **Scope:** `src/App.tsx:273-275` (`cloudActive = configured && user && loaded && !error`).
- Any Supabase fetch error flips `cloudActive` false, and `playlists` silently becomes `localPlaylists`. All mutation handlers then branch to local storage (`App.tsx:530-646`). A signed-in user edits local playlists during an outage; when the cloud recovers, those edits vanish (cloud wins on the next fetch) and sit orphaned in localStorage. On sign-out, the backfill effect (`App.tsx:283-289`) overwrites local state with the stale cloud snapshot. Invisible data divergence with no error surfaced.

### B5. [Major] One-shot, silent, non-retryable local→cloud sync; code comment claims it surfaces errors — it does not
- **Scope:** `src/App.tsx:292-323`.
- `syncedRef.current = true` is set **before** the upload attempt (`:299`). If `uploadPlaylist` throws (e.g., first playlist uploads, second fails), the catch block (`:310-312`) is empty and the comment at `:311` claims "errors surface via cloud.error in the playlists panel" — they do not: `cloud.error` is only set by fetch/CRUD paths, never by the sync path. The failed playlist is never retried for the session. `mergeLocalIntoCloud` (`src/lib/sync.ts:14-25`) is name-based: same-name cloud playlists win, and the local copy is silently dropped from the visible list.

### B6. [Major] Anonymous data (likes, recents, follows) is stranded at sign-in
- **Scope:** `src/hooks/useLikedSongs.ts:36-37` (`isAnonymous ? localLiked : cloudLiked`), `useRecentlyPlayed.ts:52,74-84`, `useFollowedChannels.ts:43,64-77`.
- Only playlists are migrated. On sign-in, all three stores switch wholesale to cloud state; a user's anonymous hearts/history/follows become invisible. `README.md`'s "Anonymous users start local and sync to their account on first sign-in" is false for three of four stores.

### B7. [Major] No realtime subscription; cross-device sync is fetch-once
- **Scope:** `src/hooks/useCloudPlaylists.ts:49-60`, `useLikedSongs.ts:66-77`, `useRecentlyPlayed.ts:73-84`, `useFollowedChannels.ts:64-75`; `rg` for `.channel(`/`subscribe` finds nothing.
- The implementation plan lists Supabase realtime as part of the stack; nothing subscribes. Two open sessions do not see each other's changes until reload.

### B8. [Major] Sign-out → different-account sign-in can leak the previous account's playlists into the new account
- **Scope:** `src/App.tsx:283-289`.
- On sign-out, local playlists are backfilled from the cloud snapshot of the *previous* user. If a different account signs in on the same browser, the sync effect (`:292-323`) treats those as "anonymous local playlists" and uploads them into the new account. No account separation guard exists.

### B9. [Nit] Position model
- `playlist_items.position` has no unique constraint (`0001_cloud_playlists.sql:36-47`); duplicate positions are possible under B2 races. `mapRowsToPlaylists` sorts by `position` then `added_at` (`src/lib/sync.ts:33-37`), which stabilizes display but hides the underlying ambiguity.
- `uploadPlaylist` (`useCloudPlaylists.ts:251-289`) upserts items with `ignoreDuplicates: true`; if it is ever re-run after a local reorder, existing rows keep stale positions while new rows take their local index.

### B10. [Nit] RLS notes (otherwise sound)
- Every table has RLS enabled with owner-scoped policies; `playlist_items` policies correctly use an EXISTS subquery on the owner (`0001_cloud_playlists.sql:76-110`); `handle_new_user` is `security definer` so trigger inserts bypass RLS. Confirmed correct.
- `liked_songs`/`followed_channels` lack UPDATE policies (only select/insert/delete) — fine today because the hooks delete+insert, but any future upsert on those tables will fail RLS. `recently_played` has an UPDATE policy, so its upsert (`useRecentlyPlayed.ts:94-107`) works.

---

## C. YouTube iframe player hook — state/control gaps

### C1. [Blocker] No `stopVideo` path exists anywhere — clearing the queue or reaching the end orphans audio
- **Scope:** `src/hooks/useYoutubePlayer.ts` (exposes `loadVideoById`, `cueVideoById`, pause/play, `seekTo`, `setVolume` only; lines 95-132), `src/App.tsx:896` (`onClear` → `setQueue(EMPTY_QUEUE)`), `:440-445` (`handleNext` at last track with repeat off → `currentIndex: -1`), `:345-372` (`handleEnded`).
- When the queue is cleared or the last track is skipped past, the queue state becomes empty/`-1` but the iframe keeps playing audio. The UI reports "nothing playing"; the pause button is gone; the only recovery is reloading. `currentVideo(queue) === null` is never translated into a player stop.

### C2. [Major] Removing the current track desyncs the UI from the audio
- **Scope:** `src/App.tsx:492-497` (`handleRemoveAt` → `removeAt`), `src/lib/queue.ts:75-92`.
- `removeAt` re-indexes `currentIndex` to the next item, but `handleRemoveAt` never calls `playVideo`. The UI now shows the next track as current while the removed track keeps playing; the hearts/NowPlaying metadata point at the wrong video until the track ends.

### C3. [Major] Autoplay resurrection race (queue cleared mid-fetch) — confirmed
- **Scope:** `src/App.tsx:356-371` (`handleEnded` autoplay block).
- If the user clears the queue while `fetchRelated` is in flight, `queueRef.current` is a valid `EMPTY_QUEUE`; `autoplayQueue(EMPTY_QUEUE, related)` returns a populated queue with `currentIndex` 0, and music auto-starts **after the user explicitly dismissed the queue**. There is no cancellation/generation guard tied to a user intent change.

### C4. [Major] `loadYouTubeIframeApi` never rejects — a blocked script bricks the player silently
- **Scope:** `src/api/youtube.ts:22-33`.
- If the `https://www.youtube.com/iframe_api` script fails to load (offline, ad-blocker, firewall), the promise never resolves; `apiReady` stays false forever, no error is surfaced, and there is no retry or timeout. The app shows a permanently dead player with no diagnostic.

### C5. [Major] Player errors skip forward blindly
- **Scope:** `src/App.tsx:374-380` (`handlePlayerError`).
- Any iframe error (including fatal ones like "video unavailable" and transient network errors) advances to the next track with no user feedback. On a queue of unavailable videos (common for region-blocked content), this silently fast-forwards through the whole queue with no error state, no toast, no stop.

### C6. [Nit] Smaller control gaps
- `useYoutubePlayer` maps no `UNSTARTED` (-1) state; status can linger as `buffering` if `playVideo` is called and `onError` fires (no status reset in `onError`, `useYoutubePlayer.ts:68-70`).
- The currentTime poll only runs while `status === "playing"` (`:83-93`); paused/buffering time labels freeze.
- Media Session artwork declares `640x360` image/jpeg while the actual thumbnail is a 320x180 `mqdefault` (`src/hooks/useMediaSession.ts:22-23`).
- `useKeyboardShortcuts` calls `preventDefault()` on Space for any non-editable target, including focused buttons (`src/hooks/useKeyboardShortcuts.ts:40-43`) — pressing Space on a focused control toggles playback instead of activating the button.

---

## D. Verification results that contradict the docs / prior review claims

1. **[Major] Worker type-check failure** — see A1. The repo's "build clean" story covers only the app; the worker is currently type-broken and deployable anyway.
2. **[Nit] Test suite flakiness.** First full `npm test` run: 195/209 passed, 14 tests across 6 files timed out (`TestTimeoutError` at the 5s default) under parallel load; an isolated rerun of `src/components/TrackList.test.tsx` "context menu offers play next / move to top / remove" (line 129) reproduced the timeout once; a second full run passed 209/209 in 49s. The 5s `userEvent` timeouts are marginal on this hardware (37 parallel isolates); the suite is green but flake-prone.
3. **[Nit] Doc drift.** `README.md:9` badge renders literal `TypeScript-strict-3178c6`; the implementation plan's "realtime", "rate limit", and "stale-results note" promises are unimplemented (B7, A2, A3).

---

## E. Standard-compliance note

The implementation-readiness standard's Zero-Decision Rule concerns plans, not code; however, several documented decisions are left unresolved in the code (sync error surfacing, stale-serve, rate limit), so an implementer following `youtube-player-implementation-plan.md` would find the stated mitigations absent. The highest-leverage fixes, in order:

1. Add the worker project to the build/type-check gate (A1) and fix the 9 type errors.
2. Add a stop path (`stopVideo` on queue-empty/end/clear) and drive it from `currentVideo(queue) === null` (C1, C2).
3. Make playlist replacement atomic (single transaction / position-scoped upsert) and surface errors (B1).
4. Add server-side throttling + minimum query length, restrict CORS, and add stale-serve on 403/429 (A2, A3).
5. Roll back `recordPlay` on error and unify the three cloud-collection hooks (B3, A2-consistent divergence).
