# RiverNeil — Spotify-Like Feature Build (Material UI)

Feature-by-feature plan to restyle and extend RiverNeil into a Spotify-class
music player using Material UI (MUI). Features are ordered by completion
(F1 first) so each step builds on the previous one and stays shippable.

**Target stack:** MUI v7 (`@mui/material`, `@mui/icons-material`,
`@emotion/react`, `@emotion/styled`), React 19, Vite, Vitest + React Testing
Library (colocated tests, e.g. `SearchBar.test.tsx`). Existing code keeps
its happy path; MUI replaces the hand-rolled CSS (`src/index.css`) piece by
piece.

**Design source of truth:** `design-like-spotify.md` records what makes
Spotify's UI beautiful (measured live from the real Spotify web player,
Spotify's own developer design guidelines, Reddit, and X). The tokens and
rules below are the concrete specs folded from that research into F1–F3.

---

## Status

- **F1–F3: ✅ Completed** — theme, app shell, and MUI card grids are
  implemented, tested (59/59 passing), and live at
  `riverneil.pages.dev` (deployed from `main`). The specs below remain as
  the record of what shipped; the active build queue starts at **F4**.
- **F4–F7: ✅ Completed** — MUI player bar (`NowPlayingBar`), full
  now-playing dialog (`NowPlayingDialog`), queue drawer upgrade with
  drag-to-reorder + context menu (`QueueDrawer`/`QueueList`), and keyboard
  shortcuts + Media Session hooks (`useKeyboardShortcuts`,
  `useMediaSession`) are implemented and tested (98/98 passing). Not yet
  deployed; the specs below remain as the record of what shipped and the
  active build queue starts at **F8**.
- **F8–F11: ✅ Completed** — search autocomplete + history + filters,
  browse home feed (`useBrowse`/`HomeView`/`BrowseView`), artist pages
  (`ArtistPage`), and related/autoplay (`useRelatedVideos`/`UpNext`/
  `UpNextStrip`) are implemented and tested (144/144 passing; build, lint,
  and Prettier clean). Not yet deployed; the specs below remain as the
  record of what shipped and the active build queue starts at **F12**.
- **F12–F16: ✅ Completed** — liked songs (`useLikedSongs`/`HeartButton`/
  `LikedSongsView`), recently played (`useRecentlyPlayed`/
  `RecentlyPlayedRow`), playlist detail + management (`PlaylistDetail`/
  `TrackList`), cover collage + share/deep links (`buildCollageUrl`/
  `ShareButton`), and follow artists (`useFollowedChannels`/
  `FollowButton`) are implemented and tested (205/205 passing; build, lint,
  and Prettier clean). Not yet deployed; no features remain on the queue.
- Remaining features below are the record of what shipped; all build steps
  are complete.

---

## F1 — MUI theme, tokens, and app-wide providers

**Goal:** a Spotify-dark design system every later feature consumes.

**Status: ✅ Completed** (`0607425` — `src/theme.ts`, `src/AppProviders.tsx`).

### Requirements

- Install `@mui/material`, `@mui/icons-material`, `@emotion/react`,
  `@emotion/styled`.
- Create `src/theme.ts` with `createTheme()`:
  - Palette (measured from the live Spotify web player):
    background `#121212`, surface `#181818`, elevated `#282828`, text
    `#ffffff` / secondary text `#b3b3b3`, primary `#1db954` (Spotify
    green), brand-dark fallback `#191414`, error `#e91429`, divider
    `rgba(255,255,255,0.1)`. Content-first darkness: chrome stays in the
    dark neutrals; color comes from thumbnails and the green action
    states.
  - Typography: font family stack mirrors Spotify's `SpotifyMixUI`
    personality — system sans first (`-apple-system, "Segoe UI", Roboto,
"Helvetica Neue", Arial`); headings bold (700) ~20px for shelf/section
    titles (h5/h6), body2 for track titles, caption for secondary metadata.
  - Shape: borderRadius 8 for cards/artwork (Spotify's large-device 8px
    spec), 4px for small controls, and `9999px` (pill) for buttons,
    inputs, and chips.
  - Components overrides: `MuiButton` (radius, uppercase off), `MuiSlider`
    (track thumb colors), `MuiCard` (elevation 1, hover elevation 4),
    `MuiListItemButton` (selected state green tint), `MuiDrawer`
    (paper background transparent for the left rail), `MuiChip`
    (pill radius), `MuiTooltip` (dark, no arrow).
  - Motion: restraint by default — only functional transitions (hover
    lift, press scale, play-card fade-in). No decorative looping
    animation.
