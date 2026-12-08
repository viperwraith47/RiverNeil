# STYLE Follow-up Review — RiverNeil (EGM Goldfish)

Scope: `src/`, `worker/src/`, `AGENTS.md`, `package.json`, root config files.
Method: `npx prettier --check` on the two previously failing files, `npx eslint .`, `npx tsc -b`, CSS class consumer tracing, export usage tracing, test-coverage enumeration. Read-only; no files modified.

Verdict: the two formatter failures reported in `critic_style.md` are confirmed **still open, verbatim**, and the test-coverage gap is unchanged (10 components, now 7 hooks). Three new findings surfaced: one dead function export and two exported-but-internal-only type interfaces. Everything else from the prior critique (dead CSS, mixed MUI imports, `sampleData.ts`, AGENTS.md single-quote claim) persists unchanged.

---

## 1. [Major] Formatter failures persist — same two files, same lines

`npx prettier --check src/hooks/useCloudPlaylists.ts src/components/HomeView.test.tsx` still reports both files. The diffs are byte-identical to the prior critique:

- `src/hooks/useCloudPlaylists.ts:255-278` — chained `.from(...).upsert(...)` calls remain hand-misindented (Prettier wants the chain broken at `.from`/`.upsert` with re-indented arguments). Diff is unchanged from the earlier review.
- `src/components/HomeView.test.tsx:93-96` — `expect(screen.getByText("New from artists you follow")).toBeInTheDocument()` still wraps contrary to Prettier's line width.

`npm run format` (`prettier --write .`) is in `package.json`; AGENTS.md says to run it before committing. Two commits have landed since the critique and the gate is still failing. No pre-commit hook exists (no husky/lint-staged in `package.json`), so nothing blocks this.

## 2. [Major] Dead export: `browseCategoryTitle` has zero consumers

`src/lib/browse.ts:15` exports `browseCategoryTitle(slug)`; a full-tree reference scan (all `src/`, `worker/`, tests included) finds **no usage anywhere** — not in components, hooks, or tests. This appears to be a leftover from the pre-F12 browse surface; `BrowseView.tsx` no longer calls it. Dead code shipped in a committed module. Either delete it or restore a consumer. (The sibling `BROWSE_CATEGORIES` constant is still live, 6 files.)

## 3. [Nit] Two types exported but referenced only inside their own module

- `CollageItem` and `CollageOptions` (`src/lib/collage.ts:1,5`) are `export`ed but used only within `collage.ts` (signatures of `cacheKey`/`buildCollageUrl`). Nothing outside the file imports them.
- `SyncPlan` (`src/lib/sync.ts:3`) is `export`ed but consumed only inside `sync.ts` as `mergeLocalIntoCloud`'s return type.

These should be non-exported module-private types. Minor, but they advertise a public surface that doesn't exist.

## 4. [Moderate] New hook added without a test — untested-hook count grew 6 → 7

`src/hooks/useFollowedFeed.ts` (introduced by `feat: add follow artists with sidebar and home feed (F16)`, commit `9807426`) has no colocated test. The untested-hook set is now: `useAuth`, `useCloudPlaylists`, `useFollowedFeed`, `useLocalStorage`, `useRelatedVideos`, `useSearchHistory`, `useYoutubePlayer`. Untested components are unchanged from the critique: `AuthModal`, `BrowseView`, `CreatePlaylistDialog`, `PlayingIndicator`, `PlaylistsPanel`, `QueueList`, `SaveToPlaylistDialog`, `TransportControls`, `UpNextStrip`, `VideoGrid` (10 total). AGENTS.md prescribes colocated tests; the gap persists and grows with each new feature.

## 5. [Nit] `@mui/icons-material` imports split the same way as `@mui/material`

The barrel-vs-deep split from critique #6 extends to icons: 13 files import from the `@mui/icons-material` barrel (`ArtistPage`, `PlaylistDetail`, `NowPlayingDialog`, `TransportControls`, `QueueDrawer`, `Sidebar`, `TopBar`, `HomeView`, `NowPlayingBar`, `LikedSongsView`, `TrackList`, `SearchBar`, `QueueList`) while others use deep per-icon imports (`DiscoverPanel`, `HeartButton`, `ResultsGrid`, `ShareButton`, `VideoCard`, `UpNext`, `UpNextStrip`). Same inconsistency, second package. No import-order/import-style rule exists in `eslint.config.js` (confirmed: zero matches for `quotes`, `import/order`, `prettier` rules), so nothing enforces either convention.

## 6. Confirmed persisting from the prior critique (no change)

- Dead CSS in `src/index.css` re-verified by consumer scan: `.btn-round` (136-147), `.spin` (199-203), `.state__error` (195) — all zero consumers. Exactly the three flagged before; `.eq`, `.modal*`, `.auth-modal*`, `.playlists*`, `.playlist-card*` classes are all live.
- `src/lib/sampleData.ts` still camelCase (kebab-case violation).
- `Sidebar.tsx` and `TopBar.tsx` still mix barrel and deep MUI imports within a single file.
- No `.prettierrc`, no `prettier` key in `package.json`; AGENTS.md's "single quotes (Prettier defaults)" remains factually wrong — code consistently uses double quotes.
- `App.tsx` monolith unchanged (700+ lines).

---

## Positive checks (verified)

- `npx eslint .` passes with zero errors/warnings; `npx tsc -b` exits 0 (no unused locals caught by the compiler either).
- No `TODO`/`FIXME`/`HACK`/`console.`/`debugger`/`@ts-ignore`/`eslint-disable` anywhere in `src/` or `worker/src/`.
- Test files are fully colocated (every `.test.tsx`/`.test.ts` sits next to its unit) and descriptively named: `describe("ComponentName")` + behavioral `it("...")` strings, e.g. `NowPlayingBar.test.tsx:47-133`, `QueueDrawer.test.tsx:137-213`, `LikedSongsView.test.tsx:50-93`.
- Worker tests are colocated (`worker/src/channel.test.ts`, `index.test.ts`, `related.test.ts`, `suggest.test.ts`); worker code matches the app's strictness/naming.
- All `hooks` are `use`-prefixed; components PascalCase; no `any` in app code.

## Summary for orchestrator

Both previously reported `prettier --check` failures are still open at the exact same lines, and the gap is closing nothing fast — every new feature (F16) adds an untested hook. New this pass: `browseCategoryTitle` is a dead export with zero consumers; `CollageItem`/`CollageOptions`/`SyncPlan` are exported but module-private; the MUI-import inconsistency now spans `@mui/icons-material` too. The prior critique's remaining findings (dead CSS, `sampleData.ts`, AGENTS.md quote contract, App.tsx monolith) are all unaddressed. No new regressions in strictness: eslint, tsc, colocation, and naming all pass.
