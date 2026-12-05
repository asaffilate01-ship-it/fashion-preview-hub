import test from "node:test";
import assert from "node:assert/strict";
import { readSaved, toggleSaved, MAX_SAVED } from "../lib/saved-edit.mjs";
import { readFileSync } from "node:fs";

const known = new Set(["court-polo-bone", "court-polo-oxblood", ...Array.from({length: 60}, (_, i) => "p" + i)]);
test("saved edit rejects corrupt, duplicate and unknown product identifiers", () => {
  assert.deepEqual(readSaved("not json", known), []);
  assert.deepEqual(readSaved('["court-polo-bone","unknown","court-polo-bone",{}]', known), ["court-polo-bone"]);
  assert.deepEqual(readSaved('{"id":"court-polo-bone"}', known), []);
});
test("toggle saves distinct colourways and removes without mutating input", () => {
  const start = ["court-polo-bone"];
  const next = toggleSaved(start, "court-polo-oxblood", known);
  assert.deepEqual(next, ["court-polo-oxblood", "court-polo-bone"]);
  assert.deepEqual(toggleSaved(next, "court-polo-bone", known), ["court-polo-oxblood"]);
  assert.deepEqual(toggleSaved(start, "unknown", known), start);
  assert.deepEqual(start, ["court-polo-bone"]);
});
test("saved storage is bounded and stores slugs only", () => {
  const result = readSaved(JSON.stringify([...known]), known);
  assert.equal(result.length, MAX_SAVED);
  assert.equal(toggleSaved(result, "p59", known).length, MAX_SAVED);
  assert.equal(toggleSaved(result, "p59", known)[0], "p59");
});
test("saved edit is connected to product, retail and mobile navigation", () => {
  const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  assert.match(read("app/products/[slug]/product-detail-client.tsx"), /<SavePiece slug=\{product.slug\}/);
  assert.match(read("components/retail-collection.tsx"), /<SavePiece slug=\{selectedColourway.managedId\}/);
  assert.match(read("components/mobile-shopping-dock.tsx"), /href: "\/saved"/);
  assert.match(read("components/site-navigation.tsx"), /<MobileShoppingDock/);
  assert.match(read("app/saved/page.tsx"), /<SavedEdit/);
});
