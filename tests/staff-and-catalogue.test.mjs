import assert from "node:assert/strict";
import test from "node:test";
import { staffSections, adminSections,mobileAdminSections } from "../lib/staff-permissions.ts";

test("staff assignments are exact, cumulative and closed by default", () => {
  const roles = { ADMIN_EMAILS: "owner@example.test", FULFILMENT_EMAILS: "worker@example.test", PRODUCTION_EMAILS: " Worker@Example.test " };
  assert.deepEqual(staffSections("worker@example.test", roles), ["orders", "production"]);
  assert.deepEqual(staffSections("otherworker@example.test", roles), []);
  assert.deepEqual(staffSections("owner@example.test", {}), []);
  assert.deepEqual(staffSections("owner@example.test", roles), adminSections);
});

async function invoke(path, body, headers = {}) {
  const { default: worker } = await import("../dist/server/index.js");
  return worker.fetch(new Request("http://localhost" + path, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers },
    body: JSON.stringify(body),
  }), {}, { waitUntil() {}, passThroughOnException() {} });
}

test("fulfilment staff cannot mutate products or access private worksheet routes", async () => {
  process.env.FULFILMENT_EMAILS = "fulfilment@example.test";
  try {
    const headers = { "oai-authenticated-user-email": process.env.FULFILMENT_EMAILS };
    assert.equal((await invoke("/api/admin/commerce", { action: "save_product" }, headers)).status, 403);
    assert.equal((await invoke("/api/admin/handovers", {}, headers)).status, 401);
  } finally {
    delete process.env.FULFILMENT_EMAILS;
  }
});

test("MCP clients can negotiate, discover the catalogue and see a real data outage", async () => {
  const call = async (method, params) => (await invoke("/api/mcp", { jsonrpc: "2.0", id: 1, method, params })).json();
  const init = await call("initialize", { protocolVersion: "2025-06-18", clientInfo: { name: "test", version: "1" }, capabilities: {} });
  assert.equal(init.result.serverInfo.name, "kalethon-catalogue");
  const list = await call("tools/list", {});
  assert.deepEqual(list.result.tools.map((tool) => tool.name), ["search_catalogue", "lookup_size_guide", "find_style_pieces", "compare_style_pieces", "recommend_chart_size", "find_coordinated_looks", "discover_style_brief"]);
  const fit = await call("tools/call", { name: "lookup_size_guide", arguments: { size: "uk10" } });
  const guide = JSON.parse(fit.result.content[0].text);
  assert.equal(guide.bodyMeasurements, "Waist 68–71 cm · Hips 92–95 cm");
  assert.equal(guide.guideUrl, "https://kalethon.com/measurements#womens-bottoms");
  const unknown = await call("tools/call", { name: "lookup_size_guide", arguments: { size: "UK 999" } });
  assert.equal(unknown.result.isError, true);
  const result = await call("tools/call", { name: "search_catalogue", arguments: { query: "polo" } });
  assert.equal(result.result.isError, true);
  assert.match(result.result.content[0].text, /unavailable/);
  const stylist = await call("tools/call", { name: "find_style_pieces", arguments: { occasion: "golf", maxPricePence: 10000 } });
  assert.equal(stylist.result.isError, true);
  assert.match(stylist.result.content[0].text, /unavailable/);
  const duplicate = await call("tools/call", { name: "compare_style_pieces", arguments: { slugs: ["court-polo-bone", "court-polo-bone"] } });
  assert.equal(duplicate.result.isError, true);
  const chart = await call("tools/call", { name: "recommend_chart_size", arguments: { consent: true, group: "unisex-tops", unit: "cm", primary: 98, productSlug: "court-polo-bone" } });
  assert.deepEqual(JSON.parse(chart.result.content[0].text).sizes, ["M"]);
  const noConsent = await call("tools/call", { name: "recommend_chart_size", arguments: { group: "unisex-tops", unit: "cm", primary: 98 } });
  assert.ok(noConsent.error || noConsent.result?.isError);
  const looks = await call("tools/call", { name: "find_coordinated_looks", arguments: { occasion: "court" } });
  assert.equal(looks.result.isError, true);
  assert.match(looks.result.content[0].text, /unavailable/);
  const concierge = await call("tools/call", { name: "discover_style_brief", arguments: { mode:"looks", query:"", department:"", colour:"", size:"", occasion:"court", maxPricePence:null, inStockOnly:false } });
  assert.equal(concierge.result.isError,true);
  assert.match(concierge.result.content[0].text,/unavailable/);
});

test("mobile operations navigation keeps every allowed section reachable and never adds roles",()=>{
 const owner=mobileAdminSections(adminSections);
 assert.equal(owner.primary.length,4);assert.equal(owner.more.length,5);
 assert.deepEqual(new Set([...owner.primary,...owner.more]),new Set(adminSections));
 for(const config of [{FULFILMENT_EMAILS:"a@example.test"},{TRADE_EMAILS:"a@example.test"},{PRODUCTION_EMAILS:"a@example.test",MERCHANDISING_EMAILS:"a@example.test"}]){
  const allowed=staffSections("a@example.test",config),dock=mobileAdminSections(allowed);
  assert.deepEqual(new Set([...dock.primary,...dock.more]),new Set(allowed));
  assert.ok(dock.primary.length<=5);
 }
 assert.deepEqual(mobileAdminSections([]),{primary:[],more:[]});
});
