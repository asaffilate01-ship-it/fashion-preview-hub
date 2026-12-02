import test from "node:test";
import assert from "node:assert/strict";
import { reviewBag, subtractPurchased } from "../lib/bag-review.ts";
import { formatGBP } from "../lib/store.ts";

const published = { id: "court-polo-bone", sku: "KAL-POLO-BONE", price: 8595, tracked: true, available: 2 };
const lines = [
  { id: "one", sku: published.id, quantity: 2 },
  { id: "two", sku: published.sku, quantity: 1 },
];

test("bag review combines SKU aliases before checking stock and uses exact current prices", () => {
  const review = reviewBag(lines, [published]);
  assert.ok(review.every(({ problem }) => problem.includes("Only 2 available")));
  assert.equal(formatGBP(review[0].product.price), "£85.95");
  assert.equal(reviewBag(lines.slice(1), [published])[0].problem, "");
  assert.match(reviewBag(lines, [])[0].problem, /unavailable/);
  assert.match(reviewBag(lines, [{ ...published, available: 0 }])[0].problem, /Out of stock/);
});

test("verified checkout removes only purchased quantities from the current bag", () => {
  assert.deepEqual(subtractPurchased(lines, [{ id: "one", quantity: 1 }]), [{ ...lines[0], quantity: 1 }, lines[1]]);
  assert.deepEqual(subtractPurchased(lines, [{ id: "one", quantity: 2 }]), [lines[1]]);
  assert.deepEqual(subtractPurchased(lines, [{ id: "unknown", quantity: 1 }]), lines);
});
