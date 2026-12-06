import test from "node:test";
import assert from "node:assert/strict";
import { fitGroupForSizes, recommendChartSize } from "../lib/size-charts.ts";
import { coordinatedLooks, lookDefinitions } from "../lib/coordinated-looks.ts";
import { featuredProducts } from "../lib/featured-products.ts";
import { stylePieces } from "../lib/style-discovery.ts";
import { readFileSync } from "node:fs";

test("fit finder uses exact chart ranges and handles between-size and out-of-range measurements", () => {
  const check = (primary, other = {}) => recommendChartSize({group:"unisex-tops",unit:"cm",primary,...other});
  assert.deepEqual(check(98).sizes,["M"]);
  assert.equal(check(98).status,"match");
  assert.deepEqual(check(95.5).sizes,["S","M"]);
  assert.equal(check(95.5).status,"review");
  assert.deepEqual(check(38.5,{unit:"in"}).sizes,["M"]);
  assert.equal(check(180).status,"outside");
  assert.equal(check(NaN).status,"invalid");
  assert.equal(check(98,{allowedSizes:["S","L"]}).status,"not_in_design");
  assert.equal(fitGroupForSizes(["UK 8","UK 10"]),"womens-bottoms");
  assert.equal(fitGroupForSizes(["34R"]),"mens-trousers");
  assert.equal(fitGroupForSizes(["M","UK 10"]),undefined);
});
test("two-measurement fit requires both waist and hip; conflicting and length guidance are explicit", () => {
  const check = (primary, hip) => recommendChartSize({group:"womens-bottoms",unit:"cm",primary,hip});
  assert.deepEqual(check(70,94).sizes,["UK 10"]);
  assert.equal(check(70,105).status,"review");
  assert.deepEqual(check(70,105).sizes,["UK 10","UK 14"]);
  assert.equal(check(70,undefined).status,"invalid");
  assert.equal(check(70,140).status,"outside");
  const waist = recommendChartSize({group:"mens-trousers",unit:"cm",primary:86});
  assert.deepEqual(waist.sizes,["34R"]);
  assert.match(waist.message,/32-inch/);
  assert.equal(recommendChartSize({group:"mens-trousers",unit:"cm",primary:83}).status,"review");
});
test("every curated look references distinct real designs; unpublished pieces are omitted", () => {
  const slugs = new Set(featuredProducts.map(p=>p.slug));
  for(const look of lookDefinitions) {
    assert.equal(new Set(look.slugs).size,look.slugs.length);
    for(const slug of look.slugs) assert.ok(slugs.has(slug),slug);
  }
  const designs = stylePieces(featuredProducts,null);
  assert.equal(coordinatedLooks(designs).length,lookDefinitions.length);
  const first = lookDefinitions[0];
  const removed = designs.filter(p=>p.design.slug!==first.slugs[0]);
  assert.ok(!coordinatedLooks(removed).some(x=>x.definition.id===first.id));
  assert.deepEqual(coordinatedLooks(designs,{maxTotalPence:100000}),[]);
  assert.deepEqual(coordinatedLooks(designs,{inStockOnly:true}),[]);
  assert.ok(coordinatedLooks(designs,{anchor:first.slugs[0]}).every(x=>x.definition.slugs.includes(first.slugs[0])));
});
test("look total is the sum of current garment prices, not an assumed bundle price", () => {
  const design = featuredProducts;
  const catalogue = design.map((p,i)=>({sku:p.sku,price:1000*(i+1),tracked:true,available:1}));
  const pieces = stylePieces(design,catalogue);
  const looks = coordinatedLooks(pieces);
  assert.ok(looks.length>0);
  for(const look of looks) {
    assert.equal(look.total,look.pieces.reduce((sum,p)=>sum+p.price,0));
    assert.equal(look.allInStock,true);
  }
  const first = looks[0];
  const bounded = coordinatedLooks(pieces,{maxTotalPence:first.total});
  assert.ok(bounded.every(l=>l.total<=first.total));
  const incomplete = pieces.map(p=>p.design.slug===first.definition.slugs[0]?{...p,price:null,availability:"out_of_stock"}:p);
  assert.equal(coordinatedLooks(incomplete).find(l=>l.definition.id===first.definition.id).total,null);
  assert.ok(!coordinatedLooks(incomplete,{inStockOnly:true}).some(l=>l.definition.id===first.definition.id));
});
test("fit finder is client-local without persistence or network requests", () => {
  const source = readFileSync(new URL("../components/fit-finder.tsx",import.meta.url),"utf8");
  assert.doesNotMatch(source,/localStorage|sessionStorage|fetch\(|<form/);
  assert.match(source,/recommendChartSize/);
});
test("looks route renders editorial fallback, filters safely and links real pieces", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const invoke = (path) => worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html"}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
  const response = await invoke("/looks?occasion=court");
  assert.equal(response.status,200);
  const html = await response.text();
  assert.match(html,/Court in contrast/);
  assert.match(html,/Combined price not verified/);
  assert.match(html,/\/products\/court-polo-bone/);
  const constrained = await invoke("/looks?occasion=court&budget=100");
  assert.match(await constrained.text(),/No coordinated looks match/);
});
