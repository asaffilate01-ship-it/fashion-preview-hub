import test from "node:test";
import assert from "node:assert/strict";
import {deliveryPolicy,deliveryCountries,applyDeliveryPolicy,deliveryMarketStatus,publicDeliveryMarkets} from "../lib/delivery-policy.ts";
test("managed shipping cannot use a client rate or an unconfigured country",()=>{
  const env={KALETHON_SHIPPING_MODE:"managed",KALETHON_SHIPPING_RATES:JSON.stringify({GB:["shr_ukRate01"],DE:["shr_deRate01","shr_deRate02"]}),KALETHON_TAX_MODE:"automatic-inclusive"};
  const policy=deliveryPolicy(env);
  const invalid=new URLSearchParams();
  assert.equal(applyDeliveryPolicy(invalid,policy,"US"),false);
  assert.equal(invalid.size,0);
  const form=new URLSearchParams();
  assert.equal(applyDeliveryPolicy(form,policy,"GB"),true);
  assert.equal(form.get("shipping_address_collection[allowed_countries][0]"),"GB");
  assert.equal(form.get("shipping_address_collection[allowed_countries][1]"),null);
  assert.equal(form.get("shipping_options[0][shipping_rate]"),"shr_ukRate01");
  assert.equal(form.get("shipping_options[1][shipping_rate]"),null);
  assert.equal(form.get("automatic_tax[enabled]"),"true");
  assert.deepEqual(deliveryCountries(policy),[{code:"DE",label:"Germany"},{code:"GB",label:"United Kingdom"}]);
  assert.doesNotMatch(JSON.stringify(deliveryCountries(policy)),/shr_/);
});
test("bad config fails closed while unset mode retains existing deployment",()=>{
  for(const settings of [{KALETHON_SHIPPING_MODE:"typo"},{KALETHON_SHIPPING_MODE:"managed"},{KALETHON_SHIPPING_MODE:"managed",KALETHON_TAX_MODE:"manual",KALETHON_SHIPPING_RATES:'{"XX":["shr_invalid"]}'},{KALETHON_SHIPPING_MODE:"managed",KALETHON_TAX_MODE:"manual",KALETHON_SHIPPING_RATES:'{"GB":["shr_abcd","shr_abcd"]}'}]){
    const form=new URLSearchParams();assert.equal(deliveryPolicy(settings).mode,"blocked");assert.equal(applyDeliveryPolicy(form,deliveryPolicy(settings),"GB"),false);assert.equal(form.size,0);
  }
  const legacy=deliveryPolicy({});const form=new URLSearchParams();assert.equal(applyDeliveryPolicy(form,legacy,undefined),true);assert.equal(form.get("shipping_address_collection[allowed_countries][0]"),"GB");assert.equal(form.get("shipping_options[0][shipping_rate]"),null);
});

test("public market status never treats an editorial region or legacy address as confirmed delivery",()=>{
 const managed=deliveryPolicy({KALETHON_SHIPPING_MODE:"managed",KALETHON_TAX_MODE:"manual",KALETHON_SHIPPING_RATES:'{"GB":["shr_abcd"],"CA":["shr_cdef"]}'});
 assert.equal(deliveryMarketStatus(managed,"GB"),"configured");
 assert.equal(deliveryMarketStatus(managed,"US"),"not-configured");
 assert.equal(deliveryMarketStatus(managed,"LU"),"not-configured");
 assert.equal(deliveryMarketStatus(deliveryPolicy({}),"GB"),"legacy");
 assert.equal(deliveryMarketStatus(deliveryPolicy({}),"BE"),"not-configured");
 assert.equal(deliveryMarketStatus(deliveryPolicy({KALETHON_SHIPPING_MODE:"invalid"}),"GB"),"unavailable");
 assert.deepEqual(publicDeliveryMarkets(managed).map(m=>m.code),["CA","GB"]);
 assert.doesNotMatch(JSON.stringify(publicDeliveryMarkets(managed)),/shr_/);
});
test("delivery pages distinguish configured markets, avoid unverified promises and use the same currency",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const call=path=>worker.fetch(new Request("http://localhost"+path,{headers:{accept:"text/html"}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 const keys=["KALETHON_SHIPPING_MODE","KALETHON_SHIPPING_RATES","KALETHON_TAX_MODE"],saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
  Object.assign(process.env,{KALETHON_SHIPPING_MODE:"managed",KALETHON_SHIPPING_RATES:'{"GB":["shr_abcd"],"CA":["shr_cdef"]}',KALETHON_TAX_MODE:"manual"});
  const hub=await call("/delivery-to");assert.equal(hub.status,200);const html=await hub.text();assert.match(html,/Configured destinations/);assert.match(html,/Canada/);assert.doesNotMatch(html,/Made in Britain|typically 3–5|shr_abcd/);
  const gb=await call("/delivery-to/united-kingdom");assert.equal(gb.status,200);const gbText=await gb.text();assert.match(gbText,/Delivery settings configured/);assert.match(gbText,/GBP/);assert.doesNotMatch(gbText,/prices include UK VAT|typically 2–3/);
  const us=await call("/delivery-to/new-york");assert.equal(us.status,200);const usText=await us.text();assert.match(usText,/no currently configured online delivery service/);assert.doesNotMatch(usText,/USD at checkout conversion/);
 }finally{for(const [k,v] of Object.entries(saved)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
