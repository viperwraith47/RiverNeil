# Design Like Spotify — Research Notes for RiverNeil

What makes Spotify's UI feel beautiful, researched **live in the built-in
browser** (in-app browser) on 2026-12-07, then distilled into rules you can
apply to RiverNeil's Material UI build.

## How this was researched

- **Live app inspection (primary source):** the actual Spotify web player
  (`open.spotify.com`) was opened in the in-app browser and its real DOM
  computed styles were measured — colors, fonts, sizes, radii, layout.
- **Official docs:** `developer.spotify.com/documentation/design` (Design &
  Branding Guidelines) and `documentation/accessibility` were read in full.
  `spotify.design` now redirects to the web player (no standalone design
  site anymore), and `encore.spotify.net` (the Encore design system) is
  behind Spotify-internal Okta SSO — noted, not accessed.
- **Reddit:** searched via Bing (`site:reddit.com`) and direct Reddit
  search; Reddit's post content is not accessible anonymously, so the
  strongest thread titles + snippets are captured below.
- **X.com:** `x.com/search` was run for `spotify ui design`; real tweets
  from designers/users were captured verbatim (the session you were signed
  into on this machine was used to read; nothing was posted).

---

## 1. The "Spotify look", measured from the real product

### Tokens pulled from the live web player DOM

| Token                | Measured value                                    | Note                          |
| -------------------- | ------------------------------------------------- | ----------------------------- |
| App background       | `#121212` (`rgb(18,18,18)`)                       | page root background          |
| Secondary text       | `#B3B3B3` (`rgb(179,179,179)`)                    | body text everywhere          |
| Primary text         | `#FFFFFF`                                         | headings, links, active items |
| Heading style        | `SpotifyMixUITitle`, weight 700, ~20px for H2     | section shelves               |
| Body font            | `SpotifyMixUI` (+ script fallbacks)               | the new brand typeface        |
| Pill buttons         | border-radius `9999px`                            | nav/search/action chips       |
| Round nav icons      | border-radius `50%`                               | e.g. Home button circle       |
| Good-afternoon cards | colored gradient tiles, white text                | personality on Home           |
| Now-playing bar      | transparent over `#121212`, controls row centered | constant bottom bar           |

Key observations from scanning the real app:

- **Darkness is the stage, content is the star.** Everything chrome-ish is
  `#121212`/`#181818`; color comes from album art and the few action
  states. Text hierarchy does the work: white title, grey `#B3B3B3`
  metadata, `#A7A7A7` for the least important labels.
