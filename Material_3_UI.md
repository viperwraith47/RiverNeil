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