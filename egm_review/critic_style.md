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
