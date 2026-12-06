import { test } from "node:test";
import assert from "node:assert/strict";
import { pickActiveSection } from "../src/scene/activeSection.js";

test("picks the section containing the viewport midpoint", () => {
  const rects = [
    { id: "a", top: -500, bottom: 100 },
    { id: "b", top: 100, bottom: 900 },
  ];
  assert.equal(pickActiveSection(rects, 800), "b");
});

test("earlier section wins when it holds the midpoint", () => {
  const rects = [
    { id: "a", top: -100, bottom: 500 },
    { id: "b", top: 500, bottom: 1300 },
  ];
  assert.equal(pickActiveSection(rects, 800), "a");
});

test("when no section holds the midpoint, nearest edge wins", () => {
  const rects = [
    { id: "a", top: -900, bottom: 300 },
    { id: "b", top: 600, bottom: 1400 },
  ];
  // midpoint 400: a's bottom is 100 away, b's top is 200 away
  assert.equal(pickActiveSection(rects, 800), "a");
});

test("empty list gives null", () => {
  assert.equal(pickActiveSection([], 800), null);
});
