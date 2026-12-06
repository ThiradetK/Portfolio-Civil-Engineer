# Portfolio redesign — design

Date: 2026-12-06 · Status: waiting for approval

## Why

The portfolio has two jobs:

1. **HR and project managers** see name, role, experience and the résumé button within seconds, without waiting for anything to load.
2. **A BIM / 3D skills showcase.** The 3D scene has to look like a real building.

What the owner dislikes today: the procedural Three.js building looks like stacked boxes, transitions jerk when scrolling fast, and phones are unstable.

## Goals

- First screen readable and usable before the 3D model loads.
- A realistic building: the owner's own SketchUp precast model (`models-src/3D Model.skp`), already compressed to `public/models/building.glb` (4.25 MB, ~64 draw calls) by `pnpm model`.
- Smooth on fast scroll and stable on mid-range phones.
- A new UX/UI built with the ui-ux-pro-max design system.

## Non-goals

- Build-up-by-construction-stage animation (option ก). It is possible later because the model keeps its tag groups.
- CMS, backend, contact form, or a Thai/English language switch (my call: the content stays English as today).

## Anti-goals (a failure even if it "works")

- Text that is hard to read because the model shows through behind it.
- Content that waits for the model to load.
- A scene that redraws every frame while nothing moves (battery drain).
- Camera motion tied frame-by-frame to the scroll position (the cause of today's jank).

## Approaches considered

- **A. Full-screen fixed 3D background, content over it** — **chosen by the owner.**
- B. Split layout: content on the left, sticky 3D panel on the right. Rejected by the owner.
- C. A plain CV page plus a separate showcase page. Rejected: HR rarely opens a second page.

## Layout (option A)

```
DESKTOP ≥1024px                                     MOBILE 375px
┌───────────────────────────────────────────────┐   ┌───────────────────┐
│ TK. Thiradet Kawita   Profile Experience …  [Résumé]│ TK.          ☰    │
│ ┌──────────────────┐                          │   │ [model, dimmed]   │
│ │ PROJECT ENGINEER │      (building, framed   │   │ ┌───────────────┐ │
│ │ Thiradet Kawita  │       to the right of    │   │ │ name / role   │ │
│ │ 7 yrs · precast, │       the content card)  │   │ │ 7 yrs …       │ │
│ │ petrochemical    │                          │   │ │ [Résumé]      │ │
│ │ [↓ Résumé][Mail] │      [view][cutaway]     │   │ └───────────────┘ │
│ └──────────────────┘                          │   │ cards stack below │
└───────────────────────────────────────────────┘   └───────────────────┘
```

- The canvas is fixed behind the page. Content sits in a left column (max ~560 px) of **solid light cards** (card colour at ~92% opacity with a light backdrop blur on desktop only), so text always passes 4.5:1 whatever the model shows behind it.
- Desktop: the camera framing is shifted with `camera.setViewOffset` so the building sits in the free right-hand area.
- Mobile: cards are full width. The model shows in the gaps between cards and behind a dimming overlay. Its interactive controls appear only in the BIM Showcase section.

## Sections and camera stops

Each section maps to a camera view saved in the SketchUp model. The views travel in `building.glb` as `scene.userData.views`.

| Section | Content | Camera view | Cutaway |
|---|---|---|---|
| Hero | name, role, years (2019–now), 3 key facts, Résumé (primary, orange), Email | Exterior 1 | off |
| Experience | timeline: 5 roles, one line each plus expandable details | Exterior 2 | off |
| Projects | 4 case studies: problem → approach → outcome | Section A-A | on (frame + slab) |
| Expertise | skill groups and strengths | Section B-B | on |
| BIM Showcase (new) | what the model shows (precast system, tags, workflow), with controls: views, cutaway, layer toggles; free orbit only here | user-controlled | user-controlled |
| Lessons | kept, compacted to one row of 7 steps | Stair | off |
| Contact | email, phone, LinkedIn, résumé | Exterior 3 | off |

- The model caption currently reads "BIM model · precast building (SketchUp)". **Open:** whether the owner built this model or it came from a real project. The answer changes the caption and the showcase copy.

## Motion and rendering

- An IntersectionObserver picks the **active section**. On change, the camera eases to that section's view over about 1.2 s (`easeInOutCubic`). The tween is not tied to the scroll position, so fast scrolling only retargets it. An interrupted tween starts again from the current pose. No jump, no jank.
- **Render on demand.** A frame is drawn only while a tween, a cutaway fade, a drag, a resize or the load fade-in is running. At rest it draws 0 frames.
- **Cutaway.** The `envelope`, `facade`, `roof` and `site` groups fade their opacity over about 400 ms, then are hidden.
- **Loading.**
  - The page text renders immediately.
  - A pre-rendered poster image (`public/models/poster.webp`, made from the Exterior 1 view) shows first.
  - The model loads in the background after first paint and cross-fades in.
  - If WebGL fails, the poster stays.
- **Mobile.**
  - pixel ratio ≤ 1.5
  - no shadows
  - no antialias below 700 px
  - a single renderer for the whole page
  - touch drag only inside the Showcase section; elsewhere touch scrolls the page
- **`prefers-reduced-motion`:** camera moves jump instead of easing, the reveal animations are off, and the poster is used instead of continuous motion.

## Visual system (from ui-ux-pro-max)

- **Style:** minimalism / Swiss: grid-based, spacious, high contrast.
- **Colours:** industrial grey with a safety-orange accent.

  | Role | Value |
  |---|---|
  | background | `#F8FAFC` |
  | foreground | `#334155` |
  | primary | `#64748B` |
  | accent / CTA | `#EA580C` with black label text |
  | border | `#E2E8F0` |
  | muted text | `#475569` |

  These go in as CSS custom properties; components get no raw hex values.
- **Type:** Archivo for headings, Space Grotesk for body, replacing Inter and JetBrains Mono. Body text 16 px, line-height 1.5.
- **Icons:** inline SVG, no emoji.
- **Rules:**
  - visible focus rings
  - hit targets of at least 44 px
  - hover transitions of 150–250 ms
  - checked at 375, 768, 1024 and 1440 px

## Code changes

- **Delete dead code:**
  - `src/sections/*`
  - `src/store`
  - `SiteNav`, `SectionLabel`, `BuildingScene`
  - `hooks/useGSAP`, `utils/splitText`
  - the unused `src/assets`
  - the `gsap` and `zustand` dependencies
- **Replace** the procedural `ConstructionScene.jsx` with a `BuildingViewer` that:
  - loads the glb through GLTFLoader with MeshoptDecoder
  - holds the camera views
  - runs the tweens, the cutaway and the render-on-demand loop
- **Split `App.jsx`** into one component per section. The `src/data/*` files stay the content source.
- **Remove the 2-second scroll lock** and the old progress logic in `App.jsx`.
- **`index.html`:** favicon link, Open Graph meta, new fonts.
- **`public/Resume.pdf`:** currently 19 MB. Compress it to about 1 MB if a local tool (Ghostscript) is available; otherwise ask the owner for a smaller export.

## What is left to the builder

- Exact copy edits within the existing data files.
- Per-view framing offsets and fine easing values, tuned by eye in the browser.
- Choice of poster render method (a one-off script or a manual capture).

## Verification

- `pnpm build` and `pnpm lint` are clean.
- In the browser at 375 / 768 / 1440 px:
  - the hero is readable before the model loads
  - fast scroll from top to bottom shows no stutter
  - while idle, no frames are drawn (checked with `renderer.info` or a frame counter)
  - cutaway and view buttons work
  - keyboard navigation works
  - reduced-motion mode behaves as described
- All work stays local until the owner reviews it. Pushing happens only at the end.
