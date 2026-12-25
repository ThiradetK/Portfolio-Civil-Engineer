// Builds the whole model: shapes per layer and material, the list of elements, and the steel inside them.
import { buildEnvelope } from "./envelope.js";
import { buildInterior } from "./interior.js";
import { createKit } from "./kit.js";
import { LEVELS } from "./plan.js";
import { barsOf, takeOff } from "./rebar.js";
import { buildServices } from "./services.js";
import { buildSite } from "./site.js";
import { buildStructure } from "./structure.js";

export function buildBuilding() {
  const kit = createKit(), members = [], runs = [];
  buildStructure(kit, members);
  buildEnvelope(kit);
  buildInterior(kit);
  buildServices(kit, runs);
  buildSite(kit);
  const bars = barsOf(members);
  const total = takeOff(kit.elements, members, bars);
  return { elements: kit.elements, meshes: kit.meshes(), edges: kit.edges(), bars, total, levels: LEVELS };
}
