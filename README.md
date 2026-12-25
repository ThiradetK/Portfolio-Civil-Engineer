# Thiradet Kawita — Civil Engineer Portfolio

Single-page portfolio with a six-storey concept building as a full-screen 3D stage. The building is generated from code when the page opens: structure, reinforcement, walls, rooms, sanitary ware, building services and the street in front of it. Scrolling moves the camera, the sun, the X-ray and the cut through one day on site.

The building is a concept made for this website. It is not a built project and not a checked or signed design.

## Stack

- Vite + React 19
- Three.js
- SCSS modules
- pnpm

## Getting started

```bash
pnpm install
pnpm dev
```

`pnpm build`, `pnpm lint` and `pnpm test` (Node's built-in test runner) are also available.

## Editing content

All visible text lives in `src/data/` (`profile.js`, `experience.js`, `projects.js`, `skills.js`, `lessons.js`, `socials.js`, `showcase.js`, `sheets.js`). Components read from these files; do not hardcode copy.

## The building

`src/building/` is plain JavaScript without three.js, so it runs in a web worker and in the tests. Lengths are metres.

| File | What is in it |
| --- | --- |
| `plan.js` | Grid, levels, member sizes, loads and reinforcement: change the design here |
| `structure.js`, `rebar.js` | Concrete and every bar in it |
| `envelope.js`, `interior.js`, `furnish.js` | Walls, glass, rooms, sanitary ware, furniture |
| `services.js`, `site.js`, `movers.js` | Pipes, ducts and cables; street and garden; people and vehicles |
| `tour.js` | The path and the notes of the walk inside |

`src/scene/` draws it: `createStage.js` (camera, light, X-ray, tour), `buildingMaterials.js` (shaders), `life.js` (whatever moves), `stops.js` (what each scroll position shows).

The tests check the design as well as the code: bending, shear, punching, buckling, pile loads, minimum steel and cover, stairs and toilets against the Thai ministerial regulations, pipe falls and clashes, and that the walk never runs into a wall. They are a sanity check, not a structural calculation.

`public/models/poster.webp` is the still picture shown when 3D is not available, and the link preview.
