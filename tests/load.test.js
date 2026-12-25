import assert from "node:assert/strict";
import { test } from "node:test";

test("a browser that refuses workers still loads the page: only the model fails", async () => {
  globalThis.Worker = class {
    constructor() {
      throw new Error("blocked by the content security policy");
    }
  };
  const { model } = await import("../src/building/load.js");
  await assert.rejects(model, /blocked/);
});
