// Pinned labels: `match` picks the element in the glb each label points at. Sizes and counts are read
// from the SketchUp model (element names and tags).
const tagged = (tag, name) => (element) => element.tag === tag && element.name.startsWith(name);

export const showcase = {
  caption: "Precast building, modelled in SketchUp",
  description:
    "A precast concrete building modelled element by element: TT slabs on corbel columns, L-beams carrying the floors, and VP/HP wall panels closing the envelope. Each element sits on its own tag, so the model reads like the erection sequence on site.",
  // Default view comes first; it matches the Showcase entry in stops.js.
  views: [
    { name: "Overview", label: "Overview" },
    { name: "Hero", label: "Corner" },
    { name: "Structure", label: "Structure" },
    { name: "Frame detail", label: "Frame detail" },
    { name: "Plan", label: "Top" },
    { name: "Exterior 1", label: "Street level" },
    { name: "Exterior 4", label: "Entrance" },
  ],
  // groups = model groups from scripts/optimize-model.mjs. Roof sheets are tagged M&E / Layer0 in SketchUp, so they travel together.
  layers: [
    { id: "frame", label: "Columns & beams", groups: ["frame"] },
    { id: "slab", label: "Slabs", groups: ["slab"] },
    { id: "envelope", label: "Wall panels", groups: ["envelope"] },
    { id: "facade", label: "Facade", groups: ["facade"] },
    { id: "roof", label: "Roof & services", groups: ["roof", "services", "other"] },
    { id: "stair", label: "Stairs", groups: ["stair"] },
    { id: "site", label: "Site", groups: ["site"] },
  ],
  labels: [
    { title: "Steel roof", spec: "on roof beams", match: (element) => element.category === "roof" },
    { title: "Wall panel", spec: "2.50 × 8.00 m, 52 pcs", match: (element) => element.tag === "04 VP" && element.min[0] > 30 && element.min[2] < -20 },
    { title: "TT slab", spec: "H 400, B 2500, 22 pcs", match: (element) => tagged("07 TT slab", "TT H40 B250 L6.65")(element) && element.min[0] > 22 },
    { title: "L-beam", spec: "H 650, Gerber ends", match: tagged("02 Beam", "L Beam H65 L9.35 Right") },
  ],
};
