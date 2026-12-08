# RiverNeil — Initial Zoom-Out Review (EGM Goldfish)

**Reviewer:** Skeptical Architect (Zoom Out Goldfish)
**Scope:** full codebase — `src/` (React app), `worker/` (Cloudflare Worker), `supabase/migrations/`, config, and the design docs (`spotfeature.md`, `youtube-player-implementation-plan.md`, `README.md`, `AGENTS.md`).
**Mode:** READ-ONLY initial zoom-out review. Verified independently: `npm test` → 209/209 passing (37 files); `git` history clean of secrets; `.env.local` / `worker/.dev.vars` correctly gitignored.

---

## Executive summary

The project is architecturally sound for its size: the stack is exactly as documented (React 19 SPA → Worker proxy → YouTube Data API; Supabase with RLS), the secret boundary is respected (API key lives only in Worker env), the queue logic in `src/lib/queue.ts` is pure, well-tested, and correctly placed, and the schema is consistent and properly secured. The work is real and works.

The problems are problems of growth, not of foundation: one 969-line component now owns every feature, data-sync hooks have triplicated and started to diverge, and the "synced" story is weaker than the docs claim. The top risks are (1) the `App.tsx` monolith, (2) the cloud-library hook triplication with divergent error semantics, (3) a one-shot, silent, collision-prone local→cloud upload, and (4) an unrate-limited public API that can exhaust the YouTube daily quota in minutes of abuse.

---

## Problems, risks, and weaknesses

### 1. [Major] `App.tsx` is a 969-line monolith that owns every feature
- **Affected scope:** `src/App.tsx:226-969` (`AppRoutes`), plus `src/App.tsx:92-115`.
- All global state (queue, settings, playlists, search, discover, browse, auth, liked, recent, followed, feed, volume, four modal flags) plus routing, player orchestration, and ~20 feature handlers live in one component. Every one of the F1–F16 features was wired through this single file instead of being decomposed.
- Consequences: the file is the only place where the data flow is visible, so the next feature adds another ~50 lines here; there is no testable seam below the top level (component tests must mount the whole app); subtle state interactions are hard to review (e.g., the sign-out backfill effect at `App.tsx:283-291` and the one-shot sync effect at `App.tsx:292-324`).
- **Simplest fix that satisfies the current needs:** extract self-contained feature fragments into hooks/contexts (queue+player slice, library slice, navigation slice) with the same pure functions already in `lib/`. Do not create a speculative framework; just stop growing one file.

### 2. [Major] The three cloud-library hooks are near-clones that have already diverged
- **Affected scope:** `src/hooks/useLikedSongs.ts`, `src/hooks/useRecentlyPlayed.ts`, `src/hooks/useFollowedChannels.ts`.
- `useLikedSongs`, `useRecentlyPlayed`, and `useFollowedChannels` share the same shape (~80% identical): `localStorage` fallback, fetch-on-user-change, optimistic update, rollback on error. This is a reinvention of one abstraction three times.
- The clones have **already diverged in error behavior**:
  - `toggleLikedCloud` rolls back on write error and rethrows (`useLikedSongs.ts:118-165`).
  - `toggleFollow` rolls back and rethrows (`useFollowedChannels.ts:90-140`).
  - `recordPlay` (cloud) does **not** roll back the optimistic `recents` update on upsert error — it only sets `error` (`useRecentlyPlayed.ts:90-130`). The UI will show a song in Recently Played that never persisted.
- Three copies of fetch/rollback logic are three places to fix the same bug. A single generic "user-scoped cloud collection" hook (keyed by table + optimistic mutate + rollback) would remove ~200 lines and normalize semantics. This is a YAGNI-compliant consolidation, not gold-plating.

