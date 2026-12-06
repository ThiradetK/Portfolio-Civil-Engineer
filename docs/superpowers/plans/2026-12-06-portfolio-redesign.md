# Portfolio Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the procedural 3D scene and monolithic page with a full-screen SketchUp building background, a camera that eases to a saved view per section, and a new ui-ux-pro-max visual system.

**Architecture:**
- One fixed `<BuildingViewer>` canvas sits behind the page and is driven through an imperative ref API.
- Pure scene logic lives in `src/scene/*.js` and is tested with `node --test`: the camera tween, the section→view map and the active-section pick.
- Each page section is its own component. `App` watches which section is active and tells the viewer which view to show.

**Tech Stack:** React 19, Vite 8, three 0.186 (GLTFLoader + MeshoptDecoder from `three/examples/jsm`), SCSS modules, pnpm, Node 24 built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-06-portfolio-redesign-design.md`

## Global Constraints

- **Package manager and dependencies**
  - Use pnpm only. Do not recreate `package-lock.json`.
  - No new runtime dependencies. `gsap` and `zustand` are removed.
  - Tests use `node:test` / `node:assert`; there is no test framework dependency.
- **Model**
  - Load `public/models/building.glb`.
  - Camera views come from `gltf.scene.userData.views[name] = { position:[x,y,z], quaternion:[x,y,z,w] }`.
  - Cutaway groups are the scene's top-level children named `site`, `frame`, `slab`, `envelope`, `stair`, `services`, `facade`, `other` and `roof`.
- **Colours** (CSS custom properties only, no raw hex in components):

  | Property | Value |
  |---|---|
  | `--color-background` | `#F8FAFC` |
  | `--color-foreground` | `#334155` |
  | `--color-primary` | `#64748B` |
  | `--color-accent` | `#EA580C` |
  | `--color-on-accent` | `#000000` |
  | `--color-border` | `#E2E8F0` |
  | `--color-muted-foreground` | `#475569` |
  | `--color-card` | `#FFFFFF` |

- **Type:** Archivo for headings and Space Grotesk for body (Google Fonts, `display=swap`). Body text 16px, line-height 1.5.
- **Accessibility**
  - Text on cards meets 4.5:1 contrast; cards use card colour at ~92% opacity.
  - Focus rings stay visible.
  - Hit targets are at least 44px.
  - Hover transitions run 150–250ms.
  - Icons are inline SVG, never emoji.
- **Motion and rendering**
  - Camera tweens take 1200ms with `easeInOutCubic`.
  - Cutaway fades take 400ms.
  - Render on demand only: 0 frames when idle.
  - Under `prefers-reduced-motion`, jump instead of ease.
- **Mobile:** pixel ratio ≤ 1.5, no shadows, no antialias below 700px wide, one renderer for the whole page.
- **Content:** English. Copy comes from `src/data/*`, with no hardcoded profile facts in components.
- **Git:** commit locally after each task. **Never push.** The owner pushes after review.

## Review Focus

1. **Fast scroll through several sections:** the camera retargets to the last active section from its current pose. Tweens do not queue up. *(Task 3 test `retarget starts from current pose`)*
2. **Deep link on load** (`/#projects`): the camera starts at the Projects view instantly, with no tween from the hero. *(Task 6 browser check)*
3. **Model fails to load or WebGL is unavailable:** the poster stays, page content still works, and nothing is thrown to the console uncaught. *(Task 4 check with the glb URL renamed)*
4. **Window resize or phone rotation mid-tween:** framing and aspect update, and the tween continues. *(Task 4 browser check)*
5. **Hidden tab or a scrolled-past state with nothing moving:** zero frames drawn. *(Task 4 frame-counter check)*

---

### Task 1: Remove dead code and unused dependencies

**Files:**
- Delete:
  - `src/sections/` (all 7 folders)
  - `src/store/`
  - `src/components/SiteNav.jsx` and `SiteNav.module.scss`
  - `src/components/SectionLabel.jsx` and `SectionLabel.module.scss`
  - `src/components/BuildingScene.jsx`
  - `src/hooks/`
  - `src/utils/`
  - `src/assets/` (`hero.png`, `react.svg`, `vite.svg`)
  - `src/data/index.js`
- Modify:
  - `package.json`: remove `gsap` and `zustand`
  - `README.md`: stack list (Vite, React, Three.js, SCSS modules, pnpm), remove GSAP/Zustand/`animations/` and "dark" wording, add the `pnpm model` pipeline steps

