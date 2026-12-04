import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

test("packing records require the orders permission and cannot be cached", async () => {
  const src = readFileSync(new URL("../app/api/admin/commerce/packing/route.ts", import.meta.url), "utf8");
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  let user = null;
  const reads = [];
  const deps = {
    "next/server": { NextResponse: Response },
    "@/lib/admin-auth": { getAdminIdentity: () => user },
    "@/db/commerce": { getOrderPackingDetails(id) { reads.push(id); return id === "one" ? { items: [] } : null; } },
  };
  const route = {};
  new Function("exports", "require", js)(route, key => deps[key]);
  const get = id => route.GET(new Request("https://example.test/api/admin/commerce/packing?id=" + id));
  assert.equal((await get("one")).status, 401);
  user = { sections: ["inventory"] };
  assert.equal((await get("one")).status, 403);
  user = { sections: ["orders"] };
  assert.equal((await get("")).status, 400);
  assert.deepEqual(reads, []);
  const response = await get("one");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal((await get("missing")).status, 404);
});

test("order history rejects unauthorised staff and malformed queries before reading orders", async () => {
  const source = readFileSync(new URL("../app/api/admin/commerce/orders/route.ts", import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const reads = [];
  let user = null;
  const deps = {
    "next/server": { NextResponse: Response },
    "@/lib/admin-auth": { getAdminIdentity: () => user },
    "@/db/commerce": { findOrders: (...args) => { reads.push(args); return { orders: [], next: null }; } },
  };
  const route = {};
  new Function("exports", "require", js)(route, key => deps[key]);
  const post = (options = {}) => route.POST(new Request("https://example.test/api/admin/commerce/orders", {
    method: "POST", body: JSON.stringify({ search: "  Sam ", fulfilment: "", cursor: null, ...options }),
  }));
  assert.equal((await post()).status, 401);
  user = { sections: ["inventory"] };
  assert.equal((await post()).status, 403);
  user = { sections: ["orders"] };
  assert.equal((await post({ cursor: {} })).status, 400);
  assert.equal((await post({ fulfilment: "unknown" })).status, 400);
  assert.deepEqual(reads, []);
  const response = await post();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(reads, [["Sam", "", null]]);
});

test("printable slip restricts access, escapes text and omits staff history", async () => {
  const src = readFileSync(new URL("../app/api/admin/commerce/packing/slip/route.ts", import.meta.url), "utf8");
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  let user = null;
  const reads = [];
  const deps = {
    "@/lib/admin-auth": { getAdminIdentity: () => user },
    "@/db/commerce": { getOrderPackingDetails(id, history) {
      reads.push([id, history]);
      return id === "one" ? { orderNumber: "KAL-00000001", recipient: "A & B", addressLines: ["Example Road"],
        items: [{ name: "Polo <test>", quantity: 2, sku: "SKU-1", specification: "Regular / L" }],
        changes: [{ actor: "internal@example.test" }] } : null;
    } },
  };
  const route = {};
  new Function("exports", "require", js)(route, key => deps[key]);
  const get = id => route.GET(new Request("https://example.test/api/admin/commerce/packing/slip?id=" + id));
  assert.equal((await get("one")).status, 401);
  user = { sections: ["inventory"] };
  assert.equal((await get("one")).status, 403);
  user = { sections: ["orders"] };
  assert.equal((await get("")).status, 400);
  assert.deepEqual(reads, []);
  assert.equal((await get("missing")).status, 404);
  const response = await get("one");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const html = await response.text();
  for (const term of ["KAL-00000001", "A &amp; B", "Polo &lt;test&gt;", "Regular / L", "2 units"]) assert.ok(html.includes(term));
  assert.ok(!html.includes("internal@example.test"));
  assert.deepEqual(reads.at(-1), ["one", false]);
});
