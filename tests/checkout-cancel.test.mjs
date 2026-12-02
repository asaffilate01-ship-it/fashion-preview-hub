import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(new URL("../app/api/checkout/cancel/route.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const sessionId = "cs_test_return123";
const token = "19624915-818a-4992-a41e-16ff884a98c0";
const session = (status, payment_status = "unpaid") => ({ id: sessionId, metadata: { cancel_token: token }, status, payment_status });

async function cancel(responses, submittedToken = token) {
  const calls = [];
  const releases = [];
  const deps = {
    "next/server": { NextResponse: Response },
    "@/lib/rate-limit": { rateLimitResponse: () => null },
    "@/db/commerce": { releaseCheckoutStock: (id) => releases.push(id) },
    "@/lib/stripe-connection": { stripeConnection: () => ({ endpoint: "https://example.test/sessions", headers: {} }) },
  };
  const route = {};
  const fetch = async (_url, init) => {
    calls.push(init.method ?? "GET");
    const payload = responses.shift();
    assert.ok(payload);
    return payload instanceof Response ? payload : Response.json(payload);
  };
  new Function("exports", "require", "fetch", js)(route, (key) => deps[key], fetch);
  const response = await route.POST(new Request("https://example.test/api/checkout/cancel", {
    method: "POST", body: JSON.stringify({ sessionId, token: submittedToken }),
  }));
  return { status: response.status, state: (await response.json()).state, calls, releases };
}

test("returning shopper releases stock only after Stripe confirms expiry", async () => {
  assert.deepEqual(await cancel([session("open"), session("expired")]), {
    status: 200, state: "cancelled", calls: ["GET", "POST"], releases: [sessionId],
  });
  assert.deepEqual((await cancel([session("expired")])).calls, ["GET"]);
  assert.deepEqual((await cancel([session("expired", "paid")])).releases, []);
});

test("another checkout's token cannot expire the session", async () => {
  assert.deepEqual(await cancel([session("open")], crypto.randomUUID()), {
    status: 403, state: "invalid", calls: ["GET"], releases: [],
  });
});

test("a payment that wins the cancellation race preserves its stock for fulfilment", async () => {
  assert.deepEqual(await cancel([session("open"), new Response(null, { status: 400 }), session("complete", "paid")]), {
    status: 200, state: "complete", calls: ["GET", "POST", "GET"], releases: [],
  });
});
