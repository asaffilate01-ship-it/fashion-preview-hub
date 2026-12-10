import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("all flagship departments have navigable routes", () => {
  const departments = source("lib/kalethon-departments.ts");
  const nav = source("components/site-navigation.tsx");
  for (const slug of ["men", "women", "sport", "leather", "fight", "team-pro"]) {
    assert.match(departments, new RegExp(`slug: "${slug}"`));
    assert.ok(nav.includes(`/collections/${slug}`), `navigation is missing ${slug}`);
  }
});

test("search includes professional categories and links to real shop products", () => {
  const search = source("app/search/page.tsx");
  assert.ok(search.includes("kalethonDepartments"));
  assert.ok(search.includes("featuredProducts.filter"));
  assert.ok(search.includes("/products/"));
});

test("mobile menu retains essential service pages", () => {
  const nav = source("components/site-navigation.tsx");
  for (const route of ["/measurements", "/journal", "/contact", "/search"]) {
    assert.ok(nav.includes(route), `missing mobile service link: ${route}`);
  }
});

test("leather assortment includes proposed jackets but excludes footwear", () => {
  const catalogue = source("lib/kalethon-departments.ts");
  const leather = catalogue.split('slug: "leather"')[1]?.split('slug: "fight"')[0] ?? "";
  assert.ok(leather.includes("Leather weekender"));
  assert.ok(leather.includes('title: "Leather jackets"'));
  assert.ok(leather.includes("Women’s leather jacket"));
  assert.ok(!/leather (?:shoes|sneakers|boots)/i.test(leather));
});

test("catalogue outage preserves editorial search without offering live prices or stock", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const response = await worker.fetch(
    new Request("http://localhost/search?q=sage+hoodie", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Live product prices and stock are temporarily unavailable/);
  assert.doesNotMatch(html, /class="search-offer"/);
  assert.match(html, /href="\/products\/poise-hoodie-sage"/);
  assert.doesNotMatch(html, /href="\/products\/poise-hoodie-bone"/);
});
