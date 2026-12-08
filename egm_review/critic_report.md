# Critic Review Report (Stage 7)

## Design Critic

# DESIGN CRITIC REVIEW — RiverNeil

**Reviewer:** EGM Design Critic Goldfish
**Mode:** REVIEW (whole-codebase design audit)
**Target:** `src/`, `worker/`, `supabase/migrations`, `package.json`, `vite.config.ts`
**Baseline:** `spotfeature.md` (F1–F16), `youtube-player-implementation-plan.md`, `README.md`, `AGENTS.md`

The product is genuinely feature-rich: F1–F16 are all present, the player core is
clean, and the queue math (`src/lib/queue.ts`) is mostly sound. The critique below
leads with the problems: the gaps between what the UI promises and what the data
model / backend actually deliver, plus a set of state-flow inconsistencies where
the UI desynchronizes from what the user hears.

---

## 1. BLOCKER — Two of the four search filters are dead UI

`src/components/ResultsGrid.tsx` renders four filters — All / Songs / Artists /
Playlists. Two can never produce a result, yet they are always clickable:

- **Artists** (`ResultsGrid.tsx:126-130`): the branch unconditionally renders
  "No artists found for "{query}"". The search endpoint only ever returns videos:
  `worker/src/youtube.ts` `mapSearchItems()` maps `id.videoId` only; channels are
  returned only by `/api/suggest`. The Artists filter therefore cannot match
  anything, ever. `spotfeature.md` F8 explicitly promised "Artists (channel
  results)" — the UI was built, the data path wasn't.
- **Playlists** (`ResultsGrid.tsx:87-113`): `matchedPlaylists` is filtered from
  the `playlists` prop, which defaults to `[]`, and `App.tsx:757-765` renders
  `<ResultsGrid>` **without** passing `playlists` or `onOpenPlaylist`. The
  Playlists filter therefore always shows "No playlists match", and even if it
  matched, rows would be disabled (`disabled={!onOpenPlaylist}`, line 109).

*Recommendation:* either remove the Artists/Playlists chips, or wire the two gap
results (suggest channels + pass `playlists`/`onOpenPlaylist` from App) before
shipping.

## 2. BLOCKER — Queue state and audible playback desynchronize on remove/clear

`src/lib/queue.ts:75-92` `removeAt()`: when the current track is removed, it
sets `currentIndex` to the replacement item but nothing calls `playVideo()` —
the YouTube iframe keeps playing the removed video while the UI now highlights a
different track as "current". `App.tsx:492-498` (`handleRemoveAt`) is purely a
`setQueue`. A remove button in the queue drawer can therefore make the "Now
playing" label, the player-bar art/text, and Media Session metadata all claim a
different song than the one actually audible.

`App.tsx:895-896`: "Clear" sets `EMPTY_QUEUE`; `currentVideo()` becomes null, so
the player bar shows "Nothing playing", yet the iframe keeps playing at full
volume. There is **no `stop()` path anywhere** in `useYoutubePlayer`
(`src/hooks/useYoutubePlayer.ts`) and no stop button in the app (the only pause
is the toggle play button). Audio cannot be silenced except by loading another
video.

*Recommendation:* on removal of the current index and on clear, call
`player.stopVideo()`/`cueVideoById` side effects; consider a dedicated stop
action in the queue drawer.

## 3. BLOCKER — The UI repeatedly promises data the backend cannot deliver

- **Durations are absent from the dominant path.** `mapSearchItems()` (search,
  browse, channel, related) never requests `contentDetails`, so nearly every
  track entering the library has `duration: undefined`. Consequences: cards
  rarely show duration badges; more importantly, playlist and Liked Songs header
  totals (`src/components/PlaylistDetail.tsx:31-38` `totalDuration`,
  `src/components/LikedSongsView.tsx:35-37` `totalSeconds`) compute `0:00` for
  any library built by searching — the app's main acquisition path. Only
  `/api/discover` (videos.list) carries durations.
