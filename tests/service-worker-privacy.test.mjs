import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const code = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
function harness() {
  const events = {};
  const deleted = [];
  let precache;
  const offline = new Response("Offline shell");
  runInNewContext(code, {
    URL, Response, fetch: async () => { throw new Error("offline"); },
    self: { location: { origin: "https://kalethon.com" }, addEventListener: (name, fn) => { events[name] = fn; }, skipWaiting: async () => {}, clients: { claim: async () => {} } },
    caches: { open: async () => ({ addAll: async (paths) => { precache = [...paths]; } }), keys: async () => ["kalethon-shell-v1", "kalethon-shell-v2", "other-app"], delete: async (key) => { deleted.push(key); }, match: async (path) => path === "/offline" ? offline : undefined },
  });
  return { events, deleted, getPrecache: () => precache };
}
function navigate(harness, path, headers = {}) {
  let result;
  harness.events.fetch({ request: { method: "GET", mode: "navigate", url: "https://kalethon.com" + path, headers: new Headers(headers) }, respondWith: (response) => { result = response; } });
  return result;
}
test("private and transactional routes are never intercepted or cached", () => {
  const h = harness();
  for (const path of ["/admin", "/account", "/api/account/edit", "/api/catalog", "/pro/quotation/private", "/pro/proof/private", "/try-on", "/bag", "/saved", "/search?q=private", "/products/court-polo?token=private"]) assert.equal(navigate(h, path), undefined, path);
  assert.equal(navigate(h, "/products/court-polo", {authorization: "Bearer fake"}), undefined);
});
test("public navigation receives a generic offline shell, not cached HTML", async () => {
  const response = await navigate(harness(), "/products/court-polo");
  assert.equal(await response.text(), "Offline shell");
  assert.equal(await (await navigate(harness(), "/divisions")).text(),"Offline shell");
});
test("activation purges only previous Kalethon caches and precaches no catalogue HTML", async () => {
  const h = harness();
  let promise;
  h.events.install({ waitUntil: (p) => { promise = p; } });
  await promise;
  assert.ok(h.getPrecache().includes("/offline"));
  assert.ok(!h.getPrecache().includes("/"));
  h.events.activate({ waitUntil: (p) => { promise = p; } });
  await promise;
  assert.deepEqual(h.deleted, ["kalethon-shell-v1"]);
});