### 3. [Major] "Synced playlists" is upload-on-login only, silent on failure, and destructive on name collisions
- **Affected scope:** `src/App.tsx:292-324` (sync effect), `src/lib/sync.ts`, `src/hooks/useCloudPlaylists.ts:240-296` (`uploadPlaylist`).
- The plan and README promise "playlists sync across devices." In reality:
  - Sync runs once per login, one direction (local → cloud) and only for playlists whose **name** has no cloud match (`mergeLocalIntoCloud`, `sync.ts`). Item-level merges never happen; cloud wins on collisions and the local copy is silently dropped from the visible list.
  - Failures are invisible: `uploadPlaylist` errors are swallowed in the `void (async () => {...})()` block at `App.tsx:306-323` and never written to `cloud.error`; `syncedRef` is set before the attempt, so a failed upload is never retried, and there is no retry affordance in the UI. A user can lose playlist data with zero feedback.
  - Nothing subscribes to Supabase realtime and nothing polls, despite the implementation plan listing "realtime" as part of the stack. Two open sessions do not see each other's changes.
- **Minimal fix:** surface upload failures as an actionable error banner with retry; upload only the playlists that actually need it and keep the failed set pending; either add an item-level merge or explicitly document "cloud wins" to the user at sign-in.

### 4. [Major] The Worker has no rate limiting and is open to quota-exhaustion abuse
- **Affected scope:** `worker/src/index.ts` (`handleRequest`, `handleSuggest`), `worker/src/cache.ts`, `worker/wrangler.toml`.
- The implementation plan's risk table lists "rate limit" as the mitigation for quota hits — **no rate limiting exists**. Every request is served with `Access-Control-Allow-Origin: *` and the deployment is a public `workers.dev` URL.
- Quota math: a search costs 100 units; `suggest` fires two upstream calls per miss (`index.ts:113-139`) = 200 units. 50 unique suggested queries exhausts the 10,000-unit daily budget. Browse rows fire 8 parallel searches per cold load (`useBrowse.ts:13-63`; 800 units). The Cloudflare Cache API default cache is per-colo, so distinct edge locations and distinct query strings defeat dedupe.
- **Minimal fix:** per-IP/global token bucket in the Worker (even a tiny fixed-window counter), a minimum query length for `q`, and restricting CORS to the app's own origins instead of `*`.

### 5. [Major] Track-row UI is implemented four times
- **Affected scope:** `src/components/VideoCard.tsx`, `src/components/TrackList.tsx`, `src/components/QueueList.tsx`, `src/components/UpNext.tsx` + `UpNextStrip.tsx`.
- Four surface-specific renderings of the same "video row" (thumbnail, title, channel, duration, heart, queue/save/play-next actions) exist with overlapping props and markup. Divergence is already visible (e.g., drag-reorder only in `TrackList`/`QueueList`, hover-play only in `VideoCard`).
- One shared row component (with optional reorder/heart/menu flags) would cut several hundred lines and remove the fourth place to fix an action bug. This is reuse of existing code, not new abstraction for its own sake.

### 6. [Nit] Two styling systems still coexist
- **Affected scope:** `src/index.css` (570 lines), `src/components/AuthModal.tsx`, `src/components/PlaylistsPanel.tsx`, `src/components/SaveToPlaylistDialog.tsx`, `src/components/PlayingIndicator.tsx`.
- `spotfeature.md` called for deleting migrated CSS "piece by piece"; the majority of the app is MUI `sx`, but four components still rely on the legacy `.modal`, `.glass`, `.btn` class system. The leftover classes cannot be removed until those four components are migrated; until then every theme change must be made twice.

### 7. [Nit] Doc drift and a broken badge
- **Affected scope:** `README.md` (badge line ~9); `youtube-player-implementation-plan.md` ("realtime", "rate limit" claims vs. reality); `spotfeature.md` status section.
- The README badge for TypeScript renders a literal `TypeScript-strict-3178c6` placeholder as visible text on the page. The implementation plan promises realtime sync and rate limiting that do not exist (see findings 3 and 4).
- The README's "works offline for previously loaded content" PWA claim and the "synced across devices" claim are materially stronger than what the code delivers.

### 8. [Nit] `localStorage` queue growth is unbounded and failures are silent
- **Affected scope:** `src/hooks/useLocalStorage.ts`, `src/lib/queue.ts:24-30` (`enqueueMany`), autoplay path in `src/App.tsx:345-373`.
- Autoplay appends related videos to the persisted queue indefinitely; `useLocalStorage` swallows write errors (`useLocalStorage.ts:20-26`). A long-lived session can hit the ~5MB quota and then quietly lose persistence without any user-visible signal. A cap on queue length or a storage-error surface would close this.