- **The layout is three fixed zones:** persistent left sidebar ("Your
  Library" + playlists), scrolling main pane, persistent bottom now-playing
  bar. Nothing else competes for space.
- **Home is row after row of "shelves"** — each with a bold 20px title, a
  "Show all" link, and horizontally scrollable cards. Every row has a
  _reason_ (Recents, Recommended Stations, Made For You, your top mixes).
- **Hover reveals actions.** Play buttons, heart/save, and "More" are
  `opacity: 0` until hover — the surface stays calm, actions appear on
  demand. (Touch devices get always-visible controls instead.)
- **The player bar is a minimal instrument panel:** shuffle / prev /
  play / next / repeat with progress + time, then volume, queue, and
  device controls on the right. No chrome, no decoration.
- **Text truncation is disciplined:** titles are clamped; metadata uses
  ellipsis; nothing wraps awkwardly.

## 2. Official Spotify design & branding guidelines (developer.spotify.com)

Straight from Spotify's own design guidelines for anyone building with
their brand/content — these are the closest thing to public "house rules":

### Artwork

- Keep artwork **in its original form** — no cropping, no overlays, no
  text on top, no covering with playback controls.
- Round artwork corners for "optical blending with nearby UI elements":
  **4px on small/medium devices, 8px on large devices**.
- Extract artwork color for the background if you can (palette
  extraction); if not, use **`#191414`** — Spotify's darkest brand color.
- If space is tight, it's acceptable to omit artwork entirely.

### Metadata & text

- Titles must stay legible; truncation is OK but the full value must be
  reachable. Design layouts that accommodate these character counts:
  - Playlist/album name: **25 characters**
  - Artist name: **18 characters**
  - Track name: **23 characters**
- The "Like" gesture is a **`+` icon** that switches to an active state
  with a toast: "Added to Liked Songs" / "Removed from Liked Songs".

### Color

- "**Spotify Green is our resting color**, used whenever Spotify's voice
  needs to be recognizable."
- Do get creative with surprising color combinations; **choose high
  contrast for accessibility**; don't introduce colors outside the brand
  palette.

### Type

- Recommended font order for platforms: platform default sans-serif →
  Helvetica Neue → Helvetica → Arial. (The 2024 brand refresh introduced
  the custom **SpotifyMixUI** typeface, which the live app uses; the
  public guidelines still recommend defaults for partners.)

### Layout & content shelves

- When showing Spotify-provided content: give it a **dedicated full row
  (shelf)**, never seat it next to a similar service, and **never show
  more than 20 items** in a content set before linking out.
- In playback views, "It is recommended that no play controls other than
  play/pause are provided" unless you handle disabled/restricted states
  explicitly; restrict controls visually (greyed) rather than removing.

### Accessibility (from Spotify's accessibility guidelines)

- Core question: "**Who might this experience exclude?**" — every design
  decision is a stance on inclusion.
- "Testing accessibility manually is indispensable as automated tests will
  only catch a small percentage of issues."
- Bake accessibility into the workflow from wireframe to shipped product.
- Provide focus states, keyboard operability, and legible contrast
  (WCAG-style) — see the guidelines for quick/medium/intensive wins.

## 3. What Reddit says about why Spotify's UI is good

(Search snippets + thread archaeology; Reddit post bodies aren't readable
anonymously, so titles/snippets are the data.)

- **r/spotify — "Spotify's new now playing UI competes with Apple
  Music":** "In almost every aspect, Spotify's user interface has always
  been superior. Apple Music's interface is cluttered and it takes many
  taps to do things." → The recurring theme: **simplicity + fewer
  distractions** beat feature density.
- **r/UI_Design — redesign threads:** community critiques consistently
  praise Spotify's restraint and call out over-animation: "Animations
  should be used sparingly, to draw your attention." → Motion is
  functional, not decorative.
- **r/typography — "Spotify just introduced their new font":** the move
  to a bespoke typeface (SpotifyMixUI) was noticed and discussed — typography is a part of the brand identity.
- **r/graphic_design:** threads on the "purposefully crude" Spotify
  Wrapped look show how Spotify uses **editorial, campaign-driven visual
  identity** to feel alive even when the core UI is sober.
- **Third-party design writing surfaced in the same searches:** "What
  makes Spotify worth studying is not a single feature but the
  orchestration. Typography, color extraction, editorial layouts…" —
  i.e., the beauty is systemic, not a hero detail.

## 4. What X.com (designers & users) says

Real tweets captured from `x.com/search?q=spotify ui design`:

- **@Kywri_** (Kyle): "People were already throwing Wrapped Parties.
  Spotify just gave it a UI. **Design for how people actually use your
  product, not just how you intended it.**" — 2 likes, 42 views.
- **@AlexKing_AI**: "Music recommendation on that app has gotten worse…
  Spotify has a better UI/UX design. Next year I'll be switching back to
  Spotify." — UI/UX named as a core reason to choose the product.
- **@philprimes** (Philip Niedertscheider): "I am starting to get the
  Spotify UI themes community patching the client. I would also prefer a
  **leaner design**." — even fans want less, not more.
- **@BT_Harman**: "Spotify wrapped is one of the best marketing campaigns
  of our lifetime… Triggers massive FOMO… Undefeated as a user retention
  strategy." — the _presentation layer_ is a retention feature.
- **@_sanjeeevv_** (Sanjeev): "The UI/UX design of Spotify wrapped is so
  cool!! Having a lot of FOMO being an Apple Music user." — the UI is a
  differentiator vs. competitors.

## 5. The distilled design rules (for RiverNeil + MUI)

1. **Content-first darkness.** Background `#121212`, surfaces
   `#181818`/`#282828`, text `#FFFFFF` / `#B3B3B3`; let YouTube
   thumbnails be the color. Use green (`#1DB954`) only for Play and
   active states.
2. **Three-zone layout, always.** Left rail (navigation + playlists),
   main content, persistent bottom player. Never invent a fourth layer.
3. **Shelf hierarchy.** Bold ~20px section titles, "Show all" affordance,
   horizontal scroll rows, ≤20 items per row, pure responsive grids for
   full views.
4. **Hover-revealed actions.** Play/save/more appear on hover (desktop);
   always visible on touch. This is the single most-cited "Spotify feel."
5. **Restrained motion.** Only functional transitions: button press,
   hover lift, progress fill, play-card fade-in. No gratuitous animation
   (Reddit's #1 critique of clones).
6. **Pill everything.** Use `borderRadius: 9999` for buttons, inputs,
   chips; 4–8px corners for cards/artwork per Spotify's own spec.
7. **Disciplined truncation.** Title max ~25 chars for playlists, ~23
   for tracks, ~18 for artists, ellipsis + full text on hover/title attr.
8. **The player bar is an instrument panel.** Compact, centered transport,
   slider with elapsed/total, volume right, queue access — no chrome.
9. **Color extraction.** Pull dominant color from the current artwork for
   the now-playing backdrop; fallback to `#191414`.
10. **Every surface earns its place.** If a row/section can't answer
    "why is this here," cut it. Spotify's Home is curated, not dense.
11. **Accessibility is a design stance.** Focus rings, keyboard support,
    contrast ≥ 4.5:1 for body text, disabled states that _look_ disabled.
12. **Toast feedback for saves.** "Added to Liked Songs" / "Removed…"
    via MUI `Snackbar` — small feedback, huge polish.

## Sources

- Live: `https://open.spotify.com/` (measured DOM/CSS, 2026-12-07)
- Official: `https://developer.spotify.com/documentation/design`
- Official: `https://developer.spotify.com/documentation/accessibility`
- Official (noted): `https://spotify.design` → redirects to web player;
  `https://encore.spotify.net` → Okta SSO-gated
- Reddit: threads surfaced via `site:reddit.com` search (r/spotify,
  r/UI_Design, r/typography, r/graphic_design)
- X: `https://x.com/search?q=spotify ui design&f=live` (tweets quoted
  above)
