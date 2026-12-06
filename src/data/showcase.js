export const showcase = {
  caption: "BIM model · precast building (SketchUp)",
  description:
    "A precast concrete building modelled element by element: TT slabs on corbel columns, L-beams carrying the floors, and VP/HP wall panels closing the envelope. Each element sits on its own tag, so the model reads like the erection sequence on site.",
  // Default view comes first; it matches the Showcase entry in sectionViews.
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
};