---

## Merits (what is right, kept brief)

- **Secret boundary is honored.** The YouTube key lives only in Worker env; `.env.local` and `worker/.dev.vars` are gitignored; no key ever appeared in git history. The frontend only talks to `/api/*`.
- **Schema and RLS are correct.** Owner-only policies on every table, FKs cascade, the auth trigger is sound, and the migrations are ordered and additive.
- **The queue core is well-designed.** `src/lib/queue.ts` is pure, small, and thoroughly tested; the constant-time index bookkeeping in `removeAt`/`reorder` is notably careful.
- **Tests are real and pass.** 209/209 across 37 files; the Worker tests mock upstream fetch and cache behavior properly.
- **The architecture matches the documented intent.** The Worker proxy + cache pattern, the SPA shell, and the Supabase usage fit the plan; the demo-mode catalog is contained and clearly gated.

---

## Bottom line

No blocker prevents shipping; the app is in good shape for its age. The two highest-value changes are (a) decomposing `App.tsx` before the next feature lands, and (b) turning the one-shot, silent, collision-prone upload into a retryable, surfaced, documented sync step. Third, add a small rate limit to the Worker — the quota economics make "open public API" the single most exploitable weakness.

**Standard compliance notes:** context sufficiency ✓ (docs define objective and architecture clearly); root-problem focus ✓ (the feature set serves the stated product); YAGNI — mostly clean, with one violation (the triplicated cloud hooks) and one borderline case (demo mode, acceptable as a dev aid); no premature optimization in the codebase itself. Altitude held; findings above are structural, not line-level.


---

# Inventive Catalyst Review (Stage 5b)

# Inventive Catalyst — Goldfish Review of RiverNeil

**Reviewer mode:** REVIEW (document/architecture audit)
**Lens:** TRIZ contradiction analysis — hunting for false compromises, hidden
bottlenecks, and angles a conventional review would miss.
**Scope:** `src/`, `worker/`, `supabase/migrations`, `package.json`, `vite.config.ts`.
**Result:** No "No false compromise detected" verdict — multiple genuine
contradictions exist. The most severe is structural: every user-facing
discovery surface is paid for from a hard daily quota (10,000 units; search =
100 units/request), and the architecture treats caching as the only
mitigation while offering no graceful degradation when the quota is gone.

---

## Summary of strongest findings

1. Opening the Home view fires **8 searches in parallel (~800 units)** on a
   cold cache — discovery richness directly trades against quota, and the
   "cache it" answer only shifts the cost to first arrivals.
2. **There is no stale-serve fallback**: when YouTube returns 403/429
   (quota exhaustion), users get errors instead of last-known-good results.
3. The autocomplete endpoint costs **2 × 100 units per keystroke** — a
   quota-smoking UX decision that has a known, keyless alternative.
4. Search results **never include durations**, silently dropping a spec'd
   UI feature; the fix costs ~24 units (cheap vs. the 100-unit search).
5. Anonymous library data (likes, history, follows) **vanishes on sign-in**
   — only playlists are migrated, contradicting the README's sync claim.
6. Clearing the queue or skipping past the last track **orphans audio**:
   the YouTube player keeps playing while the UI reports nothing playing.
7. The Worker is an **unauthenticated, wildcard-CORS public proxy** — any
   website can burn the owner's quota.
8. Playlist drag reorder rewrites the whole item table (**delete-all +
   insert-all**) non-transactionally; a mid-flight failure empties the
   playlist server-side while the UI shows items.
9. Cloud playlist mutations capture stale `playlists` state in closures —
   rapid consecutive saves compute identical `position` values.
10. A delayed autoplay fetch can **re-populate a queue the user just
    cleared**, starting music with no visible source.

---

## Findings