- **Artist page "Top tracks" are actually newest uploads.** `ArtistPage.tsx`
  `topTracks = items.slice(0, 5)` — the channel endpoint orders by `order=date`
  (`worker/src/youtube.ts` `buildChannelVideosUrl`). There is no popularity/stats
  source, yet the UI labels the section "Top tracks" and prints "— followers"
  (`ArtistPage.tsx:156`) — a hardcoded placeholder for a follower count that
  exists nowhere (Supabase has no follower-count column; the Worker never
  fetches `channelStatistics`).

*Recommendation:* either add a `videos.list` second pass (1 unit) to hydrate
durations for search results, or drop the duration totals and rename "Top
tracks"/"— followers" to honest labels ("Latest uploads"). A 0:00 total on every
playlist is a credibility-destroying detail for a music app.

## 4. MAJOR — Anonymous library data silently vanishes on sign-in

`useLikedSongs.ts`, `useRecentlyPlayed.ts`, `useFollowedChannels.ts` all switch
source by `isAnonymous` — the localStorage copy is simply no longer read when a
user signs in, and there is no migration code for liked songs, history, or
follows (only playlists merge, `src/lib/sync.ts`). A user who hearts 40 songs
anonymously then logs in sees an empty Liked Songs page, with the data still
sitting in `localStorage` but invisible. README claims "anonymous users start
local and sync to their account on first sign-in" — this is only true for
playlists.

## 5. MAJOR — "Synced playlists" do not sync

`useCloudPlaylists.ts` fetches once on mount/user change; there is no Supabase
Realtime subscription (the implementation plan's architecture explicitly lists
realtime) and no refetch on window focus or visibility. Two open devices drift;
the share/deep-link story (`/playlist/:id`) depends on the owner having a fresh
fetch. The "Synced" badge (`PlaylistsPanel.tsx`) implies live sync that does not
exist.

## 6. MAJOR — Stale and inert controls left in the shipped UI

- `src/components/NowPlayingBar.tsx:140-143`: a second heart `IconButton` with
  tooltip "Liked Songs coming with F12" — F12 shipped, this button **has no
  onClick** and does nothing. It sits directly next to the functional
  `HeartButton` (line 137), so the player bar shows two hearts for the same
  track, one of which is a lie.
- `src/components/TopBar.tsx` "Account" menu item has no handler (only closes the
  menu); the email row is disabled. The menu promises an account screen that
  doesn't exist.
- `ArtistPage.tsx:157-164` has an entirely unreachable fallback "Follow" toggle
  (`!onToggleFollow` branch) — `App.tsx` always passes `onToggleFollow`, so this
  second state machine never renders; it's dead code that duplicates the Follow
  button contract.

## 7. MAJOR — Discover failure bricks the tab for the session

`App.tsx:406-416`: `discoverLoadedRef` guards loading so it runs once, and
`DiscoverPanel` has no retry affordance. If the first `/api/discover` call fails
(quota, transient), the Discover tab shows an error forever; navigating away and
back does not refetch. Every other page has retry; Discover is the only one
without.

## 8. MAJOR — Quota economics: the home tab is the most expensive thing in the app

Per the official pricing model: `search.list` = 100 units, `videos.list` = 1.

- `useBrowse` fires **8 category searches in parallel** (`src/hooks/useBrowse.ts`)
  = ~800 units per cold home load (~8% of the 10k daily quota in one page view),
  cached 10 min in the Worker.
- `useFollowedFeed` adds one `/api/channel` (search.list, 100 units) **per
  followed artist** on every home mount (`src/hooks/useFollowedFeed.ts:21-28`).
- Search suggestions cost **200 units per debounced keystroke sequence** (videos
  + channels in parallel, `worker/src/index.ts` `handleSuggest`).

