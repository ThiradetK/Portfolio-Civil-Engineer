import { test } from "node:test";
import assert from "node:assert/strict";
import { SECTION_VIEWS, viewForSection } from "../src/scene/sectionViews.js";

test("projects uses Section A-A with cutaway", () => {
  assert.deepEqual(viewForSection("projects"), { view: "Section A-A", cutaway: true });
});

test("unknown section falls back to the hero view", () => {
  assert.deepEqual(viewForSection("nope"), SECTION_VIEWS.top);
  assert.deepEqual(SECTION_VIEWS.top, { view: "Exterior 1", cutaway: false });
});

test("every section from the spec has a view", () => {
  assert.deepEqual(Object.keys(SECTION_VIEWS).sort(), ["career", "contact", "expertise", "lessons", "projects", "showcase", "top"]);
});
