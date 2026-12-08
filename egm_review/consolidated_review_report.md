# RiverNeil — Consolidated EGM Goldfish Review Report

**Pipeline:** EGM `egm-review` uninterrupted full flow (Stages 5 → 6 → 7 → 8 → 9), run
Sunday 2026-12-07 against the current working tree (`9a6636a`).
**Reviewers:** independent fresh-context Goldfish subagents (zoom-out, inventive catalyst,
comprehension, design critic, structural critic, style critic, intermediate zoom-out,
implementation readiness, codebase details, style follow-up). All read-only; no source
files were modified.
**Stage reports:** `zoom_out_report.md` · `comprehension_report.md` · `critic_report.md` ·
`intermediate_zoom_out_report.md` · `implementation_readiness_report.md`.

---

## 1. Executive verdict

The foundation is genuine: the secret boundary holds (YouTube key only in Worker env, never
in git), the Worker proxy is cleanly decomposed and well-cached, the queue core
(`src/lib/queue.ts`) is pure and thoroughly tested, the Supabase migrations are coherent with
correct per-table RLS, and the suite passes 209/209 (37 files; `eslint` and `tsc -b` clean).

No "stop shipping" state exists, but the review found **three real data-loss /
user-trust defects**, several **quota-economics problems** that make the current budget model
brittle for the product's own ambition, and a **structural debt pattern** (one monolith,
triplicated hooks, duplicated row components) that makes every future feature more expensive.
The single most important systemic insight: the app's discovery/autocomplete/autoplay/sync
ambition is paid for from a hard 10,000-unit daily YouTube quota, and the architecture treats
caching as the only mitigation. Quota exhaustion is a *when*, not an *if*, and there is no
graceful degradation tier.

---

## 2. Consolidated prioritized findings

### 🔴 Blockers (fix before the next milestone)

