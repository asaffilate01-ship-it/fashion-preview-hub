import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { emptyBrief, briefJsonSchema, readModelBrief } from "../lib/concierge-brief.ts";
import { conciergeProviders, conciergeProviderLabels } from "../lib/concierge-providers.ts";
import { featuredProducts } from "../lib/featured-products.ts";
import { dailyAiLimit } from "../lib/ai-admission-policy.ts";
import { checkoutPolicy } from "../lib/checkout-policy.ts";
import { deliveryPolicy } from "../lib/delivery-policy.ts";

function compile(path, dependencies, globals = {}) {
  const source=readFileSync(new URL("../"+path,import.meta.url),"utf8");
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  new Function("require","exports",...Object.keys(globals),js)(name=>dependencies[name],exports,...Object.values(globals));
  return exports;
}
test("Claude and Gemini use fixed independent endpoints, same validated brief, and no failover",async()=>{
  const env={KALETHON_CONCIERGE_PILOT:"true",KALETHON_CONCIERGE_CLAUDE_KEY:"claude-test",KALETHON_CONCIERGE_CLAUDE_MODEL:"claude-test-model",KALETHON_CONCIERGE_GEMINI_KEY:"gemini-test",KALETHON_CONCIERGE_GEMINI_MODEL:"gemini-test-model"};
  let calls=[], mode="valid";
  const text=()=>JSON.stringify({...emptyBrief,query:"polo",maxPricePence:mode==="invalid"?-1:15000});
  const provider=compile("lib/concierge-provider.ts",{"@/lib/concierge-brief":{briefJsonSchema,readModelBrief},"@/lib/concierge-providers":{conciergeProviders}},{process:{env},fetch:async(url,options)=>{
    calls.push(url);
    assert.equal(options.redirect,"error");
    const body=JSON.parse(options.body);
    assert.equal(body.tools,undefined);
    if(mode==="fail") return Response.json({message:"unavailable"},{status:503});
    if(url==="https://api.anthropic.com/v1/messages"){
      assert.equal(options.headers["x-api-key"],"claude-test");
      assert.equal(body.max_tokens,350);
      assert.equal(body.messages[0].content,"polo under £150");
      assert.equal(body.output_config.format.schema.additionalProperties,false);
      return Response.json({stop_reason:mode==="truncated"?"max_tokens":"end_turn",content:[{type:"text",text:text()}]});
    }
    assert.equal(url,"https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent");
    assert.equal(options.headers["x-goog-api-key"],"gemini-test");
    assert.equal(body.generationConfig.maxOutputTokens,350);
    assert.equal(body.generationConfig.responseMimeType,"application/json");
    return Response.json({candidates:[{finishReason:mode==="truncated"?"MAX_TOKENS":"STOP",content:{parts:[{text:text()}]}}]});
  }});
  assert.deepEqual(provider.availableConciergeProviders(),["claude","gemini"]);
  for(const name of ["claude","gemini"]){
    mode="valid";
    assert.equal((await provider.interpretConciergeBrief(name,"polo under £150")).maxPricePence,15000);
    for(const failure of ["invalid","truncated","fail"]){
      mode=failure; const before=calls.length;
      assert.equal(await provider.interpretConciergeBrief(name,"polo under £150"),null);
      assert.equal(calls.length,before+1);
    }
  }
  assert.equal(await provider.interpretConciergeBrief("openai","polo"),null);
  env.KALETHON_CONCIERGE_GEMINI_MODEL="../../unsafe";
  assert.deepEqual(provider.availableConciergeProviders(),["claude"]);
  env.KALETHON_CONCIERGE_PILOT="false";
  assert.deepEqual(provider.availableConciergeProviders(),[]);
});
test("readiness distinguishes verified reads, configuration and manual checks without writes or secrets",async()=>{
  const env={STRIPE_SECRET_KEY:"sk_test_fake",STRIPE_WEBHOOK_SECRET:"whsec_hidden",RESEND_API_KEY:"resend_hidden",ORDER_EMAIL_FROM:"orders@example.test",FASHN_API_KEY:"fashn_hidden"};
  let products=null,calls=0;
  const readiness=compile("lib/release-readiness.ts",{
    "@/lib/ai-admission-policy":{dailyAiLimit},"@/lib/checkout-policy":{checkoutPolicy},"@/lib/delivery-policy":{deliveryPolicy},"@/lib/featured-products":{featuredProducts},"@/lib/stripe-connection":{stripeConnection:()=>({endpoint:"private",headers:{Authorization:env.STRIPE_SECRET_KEY}})},
    "@/lib/invoice-preparation":{parseVerifiedSeller:()=>{throw new Error("missing");}},
    "@/lib/concierge-provider":{availableConciergeProviders:()=>["claude"]},"@/lib/concierge-providers":{conciergeProviderLabels},
    "@/db/commerce":{getPublishedCatalogue:async(options)=>{calls++;assert.deepEqual(options,{seed:false});if(products===null) throw Error("missing DB");return products;}},
  },{process:{env}});
  let checks=await readiness.releaseReadiness();
  const get=name=>checks.find(check=>check.name===name);
  assert.equal(get("Published catalogue").state,"blocked");
  assert.equal(get("Stripe checkout").state,"attention");
  assert.equal(get("Explicit checkout activation").state,"attention");
  assert.equal(get("Stripe webhook").state,"configured");
  assert.equal(get("Staff AI pilot").state,"attention");
  assert.equal(get("Virtual try-on").state,"attention");
  assert.equal(get("End-to-end release").state,"manual");
  assert.doesNotMatch(JSON.stringify(checks),/sk_test_fake|whsec_hidden|resend_hidden|orders@example|fashn_hidden|Authorization/);
  products=[{sku:featuredProducts[0].sku,price:8000,tracked:true,available:1}];
  checks=await readiness.releaseReadiness();
  assert.equal(get("Published catalogue").state,"verified-read");
  assert.equal(get("Design coverage").state,"attention");
  assert.match(get("Available product stock").detail,/pooled/);
  assert.equal(readiness.catalogueReadiness([])[0].state,"attention");
  assert.equal(readiness.catalogueReadiness([{sku:"X",price:NaN,available:-1,tracked:true}])[0].state,"attention");
  assert.equal(calls,2);
});
test("provider selection requires configured provider and retains local fallback",async()=>{
  const {default:worker}=await import("../dist/server/index.js");
  process.env.ADMIN_EMAILS="pilot@example.test";
  process.env.KALETHON_CONCIERGE_PILOT="true";
  process.env.KALETHON_CONCIERGE_OPENAI_KEY="test";
  process.env.KALETHON_CONCIERGE_OPENAI_MODEL="gpt-4o-mini";
  const request=body=>worker.fetch(new Request("http://localhost/api/concierge/interpret",{method:"POST",headers:{Origin:"http://localhost","Content-Type":"application/json","oai-authenticated-user-email":"pilot@example.test"},body:JSON.stringify(body)}),{},{waitUntil(){},passThroughOnException(){}});
  try{
    assert.equal((await request({prompt:"polo",provider:"claude",consent:true})).status,503);
    assert.equal((await request({prompt:"polo",provider:"unknown",consent:true})).status,400);
    assert.equal((await request({prompt:"polo",provider:"openai",consent:false})).status,400);
  }finally{for(const key of ["ADMIN_EMAILS","KALETHON_CONCIERGE_PILOT","KALETHON_CONCIERGE_OPENAI_KEY","KALETHON_CONCIERGE_OPENAI_MODEL"])delete process.env[key];}
});
test("readiness route denies anonymous requests and shows missing DB to authorised staff",async()=>{
  const {default:worker}=await import("../dist/server/index.js");
  const call=(headers={})=>worker.fetch(new Request("http://localhost/admin/readiness",{headers:{accept:"text/html",...headers}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
  const anonymous=await call();
  assert.ok(anonymous.status>=300&&anonymous.status<400);
  process.env.ADMIN_EMAILS="owner@example.test";
  process.env.FULFILMENT_EMAILS="packing@example.test";
  try{
    const other=await call({"oai-authenticated-user-email":"packing@example.test"});
    assert.ok(other.status>=300&&other.status<400);
    const response=await call({"oai-authenticated-user-email":"owner@example.test"});
    assert.equal(response.status,200);
    const html=await response.text();
    assert.match(html,/Read-only catalogue query failed/);
    assert.match(html,/Manual verification/);
  }finally{delete process.env.ADMIN_EMAILS;delete process.env.FULFILMENT_EMAILS;}
});
