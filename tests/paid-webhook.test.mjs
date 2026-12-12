import { strict as assert } from "node:assert";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {BodyTooLargeError,readBoundedText} from "../lib/bounded-json.ts";

test("signed checkout events include later line items and reuse receipt keys for the same session", async () => {
  const sessionId = "cs_test_paginated123";
  const receipts = [];
  const orders = [];
  const releases = [];
  const fetch = async (input, options) => {
    const url = new URL(input);
    if (url.hostname === "api.resend.com") {
      const message = JSON.parse(options.body);
      assert.match(message.subject, /KAL-00000042/);
      assert.match(message.html, /KAL-00000042/);
      receipts.push(options.headers["Idempotency-Key"]);
      return Response.json({});
    }
    if (url.pathname.endsWith("/line_items")) {
      assert.equal(url.searchParams.get("starting_after"), "li_1");
      return Response.json({ data: [{ id: "li_2", quantity: 2 }], has_more: false });
    }
    return Response.json({
      id: sessionId, payment_status: "paid", customer_details: { email: "buyer@example.test" },
      line_items: { data: [{ id: "li_1", quantity: 1 }], has_more: true },
    });
  };
  const source = readFileSync(new URL("../app/api/stripe/webhook/route.ts", import.meta.url), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const route = {};
  const dependencies = {
    "@/lib/stripe-connection": { stripeConnection: () => ({ endpoint: "https://api.stripe.com/v1/checkout/sessions", headers: {} }) },
    "next/server": { NextResponse: Response },
    "@/lib/bounded-json":{BodyTooLargeError,readBoundedText},
    "@/db/commerce": { releaseCheckoutStock: (id) => releases.push(id), recordPaidStripeOrder: (_id, _type, session) => { orders.push(session.line_items.data); return "KAL-00000042"; } },
  };
  const env = { STRIPE_SECRET_KEY: "test", STRIPE_WEBHOOK_SECRET: "test", RESEND_API_KEY: "test", ORDER_EMAIL_FROM: "orders@example.test" };
  new Function("require", "exports", "fetch", "process", js)((key) => dependencies[key], route, fetch, { env });
  for (const [i, type] of ["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.expired", "checkout.session.async_payment_failed"].entries()) {
    const body = JSON.stringify({ type, id: "evt_" + i, data: { object: { id: sessionId } } });
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", env.STRIPE_WEBHOOK_SECRET).update(timestamp + "." + body).digest("hex");
    const response = await route.POST(new Request("https://example.test/api/stripe/webhook", {
      method: "POST", body, headers: { "stripe-signature": "t=" + timestamp + ",v1=" + signature },
    }));
    assert.equal(response.status, 200);
  }
  assert.deepEqual(orders.map((items) => items.map(({ id }) => id)), [["li_1","li_2"],["li_1","li_2"]]);
  assert.deepEqual(releases, [sessionId, sessionId]);
  assert.deepEqual(receipts.slice(0, 2), receipts.slice(2));
  assert.equal(new Set(receipts).size, 2);
});

test("signed malformed, oversized and mismatched session requests never write orders",async()=>{
 const source=readFileSync(new URL("../app/api/stripe/webhook/route.ts",import.meta.url),"utf8");
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 let writes=0,calls=0;const route={},env={STRIPE_WEBHOOK_SECRET:"secret"};
 const deps={"next/server":{NextResponse:Response},"@/lib/bounded-json":{BodyTooLargeError,readBoundedText},"@/lib/stripe-connection":{stripeConnection:()=>({endpoint:"https://api.stripe.com/v1/checkout/sessions",headers:{}})},"@/db/commerce":{recordPaidStripeOrder:()=>{writes++;},releaseCheckoutStock:()=>{writes++;}}};
 new Function("require","exports","fetch","process",js)(key=>deps[key],route,async()=>{calls++;return Response.json({id:"cs_test_wrong",payment_status:"paid"});},{env});
 const signed=body=>{const t=Math.floor(Date.now()/1000);return new Request("https://example.test/api/stripe/webhook",{method:"POST",body,headers:{"stripe-signature":"t="+t+",v1="+createHmac("sha256",env.STRIPE_WEBHOOK_SECRET).update(t+"."+body).digest("hex")}});};
 assert.equal((await route.POST(signed("not json"))).status,400);
 assert.equal((await route.POST(signed("x".repeat(1048577)))).status,413);
 assert.equal((await route.POST(signed(JSON.stringify({id:"evt_1",type:"checkout.session.completed",data:{object:{id:"invalid"}}})))).status,400);
 assert.equal((await route.POST(signed(JSON.stringify({id:"evt_2",type:"checkout.session.completed",data:{object:{id:"cs_test_order1"}}})))).status,502);
 assert.equal(writes,0);assert.equal(calls,1);
});