- [ ] **Step 1:** Run `pnpm remove gsap zustand` and delete the files listed above.
- [ ] **Step 2:** Run `pnpm build && pnpm lint`. Expected: build succeeds and lint reports 0 errors. `grep -r "gsap\|zustand\|usePortfolioStore" src` returns nothing.
- [ ] **Step 3:** Commit: `chore: remove unused sections, store, gsap and zustand`

### Task 2: Design tokens, fonts, document head

**Files:**
- Create: `src/styles/_tokens.scss` (colour, type, spacing (4/8/12/16/24/32/48/64/96px), radius, shadow and z-index custom properties under `:root`)
- Modify: `src/styles/global.scss`
  - `@use "tokens"`
  - base element styles: body font, headings, focus ring `outline: 2px solid var(--color-accent); outline-offset: 3px`, `.sr-only`
  - remove styles for markup Task 6 deletes
- Modify: `index.html`
  - fonts swapped to Archivo + Space Grotesk
  - `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`
  - Open Graph `og:title`, `og:description` and `og:type=website`
  - `theme-color` `#F8FAFC`

- [ ] **Step 1:** Write the token file and base styles. Change nothing in the components yet.
- [ ] **Step 2:** Run `pnpm build`. Expected: success. Open `pnpm dev` and confirm the new fonts load (Network tab shows Archivo and Space Grotesk, no Inter).
- [ ] **Step 3:** Commit: `feat: add design tokens and new type system`

### Task 3: Pure scene logic with tests

**Files:**
- Create:
  - `src/scene/easing.js`
  - `src/scene/cameraTween.js`
  - `src/scene/sectionViews.js`
  - `src/scene/activeSection.js`
- Test:
  - `tests/cameraTween.test.js`
  - `tests/sectionViews.test.js`
  - `tests/activeSection.test.js`
- Modify: `package.json` → `"test": "node --test tests/"`

**Interfaces (produced):**
- `easeInOutCubic(t: number): number` — clamps `t` to [0,1].
- `createTween(from: Pose, to: Pose, durationMs: number, startMs: number): Tween`, where
  - `Pose = { position: THREE.Vector3, quaternion: THREE.Quaternion }`
  - `Tween = { sample(nowMs): { pose: Pose, done: boolean } }`
  - position is lerped and quaternion slerped by `easeInOutCubic(progress)`. A `durationMs` of 0 returns `to` with `done: true`.
- `SECTION_VIEWS: Record<string, { view: string, cutaway: boolean }>`:

  | Section | View | Cutaway |
  |---|---|---|
  | `top` | Exterior 1 | false |
  | `career` | Exterior 2 | false |
  | `projects` | Section A-A | true |
  | `expertise` | Section B-B | true |
  | `showcase` | Model | false |
  | `lessons` | Stair | false |
  | `contact` | Exterior 3 | false |

- `viewForSection(id: string): { view, cutaway }` — falls back to `SECTION_VIEWS.top` for unknown ids.
- `pickActiveSection(rects: Array<{ id: string, top: number, bottom: number }>, viewportHeight: number): string | null` — returns the section that contains the viewport's vertical midpoint. If none contains it, returns the one whose edge is nearest the midpoint. Returns `null` for an empty list.

- [ ] **Step 1: Write the failing tests**
  - `easeInOutCubic`: `(0) === 0`, `(1) === 1`, `(0.5) === 0.5`, `(2) === 1`, `(-1) === 0`.
  - `createTween` sample at start equals `from`. At start+duration it equals `to` and `done === true`. At the midpoint the position is halfway (within 1e-6) between `from` and `to`.
  - `retarget starts from current pose`: sample tween A at 40%, build tween B from that sampled pose to a new target. B's sample at its own start equals A's sampled pose.
  - `zero duration`: `createTween(a, b, 0, 100).sample(100)` gives `{ pose: b, done: true }`.
  - `viewForSection('projects')` deep-equals `{ view: 'Section A-A', cutaway: true }`, and `viewForSection('nope')` equals `SECTION_VIEWS.top`.
  - `pickActiveSection`:
    - rects `[{id:'a',top:-500,bottom:100},{id:'b',top:100,bottom:900}]` with viewport 800 returns `'b'`
    - the same rects shifted so the midpoint falls inside `a` return `'a'`
    - an empty list returns `null`
