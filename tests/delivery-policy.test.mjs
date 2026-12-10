import test from "node:test";
import assert from "node:assert/strict";
import {deliveryPolicy,deliveryCountries,applyDeliveryPolicy} from "../lib/delivery-policy.ts";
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