### 1. Home feed burns 800 units on a cold cache — discovery vs. quota
- **Severity:** Major
- **Scope:** `src/hooks/useBrowse.ts:23-40` + `worker/src/index.ts:143-150`
- **False compromise:** The plan's "cache aggressively (TTL 10 min)" is
  treated as a complete solution to the quota problem. But the Home view
  loads all 8 categories eagerly via `Promise.all` (`useBrowse.ts:23`), each
  a `/api/browse` search costing 100 units on miss. One cold visitor ≈ 800
  units — 1.25% of the entire daily budget in a single page load. Followed
  artists (`useFollowedFeed`) adds 2 calls per followed channel on top. Caching
  only redistributes the cost to the first arrival per query per TTL (and to
  bots/crawlers), it does not remove it.
- **Proposed resolution (Segmentation + Preliminary Action):** Split the
  feed into lazy, per-row loads triggered by viewport visibility; load the
  first row immediately and stagger the rest. Pre-warm the 8 category
  queries on deploy via a scheduled Worker cron (or warm-on-start) so real
  users almost always hit cache. Consider a lighter cold-start feed (e.g.,
  one `/api/discover` call) until cache is warm.
- **Secondary liabilities:** Visible row-by-row loading; cron warm-up must
  be idempotent and must not count against the same budget too early;
  more moving parts in the Worker.

### 2. No stale-serve on quota exhaustion — an unfulfilled "cushioning" promise
- **Severity:** Major
- **Scope:** `worker/src/index.ts:263-276` (`fetchUpstreamJson`),
  `worker/src/index.ts:287-297` (`handleCachedEndpoint`)
- **False compromise:** The implementation plan explicitly promises a
  "stale-results note" and rate-limit mitigation on quota failure. The code
  has neither: on cache miss + upstream non-OK it returns 502
  (`upstreamError`), and on cache hit it serves fresh data only. With a hard
  10k-unit ceiling, quota exhaustion is a *when*, not an *if*; at that
  moment the entire app degrades to error states.
- **Proposed resolution (Beforehand Cushioning):** Store TTL metadata in
  the cached value; on upstream 403/429 (or any upstream failure), serve
  the expired cached entry with a `warning` flag (or a `Stale-While-Revalidate`
  header) instead of failing. This converts a hard failure into degraded-but-
  functional service.
- **Secondary liabilities:** Serving stale content (acceptable for music
  metadata); must distinguish `rateLimitExceeded` from real upstream errors;
  more cache-record complexity.

### 3. Suggest endpoint costs 2×100 units per keystroke — an avoidable contradiction
- **Severity:** Major
- **Scope:** `worker/src/index.ts:309-320` (`handleSuggest`)
- **False compromise:** Autocomplete is a UX nicety that is paid for at
  double the normal search rate (video + channel searches in parallel, 100
  units each) with only a 300ms client debounce. A user typing a 6-letter
  query can spend ~1,200 units in one search box session. The design
  accepted "two searches for suggestions" as inevitable.
- **Proposed resolution (Extraction + Intermediary):** Use the keyless
  public `suggestqueries.google.com/complete/search?client=youtube&ds=yt`
  endpoint for autocomplete text (zero quota), falling back to the keyed
  path when it fails; or drastically throttle suggest traffic (only fire
  after a pause or on Enter) and lean on local history + cache.
- **Secondary liabilities:** Non-official endpoint may change/break; raw
  suggestions lack IDs/titles, so mapping to `Video` objects requires an
  extra resolution step or presenting them as free-text; fallback path must
  be maintained.

### 4. Search results never carry duration — feature gap hidden by quota frugality
- **Severity:** Nit (product-visible)
- **Scope:** `worker/src/youtube.ts:134` (`mapSearchItems`) vs `:152`
  (`mapPopularItems`)
- **False compromise:** `mapSearchItems` maps only `snippet` (no
  `contentDetails`), so search/browse/channel/related results have no
  `duration` — while `mapPopularItems` does. The F3 spec requires a
  duration badge on every card; in practice badges only appear on Discover.
  The design implicitly traded "durations everywhere" for "save quota".
