// Pinned labels: `match` picks the element each label points at. Bar sizes come from the model's own list.
const called = (kind, name) => (element) => element.kind === kind && element.name === name;

export const showcase = {
  caption: "Concept building, modelled in code for this page",
  description:
    "Six storeys on driven piles, with two of them pushed out over the forecourt on raking columns. Behind the walls are the parts a building needs to work: reinforcement, drainage, cooling, fire protection and an escape stair.",
  // Default view comes first; it matches the Showcase entry in stops.js.
  views: [
    { name: "Overview", label: "Overview" },
    { name: "Corner", label: "Corner" },
    { name: "Entrance", label: "Entrance" },
    { name: "Back", label: "Back" },
    { name: "Foundations", label: "Foundations", xray: 1 },
    { name: "Roof", label: "Roof" },
  ],
  // groups = layers of the model (src/building).
  layers: [
    { id: "frame", label: "Columns & beams", groups: ["frame"] },
    { id: "slab", label: "Slabs", groups: ["slab"] },
    { id: "core", label: "Core & stairs", groups: ["core"] },
    { id: "walls", label: "Walls & glass", groups: ["envelope", "facade"] },
    { id: "services", label: "Building services", groups: ["services"] },
    { id: "plumbing", label: "Water & drains", groups: ["plumbing"] },
    { id: "interior", label: "Interiors", groups: ["interior"] },
    { id: "ground", label: "Foundations", groups: ["ground"] },
    { id: "site", label: "Site & street", groups: ["site", "life"] },
  ],
  labels: [
    { title: "Solar panels", spec: "facing south at 14°", match: called("Solar panels", "PV-1") },
    { title: "Floor slab", spec: "150 mm, DB12@200", match: called("Floor slab", "S4") },
    { title: "Raking column", spec: "Ø600, 10-DB25", match: called("Raking column", "RC-2") },
  ],
};
