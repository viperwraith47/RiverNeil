# RiverNeil — Complete UI Redesign (Mobile + Desktop)

Act as a senior frontend engineer and product designer. Your task is to completely redesign the **RiverNeil** music player's user interface while preserving its existing functionality, architecture, database, APIs and playback system.

## 1. Project objective

Redesign RiverNeil into a polished, modern music player with an expressive, mobile-first Material 3-inspired design.

Create an original interface. Do not access, copy, reproduce or reuse source code, screenshots, branding, icons or assets from other projects.

The redesign must deliver:

- **Mobile:** A carefully designed music-player experience optimized for phones, with intuitive navigation and a dedicated now-playing interface.
- **Desktop:** A more spacious, refined music-player interface with a sidebar, main content area and persistent playback controls.

The mobile and desktop interfaces should feel like the same application, not two separate products.

## 2. CRITICAL: Preserve the existing application

This is a UI redesign, NOT a rebuild.

RiverNeil already works. Do not replace, remove or break any existing functionality.

### Protected systems

Keep the following completely intact:

- Supabase database and authentication.
- Existing Supabase migrations and Row Level Security policies.
- Cloud playlist synchronization.
- Anonymous and locally stored playlists.
- YouTube Data API integration.
- Cloudflare Worker and its API routes.
- YouTube IFrame Player API.
- Playback, seeking, volume and buffering logic.
- Queue management and persistence.
- Search and Discover functionality.
- Liked songs and recently played.
- Followed artists/channels and their feed.
- Playlist creation, editing, deletion and reordering.
- Authentication and account synchronization.
- PWA installation and service-worker functionality.
- Media Session and keyboard shortcuts.

**Do not modify the database schema, API architecture, authentication logic, playback engine, environment configuration or Worker implementation.**

Do not introduce a new backend, database, authentication provider or playback library.

Keep every existing feature accessible through the redesigned interface.

## 3. Existing technology

Continue using the existing stack:

- React 19
- TypeScript
- Vite
- Material UI
- lucide-react
- Supabase
- Cloudflare Workers
- YouTube IFrame Player API

Do not migrate the application to another framework.

Do not add dependencies unless absolutely necessary.

## 4. Mobile interface

Mobile is the primary design priority.

Create a native-app-like experience that feels comfortable on modern smartphones.

### Navigation

Implement a polished bottom navigation bar with accessible destinations for:

- Home
- Discover
- Search
- Library

Ensure all existing routes and features remain reachable.

### Home screen

Create a clean music discovery interface featuring:

- Personalized listening sections using existing application data.
- Recently played music.
- Recommended and discovered tracks.
- Followed channels.
- Playlist collections.
- Attractive album-art and music cards.
- Clear section headings and intuitive horizontal scrolling where appropriate.

### Music player

Create a dedicated, immersive now-playing experience.

Include:

- Large album/video artwork.
- Song title and artist information.
- Playback progress and duration.
- Play and pause.
- Previous and next.
- Shuffle and repeat.
- Like/favorite.
- Queue access.
- Additional track actions.

The artwork and playback information must use the existing RiverNeil data.

Do not create fake playback states or dummy functionality.

### Mini-player

Create a persistent mini-player positioned above the bottom navigation.

It must:

- Display current artwork.
- Display the current track and artist.
- Provide play/pause.
- Open the full player when tapped.
- Reflect actual playback state.
- Remain visible while navigating between screens.

### Library

Create a polished library experience with:

- Playlists.
- Liked songs.
- Recently played.
- Followed channels.
- Playlist management.
- Clear empty states.

### Queue

Adapt the existing queue interface into a phone-friendly bottom sheet or full-screen panel.

Preserve:

- Drag-and-drop reordering.
- Remove track.
- Play next.
- Move to top.
- Clear queue.
- Jump to a track.

### Mobile requirements

- Support widths from 320px upwards.
- Respect iOS safe areas and Android screen insets.
- Use touch targets of at least 44px.
- Avoid horizontal overflow.
- Use smooth, restrained transitions.
- Keep important playback controls accessible.
- Support portrait orientation.
- Maintain readable typography and spacing.

## 5. Desktop interface

The desktop version should be a slightly more spacious interpretation of the mobile design.

### Layout

Use a three-part application structure:

**Left sidebar**
- RiverNeil identity.
- Home.
- Discover.
- Search.
- Library.
- Liked songs.
- Playlists.
- Followed channels.
- Account access.

