import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("install page is one storefront, with an explicit browser prompt and static offline fallback",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const r=await worker.fetch(new Request("http://localhost/install",{headers:{accept:"text/html"}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 assert.equal(r.status,200);const html=await r.text();assert.match(html,/iPhone and iPad/);assert.match(html,/Android/);assert.match(html,/Desktop/);assert.match(html,/not an App Store or Google Play release/);assert.match(html,/\/pro\/designer/);
 const provider=read("components/install-provider.tsx");assert.match(provider,/beforeinstallprompt/);assert.match(provider,/appinstalled/);assert.match(provider,/inFlight\.current/);assert.doesNotMatch(provider,/localStorage|sessionStorage|fetch\(/);
 const panel=read("app/install/install-panel.tsx");assert.match(panel,/onClick=\{\(\)=>void state.requestInstall\(\)\}/);
 const shell=read("public/kalethon-offline.html");assert.doesNotMatch(shell,/<script|https?:\/\//);assert.match(shell,/noindex,nofollow/);
 assert.match(read("app/manifest.ts"),/id: "\/"/);
 assert.match(read("components/site-navigation.tsx"),/Install web app/);
});