- [ ] **Step 2:** Run `pnpm test`. Expected: FAIL (modules not found).
- [ ] **Step 3:** Implement the four modules with the signatures above.
- [ ] **Step 4:** Run `pnpm test`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat: add tested camera tween and section view logic`

### Task 4: BuildingViewer (replaces ConstructionScene)

**Files:**
- Create:
  - `src/components/BuildingViewer.jsx`
  - `src/components/BuildingViewer.module.scss`
  - `public/models/poster.webp`
- Delete: `src/components/ConstructionScene.jsx`

**Interfaces:**
- Consumes: `createTween` and `easeInOutCubic` (Task 3).
- Produces: `<BuildingViewer ref={viewerRef} />`, forwarding a ref with this handle:
  - `goToView(name: string, opts?: { instant?: boolean }): void` — tweens from the current camera pose. `instant`, or reduced motion, jumps with a single render. An unknown name is ignored with `console.warn` in dev.
  - `setCutaway(on: boolean): void` — fades the `envelope`, `facade`, `roof` and `site` groups over 400ms, sets `visible=false` at 0, and restores them on `false`.
  - `setLayerVisible(group: string, on: boolean): void` — same fade, for one group.
  - `setInteractive(on: boolean): void` — when true, pointer drag orbits around the current view's look target and arrow keys rotate. When false, pointer events pass through to the page (`pointer-events: none` on the canvas wrapper).
  - `onReady` prop `(views: string[]) => void` — called after the model loads.

**Behaviour to implement:**

- **Renderer and loading**
  - One `WebGLRenderer` for the component lifetime.
  - Renderer settings: `alpha:false`, `outputColorSpace=SRGB`, `ACESFilmic` tone mapping, hemisphere light plus directional light.
  - The poster is an `<img>` behind the canvas. The canvas fades in over 600ms once the first frame with the model has rendered.
  - Load the model with `requestIdleCallback`, falling back to `setTimeout(…, 200)`, after mount.
  - On load error or WebGL context failure: keep the poster, remove the canvas, `console.error` once.
- **Render on demand**
  - `invalidate()` schedules one rAF.
  - The loop keeps requesting frames only while a tween, a fade or a drag-inertia is active.
  - The loop is stopped on `document.hidden`.
- **Viewport and framing**
  - Widths ≥ 1024px: `camera.setViewOffset(w, h, -w*0.18, 0, w, h)` shifts the building right of the content column.
  - Below 1024px: no offset.
  - `ResizeObserver` updates size, aspect and offset, then calls `invalidate()`.
- **Mobile:** follows the Global Constraints values.
- **Poster:** after the viewer works, capture Exterior 1 at 1600×1000 and save it as `public/models/poster.webp` (quality ~80, under 150 KB). The capture method is the builder's call; remove any capture-only code afterwards.

- [ ] **Step 1:** Implement the component and temporarily mount it in `App.jsx` in place of `ConstructionScene`. Call `goToView('Exterior 1', { instant: true })` once it is ready.
- [ ] **Step 2: Browser checks** (`pnpm dev`, 1440×900):
  - the building renders at Exterior 1, offset to the right
  - in the console, `viewerRef.current.goToView('Section A-A')` eases there in about 1.2s
  - a frame counter (wrap `renderer.render` in dev) stops increasing within 1s after the tween ends
  - switching tabs draws 0 frames
  - resizing to 375 wide mid-tween keeps framing correct
- [ ] **Step 3: Failure check:** temporarily point the loader at a missing URL. The poster stays, the page scrolls normally, and one console error appears. Revert.
- [ ] **Step 4:** Run `pnpm build && pnpm lint && pnpm test`. Expected: clean.
- [ ] **Step 5:** Commit: `feat: render SketchUp model with on-demand BuildingViewer`

### Task 5: Header and section components

**Files:**
- Create, each with its own `*.module.scss`:

  | File | Contents |
  |---|---|
  | `src/sections/SiteHeader.jsx` | brand; nav to `#career`, `#projects`, `#expertise`, `#showcase`, `#contact`; Résumé button; ☰ menu below 768px using `<button aria-expanded>` and an SVG icon |
  | `src/sections/Hero.jsx` (`id="top"`) | role eyebrow, name, title, a computed years line `${currentYear - 2019}+ years`, 3 key facts from `profile.bio.strengths`, primary Résumé (accent) and secondary Email buttons |
  | `src/sections/Experience.jsx` (`id="career"`) | from `experience.items`: one row each (period, role, company, one-line description) with `<details>` for responsibilities, achievements and tools |
  | `src/sections/Projects.jsx` (`id="projects"`) | from `projects.items`: problem → approach (`solution`) → outcome (`result`) and tags; `<details>` for the rest |
  | `src/sections/Expertise.jsx` (`id="expertise"`) | from `skills.categories` and `profile.bio.strengths` |
  | `src/sections/Lessons.jsx` (`id="lessons"`) | one row of 7 steps from `lessons.nodes`, wrapping on mobile |
  | `src/sections/Contact.jsx` (`id="contact"`) | from `socials` and `profile` |

- Modify: `src/data/lessons.js` — remove the unused `connections` array.
- Modify: `src/data/projects.js` — remove the always-null `links` and `image` fields.