For a single user this is tolerable with caching; the moment a deployment has a
few active users or regular home visits, the daily budget evaporates long before
"~100 searches/day" (the plan's stated comfort zone). Nothing throttles or
persists browse rows client-side.

## 9. MAJOR — Keyboard shortcuts break button accessibility

`src/hooks/useKeyboardShortcuts.ts:44-49`: Space is intercepted globally with
`preventDefault()` on any non-editable target. That includes **focused buttons**:
pressing Space on any focused control (play, nav, heart, queue) won't activate
the button — it toggles playback instead. This breaks basic keyboard operation
of the entire UI and is an a11y regression, not just a shortcut feature.
`n/p/s/r` are similarly unguarded against focused buttons but are less harmful.

## 10. MAJOR — Autoplay continuation has a stale-state race

`App.tsx:346-368`: on ended, `setQueue(next)` is fired, then — inside the async
fetch — `autoplayQueue(queueRef.current, relatedVideos)` reads `queueRef.current`.
The ref is only updated in a post-render effect (`App.tsx:237-240`). If the
related fetch resolves before that effect runs (cache hit), `queueRef.current`
still has `currentIndex >= 0`, so `autoplayQueue` returns the previous state and
the related videos are silently dropped — the queue stops with no error and no
retry. The code also returns early with `if (updated === queueRef.current)
return;`, masking the failure. Recommend computing autoplay against the already
computed `next` state instead of the ref.

## 11. MAJOR — Mobile gaps that contradict "mobile-first" (plan Phase 4)

- Volume slider is `display: { xs: "none", sm: "block" }` in `NowPlayingBar.tsx`
  — on a phone the only way to change volume is opening the full-screen dialog.
- `UpNextStrip` is `display: { xs: "none", md: "flex" }` — fine, but the main
  content padding is `pb: "104px"` (`App.tsx:702`) which only accounts for the
  player bar; on desktop the fixed "Up next" strip (bottom: 88) overlays content
  at the bottom of scrolled pages.
- Seek slider does not reflect scrubbing while paused: the time poller runs only
  when `status === "playing"` (`useYoutubePlayer.ts:84-98`), so drag-seek while
  paused snaps the thumb back and feels broken.

## 12. MAJOR — Two competing design systems still visible

`AuthModal.tsx`, `SaveToPlaylistDialog.tsx`, and `PlaylistsPanel.tsx` are still
hand-rolled legacy CSS (`src/index.css`): warm amber accent `#e09a3e`, white
`.btn-primary`, GlassTune-era tokens and `Instrument Sans` via `index.html`. The
rest of the app is MUI Spotify-dark with green `#1db954` and system font. The
PlayingIndicator equalizer bars are also amber. F1/F2 promised "MUI replaces the
hand-rolled CSS piece by piece" — three user-facing surfaces still speak a
different brand language, including the two most auth-sensitive dialogs.

## 13. NIT — Miscellaneous

- `PlaylistDetail.tsx` "Play next" is implemented as `onReorder(id, index,
  Math.max(0, index - 1))` — it swaps with the previous row rather than placing
  the track after the current one; the label overpromises.
- Media Session artwork declares `640x360` (jpeg) while the actual URL is a
  320x180 `mqdefault` (`useMediaSession.ts:17-24`).
- Anonymous history caps at 24 entries (`useRecentlyPlayed.ts:8,39`) but the
  cloud table grows unbounded; `recently_played` has no row-count cap.
- `mergeLocalIntoCloud` (`src/lib/sync.ts:21-30`) drops **all** local playlists
  whose names collide with a cloud playlist — if two distinct local playlists
  share a name with each other or with cloud, one is silently lost.
- Worker `Access-Control-Allow-Origin: *` is acceptable here (public metadata),
  but there is no per-IP or per-origin rate limiting beyond the Cloudflare cache;
  a scraper could burn the daily quota in minutes.
- `/api/related` fallback silently masks upstream `relatedToVideoId` failures
  with a title search (`worker/src/index.ts`), which is fine, but the frontend
  has no way to distinguish "no related" from "fallback used".

## 14. What is solid

- `src/lib/queue.ts` core ops (`playVideo`, `enqueue`, `insertNext`, `reorder`,
  `shuffleQueue`, `moveBack/Forward`) are correct, including index remapping
  under reorder/remove; the strongly-tested dedupe by video id.
- The Worker is a disciplined, well-cached proxy; API key never touches the
  client; quota-sensitive browse TTL differs from the default correctly.
- Supabase migrations are complete with RLS policies on every table; `users`
  trigger sync is correct.
- Media Session + keyboard shortcuts + PiP-friendly `playsinline` are wired for
  an actual music-player feel; restored queue avoids surprise autoplay.

---

## Top findings (priority order)

1. Dead search filters (Artists/Playlists) — UI promises results that can never exist.
2. Remove/clear desyncs queue state from audible audio; no stop path exists.
3. Duration-less data model makes every playlist/liked header show 0:00.
4. Artist page lies: "Top tracks" = newest uploads; "— followers" placeholder.
5. Anonymous liked/history/followed data is silently stranded on sign-in; "sync" is fetch-once, not realtime.
6. Discover has no retry and never refetches after a failure — bricked tab.
7. Home tab quota burn (~800+ units per cold load) vs. the stated 10k/day budget.
8. Global Space handler breaks keyboard activation of every button.
9. Two visual languages coexist (amber legacy CSS vs MUI green).
10. Inert controls retained: dead second heart, dead "Account" menu item.

**Verification basis:** full read of `src/` (all components, hooks, lib, api),
`worker/` (index, youtube, cache, tests), `supabase/migrations` 0001–0004,
`package.json`, `vite.config.ts`, `index.html`, `public/_redirects`, and the
three baseline documents. No files were modified.


---

## Structural Critic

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



---

## Style Critic

# STYLE Review — RiverNeil (EGM Goldfish)

Scope: `src/`, `worker/src/`, `supabase/migrations/`, `scripts/`, `package.json`, `AGENTS.md`, `eslint.config.js`, `tsconfig*.json`.
Method: static reading, `npx eslint .` (clean), `npx prettier --check .` (2 source failures), grep-based usage tracing. No files modified.

Verdict: the codebase is unusually clean on strictness and naming (zero `any` in app code, hooks all `use`-prefixed, components PascalCase, ESLint passes), but it carries two diverged styling systems, dead CSS, and several duplicated row components that have drifted apart. Findings below ordered by severity.

---

## 1. [Major] Two contradictory design systems: MUI sx vs. hand-rolled CSS classes

The codebase mixes two UI dialects. `src/theme.ts` defines an MUI theme whose palette is a Spotify clone — `primary: #1db954`, `background: #121212`, `brandDark: #191414`, white text (src/theme.ts:20-37). `src/index.css` defines a completely different brand on CSS variables — `--bg: #161513`, `--accent: #e09a3e` (amber), warm beige text `#efe9de` (src/index.css:1-14). Components built from one system look wrong next to components built from the other; there is no single source of truth for tokens.

Consumers of the CSS class system (570 lines, 68 classes): `AuthModal.tsx`, `SaveToPlaylistDialog.tsx`, `PlaylistsPanel.tsx`, `PlayingIndicator.tsx`, and the `app`/`youtube-player-host` wrappers in `App.tsx`. Everything else (VideoCard, TrackList, QueueList, UpNext, HomeView, Sidebar, SearchBar, dialogs, etc.) styles via `sx`/`styled` props. Note `PlaylistsPanel.tsx` (a core screen) is entirely class-based while `ArtistPage.tsx`/`PlaylistDetail.tsx` (its peer screens) are entirely MUI — the same product surface renders with different button shapes, radii, hover styles, and colors depending on the route.

Also: `Material_3_UI.md` exists at repo root and describes a UI direction (M3) that the code does not implement; the theme is Spotify-like, not M3, and the CSS classes are neither. Documentation and code disagree on what the styling system is.

## 2. [Major] Dead CSS shipped in `src/index.css`

- `.btn-round` (src/index.css:136-147) — zero consumers.
- `.state__error` (src/index.css:195) — zero consumers (the `state` class is used in `PlaylistsPanel.tsx:73`; only the `__error` modifier is orphaned).
- `.spin` + `@keyframes spin` (src/index.css:199-203) — zero consumers; loading spinners in `LikedSongsView`, `ResultsGrid`, `DiscoverPanel` are MUI `<CircularProgress>`, so this CSS is vestigial.

These are leftovers from an earlier plain-CSS pass that was partially migrated to MUI. The file should be reconciled against actual consumers, not appended to.

## 3. [Major] Duplicated row/list components that have diverged

- `QueueList.tsx` vs. `TrackList.tsx`: both implement the same sortable row — `useSortable` + `DragIndicator` drag handle, 40x40 `Avatar`, `ListItemText` (body2/caption noWrap), `MoreHoriz` menu, `HeartButton`, `PlayingIndicator`, identical drag styling in the `style` object. TrackList is a superset (add-to-queue, save-to-playlist, tooltips, optional index column). Any queue/row behavior change now has to be patched twice, and the two have already drifted (QueueList's secondary actions are raw `<>`; TrackList wraps them in a `Box`).
- `UpNext.tsx` vs. `UpNextStrip.tsx`: the per-item markup (avatar + "Play next" + "Add to queue" tooltip buttons with identical `aria-label` templates) is copy-pasted. The strip variant is a fixed bottom bar; the list variant is an inline list — same item, two implementations.
- `HomeView.tsx:67-77` `SkeletonCard` vs. `RecentlyPlayedRow.tsx:13-23` `SkeletonCard`: byte-identical skeleton row (200px box, 16/9 skeleton, two text skeletons) duplicated in both files; HomeView's "followed" row then reuses yet another inline skeleton flex box.

Recommendation: extract one `SortableTrackRow`, one shared skeleton-card component, and let UpNextStrip/UpNext share an item renderer. This is the highest-value consistency fix.

## 4. [Major] AGENTS.md style contract is factually wrong and unenforced

AGENTS.md's "Coding Style & Naming Conventions" declares "single quotes, semicolons (Prettier defaults)". Two problems:

- Prettier's default is **double** quotes (`singleQuote: false`); single quotes are not a Prettier default. The document misstates the tool it defers to.
- The codebase consistently uses double quotes (all imports/strings), i.e. it follows real Prettier defaults and contradicts the declared convention. There is no `.prettierrc`, no `prettier` key in `package.json`, and `eslint.config.js` sets no `quotes` rule — so nothing prevents or enforces either style.

Outcome: the repo is internally consistent (double quotes everywhere), but the stated standard in AGENTS.md does not match the code, and no automated gate enforces the stated standard. Either rewrite AGENTS.md to say "double quotes (Prettier default)" or add the config + rule to enforce single quotes. As written, the contract is fiction.

## 5. [Major] Committed files fail the repo's own formatter

`npx prettier --check .` reports failures in two source files:

- `src/hooks/useCloudPlaylists.ts:252-278` — the chained `.upsert(...)` calls have hand-misindented call arguments (the map callback indent and closing paren placement do not match Prettier output).
- `src/components/HomeView.test.tsx:93-96` — an `expect(...)` call is wrapped contrary to Prettier's line-width formatting.

AGENTS.md requires "Format with `npx prettier --write .`" before committing; these two files violate that gate. (The other three failures are docs: `egm_review/*.md`, `Material_3_UI.md`.)

## 6. [Moderate] MUI import style is inconsistent (barrel vs. deep path)

Two styles coexist: named-from-barrel `import { Box, Card } from "@mui/material"` (VideoCard, ArtistPage, CreatePlaylistDialog, SearchBar, TopBar, Sidebar) and per-module deep imports `import Box from "@mui/material/Box"` (App, QueueList, TrackList, HomeView, NowPlayingBar, etc.). `Sidebar.tsx` mixes both within one file (`@mui/material` barrel + `@mui/material/styles` deep). No import-sorting rule exists. Standardize on one (deep paths are the prevailing pattern) or add an eslint import-order rule.

## 7. [Moderate] Test colocation gaps — 10 components, 6 hooks untested

`AGENTS.md` prescribes colocated tests. Missing pairs: `PlayingIndicator`, `CreatePlaylistDialog`, `AuthModal`, `PlaylistsPanel`, `SaveToPlaylistDialog`, `QueueList`, `VideoGrid`, `BrowseView`, `TransportControls`, `UpNextStrip`; hooks `useAuth`, `useLocalStorage`, `useCloudPlaylists`, `useRelatedVideos`, `useYoutubePlayer`, `useSearchHistory`. The gap is concentrated exactly in the components that use the divergent CSS class system (AuthModal, PlaylistsPanel, SaveToPlaylistDialog), so the two findings compound: the unstyled/divergent areas are also the least covered. Existing tests (SearchBar, queue, worker proxy) follow the `describe`/`it` naming convention well.

## 8. [Nit] `src/lib/sampleData.ts` violates kebab-case module naming

Non-component modules are declared kebab-case; `sampleData.ts` (and no other lib file) uses camelCase. Should be `sample-data.ts`. (Hooks like `useAuth.ts` are correct per the hook prefix rule.)

## 9. [Nit] `App.tsx` is a 700+ line monolith

`App.tsx` contains the router, all queue/playlist/player state handlers, and three route-wrapper components (`BrowseRoute`, `ArtistRoute`, `PlaylistRoute`) in one file, mixing UI and orchestration. This is a scale/style issue: any visual or behavior change touches a huge file, and the inline route wrappers duplicate prop-drilling that a route-level data hook would remove. Not a correctness problem, but a readability ceiling.

---

## Positive checks (verified, counted)

- TypeScript strictness: no `any` in `src/` or `worker/src/` (only the word "any" in UI copy and CSS). `strict`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, `erasableSyntaxOnly` are on in all three tsconfigs.
- Hooks all `use`-prefixed; components PascalCase; constants `UPPER_SNAKE_CASE` (`EMPTY_QUEUE`, `DEFAULT_SETTINGS`, `DEFAULT_TTL_SECONDS`, `SIDEBAR_WIDTH`).
- `npx eslint .` passes with zero errors/warnings.
- Worker (`worker/src/*.ts`) and SQL migrations use consistent 2-space indent, semicolons, lowercase SQL, and match the app's strictness; `worker/tsconfig.json` mirrors the app config.
- Git hygiene is correct: `.env.local`, `worker/.dev.vars`, `dist/`, `.wrangler/` are all gitignored; no secrets tracked; `worker/.dev.vars.example` is committed.

## Summary for orchestrator

Strongest findings: (1) dual styling system — MUI Spotify theme vs. amber CSS-variable classes — renders the product inconsistently across screens; (2) dead CSS (`.btn-round`, `.state__error`, `.spin`) shipped in `src/index.css`; (3) three duplicated, already-diverged row implementations (QueueList/TrackList, UpNext/UpNextStrip, HomeView/RecentlyPlayedRow skeletons); (4) AGENTS.md's "single quotes (Prettier defaults)" claim is factually wrong and unenforced — code uses double quotes; (5) two source files fail `prettier --check` despite the documented format gate. Secondary: mixed MUI barrel/deep imports, 16 untested components/hooks concentrated in the CSS-class areas, `sampleData.ts` camelCase, `App.tsx` monolith. The codebase's strictness/naming discipline is genuinely strong; the divergence is between two styling eras, not within a single coherent system.
