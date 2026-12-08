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