- Create `src/AppProviders.tsx` (or wrap inside `src/main.tsx`) composing
  `<ThemeProvider theme={theme}>` + `<CssBaseline />` around the app.
- Delete migrated CSS from `src/index.css` as components land; keep the
  `.youtube-player-host` styles (the hidden IFrame host) until the end.
- Unit test the theme object: tokens exist, contrast of text vs background
  passes a hardcoded contrast check, typography variants are defined.

### Tests

- `src/theme.test.ts`
  - it('defines the Spotify dark palette') — asserts palette.background etc.
  - it('primary green is #1db954') — exact hex.
  - it('surface colors differ from background') — layout depth is visible.
  - it('sets a readable text color on dark background') — contrast ratio
    ≥ 4.5 for body text.
- `src/AppProviders.test.tsx`
  - it('renders children inside a ThemeProvider') — `useTheme()` inside a
    probe child returns the custom theme.
  - it('applies CssBaseline') — renders without throwing, body styles set.

---

## F2 — App shell: left sidebar navigation + top bar

**Goal:** Spotify's three-zone app layout (left rail, main content, bottom
player). Replaces the current top tab bar.

**Status: ✅ Completed** (`a146ddf` — `Sidebar`, `TopBar`,
`CreatePlaylistDialog`, router).

### Requirements

- Left `Drawer` (permanent on `sm` and up, temporary on mobile with a
  hamburger `IconButton` in the top bar):
  - Nav items: Home (F3 feed later; initially the search/discover view
    switcher), Search, Discover, Your Library, Liked Songs (F12 stub).
  - Active item highlighted with the green tint (MUI `selected` on
    `ListItemButton`).
  - "Create playlist" `ListItemButton` with a `+` icon — routes to the
    playlist creation flow (F14).
  - Playlist list from `useCloudPlaylists` / local fallback (existing
    `playlists` logic) displayed under a "Your Playlists" subheader.
- Top `AppBar` (static, transparent) with:
  - Back/forward `IconButton`s (history via `useNavigate` from
    `react-router-dom` — add the router in this feature).
  - Search field that focuses the search view when typed into.
  - User `Avatar` (initial) opening a `Menu` with "Account" and "Sign out".
- Add `react-router-dom`; routes: `/`, `/search`, `/discover`,
  `/playlists`, `/playlist/:id` (F14). Default redirect to `/`.
- Keep existing views (ResultsGrid, DiscoverPanel, PlaylistsPanel) working
  inside the new shell — no behavior change yet.
- Mobile: `Drawer` overlays; main content margin-left matches drawer width
  on desktop.

### Tests

- `src/App.test.tsx`
  - it('renders the left rail with all primary nav items') — Home, Search,
    Discover, Your Library, Liked Songs.
  - it('highlights the active view') — clicking Search marks Search
    `ListItemButton` selected and renders the search view.
  - it('navigates between views without a full reload') — route changes
    update the URL and main content.