- **Proposed resolution (Intermediary enrichment):** One batched
  `/videos?`=comma-separated-ids&part=contentDetails` call per result set
  costs 1 unit/video — 24 units for a page of 24, i.e., a quarter of the
  search's own cost, and it can be cached with the same TTL. This resolves
  the fidelity/cost contradiction cheaply.
- **Secondary liabilities:** +24 units per unique cold search; payload
  size grows; needs care when some IDs are missing.

### 5. Anonymous data is silently dropped at sign-in — sync is playlists-only
- **Severity:** Major
- **Scope:** `src/App.tsx:301` (`mergeLocalIntoCloud`) +
  `src/hooks/useLikedSongs.ts:37` (`isAnonymous ? localLiked : cloudLiked`),
  `useRecentlyPlayed.ts`, `useFollowedChannels.ts`
- **False compromise:** README claims "Anonymous users start local and sync
  to their account on first sign-in". Implementation migrates **only
  playlists**; liked songs, recently played, and followed channels switch
  wholesale from localStorage to cloud state, so a user who hearts 50 songs
  anonymously loses all of them the moment they log in (they are not
  deleted — just never shown again).
- **Proposed resolution (Self-Service / Inversion):** Perform the same
  one-shot migration for the other three stores during the existing sync
  effect — upload local likes/recents/follows and merge (dedupe by video/
  channel id), or unify these hooks behind a single "library sync" abstraction.
- **Secondary liabilities:** Upload bursts on first login; dedupe/merge
  rules needed; slight migration complexity.

### 6. Orphaned audio when the queue ends or is cleared
- **Severity:** Major
- **Scope:** `src/App.tsx:440-445` (`handleNext`), `src/App.tsx:896`
  (`onClear` → `setQueue(EMPTY_QUEUE)`), `src/App.tsx:374` (`handlePlayerError`)
- **False compromise:** The queue state and the embedded player are treated
  as one unit, but "no current video" never translates into "stop the
  player". Skipping past the last track (repeat off) or clearing the queue
  leaves the YouTube IFrame playing audio while the UI shows "nothing
  playing" — a confusing, hard-to-recover state (the pause button is gone).
- **Proposed resolution (Inversion):** Treat `currentVideo(queue) === null`
  as a first-class player signal: call `stopVideo()`/`pauseVideo()` whenever
  the current video becomes null, in the same effect that drives the UI.
- **Secondary liabilities:** ~None; a small, contained behavior change.

### 7. Public unauthenticated proxy with wildcard CORS — quota theft surface
- **Severity:** Major
- **Scope:** `worker/src/index.ts:55-65` (`OPTIONS`, `Access-Control-Allow-Origin: *`)
- **False compromise:** The Worker is a public, unauthenticated API that
  burns the owner's quota. It is reachable cross-origin from *any* website
  (`ACAO: *`), so anyone can script it to exhaust the daily budget (or
  scrape metadata) at zero cost. For a hobby deployment this is survivable;
  once `riverneil.pages.dev` is public, it is a standing abuse vector.
- **Proposed resolution (Intermediary):** Restrict CORS to the known Pages
  origin(s) (or use `same-origin` routing entirely), and add a cheap shared
  secret header for anything cross-origin. Consider `wrangler` rate-limit
  bindings or Cloudflare Access if the project grows.
- **Secondary liabilities:** Tightening CORS breaks non-origin dev setups
  (must configure `VITE_API_BASE_URL` properly); secret headers complicate
  curl-based debugging; rate limiting on the free tier is limited.

### 8. Whole-playlist rewrite on every drag — non-atomic delete+insert
- **Severity:** Major (data-loss window)
- **Scope:** `src/hooks/useCloudPlaylists.ts:173-210` (`replacePlaylistItems`)
- **False compromise:** Reordering one track in a playlist triggers a full
  `DELETE` of all `playlist_items` rows followed by a full re-`INSERT`.
  This is two non-transactional operations: if the insert fails (network
  drop, RLS hiccup), the server playlist is empty while the optimistic UI
  still shows items — until a refresh silently wipes the illusion.
- **Proposed resolution (Preliminary Action / Segmentation):** Update only
  the moved rows' `position` values in one batched update (or a single
  statement with `UPDATE ... SET position = CASE ...`). Keeps the mutation
  small, atomic, and cheap.
- **Secondary liabilities:** Position update logic must handle the index
  math correctly; still no cross-tab conflict detection (see #9).

### 9. Stale-closure writes in cloud playlist mutations
- **Severity:** Nit→Major (under rapid interaction)
- **Scope:** `src/hooks/useCloudPlaylists.ts:132-165` (`appendToPlaylist`),
  `:216-243` (`saveToPlaylist`)
- **False compromise:** Optimistic updaters capture the `playlists` array
  from the render closure. Rapid successive saves (e.g., saving several
  videos quickly) each compute `position: target.items.length + index` from
  the *same stale* snapshot, producing duplicate `position` values and
  ambiguous ordering; combined with #8, concurrent saves can also clobber
  each other.
- **Proposed resolution (Segmentation / reducer):** Move playlist mutation
  into a single reducer/state machine that computes the next state from the
  latest state (functional updates), and serialize writes per playlist.
- **Secondary liabilities:** A refactor of `useCloudPlaylists` internals;
  slightly larger change surface.

### 10. Delayed autoplay can resurrect a cleared queue
- **Severity:** Major
- **Scope:** `src/App.tsx:345-372` (`handleEnded`)
- **False compromise:** Autoplay fetches related videos *after* the queue
  ends; the fetch is async. If the user clears the queue (or starts
  something else) while the fetch is in flight, the resolution path compares
  `updated === queueRef.current` — but a cleared queue is still a valid
  current state, so `autoplayQueue(EMPTY, related)` succeeds and
  **auto-plays music the user just dismissed**. The async ghost action wins
  over the user's explicit intent.
- **Proposed resolution (Dynamics / blessing-in-disguise):** Attach a
  generation counter to the queue (incremented on any user-initiated change);
  discard autoplay results whose generation is stale. Alternatively, only
  autoplay if the queue is still in the "ended" terminal state and the user
  hasn't interacted since.
- **Secondary liabilities:** Slightly more state; edge risk of suppressing a
  legitimate autoplay if gated too aggressively.

### 11. Non-retriable one-shot sync
- **Severity:** Nit
- **Scope:** `src/App.tsx:294-312`
- **False compromise:** `syncedRef` is set `true` *before* the upload loop
  runs and stays true on failure (catch is empty, `refreshCloud` is skipped
  on error). A transient network blip during first login permanently skips
  the local→cloud playlist migration for that session.
- **Proposed resolution (Self-Service):** Reset `syncedRef.current = false`
  on failure and retry on next refresh/session; make `uploadPlaylist`
  idempotent (it already upserts).
- **Secondary liabilities:** Slight retry-loop risk if the failure is
  persistent — bound attempts.

### 12. "Top tracks" are actually "latest uploads"
- **Severity:** Nit
- **Scope:** `worker/src/youtube.ts:91-101` (`buildChannelVideosUrl`,
  `order=date`)
- **False compromise:** The F10 spec calls the artist page section "Top
  tracks", but the implementation simply lists the channel's latest uploads
  (`order=date`). For channels that upload covers, memes, or non-music
  content, "Top tracks" is misleading.
- **Proposed resolution (Extraction):** Keep uploads for the grid, but
  build "Top tracks" from the channel's search sorted by view count (or a
  `videos` call sorted by `viewCount`) — or rename the section to
  "Latest".
- **Secondary liabilities:** One extra upstream call per artist visit
  (mitigate with the existing cache).

---

## Honest non-findings (what is NOT a false compromise)

- **Single Worker proxy + server-side key**: correct boundary; the
  alternative (direct client→YouTube) would leak the key. No contradiction
  to resolve.
- **localStorage queue/settings persistence**: appropriate for a music
  player; no better cheap durable option for anonymous state.
- **Iframe playback vs. true background audio**: the documented browser
  invariant — correctly treated as a bound, not a compromise, though the
  plan's PicP popout workaround is not yet implemented anywhere in the
  codebase.
- **Cache TTLs are reasonable** for search/browse given the quota.

## Recurring meta-pattern

Most findings share one root contradiction: **the product's ambition (rich
discovery, autocomplete, autoplay, synced library) is paid for with a hard,
non-renewable unit budget that the architecture treats as elastic.** Every
feature that adds a fetch implicitly spends budget; the only system-level
fix is to treat quota as a first-class resource (budget-aware scheduling,
graceful degradation tiers, keyless alternatives, warm caches) rather than
a per-endpoint nuisance.