**Main content**
- Responsive content width.
- Clear page headings.
- Album-art cards.
- Recently played.
- Discover sections.
- Search results.
- Playlist and artist pages.

**Optional right-side panel**
- Queue.
- Up Next.
- Current playback information.

Make the right-side panel collapsible or toggleable.

### Persistent bottom player

Build a refined desktop playback bar containing:

- Current track and artwork.
- Artist name.
- Like button.
- Playback controls.
- Progress slider.
- Volume control.
- Shuffle and repeat.
- Queue access.

Keep the player visible during navigation.

### Desktop responsiveness

Support:
- Standard laptop screens.
- Large desktop monitors.
- Smaller laptop windows.
- Tablet-sized layouts.

The interface should adapt smoothly rather than simply stretching the mobile layout.

## 6. Visual design system

Develop a cohesive and original design system.

Use an expressive Material 3-inspired visual language:

- Carefully balanced dark surfaces.
- Tonal color variations.
- Rounded cards and controls.
- Strong visual hierarchy.
- Modern typography.
- Subtle borders and shadows.
- Consistent spacing.
- Refined iconography.
- Smooth interaction states.
- Carefully controlled motion.

Use artwork-derived accent colors only where practical with existing image data.

Avoid:
- Generic AI-generated gradients everywhere.
- Excessive glassmorphism.
- Excessive animations.
- Oversized decorative elements.
- Inconsistent corner radii.
- Crowded mobile layouts.
- Inaccessible low-contrast text.

Make the result feel like a professional, production-ready music product.

## 7. Implementation instructions

Before writing code:

1. Read AGENTS.md.
2. Inspect the existing application structure.
3. Understand how App.tsx connects routes, state and components.
4. Inspect the existing components and their props.
5. Identify the current responsive styles and theme.
6. Map every existing feature to its new UI location.

Then implement the redesign.

### Primary UI files

Focus your work on:

- src/App.tsx — only make necessary layout changes; preserve application state and routing.
- src/components/ — redesign and reorganize UI components.
- src/index.css — implement the new responsive styling system.
- src/theme.ts — update the Material UI theme.
- src/AppProviders.tsx — preserve the existing theme provider.

You may create new reusable UI components when appropriate.

Keep application logic separate from presentation.

Do not rewrite App.tsx from scratch.

Do not remove existing event handlers, hooks, props, route definitions or functionality simply to make implementation easier.

Avoid modifying:

- src/api/
- src/hooks/
- src/lib/
- worker/
- supabase/
- Existing database migrations.

Only touch protected areas when a genuine, unavoidable UI integration issue requires it. Explain any such change.

### Migration order

The phases below are dependency-ordered: each one assumes the previous phase's tokens
and primitives already exist. Do not start a phase before the one above it is complete
and its exit check passes. A visual phase that lands before its tokens exist produces
copy-pasted values that then have to be hunted down later.

**Baseline (verified before any edit, 2026-12-07)**

| Gate | Result |
| --- | --- |
| `npm run build` | pass, 23.3s (`tsc -b` clean, 1037 kB JS bundle) |
| `npm run lint` | pass, 0 errors / 0 warnings |
| `npm test` | 37 files, 209 tests, 0 failures |

Re-run all three after **every** phase. A phase is not done until all three are green
again — never let a red state carry forward into the next phase, because the UI phases
are long and a failure at the end becomes very hard to attribute.

---

**Phase 0 — Inventory and guardrails (no code changes)**

- Write down every existing feature, its route, and the component that implements it
  (playback, queue, search, discover, browse, artist, playlists, liked, recently played,
  followed channels, auth, cloud sync, media session, keyboard shortcuts, PWA/SW).
- Note the two facts that shape the whole migration:
  - 30 of the 33 `src/components/*.tsx` files are already MUI, styled through `sx` and
    the theme. Only `AuthModal.tsx`, `PlaylistsPanel.tsx` and `SaveToPlaylistDialog.tsx`
    use hand-written CSS classes.
  - The MUI palette in `src/theme.ts` (`#121212` / Spotify green `#1db954`) and the CSS
    custom properties in `src/index.css` (`#161513` / amber `#e09a3e`) are two different,
    conflicting designs. This contradiction is Phase 1's first job, not an afterthought.
