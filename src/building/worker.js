// Builds the model off the page's own thread, then hands the finished arrays over without copying them.
import { moveFor } from "../scene/explode.js";
import { buildBuilding } from "./index.js";
import { buffersOf, packBars, packMesh } from "./pack.js";

const { elements, meshes, edges, bars, total } = buildBuilding();
const moves = elements.map(moveFor);
const model = {
  elements,
  moves,
  total,
  meshes: meshes.map((mesh) => packMesh(mesh, moves)),
  steel: packBars(bars, elements, moves),
  edges: edges.map(({ layer, position }) => ({ layer, position: new Float32Array(position) })),
};
self.postMessage(model, [...model.meshes, ...model.steel, ...model.edges].flatMap(buffersOf));
