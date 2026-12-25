// Turns the SketchUp/SimLab glTF export into a web-ready model.
// Usage: pnpm model [input.glb] [output.glb]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, flatten, join, meshopt, prune, simplify, textureCompress, weld } from "@gltf-transform/functions";
import sharp from "sharp";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import fs from "node:fs";
import path from "node:path";

const input = process.argv[2] ?? "models-src/building.glb";
const output = process.argv[3] ?? "public/models/building.glb";

// SketchUp scene names exported as empty nodes; kept as camera stops.
const VIEW_NAMES = ["Model", "Front", "Right", "Back", "Left", "Exterior 1", "Exterior 2", "Exterior 3", "Exterior 4", "Section A-A", "Section B-B", "Stair"];
// SketchUp tags (from scripts/dump-tags.rb) -> page groups used by the cutaway. Unlisted tags go to "other".
const TAG_GROUPS = {
  frame: ["01 Column", "02 Beam"],
  slab: ["07 TT slab", "08 Floor finishing", "09 Topping concrete", "พื้น"],
  envelope: ["04 VP", "05 HP", "07 SP", "17 Precast panel cover"],
  facade: ["19 Windows & Doors", "26 Facade glass", "09 Louver", "25 Tempered glass handrail"],
  roof: ["23 Steel structure & roof", "27 Gutter & Cladding", "14 Flashing"],
  stair: ["21 Stair core", "22 Handrail steel", "ลูกนอน คอนกรีต", "ชานพัก คอนกรีต 100 มม.", "แม่บันได คอนกรีต ", "บันได คอนกรีต 01"],
  services: ["20 M&E works", "03 Light"],
  site: ["00 Ground", "15 Landscape", "13 Decoration"],
};
const DROP_TAGS = /AutoCAD plan|ShaderlightExporterHelper|QTag/;
// 2D plan symbols and plan-view scene markers that must not float in the 3D scene.
const DROP = /TBP_|FLOOR PLAN|\b2D\b|floor plan|Active View/i;
// Modelled hole-by-hole (~300k triangles); swapped for a see-through panel.
const METAL_MESH = /Expanded Metal Mesh/i;
const tagsFile = path.join(path.dirname(input), "tags.json");
if (!fs.existsSync(tagsFile)) throw new Error(`${tagsFile} missing: run scripts/dump-tags.rb in SketchUp first`);
const skpItems = JSON.parse(fs.readFileSync(tagsFile, "utf8"));
const groupOfTag = (tag) => Object.keys(TAG_GROUPS).find((g) => TAG_GROUPS[g].includes(tag)) ?? "other";

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();
const scene = root.getDefaultScene() ?? root.listScenes()[0];

// 1. Record camera stops before the empty nodes are pruned.
const views = {};
for (const node of root.listNodes()) {
  if (VIEW_NAMES.includes(node.getName()) && !node.getMesh()) {
    views[node.getName()] = { position: node.getWorldTranslation(), quaternion: node.getWorldRotation() };
  }
}

// 2. Drop plan symbols.
let dropped = 0;
for (const node of root.listNodes()) {
  if (!node.isDisposed?.() && DROP.test(node.getName())) {
    node.traverse((child) => child.dispose());
    dropped++;
  }
}

// Every SketchUp element kept in the model: { name, category, tag, min, max, host? }. Vertices carry the
// index into this list (_ELEMENT), so the page can move, wipe and identify single elements after merging.
const elements = [];
const round = (v) => +v.toFixed(3);