- `src/components/Sidebar.test.tsx`
  - it('shows the user's playlists in the drawer') — seeded cloud/local
    playlists appear under "Your Playlists".
  - it('opens the temporary drawer on mobile') — viewport < `sm` shows the
    overlay variant and a backdrop.
  - it('create playlist button opens the create dialog') — bind to the
    existing create flow.
- `src/components/TopBar.test.tsx`
  - it('renders back/forward and avatar menu') — menu opens on avatar click.
  - it('sign out calls onSignOut') — menu item triggers the handler.

---

## F3 — Card/result grids restyled to MUI with hover-play

**Goal:** Spotify-style cards for search results, Discover, and Home rows.

**Status: ✅ Completed** (`c6bf3b3` — `VideoCard`, `VideoGrid`,
`ResultsGrid`, `DiscoverPanel`).

### Requirements

- Build `src/components/VideoCard.tsx` on `Card` + `CardMedia` +
  `CardContent`:
  - 16:9 thumbnail with 8px corners (Spotify artwork spec), duration badge
    (existing `formatDuration`) bottom-right. Never crop/overlay text on
    the artwork itself.
  - Hover: green circular play `IconButton` (primary `#1db954`) fades in
    over the cover; card elevation rises. On touch devices the play
    control is always visible (Spotify touch behavior).
  - Title truncated per Spotify's character budget: 2-line clamp with
    ellipsis; truncate artist/channel at ~18 chars and title at ~23–25
    chars with full text available via `title` attribute/tooltip.
  - "Add to queue" and "Save to playlist" `IconButton`s in a row under the
    text (replaces the current action row styling).
- `ResultsGrid` and `DiscoverPanel` render `VideoCard` inside an MUI `Grid`
  (or CSS grid) with responsive `minmax` columns, keeping existing data
  loading/error/empty states (`Typography` + `CircularProgress` for
  loading).
- Preserve all existing props/behavior: `onPlay`, `onAddToQueue`,
  `onSaveToPlaylist`.

### Tests

- `src/components/VideoCard.test.tsx`
  - it('renders thumbnail, title, channel, and duration badge').
  - it('play button calls onPlay with the video').
  - it('queue and save buttons call their handlers').
  - it('shows hover play control only on hover (desktop)') — assert styles
    change via class/theme; on touch devices controls stay accessible.
- `src/components/ResultsGrid.test.tsx`
  - it('renders a card per result').
  - it('shows loading spinner while loading').
  - it('shows the empty state before a query').
  - it('shows the error state on failure').
- `src/components/DiscoverPanel.test.tsx`
  - it('renders trending cards').
  - it('renders its loading/error/empty states').

---

## F4 — Player bar redesign (MUI)

**Goal:** the bottom player is now an MUI surface matching Spotify's
layout: track info left, transport + progress center, volume + queue right.

### Requirements

- Rewrite `NowPlayingBar` as an MUI `AppBar` (position fixed bottom) with
  `Toolbar` divided into three regions:
  - Left: track thumbnail `Avatar`/mini cover, title, channel, heart
    `IconButton` (F12), and "view now playing" button → F5 dialog.
  - Center: shuffle `IconButton`, previous, play/pause (large round
    `IconButton` filled primary), next, repeat; progress row = time label +
    `Slider` (disabled without video) + duration label.
  - Right: volume icon + `Slider` (0–100), queue `IconButton` (opens F6),
    connected-device icon (decorative stub).
- Keep all existing handlers (`onTogglePlay`, `onPrevious`, `onNext`,
  `onToggleShuffle`, `onCycleRepeat`, `onSeek`, `onVolume`, `onOpenQueue`).
- Buffering state renders `CircularProgress` (12px) inside the play button;
  disabled buttons grey out (MUI `disabled`).
- Remove the old `.now-playing` CSS; keep `PlayingIndicator` usage.

### Tests

- `src/components/NowPlayingBar.test.tsx`
  - it('renders track title, channel, and thumbnail when a video is set').
  - it('shows the empty state when nothing is playing').
  - it('play/pause reflects status prop') — icon swaps between Play/Pause.
  - it('shows buffering progress while status is buffering').
  - it('seek slider value maps to currentTime/duration').
  - it('volume slider calls onVolume on change').
  - it('queue button calls onOpenQueue').
  - it('transport buttons are disabled without a video').
  - it('shuffle/repeat reflect pressed state').

---

## F5 — Full now-playing view (dialog / mobile full screen)

**Goal:** click the player bar cover → an immersive Now Playing screen.

### Requirements

- Add `src/components/NowPlayingDialog.tsx` using `Dialog` + `fullScreen`
  on mobile (`useMediaQuery`), centered card layout on desktop:
  - Large cover (`Avatar` variant square), title, channel.
  - Seek `Slider` with elapsed/total, transport row (shuffle, prev,
    play/pause, next, repeat).
  - Volume `Slider` when room allows; queue toggle.
  - Tabbed panel: "Queue" (reuses F6 list) and "Up next" (F11 related
    suggestions when available).
- Keep state in App (`open` flag) — dialog reads the same queue/settings
  props as the player bar.
- Keyboard: Escape closes (MUI default); space still toggles play.

### Tests

- `src/components/NowPlayingDialog.test.tsx`
  - it('opens and closes via props').
  - it('renders large cover and metadata').
  - it('seek slider seeks').
  - it('full screen on small viewport') — `useMediaQuery` mock returns true.
  - it('queue tab shows current queue items').

---

## F6 — Queue drawer upgrade: reorder, drag, and context actions

**Goal:** the queue becomes a Spotify-quality list: drag to reorder,
remove, jump to track, and a context menu.

### Requirements

- Upgrade `QueueDrawer` to MUI `Drawer` (anchor right) + `List`.
- Add drag-to-reorder with `@dnd-kit/core` + `@dnd-kit/sortable`:
  - Sortable `ListItem`s with a `DragIndicator` handle.
  - On drop, reorder `queue.items` and adjust `currentIndex` to keep the
    same video current (reuse/adapt `queue.ts` logic — add a `reorder`
    pure function).
- Row actions: play-now (`onJumpTo`), remove (`Trash`), and a
  `MoreHoriz` `Menu`: Play next, Move to top, Remove from queue.
- Keep "Clear queue" and empty state (MUI `Typography` + icon).
- Ensure `onRemove` index math still works after reorders (test).

### Tests

- `src/lib/queue.test.ts`
  - it('reorder keeps the current video current') — moving items updates
    currentIndex correctly.
  - it('reorder to top/bottom updates indices as expected').
- `src/components/QueueDrawer.test.tsx`
  - it('renders queue items in order').
  - it('drag reorder calls onReorder with new order') — fire drag via
    `@dnd-kit` test hooks or simulate drop callback.
  - it('remove calls onRemove with the right index').
  - it('context menu offers play next / move to top / remove').
  - it('clear empties the queue via onClear').
  - it('shows empty state when no items').

---

## F7 — Keyboard shortcuts + Media Session API

**Goal:** desktop keyboard control and OS-level playback controls (lock
screen, headphone buttons, browser media keys).

### Requirements

- Add `src/hooks/useKeyboardShortcuts.ts`: keydown listener on `window`:
  - Space → toggle play (unless focus is in an input/textarea).
  - ArrowRight/ArrowLeft → seek ±10s (prevent default when not typing).
  - ArrowUp/ArrowDown → volume ±5.
  - `n` / `p` → next / previous track.
  - `s` → toggle shuffle; `r` → cycle repeat.
- Add `src/hooks/useMediaSession.ts`:
  - Set `navigator.mediaSession.metadata` (title, artist, artwork from
    video.thumbnail) whenever the current video changes.
  - Handlers: play/pause/next/previous/seekto wired to existing callbacks.
  - `setActionHandler` guarded by `'mediaSession' in navigator` checks.
  - Update playback state (`playbackState`) from `status`.

### Tests

- `src/hooks/useKeyboardShortcuts.test.tsx`
  - it('space toggles play') — `keydown` event with `code: 'Space'`.
  - it('does not hijack typing in inputs') — focus in input, space types.
  - it('arrows seek when not typing').
  - it('n/p skip tracks').
- `src/hooks/useMediaSession.test.ts`
  - it('sets metadata on video change') — mock `navigator.mediaSession`.
  - it('skips action handler setup when unsupported') — mediaSession
    undefined, no throw.
  - it('updates playbackState from status').

---

## F8 — Search autocomplete, history, and filters

**Goal:** search feels like Spotify: live suggestions, recent searches,
and result filters.

### Requirements

- Replace `SearchBar` with MUI `Autocomplete` (free solo):
  - Debounced (300ms) suggestion fetch from a new Worker endpoint
    `/api/suggest?q=…` (videos + channels), plus local history.
  - Enter submits; selecting a suggestion fills the query and searches.
- Recent searches: `localStorage` list (cap 8), shown as options when the
  field is empty; clear-history action.
- Result filters on the search view: `Chip`/`ToggleButtonGroup` — "All",
  "Songs" (video type), "Artists" (channel results), "Playlists" (searches
  that match a user playlist name).
- Keep `searchVideos`/fetching; filter is client-side over results.

### Tests

- Worker: extend `worker/src/index.test.ts`
  - it('/api/suggest validates q and returns suggestions').
  - it('/api/suggest caches responses').
- `src/components/SearchBar.test.tsx`
  - it('debounces and shows suggestions').
  - it('submits the selected suggestion').
  - it('shows recent searches when empty').
  - it('clears history').
- `src/components/ResultsGrid.test.tsx`
  - it('filters results by Songs/Artists/Playlists chips').
  - it('shows empty state when a filter matches nothing').

---

## F9 — Browse rows: "Made for you" home feed

**Goal:** a Home view with mood/genre rows like Spotify's browse.

### Requirements

- Worker: add `/api/browse?category=<slug>` returning a curated `Video[]`
  (category → fixed YouTube search query, cached like `/api/search`;
  categories: chill, focus, workout, party, study, sleep, nostalgia,
  trending).
- New `src/hooks/useBrowse.ts` fetching several categories in parallel and
  returning `{ category, title, videos }[]`.
- Home route (`/`): horizontal scrolling rows (MUI `Box` + `overflow-x:
auto`) of `VideoCard`s, each with a section heading and "See all"
  (routes to a full grid view of that category).
- Loading skeleton rows (`Skeleton` cards) while fetching; error row with
  retry.
- Cache browse responses in the Worker (TTL 10 min) — quota-safe.

### Tests

- Worker: `worker/src/index.test.ts`
  - it('/api/browse rejects unknown categories').
  - it('/api/browse returns video items for a known category').
  - it('/api/browse caches per category').
- `src/hooks/useBrowse.test.tsx`
  - it('loads multiple categories in parallel').
  - it('surfaces per-row errors').
- `src/components/HomeView.test.tsx`
  - it('renders a row per category').
  - it('renders skeletons while loading').
  - it('see all navigates to the category grid').

---

## F10 — Artist (channel) pages

**Goal:** tap an artist name → an artist page with header, top tracks, and
about.

### Requirements

- Worker: `/api/channel?channelId=<id>&maxResults=24` → videos from that
  channel (search `channelId` filter, cached). Include channel snippet
  (title, thumbnails, description) via `channels` endpoint.
- Route `/artist/:channelId` with:
  - Header: channel `Avatar`/banner, name, follower stub, Follow button
    (F16), Play + Shuffle buttons.
  - "Top tracks" `List` (reuse F3 card actions), "Albums/Uploads" grid,
    "About" (description, collapsible).
- `Video` type gains optional `channelId` (populate in worker mappers).

### Tests

- Worker: `worker/src/index.test.ts`
  - it('/api/channel returns channel metadata and videos').
  - it('/api/channel caches').
  - it('/api/channel rejects missing channelId').
- `src/components/ArtistPage.test.tsx`
  - it('renders channel header').
  - it('play all builds a queue from top tracks').
  - it('follow button toggles (stub until F16)').
  - it('shows error state on worker failure').

---

## F11 — Radio / autoplay with related videos

**Goal:** the queue auto-continues with similar tracks, and "Up next" is
predictable.

### Requirements

- Worker: `/api/related?videoId=<id>&maxResults=12` → YouTube related
  videos (search `relatedToVideoId`, cached).
- Autoplay toggle (persisted in `settings`):
  - When the queue ends (`currentIndex === -1`) and autoplay is on, fetch
    related videos for the last track and enqueue them, then play the
    first.
  - Loading/error states: skip silently on failure (log only).
- "Up next" row in the now-playing dialog (F5) and below the player bar on
  desktop: the related videos for the current track, with Play next / Add
  to queue actions.

### Tests

- Worker: `worker/src/index.test.ts`
  - it('/api/related returns videos for a valid videoId').
  - it('/api/related caches and validates input').
- `src/lib/queue.test.ts`
  - it('autoplay enqueue appends related videos at the end').
  - it('autoplay plays the first related video after the queue ends').
- `src/components/UpNext.test.tsx`
  - it('renders related videos for the current track').
  - it('play next inserts at the current position').

---

## F12 — Liked Songs (heart + virtual playlist)

**Goal:** heart anything from anywhere; a "Liked Songs" playlist aggregates
them.

### Requirements

- Supabase migration `supabase/migrations/0002_liked_songs.sql`:
  - Table `liked_songs` (user_id FK, video_id, title, channel, thumbnail,
    duration, added_at; PK user_id+video_id).
  - RLS: owner-only read/write.
- `src/hooks/useLikedSongs.ts`: fetch, toggle (`add`/`remove`), optimistic
  UI with rollback, `liked` lookup by video id. Anonymous users use
  `localStorage`.
- Heart `IconButton` on `VideoCard`, player bar, queue rows, artist top
  tracks.
- "Liked Songs" nav item → `LikedSongsView` (header with heart art, count,
  total duration, Play/Shuffle; track list reused from F14's list
  component).

### Tests

- `supabase/migrations/0002_liked_songs` policy tests (SQL review):
  - RLS allows only owner select/insert/delete.
- `src/hooks/useLikedSongs.test.tsx`
  - it('toggles liked state optimistically').
  - it('rolls back on error').
  - it('loads liked songs on mount').
- `src/components/LikedSongsView.test.tsx`
  - it('renders count and total duration').
  - it('play plays the full list').
  - it('unheart removes the row').

---

## F13 — Recently played (history + home feed)

**Goal:** "Recently played" row and a play history.

### Requirements

- Supabase migration `0003_recently_played.sql`: table
  `recently_played` (user_id, video_id, metadata, played_at; PK
  user_id+video_id, upsert on play). Anonymous → `localStorage` capped at 24.
- Record on play: in `handlePlayVideo`/`handleJumpTo`/autoplay, call
  `recordPlay(video)` (fire-and-forget).
- Home view row "Recently played" (most recent first); a full history
  grid under `/history` (optional link from Library).
- De-dupe: same video updates `played_at` rather than duplicating.

### Tests

- `src/hooks/useRecentlyPlayed.test.tsx`
  - it('records a play and updates timestamp').
  - it('caps anonymous history at 24 entries').
  - it('dedupes by video id').
- `src/components/RecentlyPlayed.test.tsx`
  - it('shows most recent first').
  - it('renders empty state with no plays').

---

## F14 — Playlist detail view + management

**Goal:** full playlist page: header with cover collage, track list with
reorder/remove, add-songs search.

### Requirements

- Route `/playlist/:id` (works for cloud and local playlists).
- Header: 3×3 cover collage (F15) or placeholder, name, owner, track
  count, total duration, Play + Shuffle buttons, share (F15), delete.
- Track `List`: index, cover, title/channel, duration, heart (F12), and
  More menu (Play next, Move to top, Remove). Reorder via dnd-kit (share
  logic with F6).
- "Add songs" expandable `Autocomplete` (search) appending to the
  playlist; duplicates ignored (existing rule).
- Create-playlist dialog (`Dialog` + `TextField` + Create) wired to the
  existing `handleCreatePlaylist`.
- Playlist rename (inline `TextField` in header, saves via cloud/local
  update).

### Tests

- `src/lib/queue.test.ts`/playlist helpers
  - it('add songs dedupes').
  - it('calculates total duration').
- `src/components/PlaylistDetail.test.tsx`
  - it('renders header stats').
  - it('play builds the queue from items').
  - it('shuffle plays a shuffled queue').
  - it('remove drops a track and keeps indices consistent').
  - it('rename updates the name via onRename').
  - it('shows empty state for a new playlist').

---

## F15 — Playlist cover art + share/deep links

**Goal:** every playlist gets auto cover art and a shareable URL.

### Requirements

- Cover collage: canvas util `src/lib/collage.ts` compositing the first 9
  thumbnails into a 3×3 grid; export data URL; cache per playlist id.
  Fallback to a branded placeholder when there are no items.
- Share: `Share` `IconButton` on playlist headers and context menus:
  - Uses the Web Share API when available; otherwise copies
    `${origin}/playlist/${id}` to clipboard (`navigator.clipboard`).
  - Pages `_redirects` + SPA route handles `/playlist/:id` for logged-out
    users (show playlist if public? — keep private: show a "log in to
    view" screen unless the requester is the owner).

### Tests

- `src/lib/collage.test.ts`
  - it('builds a 3x3 canvas from up to 9 thumbnails').
  - it('falls back to placeholder for empty playlists').
  - it('caches identical collage output per playlist').
- `src/components/ShareButton.test.tsx`
  - it('uses Web Share API when present').
  - it('copies to clipboard otherwise').
- `src/App.test.tsx`
  - it('deep-link /playlist/:id renders the playlist page for the owner').
  - it('shows login prompt for non-owners').

---

## F16 — Follow artists (channels)

**Goal:** follow channels; they surface in the sidebar and a home row.

### Requirements

- Supabase migration `0004_followed_channels.sql`: table
  `followed_channels` (user_id, channel_id, channel_title, channel_thumb,
  created_at; PK user_id+channel_id, RLS owner-only).
- `src/hooks/useFollowedChannels.ts` mirroring `useLikedSongs` patterns
  (optimistic toggle, localStorage fallback for anonymous).
- Follow `Button` on artist pages (F10), card hover menus, and media row
  menus.
- Sidebar "Followed artists" section in the drawer (avatar + name →
  `/artist/:channelId`).
- Home row "New from artists you follow": fetch per-channel `/api/channel`
  for followed channels, interleave by recency (cached; refresh button).

### Tests

- `src/hooks/useFollowedChannels.test.tsx`
  - it('toggles follow optimistically').
  - it('rolls back on error').
  - it('loads followed channels on mount').
- Worker: `worker/src/index.test.ts`
  - it('followed-artist fetch reuses /api/channel caching').
- `src/components/FollowButton.test.tsx`
  - it('switches label between Follow/Following').
- `src/components/HomeView.test.tsx`
  - it('renders followed-artists row when follows exist').
  - it('hides the row when none are followed').

---

## Testing setup notes (apply to all features)

- Colocate tests; name `describe('Component')` / `it('does x')`.
- Mock `window.YT`, `navigator.mediaSession`, `navigator.clipboard`, and
  the Worker `fetch` in `src/test/setup.ts` as features need them.
- MUI components need `matchMedia` (for `useMediaQuery`) and
  `ResizeObserver` stubs in `src/test/setup.ts`.
- Run `npm test`, `npm run build`, `npm run lint`, and
  `npx prettier --write .` before finishing each feature.
- Worker tests live in `worker/src/index.test.ts`; run with `npm test`
  (Vitest covers both workspaces).

---

## Suggested build order recap

1. F1 theme → F2 shell → F3 cards (visual foundation)
2. F4 player bar → F5 now playing → F6 queue → F7 shortcuts (playback UX)
3. F8 search → F9 browse → F10 artist → F11 related (discovery)
4. F12 liked → F13 recent → F14 playlists → F15 cover/share → F16 follow
   (library depth)