- Exit check: inventory written; all three gates green.

**Phase 1 — Design tokens and theme (`src/theme.ts`)**

- Reconcile the two palettes into one source of truth. Treat `theme.ts` as canonical and
  make `index.css` consume the same values, or delete the duplicated set — never leave
  two live definitions.
- Define the token set the later phases will consume: surface tiers (deep / base /
  strong / elevated), primary and accent, on-surface text tiers, divider and border
  tiers, corner-radius scale, elevation/shadow scale, spacing scale, motion easing and
  duration tokens.
- Set `shape.borderRadius`, breakpoints and typography scale. Extend the existing custom
  `Palette` interface (`surface`, `elevated`, `brandDark`) rather than replacing it, so
  `theme.test.ts` and existing `theme.palette.*` reads keep working.
- Do not change any component's markup yet. Exit check: build + tests green, tests for
  `theme.ts` still meaningful.

**Phase 2 — CSS foundation (`src/index.css`)**

- Normalise the shared primitives (`.btn`, `.btn-primary`, `.btn-ghost`, `.icon-btn`,
  `.glass`, `.modal*`, `.playlists*`, `.playlist-card*`) to read from the new tokens.
- Add global safe-area handling; currently `env(safe-area-inset-*)` only appears on
  `.modal-overlay`, so the app shell has no inset support at all yet.
- Add body-level bottom padding so content clears the future bottom nav and mini-player.
- Add the mobile overflow guard (`overflow-x: hidden` on the body exists — confirm it
  survives the new layouts and add `min-width: 0` where flex children can still overflow).
- Convert the three `lucide-react` components to `@mui/icons-material` (or the reverse)
  so exactly one icon system ships. Right now 20 files import MUI icons and three import
  lucide, which guarantees inconsistent icon weight and stroke.
- Exit check: build + tests green; no visual change expected yet.

**Phase 3 — App shell layout (`src/App.tsx`, minimal)**

- Introduce the responsive shell skeleton only: mobile region vs. desktop region, the
  routes container, and reserved space for bottom nav and the player bar. Keep every
  hook, state variable, handler, route definition and prop verbatim — restructure JSX
  placement, not application logic.
- Use `useMediaQuery`/breakpoints as `Sidebar.tsx` and `TopBar.tsx` already do, rather
  than a second responsive mechanism.
- Keep the `youtube-player-host` div and the `Sidebar`/`TopBar`/`NowPlayingBar`/
  `NowPlayingDialog`/`QueueDrawer` composition intact while the skeleton takes shape.
- Exit check: build + tests green; app still renders and navigates identically.

**Phase 4 — Navigation**

- Add `BottomNav` (new component) with Home / Discover / Search / Library, wired to the
  same `navigate()` calls and route paths the `Sidebar` already uses.
- Restyle `Sidebar` to the new tokens and complete it against the brief: identity,
  Home, Discover, Search, Library, Liked Songs, playlists, followed channels, account.
- Decide the mobile account path before removing the hamburger — the `TopBar` avatar
  menu is the natural home, and the auth flow must stay reachable.
- Retire the temporary `Drawer` hamburger path on mobile once every destination is
  reachable from `BottomNav`. Remove it only then, not before.
- Exit check: all routes reachable from both form factors; `App.test.tsx` and
  `Sidebar.test.tsx` green.

**Phase 5 — Mini-player and now-playing**

- Give the existing `NowPlayingBar` a mini-player resting presentation (artwork, title,
  artist, play/pause, tap-to-expand) above `BottomNav` on mobile, and the expanded
  control bar on desktop — one component, two presentations, driven by breakpoint.
- Rework `NowPlayingDialog` into the immersive full-screen player: large artwork, title
  and artist, progress and duration, play/pause, previous/next, shuffle, repeat, like,
  queue access, additional track actions.
- Preserve every existing prop and handler on both components. They already receive the
  full set from `App.tsx`; the work is presentation, not new wiring.
- Exit check: `NowPlayingBar.test.tsx` and `NowPlayingDialog.test.tsx` green; playback
  survives navigation in both layouts.

**Phase 6 — Desktop right panel**

- Add a collapsible right panel holding queue / up next / current track, per the brief.
- Reuse `QueueDrawer`, `UpNextStrip` and `UpNext` rather than forking their logic — the
  panel is a presentation host, and the same queue component should serve the mobile
  bottom sheet and the desktop panel.