**Shared style rules:**
- Each section's content sits in a card, left column, max-width 560px from 1024px up, full width below.
- Cards use `background: color-mix(in srgb, var(--color-card) 92%, transparent)`. `backdrop-filter: blur(8px)` applies from 1024px up only.
- Section `min-height: 100svh` so each camera view has room. Exception: Experience and Projects grow with their content.

- [ ] **Step 1:** Build the components, with no camera wiring yet.
- [ ] **Step 2:** Browser check at 375, 768 and 1440 px:
  - no horizontal scroll
  - all text sits on cards
  - contrast spot-check of body text on a card over the darkest model area passes 4.5:1 (DevTools contrast picker)
  - the ☰ menu opens and closes with keyboard and mouse
- [ ] **Step 3:** Commit: `feat: rebuild page sections on the new design system`

### Task 6: Wire sections to the camera; replace App

**Files:**
- Modify: `src/App.jsx` — rewrite it to render `<BuildingViewer>` followed by the header and section components. Delete the old progress, transition-timer and custom anchor-scroll logic. Native `scroll-behavior: smooth` is in CSS and turns off under reduced motion.

**Interfaces:**
- Consumes: `pickActiveSection` and `viewForSection` (Task 3); the viewer handle (Task 4).

**Behaviour:**
- **Active-section tracking**
  - On `scroll` (passive) and `resize`, at most once per rAF, read the `getBoundingClientRect()` of every `section[id]`.
  - Feed the rects to `pickActiveSection`.
  - When the id changes, call `goToView(view)` then `setCutaway(cutaway)`.
- **On model ready:** compute the active section from the current scroll position (this covers deep links) and call `goToView(view, { instant: true })`.
- **Interactivity:** `setInteractive(id === 'showcase')`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Browser checks:
  - scrolling top to bottom slowly moves the camera to each view
  - a fast flick from top to Contact eases straight to Exterior 3 without passing through intermediate views
  - loading `/#projects` starts at Section A-A with the cutaway on and no tween
  - with OS reduced motion on, camera changes jump
- [ ] **Step 3:** Run `pnpm build && pnpm lint && pnpm test`. Expected: clean.
- [ ] **Step 4:** Commit: `feat: drive camera views from the active section`

### Task 7: BIM Showcase section

**Files:**
- Create: `src/sections/Showcase.jsx` (`id="showcase"`) and `Showcase.module.scss`
- Create: `src/data/showcase.js`
  - `caption: "BIM model · precast building (SketchUp)"` — neutral until the owner confirms authorship
  - a short description of the precast system: TT slabs, corbel columns, L-beams, VP/HP panels
  - `views`: list of view names to offer — Exterior 1–4, Section A-A, Section B-B, Stair
  - `layers`: `frame`, `slab`, `envelope`, `facade`, `roof`, `stair`, `services`, `site`, each with an English label

**Behaviour:**
- **View buttons:** `goToView`. They form a `role="radiogroup"` of buttons; arrow keys move selection.
- **Cutaway:** a toggle `<button aria-pressed>`.
- **Layers:** checkboxes call `setLayerVisible`.
- **Leaving the section:** cutaway and layer state reset to that section's defaults.
- **Interaction hint:** a short line, `Drag to orbit · arrow keys rotate`, and an `aria-describedby` on the viewer region.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Browser check:
  - each view button moves the camera
  - toggling `roof` hides only the roof
  - cutaway shows the frame
  - drag orbits only inside Showcase; elsewhere the page scrolls on touch (test at 375px)
  - Tab reaches every control with a visible focus ring
- [ ] **Step 3:** Commit: `feat: add interactive BIM showcase`

### Task 8: Final pass and handoff

**Files:**
- Modify: whatever the checks below expose
- `public/Resume.pdf`: currently 19 MB, and there is no PDF compressor on this machine (no Ghostscript or PyMuPDF). Do not replace it. Record it in the handoff as an owner action: re-export it under about 1 MB.

- [ ] **Step 1:** Work through the `ui-ux-pro-max` Pre-Delivery Checklist:
  - no emoji icons
  - pointer cursor on clickables
  - hover 150–300ms
  - contrast 4.5:1
  - visible focus
  - reduced motion
  - 375 / 768 / 1024 / 1440 px
- [ ] **Step 2:** Run `pnpm build && pnpm lint && pnpm test`. Expected: clean. Record the bundle sizes from the build output.
- [ ] **Step 3:** Commit: `chore: final redesign polish`
- [ ] **Step 4:** Stop. Do not push. Report to the owner what changed, what was checked, and the open items: Resume.pdf size, model authorship caption.
