import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkoutPolicy } from "../lib/checkout-policy.ts";
import { catalogueSearchScore, catalogueSearchTerms, designSearchFields, stylePieces, filterStylePieces } from "../lib/style-discovery.ts";
import { featuredProducts } from "../lib/featured-products.ts";

const read = p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("shared search understands garment aliases without broadening unmatched terms",()=>{
  const items=stylePieces(featuredProducts,null);
  const find=query=>filterStylePieces(items,{query}).map(p=>p.design.slug);
  assert.ok(find("zip-up hoodie").includes("club-zip-hoodie"));
  assert.ok(!find("zip-up hoodie").includes("poise-hoodie-bone"));
  assert.ok(find("T-shirt").includes("performance-tee-ink"));
  assert.ok(find("jogging bottoms").includes("motion-jogger-stone"));
  assert.deepEqual(find("sage hoodie"),["poise-hoodie-sage"]);
  assert.deepEqual(find("purple hoodie"),[]);
  assert.deepEqual(find("!!!"),[]);
  assert.deepEqual(catalogueSearchTerms("piqué"),["pique"]);
  const design=featuredProducts.find(p=>p.slug==="court-polo-bone");
  assert.ok(catalogueSearchScore("Court Polo",design.title,designSearchFields(design))>catalogueSearchScore("Court Polo","Court performance polo",["court polo"]));
});
test("checkout policy preserves configured deployments but allows a safe pause",()=>{
  assert.deepEqual(checkoutPolicy({}),{enabled:true,webhookReady:false});
  assert.deepEqual(checkoutPolicy({CHECKOUT_ENABLED:"true",STRIPE_WEBHOOK_SECRET:"test"}),{enabled:true,webhookReady:true});
  assert.equal(checkoutPolicy({CHECKOUT_ENABLED:"false"}).enabled,false);
  assert.equal(checkoutPolicy({CHECKOUT_ENABLED:"bad"}).enabled,false);
  assert.equal(checkoutPolicy({STRIPE_WEBHOOK_SECRET:" "}).webhookReady,false);
  const checkout=read("app/api/checkout/route.ts");
  assert.match(checkout,/!stripe \|\| !policy.webhookReady/);
  assert.match(checkout,/reserveCheckoutStock/);
  const bag=read("app/bag/bag-client.tsx");
  assert.match(bag,/ordersOpen === true/);
  assert.match(bag,/checkout\/confirmation/);
  assert.match(bag,/checkout\/cancel/);
  assert.match(read("app/api/store-status/route.ts"),/seed: false/);
});
test("campaign controls keep manual pause independent of hover and focus",()=>{
  const source=read("app/hero-carousel.tsx");
  assert.match(source,/manualPaused \|\| hovered \|\| focused \|\| reducedMotion/);
  assert.match(source,/inert=\{current !== index\}/);
  assert.match(source,/Pause autoplay/);
  assert.match(source,/Resume autoplay/);
  assert.match(source,/useSyncExternalStore/);
});
test("public status is closed without payment setup and sport preview has no unverified offer",async()=>{
  const {default:worker}=await import("../dist/server/index.js");
  const call=path=>worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html"}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
  const status=await call("/api/store-status");
  assert.equal(status.status,200);
  assert.deepEqual(await status.json(),{ordersOpen:false});
  assert.match(status.headers.get("cache-control"),/no-store/);
  const result=await call("/sport/golf");
  assert.equal(result.status,200);
  const html=await result.text();
  assert.match(html,/Range preview/);
  assert.match(html,/\/products\/links-golf-polo/);
  assert.doesNotMatch(html,/https:\/\/schema.org\/PreOrder/);
});
