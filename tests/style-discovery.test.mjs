import test from "node:test";
import assert from "node:assert/strict";
import { stylePieces, filterStylePieces, comparisonSlugs, parseBudget, sizeStockState, verifiedSizeStock, sizeStockSnapshot } from "../lib/style-discovery.ts";

const design = (slug, sku, productId, title, colour, sizes, departments) => ({ slug, sku, productId, title, colour, sizes, departments, category:"Polos", material:"Cotton piqué", description:"Technical cotton" });
const designs = [
  design("golf", "G1", "golf-polo", "Golf polo", "Sage", ["M","L"], ["sport","men"]),
  design("court", "T1", "tennis-polo", "Court polo", "Bone", ["S","M"], ["sport","women"]),
  design("hoodie", "H1", "poise-hoodie", "Hoodie", "Sage", ["XL"], ["men"]),
];
const row = (sku, price, tracked, available) => ({ sku, price, tracked, available });
const catalogue = [{...row("G1",8500,true,2),sizeAvailability:{M:2,L:0}},row("T1",7500,true,0),row("H1",12500,false,0)];
const slugs = (items) => items.map(({design}) => design.slug);

test("style filters intersect rather than silently broaden the request", () => {
  const pieces = stylePieces(designs,catalogue);
  assert.deepEqual(slugs(filterStylePieces(pieces,{occasion:"golf",colour:"Sage",size:"m",department:"sport",maxPricePence:9000,inStockOnly:true,query:"piqué"})),["golf"]);
  assert.deepEqual(filterStylePieces(pieces,{occasion:"golf",size:"XL"}),[]);
  assert.deepEqual(filterStylePieces(pieces,{query:"!!!"}),[]);
  assert.deepEqual(filterStylePieces(pieces,{occasion:"unknown"}),[]);
});
test("price and inventory come exclusively from the published catalogue", () => {
  assert.equal(stylePieces(designs,catalogue)[2].availability,"untracked");
  assert.deepEqual(stylePieces(designs,[]),[]);
  assert.equal(stylePieces(designs,[catalogue[0]]).length,1);
  const fallback = stylePieces(designs,null);
  assert.ok(fallback.every(p=>p.price===null && p.availability==="unknown"));
  assert.deepEqual(filterStylePieces(fallback,{maxPricePence:100000}),[]);
  assert.deepEqual(filterStylePieces(fallback,{inStockOnly:true}),[]);
  assert.deepEqual(slugs(filterStylePieces(stylePieces(designs,catalogue),{inStockOnly:true})),["golf"]);
});
test("sorting is deterministic and unknown prices stay last", () => {
  const pieces = stylePieces(designs,catalogue);
  assert.deepEqual(slugs(filterStylePieces(pieces,{sort:"price-low"})),["court","golf","hoodie"]);
  assert.deepEqual(slugs(filterStylePieces(pieces,{sort:"price-high"})),["hoodie","golf","court"]);
  assert.deepEqual(slugs(pieces),["golf","court","hoodie"]);
  const bad = stylePieces(designs,[row("G1",NaN,true,2),catalogue[1],catalogue[2]]);
  assert.equal(filterStylePieces(bad,{sort:"price-high"}).at(-1).price,null);
});
test("budgets use pence, reject malformed and out of range values", () => {
  assert.equal(parseBudget("85.50"),8550);
  assert.equal(parseBudget("0"),0);
  assert.equal(parseBudget(""),undefined);
  for(const value of ["-1","1e2","10.999","10001","NaN"," 1 "]) assert.ok(Number.isNaN(parseBudget(value)));
});
test("comparison restricts duplicates, malformed and excessive selections", () => {
  assert.deepEqual(comparisonSlugs(["golf","golf","../admin","court","hoodie","fourth"]),["golf","court","hoodie"]);
  assert.deepEqual(comparisonSlugs(undefined),[]);
  assert.deepEqual(comparisonSlugs("golf"),["golf"]);
});

test("rendered Style Studio and comparison fail safely without live catalogue", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const invoke = (path) => worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html"}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
  const result = await invoke("/stylist?occasion=golf");
  assert.equal(result.status,200);
  const html = await result.text();
  assert.match(html,/Live catalogue unavailable/);
  assert.match(html,/Links Golf Polo/);
  assert.match(html,/Price not verified/);
  const limited = await invoke("/stylist?occasion=golf&budget=100");
  assert.match(await limited.text(),/No matching pieces/);
  const comparison = await invoke("/compare?piece=court-polo-bone&piece=links-golf-polo");
  assert.equal(comparison.status,200);
  const compareHtml = await comparison.text();
  assert.match(compareHtml,/Product comparison/);
  assert.match(compareHtml,/Stock not verified/);
});

test("confirmed size filters exclude pooled, missing, sold-out and inconsistent rows",()=>{
 const good={...row("G1",8500,true,2),sizeAvailability:{M:2,L:0}};
 const piece=stylePieces(designs,[good])[0];
 assert.deepEqual(sizeStockSnapshot(piece),{M:"available",L:"sold_out"});
 assert.equal(sizeStockState(piece,"m"),"available");
 assert.equal(sizeStockState(piece,"XL"),"not_offered");
 assert.deepEqual(filterStylePieces([piece],{size:"L",inStockOnly:true}),[]);
 assert.equal(filterStylePieces([piece],{size:"M",inStockOnly:true}).length,1);
 assert.equal(filterStylePieces([piece],{size:"L"}).length,1);
 for(const bad of [row("G1",8500,true,2),{...good,sizeAvailability:{M:2}},{...good,sizeAvailability:{M:2,L:0,XL:0}},{...good,sizeAvailability:{M:3,L:0}},{...good,sizeAvailability:{M:1.5,L:.5}},{...good,tracked:false},{...good,available:-1}]){
  assert.equal(verifiedSizeStock(designs[0],bad),undefined);
  const p=stylePieces(designs,[bad])[0];assert.equal(sizeStockState(p,"M"),"unverified");
  assert.deepEqual(filterStylePieces([p],{size:"M",inStockOnly:true}),[]);
 }
 assert.equal(filterStylePieces(stylePieces(designs,[row("G1",8500,true,2)]),{inStockOnly:true}).length,1);
});
