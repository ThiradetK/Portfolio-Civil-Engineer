// Section id -> saved SketchUp view (names come from building.glb userData.views).
export const SECTION_VIEWS = {
  top: { view: "Exterior 1", cutaway: false },
  career: { view: "Exterior 2", cutaway: false },
  projects: { view: "Section A-A", cutaway: true },
  expertise: { view: "Section B-B", cutaway: true },
  showcase: { view: "Model", cutaway: false },
  lessons: { view: "Stair", cutaway: false },
  contact: { view: "Exterior 3", cutaway: false },
};

export function viewForSection(id) {
  return SECTION_VIEWS[id] ?? SECTION_VIEWS.top;
}
