import test from "node:test";
import assert from "node:assert/strict";
test("admin commerce mutation requires a trusted same-origin request and public reserved subjects cannot impersonate internal workflows",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const run=(path,body,headers={})=>worker.fetch(new Request("http://localhost"+path,{method:"POST",headers:{"Content-Type":"application/json",...headers},body:JSON.stringify(body)}),{},{waitUntil(){},passThroughOnException(){}});
 const old=process.env.ADMIN_EMAILS,site=process.env.SITE_URL;
 try{
  process.env.ADMIN_EMAILS="owner@example.test";delete process.env.SITE_URL;
  const identity={"oai-authenticated-user-email":"owner@example.test"};
  assert.equal((await run("/api/admin/commerce",{action:"adjust_stock"},identity)).status,403);
  assert.equal((await run("/api/admin/commerce",{action:"adjust_stock"},{...identity,Origin:"https://untrusted.test"})).status,403);
  assert.equal((await run("/api/questions",{subject:"[PRO QUOTE] spoof"})).status,400);
 }finally{if(old===undefined)delete process.env.ADMIN_EMAILS;else process.env.ADMIN_EMAILS=old;if(site===undefined)delete process.env.SITE_URL;else process.env.SITE_URL=site;}
});