// 3. Match each top-level glTF node to its SketchUp entity, by name first, then by nearest centre.
// glTF is Y-up metres; SketchUp is Z-up, so SketchUp (x, y, z) -> glTF (x, z, -y).
const worldBox = (top) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  top.traverse((n) => {
    const mesh = n.getMesh();
    if (!mesh) return;
    const m = n.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute("POSITION"), lo = pos.getMin([]), hi = pos.getMax([]);
      for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) {
        const w = [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]);
        w.forEach((v, i) => { min[i] = Math.min(min[i], v); max[i] = Math.max(max[i], v); });
      }
    }
  });
  return min[0] === Infinity ? null : { min: min.map(round), max: max.map(round) };
};
const worldCenter = (top) => {
  const box = worldBox(top);
  return box && box.min.map((v, i) => (v + box.max[i]) / 2);
};
const skpCenter = (item) => [item.center_m[0], item.center_m[2], -item.center_m[1]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const modelRoot = scene.listChildren()[0];
const unmatched = new Set(skpItems);
const tops = modelRoot.listChildren().filter((n) => !n.isDisposed?.() && worldCenter(n));
const tagOf = new Map();
const errors = [];
for (const top of tops) {
  const name = top.getName().replace(/_\d+$/, "");
  const c = worldCenter(top);
  const candidates = [...unmatched].filter((i) => (name ? i.name === name : !i.name));
  const best = candidates.sort((a, b) => dist(skpCenter(a), c) - dist(skpCenter(b), c))[0];
  if (!best) continue;
  unmatched.delete(best);
  tagOf.set(top, best.tag);
  errors.push(dist(skpCenter(best), c));
}
const maxError = Math.max(...errors);
const medianError = [...errors].sort((a, b) => a - b)[errors.length >> 1];
// Billboard plants can sit ~0.7 m off; a large median means the axis conversion or export changed.
if (medianError > 0.05) throw new Error(`Tag matching median error ${medianError.toFixed(2)} m; check axis conversion`);
for (const top of tops) {
  const tag = tagOf.get(top) ?? "Layer0";
  if (DROP_TAGS.test(tag)) { top.traverse((n) => n.dispose()); dropped++; continue; }
  const category = groupOfTag(tag);
  const element = elements.length;
  elements.push({ name: tagOf.get(top)?.length ? top.getName().replace(/[_#]\d+$/, "").replace(/#\d+$/, "").trim() : "", category, tag, ...worldBox(top) });
  top.traverse((n) => {
    if (!n.getMesh()) return;
    n.setExtras({ category, element, metalMesh: METAL_MESH.test(n.getName()) || METAL_MESH.test(top.getName()) });
  });
}
// Windows, louvres and cover strips travel with the wall panel they sit in, so the page can peel a
// panel off with everything on it.
const walls = elements.map((e, id) => ({ ...e, id })).filter((e) => e.tag === "04 VP");
const gap = (a, b) => Math.hypot(...[0, 1, 2].map((i) => Math.max(a.min[i] - b.max[i], b.min[i] - a.max[i], 0)));
const mid = (e) => e.min.map((v, i) => (v + e.max[i]) / 2);
for (const el of elements) {
  if (el.category !== "facade" && el.tag !== "17 Precast panel cover") continue;
  const near = walls.filter((w) => gap(w, el) < 0.3).sort((a, b) => dist(mid(a), mid(el)) - dist(mid(b), mid(el)))[0];
  if (near) el.host = near.id;
}
// Metal-mesh flags must also catch nested nodes whose own name is the panel's.
for (const node of root.listNodes()) {
  if (!METAL_MESH.test(node.getName())) continue;
  node.traverse((n) => n.getMesh() && n.setExtras({ ...n.getExtras(), metalMesh: true }));
}

// 4. Materials: SimLab writes every material as alpha-mask + metallic 0.5, which looks like painted metal.
const specGloss = root.listExtensionsUsed().find((e) => e.extensionName === "KHR_materials_pbrSpecularGlossiness");
specGloss?.dispose();
for (const mat of root.listMaterials()) {
  const name = mat.getName();
  const metal = /alumin|metal|steel|silver/i.test(name);
  mat.setMetallicFactor(metal ? 0.6 : 0).setRoughnessFactor(metal ? 0.45 : /glass|water/i.test(name) ? 0.1 : 0.85);
  if (mat.getAlphaMode() === "MASK") {
    const tex = mat.getBaseColorTexture();
    const cutout = tex?.getMimeType() === "image/png"; // foliage cards need alpha test
    if (!cutout) mat.setAlphaMode("OPAQUE");
  }
}

// 5. Bake transforms, then group meshes by category so the page can hide groups (cutaway).
await doc.transform(flatten());
const buffer = root.listBuffers()[0];
const meshMaterial = doc.createMaterial("Expanded metal").setBaseColorFactor([0.32, 0.34, 0.35, 0.6])
  .setMetallicFactor(0.6).setRoughnessFactor(0.5).setAlphaMode("BLEND").setDoubleSided(true);
let metalPanels = 0;
for (const node of scene.listChildren()) {
  if (!node.getMesh() || !node.getExtras().metalMesh) continue;
  // World-space box of the panel; flatten() already baked its transform into this node.
  const m = node.getWorldMatrix(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const prim of node.getMesh().listPrimitives()) {
    const pos = prim.getAttribute("POSITION"), v = [];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      [0, 1, 2].forEach((k) => {
        const w = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k];
        lo[k] = Math.min(lo[k], w); hi[k] = Math.max(hi[k], w);
      });
    }
  }
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi;
  const corners = [[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  const faces = [0,2,1, 0,3,2, 4,5,6, 4,6,7, 0,1,5, 0,5,4, 3,7,6, 3,6,2, 0,4,7, 0,7,3, 1,2,6, 1,6,5];
  const prim = doc.createPrimitive().setMaterial(meshMaterial)
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(new Float32Array(corners.flat())).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint16Array(faces)).setBuffer(buffer));
  node.setMesh(doc.createMesh("Expanded metal panel").addPrimitive(prim)).setMatrix([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  metalPanels++;
}
// Stamp the element index on every vertex. Instances share a mesh, so each node gets its own copy first.
for (const node of scene.listChildren()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const own = mesh.clone();
  for (const prim of mesh.listPrimitives()) {
    const count = prim.getAttribute("POSITION").getCount();
    const ids = doc.createAccessor().setType("SCALAR").setArray(new Float32Array(count).fill(node.getExtras().element ?? 0)).setBuffer(buffer);
    own.removePrimitive(prim).addPrimitive(prim.clone().setAttribute("_ELEMENT", ids));
  }
  node.setMesh(own);
}
const groups = {};
for (const node of scene.listChildren()) {
  if (!node.getMesh()) continue;
  const cat = node.getExtras().category ?? "other";
  groups[cat] ??= doc.createNode(cat).setExtras({ category: cat });
  scene.removeChild(node);
  groups[cat].addChild(node);
}
Object.values(groups).forEach((g) => scene.addChild(g));
scene.setExtras({ views, elements });

// Bought-in components (air conditioners, blinds) carry most of the triangles and are seen from far
// away: "Prune" also drops loose specks such as fins and screws, which plain simplification can't merge.
const HEAVY = 8000;
const simplifyHeavy = () => {
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const index = prim.getIndices(), position = prim.getAttribute("POSITION");
    if (!index || index.getCount() / 3 <= HEAVY) continue;
    const xyz = new Float32Array(position.getCount() * 3);
    for (let i = 0, v = []; i < position.getCount(); i++) xyz.set(position.getElement(i, v), i * 3);
    let slim = new Uint32Array(index.getArray());
    for (const error of [0.01, 0.03, 0.06]) {
      if (slim.length / 3 > HEAVY * 2) [slim] = MeshoptSimplifier.simplify(slim, xyz, 3, HEAVY * 3, error, ["Prune"]);
    }
    if (slim.length) prim.setIndices(index.clone().setArray(slim));
    else {
      console.log("Dropped as specks:", prim.getMaterial()?.getName(), index.getCount() / 3, "triangles");
      mesh.removePrimitive(prim);
    }
  }
};

// 6. Merge meshes that share a material inside each group, simplify lightly, compress.
await doc.transform(
  dedup(),
  join({ keepNamed: false }),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.75, error: 0.0005, lockBorder: true }),
  simplifyHeavy,
  prune({ keepExtras: true }),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [1024, 1024] }),
  meshopt({ encoder: MeshoptEncoder, level: "high" }),
);

fs.mkdirSync(path.dirname(output), { recursive: true });
await io.write(output, doc);

// Report so a bad export is caught here, not on a phone.
const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
const tris = prims.reduce((sum, p) => sum + (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3, 0);
const sizeMB = fs.statSync(output).size / 1e6;
const perGroup = Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, g.listChildren().length]));
console.log({ output, sizeMB: +sizeMB.toFixed(2), drawCalls: prims.length, triangles: Math.round(tris), droppedPlanNodes: dropped, metalPanels, tagMatchMaxErrorM: +maxError.toFixed(3), skpUnmatched: unmatched.size, elements: elements.length, views: Object.keys(views), meshesPerGroup: perGroup });
if (Object.keys(views).length === 0) throw new Error("No SketchUp scene views found: camera stops would be missing");
if (sizeMB > 8) throw new Error(`Model is ${sizeMB.toFixed(1)} MB; too heavy for mobile`);
