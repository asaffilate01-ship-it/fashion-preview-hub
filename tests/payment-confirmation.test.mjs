import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("checkout confirmation verifies status with Stripe server-side", () => {
  const endpoint = read("app/api/checkout/confirmation/route.ts");
  assert.ok(endpoint.includes("stripe.endpoint"));
  assert.ok(endpoint.includes('session.payment_status === "paid"'));
  assert.ok(endpoint.includes('session.status === "complete"'));
  assert.ok(endpoint.includes('"Cache-Control": "no-store"'));
  assert.ok(!endpoint.includes("STRIPE_SECRET_KEY="));
});

test("checkout success is never accepted solely from the URL", () => {
  const bag = read("app/bag/bag-client.tsx");
  assert.ok(bag.includes("/api/checkout/confirmation"));
  assert.ok(bag.includes("result.verified === true"));
  const confirmation = bag.split('if (result.verified === true)')[1]?.split("} else")[0] ?? "";
  assert.ok(confirmation.includes("removePurchased(saved)"));
  assert.ok(!bag.includes('if (status === "success") {\n        setCheckoutNotice("Payment received'));
});

test("confirmation distinguishes pending payments, terminal failures and verified success", async () => {
  const ts = (await import("typescript")).default;
  const js = ts.transpileModule(read("app/api/checkout/confirmation/route.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const id = "cs_test_return123";
  const request = new Request("https://example.test/api/checkout/confirmation?session_id=" + id);
  const deps = {
    "@/db/commerce": { paidOrderReference: async (key) => { assert.equal(key, id); return "KAL-00000042"; } },
    "next/server": { NextResponse: Response },
    "@/lib/rate-limit": { rateLimitResponse: () => null },
    "@/lib/stripe-connection": { stripeConnection: () => ({ endpoint: "https://stripe.example/sessions", headers: {} }) },
  };
  const route = {};
  let session;
  const fetch = async (url) => {
    assert.equal(new URL(url).searchParams.get("expand[]"), "payment_intent");
    return Response.json(session);
  };
  new Function("exports", "require", "fetch", js)(route, (key) => deps[key], fetch);
  for (const [status, payment, intent, state] of [
    ["complete", "paid", "succeeded", "paid"],
    ["complete", "no_payment_required", null, "paid"],
    ["complete", "unpaid", "processing", "pending"],
    ["complete", "unpaid", null, "pending"],
    ["complete", "unpaid", "requires_payment_method", "unsuccessful"],
    ["complete", "unpaid", "canceled", "unsuccessful"],
    ["open", "unpaid", "requires_payment_method", "pending"],
    ["expired", "unpaid", null, "unsuccessful"],
  ]) {
    session = { id, status, payment_status: payment, payment_intent: intent && { status: intent } };
    const response = await route.GET(request);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { verified: state === "paid", state, ...(state === "paid" ? { orderNumber: "KAL-00000042" } : {}) });
  }
  session = { id, status: "complete", payment_status: "paid" };
  deps["@/db/commerce"].paidOrderReference = async () => null;
  assert.deepEqual(await (await route.GET(request)).json(), { verified: true, state: "paid" });
  deps["@/db/commerce"].paidOrderReference = async () => { throw new Error("database temporarily unavailable"); };
  assert.deepEqual(await (await route.GET(request)).json(), { verified: true, state: "paid" });
  session = { id: "unexpected", status: "complete", payment_status: "paid" };
  assert.equal((await route.GET(request)).status, 502);
});