- Wire the toggle from the persistent bottom player's queue access.
- Exit check: `QueueDrawer.test.tsx` and `UpNext.test.tsx` green.

**Phase 7 — View-by-view restyle (one component per commit)**

Restyle in this order, running the full test suite after each so a failure identifies
exactly one component:

1. `HomeView` (sections, rows, horizontal scrolling)
2. `DiscoverPanel` and `BrowseView`
3. `ResultsGrid` and `SearchBar`
4. `ArtistPage` and `FollowButton`
5. `PlaylistsPanel` and `PlaylistDetail`
6. `LikedSongsView`, `RecentlyPlayedRow`
7. Shared card/list primitives: `VideoCard`, `VideoGrid`, `TrackList`, `QueueList`

- Update the assertions of any colocated test that couples to markup you legitimately
  changed. This is expected friction across 20+ test files; treat "test asserts on a
  `className` or role I intentionally restructured" as a test update, not a regression.
- Exit check per component: its own test file and the full suite green.

**Phase 8 — Dialogs and the last hand-written CSS**

- Bring `AuthModal`, `SaveToPlaylistDialog`, `CreatePlaylistDialog`, `HeartButton`,
  `ShareButton` and `PlayingIndicator` onto the token system. These are the only files
  still carrying bespoke CSS classes.
- Keep `AuthModal`'s behaviour (OTP, Google, sign out) exactly as-is.
- Exit check: suite green; `grep -rl "className=" src` returns only files you knowingly kept.

**Phase 9 — Motion, polish and optional accents**

- Apply the motion tokens: page and overlay transitions, hover/active/selected states,
  list reordering feedback. Audit every transition against
  `@media (prefers-reduced-motion: reduce)`.
- Landscape-derived accent colours from artwork thumbnails — optional and explicitly
  "where practical" per the brief. Implement only if it degrades cleanly to the base
  accent; never block shipping on it.
- Exit check: no console errors; reduced-motion preference respected.

**Phase 10 — Final verification sweep**

- `npm run build`, `npm run lint`, `npm test` — all three must pass, and state the real
  numbers in the final write-up.
- Manual matrix at 320px, 390px, 768px, 1024px and 1440px: no horizontal scroll, 44px
  minimum touch targets, readable type and spacing.
- Functional walk-through in both form factors: navigation, playback across navigation,
  seeking, volume, shuffle, repeat, queue reorder / remove / play next / move to top /
  clear / jump, like, search, discover, playlist create / edit / delete / reorder,
  liked songs, recently played, followed channels, auth and cloud sync, PWA install,
  media session and keyboard shortcuts.
- Confirm local and cloud playlists are still populated and in sync.

---

**Two structural constraints worth restating before you start**

- `App.tsx` is 969 lines and owns all player, queue, playlist and auth state. Everything
  the redesign needs flows down as typed props, so the layout work should stay in the
  render tree. If you find yourself editing state logic, that is the signal you have
  drifted into a rebuild rather than a redesign.
- Test coupling is the main risk, not feature loss. Budget time for Phase 7's assertions
  up front; the alternative is discovering them all at the end of a long phase.

## 8. Quality requirements

The redesigned application must:

- Work on mobile and desktop.
- Preserve all existing application features.
- Use real application data.
- Maintain working navigation.
- Preserve playback across navigation.
- Preserve local storage and cloud synchronization.
- Maintain accessibility.
- Have no horizontal scrolling on mobile.
- Avoid unnecessary dependencies.
- Avoid console errors.
- Maintain TypeScript correctness.

Do not create static mockups or placeholder screens. Implement the actual working interface.

## 9. Testing and completion

After implementation:

1. Run npm run build.
2. Run npm run lint.
3. Run npm test.
4. Fix errors introduced by the redesign.
5. Verify mobile and desktop layouts.
6. Verify navigation and every major player interaction.
7. Check that existing local and cloud playlists remain accessible.

Do not claim a test passed unless you actually ran it.

## 10. Final deliverable

Complete the implementation rather than stopping at a design proposal.

At the end, provide:

- Summary of the redesign.
- Main files changed.
- New components created.
- Existing functionality preserved.
- Build, lint and test results.
- Any remaining issues.

**Final priority: Change the interface, not the application underneath it. RiverNeil's existing player, database, playback system and backend must continue working exactly as before.**
