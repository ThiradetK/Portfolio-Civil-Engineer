import { test } from "node:test";
import assert from "node:assert/strict";
import { SECTION_VIEWS, viewForSection } from "../src/scene/sectionViews.js";

test("projects uses the structure view with cutaway", () => {
  assert.deepEqual(viewForSection("projects"), { view: "Structure", cutaway: true });
});

test("unknown section falls back to the hero view", () => {
  assert.deepEqual(viewForSection("nope"), SECTION_VIEWS.top);
  assert.deepEqual(SECTION_VIEWS.top, { view: "Hero", cutaway: false });
});

test("every section from the spec has a view", () => {
  assert.deepEqual(Object.keys(SECTION_VIEWS).sort(), ["career", "contact", "expertise", "lessons", "projects", "showcase", "top"]);
});
