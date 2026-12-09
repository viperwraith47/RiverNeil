# RiverNeil UI Redesign — YesPlayMusic-Inspired (Desktop + Mobile)

## Summary
Restyle the existing RiverNeil React/MUI frontend to YesPlayMusic's dark, artwork-first, premium aesthetic while preserving 100% of current functionality (worker proxy, Supabase auth/sync, YouTube playback, queue, liked/recent/followed, PWA). All redesign work stays in `src/`; `worker/`, `supabase/`, `src/api/`, and business hooks (`useYoutubePlayer`, `lib/queue.ts`, etc.) are untouched. No new dependencies. No mock data — every screen keeps its live hooks.

## Implementation Changes

**1. Design tokens & theme unification**
- Rewrite `src/theme.ts` to a new token system and mirror the same values into the `:root` variables in `src/index.css` so MUI and CSS custom props agree (today they diverge: MUI is Spotify-green, `index.css` is already charcoal/bronze).
- Exact tokens: `background.default: #11100E` (page), `surface: #161513`, `paper: #1C1A18` (sidebar/content surfaces), `elevated: #262421` (hover/popovers), `text.primary: #EFE9DE`, `text.secondary: #AAA398`, `text.disabled: #8A847A`, `divider: rgba(239,233,222,0.09)`, `primary.main: #E09A3E` (restrained bronze accent, RiverNeil brand), play-button white `#EFE9DE` with dark icon.
- Keep current radii/typography direction: card `14px`, control `10px`, small `6px`; pill buttons; system font stack; 200ms ease-out transitions; `:focus-visible` accent outline preserved.
- Remove unused legacy CSS in `src/index.css` only if safe (`.btn*`, `.icon-btn`, `.modal-overlay`, `.playlists__*`, `.input` etc. are superseded by MUI); leave `.app`, `.youtube-player-host`, `:root` tokens, focus styles.

**2. Desktop shell & navigation**
- `src/App.tsx` layout stays the same flex shell (Sidebar + main + fixed player), but: content area gets layered surfaces (page bg at `background.default`, content region transparent, cards on `paper`), keep `maxWidth: 1240` and bump bottom padding to `144px` to clear a taller player.
- `src/components/Sidebar.tsx`: keep `SIDEBAR_WIDTH = 240`; restyle with brand block (RiverNeil wordmark + icon), grouped sections (Primary / Create Playlist / Your Playlists / Followed Artists), hover and selected states using the new tokens, and playlist rows showing 40px square thumbnails (existing `thumbnail` field). Keep current mobile behavior (temporary drawer below `sm`), unchanged.
- `src/components/TopBar.tsx`: keep structure (back/forward, search, account); tighten styling to match new tokens and add a subtle surface border; no behavior changes.

**3. Music player & Now Playing**
- `src/components/NowPlayingBar.tsx`: restyle to compact premium bar (56px artwork, title/artist, like, transport, shuffle/repeat, seek, volume, queue, expand). On `< sm` render a **mini-player variant**: 64px tall, 40px artwork, play/pause + expand button, thin 2px progress strip along the top edge, positioned above the new mobile tab bar.
- `src/components/NowPlayingDialog.tsx`: keep full-screen behavior on `xs`; make the backdrop artwork-driven using a new pure helper hook `src/hooks/useArtworkColor.ts` (canvas-based average color from `video.thumbnail`, cached, with fallback to `paper` when unavailable) driving a soft radial gradient behind the layout; refine controls and Up Next/queue tabs with new tokens.
- `src/components/QueueDrawer.tsx` and `QueueList.tsx`: restyle only (right drawer, full-width on mobile already correct; keep drag-and-drop via `@dnd-kit` untouched).

**4. Mobile navigation (net-new)**
- Add `src/components/MobileTabBar.tsx`: fixed bottom bar, 56px tall, 4 tabs — Home `/`, Search `/search`, Discover `/discover`, Library `/playlists` — using `useLocation`/`useNavigate`, active state with accent, 48px touch targets, `env(safe-area-inset-bottom)` padding.
- Wire it in `src/App.tsx`: render only below `sm`; keep existing hamburger drawer path for content pages; adjust content bottom padding on mobile to `128px + safe-area` (tab bar + mini-player); ensure the mini-player sits directly above the tab bar (z-order: content < mini-player < tab bar).

**5. Content screens, cards, lists**
- `src/components/VideoCard.tsx`: keep 16:9 YouTube thumbnails (square source doesn't exist), unify to 14px radius, refine hover (slight scale on media + play overlay), restyle duration chip, like/queue/save actions with new hover states; keep touch detection (`hover: none`) as-is.
- `src/components/HomeView.tsx` / `RecentlyPlayedRow.tsx`: keep shelf structure (they already match YesPlayMusic's Home); standardize section headings, spacing, and skeleton cards to new tokens.
- `src/components/TrackList.tsx`, `ResultsGrid.tsx`/`VideoGrid.tsx`, `ArtistPage.tsx`, `PlaylistDetail.tsx`, `LikedSongsView.tsx`, `PlaylistsPanel.tsx`, `BrowseView.tsx`, `DiscoverPanel.tsx`, `SearchBar.tsx`, `AuthModal.tsx`, `CreatePlaylistDialog.tsx`, `SaveToPlaylistDialog.tsx`, `UpNext.tsx`/`UpNextStrip.tsx`, `HeartButton.tsx`, `TransportControls.tsx`, `PlayingIndicator.tsx`: restyle to tokens (surfaces, radii, hover/selected, empty/loading/error states) without changing props, data, or handlers.

**6. Props/behavior contract**
- No component prop signatures change; `App.tsx` only adds the mobile tab bar state and adjusts wrapper paddings. No changes to `src/api/`, `src/lib/queue.ts`, `src/hooks/useYoutubePlayer.ts`, or any business logic.

## Test Plan
- Update `src/theme.test.ts` assertions to the new exact hex values (background/surface/elevated/text/divider/primary) and contrast check for secondary text.
- Add `src/components/MobileTabBar.test.tsx`: renders 4 tabs, marks active route, navigates on click.
- Add `src/hooks/useArtworkColor.test.ts`: returns fallback when canvas/image unavailable; resolves a color for a mocked thumbnail.
- Existing 216 tests must stay green (props unchanged); adjust only any assertions that hard-code old colors (e.g., `theme.test.ts`, any `bgcolor` checks in player tests).
- Run `npm test`, `npm run lint`, `npm run build` — all must pass; confirm PWA `dist/sw.js` still generated.
- Manual viewport pass at 1920 / 1440 / 1024 / 768 / 430 / 390 / 375px: no horizontal overflow, no overlapping controls, player controls fully visible, mobile tab bar + mini-player respect safe areas.

## Assumptions
- Theme cutover targets the existing charcoal/bronze direction already in `src/index.css` (`#E09A3E` accent) — this preserves RiverNeil's identity and is the natural YesPlayMusic-style direction.
- Artwork-driven color is a scoped enhancement (Now Playing backdrop + optional player accent) with a guaranteed fallback; no global per-card recoloring.
- Sidebar breakpoint behavior stays as-is (drawer below `sm`, permanent 240px sidebar at `sm+`, including 768px tablet).
- No font asset changes: keep the system/default stack unless "Instrument Sans" is already confirmed loaded (it is not currently referenced in `index.html`).