**B1. Queue state and audible audio desynchronize; there is no stop path.**
Removing the current track (`App.tsx:492-498` via `queue.ts:75-92` `removeAt`), clearing the
queue (`App.tsx:896` → `EMPTY_QUEUE`), and skipping past the last track all change the UI's
"current" while the YouTube iframe keeps playing. `useYoutubePlayer.ts` exposes no
`stopVideo`; audio cannot be silenced except by loading another video. Media Session, player
bar, and Now Playing dialog all lie about what is audible. (Stage 5 catalyst #6, Stage 7
design #2, Stage 8 A7, Stage 9 details #2)

**B2. Playlist drag-reorder is a non-transactional delete-all + insert-all with a swallowed
error.**
`replacePlaylistItems` (`useCloudPlaylists.ts:173-210`) deletes every `playlist_items` row
then re-inserts; the caller swallows failure (`App.tsx:595` `.catch(() => {})`). A failed
insert leaves the server playlist empty while the optimistic UI shows items — silent data
loss. Rapid consecutive saves also compute `position` from a stale render closure, producing
duplicate positions (`useCloudPlaylists.ts:199`). (Stage 5 catalyst #8/#9, Stage 8 A19/A20,
Stage 9 details #3)

**B3. The "sync" story is one-shot, silent, non-retryable, and backed by a false comment —
and a split-brain fallback can make signed-in edits vanish.**
The local→cloud upload runs once per login, is not retried (`syncedRef` set true before the
attempt, `App.tsx:299`), and its catch is empty (lines 310-316) even though the comment on
line 313 claims errors "surface via cloud.error" — they do not. Name collisions silently drop
local playlists (`mergeLocalIntoCloud`, `sync.ts:21-30`). Separately, when a Supabase fetch
fails, `cloudActive` flips to false (`App.tsx:273-275`) and the UI silently swaps a
**signed-in** user back to `localStorage`: edits made during any transient cloud outage land
in local storage, disappear when the cloud recovers, and are overwritten again on sign-out.
(Stage 5 #3, Stage 7 design #5, Stage 8 A3/C1, Stage 9 details #7)

### 🟡 Major

**M1. The Worker is outside every type-check/build gate, and its own type-check fails.**
`tsconfig.json` references only app/node; `worker/tsconfig.json` is orphaned. `npm run build`
never type-checks `worker/`; there is no CI (no `.github/workflows`). `npx tsc -p
worker/tsconfig.json` currently fails with 9 errors (`worker/src/index.ts:96,111,145,194,203,
325-326,347,359` — `unknown` mapper-arg mismatches, `UpstreamResult.data` access after a
non-narrowing loop). `wrangler deploy` uses esbuild, so these ship silently and may hide real
runtime defects. The app↔worker contract is also duplicated by copy-paste
(`src/lib/types.ts` vs `worker/src/youtube.ts`), with drift already visible in the browse
envelope. (Stage 6 #3/#12, Stage 7 structural #1/#2, Stage 8 A16/A17, Stage 9 details #1)

**M2. Quota economics are the most exploitable weakness.**
- Home: 8 category searches in parallel per cold load ≈ 800 units (`useBrowse.ts:23-40`),
  run on every app mount.
- Suggest: 2 upstream calls (video + channel) per debounced keystroke ≈ 200 units
  (`worker/src/index.ts:303-330`); no minimum query length (`validateQuery` only rejects empty
  and >255 chars).
- Related: ~100 units per track change (`/api/related`), on top of anything else in a
  listening session.
- No rate limiting exists anywhere; the Worker is a public wildcard-CORS (`*`) proxy, so any
  website can burn the owner's budget. No stale-serve on upstream 403/429 — the app degrades
  to hard errors exactly when quota is exhausted. Channel endpoint is 101 units (search +
  channels.list), not 100. (Stage 5 #4 + catalyst #1/#2/#3/#7, Stage 7 design #8, Stage 8
  A4/C2/C3/C4, Stage 9 readiness #3)

**M3. Two of four search filters are dead UI.**
Artists can never return results (search endpoint maps `id.videoId` only, `worker/src/youtube.ts:134-150`);
Playlists is doubly dead — `App.tsx:757-765` never passes `playlists`/`onOpenPlaylist` to
`ResultsGrid`, which defaults to `[]` and disables rows without a handler. `spotfeature.md`
F8 promised both. (Stage 7 design #1, Stage 8 A6)

**M4. The dominant data path is duration-less, so library headers show 0:00.**
`mapSearchItems` never requests `contentDetails`, so search/browse/channel/related items have
no `duration`; only Discover does. Every playlist and Liked Songs header total computes
`0:00` (`PlaylistDetail.tsx:46`, `LikedSongsView.tsx:35`). Artist page "Top tracks" are just
newest uploads (`order=date`), and "— followers" is a hardcoded placeholder. A batched
`/videos` enrichment (~1 unit/video) would fix durations cheaply. (Stage 5 catalyst #4/#12,
Stage 7 design #3, Stage 8 A8/A9)

**M5. Share links contradict the RLS privacy model.**
ShareButton builds `/playlist/:id` links, but migration 0001 select policy is owner-only, so
any shared link renders "This playlist is private" (`AppDeepLink.test.tsx:75` even asserts the
wall). The README advertises sharing; nothing in code reconciles the conflict. (Stage 6 #4,
Stage 8 A15)

**M6. Anonymous library data (likes, recents, follows) is silently stranded at sign-in.**
Only playlists migrate (`sync.ts`); the three hooks switch wholesale from `localStorage` to
cloud when a user exists. A user who hearted 40 songs anonymously sees an empty Liked Songs
page after login, with no message and no comment. README's "sync to their account on first
sign-in" is false for three of four stores. (Stage 5 catalyst #5, Stage 6 #5, Stage 7 design
#4, Stage 8 A10)

**M7. Discover bricks for the whole session on first failure.**
`discoverLoadedRef` loads once (`App.tsx:406-416`), and `DiscoverPanel` has no retry
affordance — a quota/transient error kills the tab permanently. (Stage 7 design #7, Stage 8
A11)

**M8. Global Space handler breaks keyboard activation of every button.**
`useKeyboardShortcuts.ts:44-49` calls `preventDefault()` on Space for any non-editable
target, including focused buttons — pressing Space on a control toggles playback instead of
activating the button. (Stage 7 design #9, Stage 8 A12)

**M9. Autoplay has races in both directions.**
Stale-ref: `handleEnded` (`App.tsx:357-369`) reads `queueRef.current` inside the async fetch;
on a cache hit the ref hasn't advanced yet, so related videos are silently dropped (masked by
`updated === queueRef.current`). Resurrection: clearing the queue while the fetch is in flight
still results in `autoplayQueue(EMPTY, related)` — music auto-plays after the user explicitly
dismissed the queue. (Stage 5 catalyst #10, Stage 7 design #10, Stage 8 A21)

**M10. `recordPlay` has no optimistic rollback (diverged from its siblings).**
`useLikedSongs` and `useFollowedChannels` roll back and rethrow on write error;
`useRecentlyPlayed.ts:92-110` only sets `error`, so the UI shows Recently Played songs that
never persisted. (Stage 5 #2, Stage 8 A2)

**M11. Structural debt: monolith + triplicated hooks + duplicated rows.**
`App.tsx` is 969 lines owning all state, ~25 handlers, routing, and six sync refs, with 20-34
props drilled into `NowPlayingDialog`/`NowPlayingBar`. Four Supabase hooks replicate the same
skeleton (~420 lines of near-duplicate orchestration; the video→DB-row mapper appears 4× in
`useCloudPlaylists.ts` alone). `QueueList.tsx`/`TrackList.tsx` are ~90% the same sortable-row
component; `UpNext`/`UpNextStrip` and the `SkeletonCard`s are also duplicated. (Stage 5
#1/#2/#5, Stage 7 structural #3/#4/#5, style #3, Stage 8 A1/A5)

**M12. Dual styling systems ship in the same product.**
MUI Spotify-dark theme (`src/theme.ts`, `#1db954`) coexists with 570 lines of amber CSS
(`src/index.css`, `#e09a3e`) used by AuthModal, SaveToPlaylistDialog, PlaylistsPanel,
PlayingIndicator, and the app wrappers. The most auth-sensitive surfaces speak a different
brand language. Dead CSS ships too: `.btn-round`, `.state__error`, `.spin` have zero
consumers. (Stage 7 style #1/#2, design #12, Stage 8 A18)

**M13. Test suite is flaky under the default parallel config; coverage gaps grow.**
`npm test` (parallel) fails 9 tests via 5s `userEvent` timeouts across different files on
different runs; a serial re-run passes 209/209 in ~49-59s. The documented gate is unreliable
on busy machines. 10 components and now 7 hooks have no colocated tests (new untested hook
`useFollowedFeed.ts` was added in F16). (Stage 9 readiness #2, style follow-up #4)

**M14. Demo-mode channel ids poison real-mode data.**
Demo mode mints synthetic ids like `channel-lofi-girl` (`src/api/youtube.ts:159-179`), which
are persisted to Supabase and later sent to the real Worker when `VITE_DEMO_MODE` flips,
surfacing upstream errors in the followed feed. No guard or comment. (Stage 6 #6, Stage 8 A14)

### 🟢 Nits

- **Formatter gate fails:** `prettier --check` still fails on `src/hooks/useCloudPlaylists.ts:255-278`
  and `src/components/HomeView.test.tsx:93-96`; no `.prettierrc` and no pre-commit hook.
- **AGENTS.md quote contract is factually wrong:** it claims "single quotes (Prettier
  defaults)"; Prettier's default is double quotes and the code uses double quotes. The stated
  standard is fiction and unenforced.
- **Dead/inert code:** `browseCategoryTitle` (`src/lib/browse.ts:15`) has zero consumers;
  `CollageItem`/`CollageOptions`/`SyncPlan` are exported but module-private; the second heart
  button in `NowPlayingBar.tsx:140-143` has no onClick; the "Account" menu item is inert; the
  `!onToggleFollow` fallback in `ArtistPage.tsx:191-198` is unreachable; `sampleData.ts`
  violates kebab-case naming.
- **Doc/repo drift:** README badge renders literal `TypeScript-strict-3178c6`; `spotfeature.md`
  says MUI v7 but the code uses v9; `design-like-spotify.md` (cited as source of truth) does
  not exist; `AGENTS.md`'s bare `npx wrangler dev` fails from repo root; the plan promises
  realtime sync and rate limiting that do not exist; the "works offline" PWA claim overstates
  reality (IFrame API + Google Fonts are always network-bound).
- **Small product bugs:** PlaylistDetail "Play next" actually swaps with the previous row;
  Media Session artwork declares 640x360 but serves a 320x180 `mqdefault`; anonymous history
  caps at 24 entries while the cloud table grows unbounded; the volume slider is hidden on
  mobile (`xs: none`); seek-while-paused snaps back because the time poller only runs while
  playing; `useLocalStorage` swallows write errors and autoplay grows the persisted queue
  unbounded.

---

## 3. Traceability Matrix

| Consolidated item | Zoom-out (5) | Catalyst (5b) | Comprehension (6) | Design (7) | Structural (7) | Style (7) | Interm. zoom-out (8) | Impl. readiness (9) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B1 stop/desync | — | #6 | — | #2 | — | — | A7 | details #2 |
| B2 reorder/positions | — | #8/#9 | — | — | — | — | A19/A20 | details #3; readiness #4 |
| B3 sync/split-brain | #3 | #11 | — | #5 | — | — | A3/C1 | details #7; readiness #4 |
| M1 worker gates/CI | — | — | #3/#12 | — | #1/#2 | — | A16/A17 | details #1 |
| M2 quota/CORS | #4 | #1/#2/#3/#7 | #10 | #8 | — | — | A4/C2/C3/C4 | readiness #3; details #8 |
| M3 dead filters | — | — | — | #1 | — | — | A6 | — |
| M4 durations/artist facts | — | #4/#12 | — | #3 | — | — | A8/A9 | — |
| M5 share vs RLS | — | — | #4 | — | — | — | A15 | — |
| M6 stranded anonymous data | — | #5 | #5 | #4 | — | — | A10 | — |
| M7 discover bricks | — | — | — | #7 | — | — | A11 | — |
| M8 Space key | — | — | — | #9 | — | — | A12 | — |
| M9 autoplay races | — | #10 | — | #10 | — | — | A21 | — |
| M10 recordPlay rollback | #2 | — | — | — | — | — | A2 | — |
| M11 monolith/hooks/rows | #1/#2/#5 | — | — | — | #3/#4/#5 | #3 | A1/A5 | — |
| M12 dual styling/dead CSS | #6 | — | — | #12 | — | #1/#2 | A18 | — |
| M13 flaky tests/gaps | — | — | — | — | — | #7 | — | readiness #2; style f/u #4 |
| M14 demo poisoning | — | — | #6 | — | — | — | A14 | — |
| Nits (formatter, docs, inert code, small bugs) | #7/#8 | — | #8/#9/#11 | #6/#11/#13 | #8/#9 | #4/#5/#6/#8/#9 | A22 | style f/u #1/#2/#3/#5 |

---

## 4. Recommended action order (highest leverage first)

1. Fix the sync story: surface upload failures with retry, keep a single visible store while
   authenticated (never silently swap to localStorage), migrate all four anonymous stores at
   sign-in, and reconcile the false comment at `App.tsx:313`.
2. Close the data-loss windows: rollback in `recordPlay`, atomic `position` updates instead
   of delete+insert, generation-guard autoplay, and add a stop path whenever current video
   becomes null.
3. Treat quota as a first-class resource: staggered browse loading, minimum query length +
   throttle on suggest, stale-serve on upstream 403/429, CORS restricted to app origins, and
   a cheap rate limit.
4. Wire the worker into the build (`tsc -b` references + CI), share `Video`/`Channel` types,
   and fix the 9 worker type errors.
5. Collapse structural debt: decompose `App.tsx`, unify the cloud-collection hooks and the
   sortable-row components, and pick one styling system.

No reviewer found a false positive after cross-audit; every headline finding from Stages 5-7
survived re-verification against source in Stage 8.
