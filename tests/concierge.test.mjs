import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { emptyBrief, briefSchema, parseLocalBrief, readModelBrief, briefJsonSchema } from "../lib/concierge-brief.ts";
import { featuredProducts } from "../lib/featured-products.ts";
import { stylePieces, filterStylePieces } from "../lib/style-discovery.ts";
import { coordinatedLooks } from "../lib/coordinated-looks.ts";
import { conciergeProviders } from "../lib/concierge-providers.ts";

const compile = (path, dependencies, globals = {}) => {
  const source=readFileSync(new URL("../"+path,import.meta.url),"utf8");
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  new Function("require","exports",...Object.keys(globals),js)(name=>dependencies[name],exports,...Object.values(globals));
  return exports;
};
test("local interpretation drafts only supported positive preferences", () => {
  const sage=parseLocalBrief("Sage hoodie under £150").brief;
  assert.deepEqual(sage,{...emptyBrief,colour:"Sage",query:"hoodie",maxPricePence:15000});
  const court=parseLocalBrief("Court outfit under £200").brief;
  assert.equal(court.mode,"looks");
  assert.equal(court.occasion,"court");
  assert.equal(court.maxPricePence,20000);
  const golf=parseLocalBrief("Men's golf polo size M").brief;
  assert.equal(golf.department,"men");
  assert.equal(golf.size,"M");
  assert.equal(golf.occasion,"golf");
  assert.equal(parseLocalBrief("women's polo size UK10").brief.department,"women");
  assert.equal(parseLocalBrief("women's polo size UK10").brief.size,"UK 10");
  assert.equal(parseLocalBrief("Training pieces in stock").brief.inStockOnly,true);
  assert.equal(parseLocalBrief("Navy or sage hoodie").brief.colour,"");
  assert.deepEqual(parseLocalBrief("hoodie without navy").brief,emptyBrief);
  assert.equal(parseLocalBrief("under £150.999").brief.maxPricePence,null);
  assert.equal(parseLocalBrief("under £20,000").brief.maxPricePence,null);
  assert.equal(briefSchema.safeParse({...emptyBrief,maxPricePence:NaN}).success,false);
});
test("model response must be complete, non-refusal and exactly validated", () => {
  const response=(text)=>({status:"completed",output:[{type:"message",content:[{type:"output_text",text}]}]});
  assert.deepEqual(readModelBrief(response(JSON.stringify(emptyBrief))),emptyBrief);
  assert.equal(readModelBrief(response(JSON.stringify({...emptyBrief,price:99}))),null);
  assert.equal(readModelBrief(response(JSON.stringify({...emptyBrief,mode:"purchase"}))),null);
  assert.equal(readModelBrief(response(JSON.stringify({...emptyBrief,maxPricePence:-1}))),null);
  assert.equal(readModelBrief({...response(JSON.stringify(emptyBrief)),status:"incomplete"}),null);
  assert.equal(readModelBrief({status:"completed",output:[{type:"message",content:[{type:"refusal"}]}]}),null);
});
test("reviewed brief enforces budget, stock, collection and joint matching for looks", () => {
  const {discoverConcierge}=compile("lib/concierge-discovery.ts",{
    "@/lib/style-discovery":{filterStylePieces},
    "@/lib/coordinated-looks":{coordinatedLooks},
  });
  const editorial=stylePieces(featuredProducts,null);
  assert.equal(discoverConcierge(editorial,{...emptyBrief,maxPricePence:20000}).total,0);
  assert.equal(discoverConcierge(editorial,{...emptyBrief,mode:"looks",inStockOnly:true}).total,0);
  const catalogue=featuredProducts.map(p=>({sku:p.sku,price:7000,tracked:true,available:1}));
  const live=stylePieces(featuredProducts,catalogue);
  const good=discoverConcierge(live,{...emptyBrief,mode:"looks",occasion:"court",colour:"Bone",size:"M",query:"polo",maxPricePence:14000});
  assert.equal(discoverConcierge(live,{...emptyBrief,mode:"looks",occasion:"court",colour:"Bone",size:"M",query:"polo",inStockOnly:true}).total,0);
  const verified=stylePieces(featuredProducts,catalogue.map(p=>p.sku==="KAL-POLO-BONE"?{...p,sizeAvailability:Object.fromEntries(featuredProducts.find(d=>d.sku===p.sku).sizes.map(s=>[s,s==="M"?1:0]))}:p));
  assert.ok(discoverConcierge(verified,{...emptyBrief,mode:"looks",occasion:"court",colour:"Bone",size:"M",query:"polo",inStockOnly:true}).total>0);
  assert.ok(good.total>0);
  assert.ok(good.looks.every(l=>l.total<=14000));
  assert.equal(discoverConcierge(live,{...emptyBrief,mode:"looks",occasion:"court",colour:"Navy",size:"M",query:"polo"}).total,0);
  assert.equal(discoverConcierge(live,{...emptyBrief,mode:"looks",occasion:"court",maxPricePence:13999}).total,0);
  assert.equal(discoverConcierge(live,{...emptyBrief,mode:"looks",occasion:"golf"}).total,0);
  assert.ok(discoverConcierge(live,{...emptyBrief,mode:"looks",department:"women"}).looks.every(l=>l.pieces.every(p=>p.design.departments.includes("women"))));
});
test("optional provider uses fixed endpoint, constrained schema and no tools; failures are safe", async () => {
  const env={KALETHON_CONCIERGE_PILOT:"true",KALETHON_CONCIERGE_OPENAI_KEY:"test-only",KALETHON_CONCIERGE_OPENAI_MODEL:"gpt-4o-mini"};
  let calls=0;
  const provider=compile("lib/concierge-provider.ts",{"@/lib/concierge-brief":{briefJsonSchema,readModelBrief},"@/lib/concierge-providers":{conciergeProviders}},{
    process:{env},
    fetch:async(url,options)=>{
      calls++;
      assert.equal(url,"https://api.openai.com/v1/responses");
      assert.equal(options.redirect,"error");
      assert.equal(options.headers.Authorization,"Bearer test-only");
      const body=JSON.parse(options.body);
      assert.equal(body.store,false);
      assert.equal(body.max_output_tokens,350);
      assert.equal(body.text.format.strict,true);
      assert.equal(body.text.format.schema.additionalProperties,false);
      assert.equal(body.tools,undefined);
      assert.equal(body.input,"Sage hoodie");
      return Response.json({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify({...emptyBrief,colour:"Sage",query:"hoodie"})}]}]});
    },
  });
  assert.equal((await provider.interpretWithOpenAI("Sage hoodie")).colour,"Sage");
  env.KALETHON_CONCIERGE_PILOT="false";
  assert.equal(await provider.interpretWithOpenAI("Sage hoodie"),null);
  assert.equal(calls,1);
});
test("staff pilot blocks cross-origin, anonymous, disabled and unconsented requests",async()=>{
  const { default:worker }=await import("../dist/server/index.js");
  const call=(body,headers={})=>worker.fetch(new Request("http://localhost/api/concierge/interpret",{method:"POST",headers:{"Content-Type":"application/json",Origin:"http://localhost",...headers},body:JSON.stringify(body)}),{},{waitUntil(){},passThroughOnException(){}});
  assert.equal((await call({prompt:"hoodie",consent:true},{Origin:"https://outside.test"})).status,403);
  assert.equal((await call({prompt:"hoodie",consent:true})).status,401);
  process.env.ADMIN_EMAILS="pilot@example.test";
  process.env.KALETHON_CONCIERGE_PILOT="false";
  try {
    const headers={"oai-authenticated-user-email":"pilot@example.test"};
    assert.equal((await call({prompt:"hoodie",consent:true},headers)).status,503);
    process.env.KALETHON_CONCIERGE_PILOT="true";
    process.env.KALETHON_CONCIERGE_OPENAI_KEY="test-only";
    process.env.KALETHON_CONCIERGE_OPENAI_MODEL="gpt-4o-mini";
    assert.equal((await call({prompt:"hoodie",consent:false},headers)).status,400);
    assert.equal((await call({prompt:"x".repeat(4200),consent:true},headers)).status,413);
  } finally {
    for(const key of ["ADMIN_EMAILS","KALETHON_CONCIERGE_PILOT","KALETHON_CONCIERGE_OPENAI_KEY","KALETHON_CONCIERGE_OPENAI_MODEL"]) delete process.env[key];
  }
});
test("public concierge is a real page with safe catalogue fallback and no staff pilot by default",async()=>{
  const { default:worker }=await import("../dist/server/index.js");
  const response=await worker.fetch(new Request("http://localhost/concierge",{headers:{accept:"text/html"}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(html,/Describe your edit/);
  assert.match(html,/Show my edit/);
  assert.match(html,/Live catalogue unavailable/);
  assert.doesNotMatch(html,/Staff-only AI pilot/);
});
