# Thiradet Kawita — Civil Engineer Portfolio

Single-page portfolio with a real BIM model (SketchUp, precast building) as a full-screen 3D background. The camera moves to a saved SketchUp view for each section.

## Stack

- Vite + React 19
- Three.js (GLTFLoader + Meshopt)
- SCSS modules
- pnpm

## Getting started

```bash
pnpm install
pnpm dev
```

`pnpm build`, `pnpm lint` and `pnpm test` (Node's built-in test runner) are also available.

## Editing content

All visible text lives in `src/data/` (`profile.js`, `experience.js`, `projects.js`, `skills.js`, `lessons.js`, `socials.js`). Components read from these files; do not hardcode copy.

## Updating the 3D model

Source files live in `models-src/` (git-ignored, too large for the repo).

1. In SketchUp, export glTF (SimLab) to `models-src/building.glb`.
2. If tags changed, refresh the tag map with SketchUp:
   `SketchUp.exe -RubyStartup scripts/dump-tags.rb "models-src/3D Model.skp"` → writes `models-src/tags.json`.
3. Run `pnpm model`. It writes `public/models/building.glb` and stops with an error if the result is too heavy, the camera views are missing, or tag matching fails.

Saved SketchUp scenes (Exterior 1–4, Section A-A/B-B, Stair, …) become the camera views.
