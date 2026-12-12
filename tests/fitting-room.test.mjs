import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import { BodyTooLargeError,readBoundedJson } from "../lib/bounded-json.ts";
import { tryOnProducts } from "../lib/try-on-catalogue.ts";
import { featuredProducts, productSizeGuide, studioProductId } from "../lib/featured-products.ts";
import { issuePreviewAccess, verifyPreviewAccess } from "../lib/try-on-access.ts";

test("every featured colourway resolves to a photographed studio option", () => {
  for (const product of featuredProducts) {
    const piece = tryOnProducts.find((entry) => entry.id === studioProductId(product.slug, product.productId));
    const option = piece?.colourways.find((entry) => entry.body === product.colour);
    assert.ok(option, product.slug);
    assert.ok(existsSync(new URL("../public" + option.image, import.meta.url)));
    assert.ok(productSizeGuide(product).startsWith("/measurements#"));
  }
});

test("status access is bound to the issued prediction, signature and expiry", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1800000000000 });
  const header = "Bearer " + await issuePreviewAccess("first", "test-key");
  assert.equal(await verifyPreviewAccess("first", "test-key", header), true);
  assert.equal(await verifyPreviewAccess("second", "test-key", header), false);
  assert.equal(await verifyPreviewAccess("first", "wrong-key", header), false);
  assert.equal(await verifyPreviewAccess("first", "test-key", null), false);
  t.mock.timers.tick(601000);
  assert.equal(await verifyPreviewAccess("first", "test-key", header), false);
});

test("the studio submits the selected photograph and requires issued access for results", async (t) => {
  const previousKey = process.env.FASHN_API_KEY;
  process.env.FASHN_API_KEY = "test-only";
  t.after(() => {
    if (previousKey === undefined) delete process.env.FASHN_API_KEY;
    else process.env.FASHN_API_KEY = previousKey;
  });
  const prediction = "fitting-room-test-12345678";
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(String(url));
    if (String(url).endsWith("/run")) {
      assert.equal(JSON.parse(options.body).inputs.product_image, "https://kalethon.com/catalog/colourways/golf-navy-bone.webp");
      return Response.json({ id: prediction });
    }
    return Response.json({ status: "completed", output: ["data:image/jpeg;base64,AAAA"] });
  });
  const { default: worker } = await import("../dist/server/index.js");
  const invoke = (request) => worker.fetch(request, {}, { waitUntil() {}, passThroughOnException() {} });
  const rejected = await invoke(new Request("http://localhost/api/try-on",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId:"golf-polo",colourKey:"navy-bone",modelImage:"data:image/jpeg;base64,AAAA"})}));
  assert.equal(rejected.status,400);
  assert.equal(calls.length,0);
  const foreign = await invoke(new Request("http://localhost/api/try-on",{method:"POST",headers:{"Content-Type":"application/json",Origin:"https://other.example"},body:JSON.stringify({consent:true})}));
  assert.equal(foreign.status,403);
  assert.equal(calls.length,0);
  const closed = await invoke(new Request("http://localhost/api/try-on",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({consent:true,productId:"golf-polo",colourKey:"navy-bone",modelImage:"data:image/jpeg;base64,AAAA"})}));
  assert.equal(closed.status,503);assert.equal(calls.length,0);
  const source=readFileSync(new URL("../app/api/try-on/route.ts",import.meta.url),"utf8");
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};let admission="limited";
  const deps={"next/server":{NextResponse:{json:(value,options)=>Response.json(value,options)}},"@/lib/rate-limit":{rateLimitResponse:()=>null},"@/lib/ai-admission":{admitAiRequest:async()=>admission},"@/lib/bounded-json":{BodyTooLargeError,readBoundedJson},"@/lib/try-on-access":{issuePreviewAccess},"@/lib/try-on-catalogue":{tryOnProducts}};
  new Function("require","exports",js)(name=>deps[name],exports);
  const startRequest=()=>new Request("http://localhost/api/try-on",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({consent:true,productId:"golf-polo",colourKey:"navy-bone",modelImage:"data:image/jpeg;base64,AAAA"})});
  assert.equal((await exports.POST(startRequest())).status,429);assert.equal(calls.length,0);
  admission="admitted";
  const started = await exports.POST(new Request("http://localhost/api/try-on", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ consent: true, productId: "golf-polo", colourKey: "navy-bone", modelImage: "data:image/jpeg;base64,AAAA" }),
  }));
  assert.equal(started.status, 200);
  const { access } = await started.json();
  const statusUrl = "http://localhost/api/try-on/status?id=" + prediction;
  assert.equal((await invoke(new Request(statusUrl))).status, 403);
  const finished = await invoke(new Request(statusUrl, { headers: { Authorization: "Bearer " + access } }));
  assert.equal((await finished.json()).status, "completed");
  assert.equal(calls.length, 2);
});

test("every offered size has body measurements from the store guide", async () => {
  const { sizeMeasurement } = await import("../lib/size-charts.ts");
  for (const product of featuredProducts) {
    for (const size of product.sizes) assert.ok(sizeMeasurement(size), size);
  }
  assert.equal(sizeMeasurement("UK 10"), "Waist 68–71 cm · Hips 92–95 cm");
  assert.equal(sizeMeasurement("34R"), "Waist 86 cm · Inside leg 32 in");
  assert.equal(sizeMeasurement(""), "");
});
