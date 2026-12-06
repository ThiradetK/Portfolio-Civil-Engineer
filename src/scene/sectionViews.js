// Section id -> camera stop (names from ORBIT_VIEWS in orbitViews.js).
export const SECTION_VIEWS = {
  top: { view: "Hero", cutaway: false },
  career: { view: "Approach", cutaway: false },
  projects: { view: "Structure", cutaway: true },
  expertise: { view: "Frame detail", cutaway: true },
  showcase: { view: "Overview", cutaway: false },
  lessons: { view: "Plan", cutaway: false },
  contact: { view: "Wide", cutaway: false },
};

export function viewForSection(id) {
  return SECTION_VIEWS[id] ?? SECTION_VIEWS.top;
}
