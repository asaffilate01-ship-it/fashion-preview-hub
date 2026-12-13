import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {defaultTeamDesign,teamDesignQuoteHref,teamDesignQuoteNotes,teamDesignQuotePrefill,teamDesignPublicKey,readTeamDesignHandoff,sanitiseLegacyTeamQuoteUrl} from "../lib/team-designer.ts";
const d={...defaultTeamDesign,teamName:"Private Club",playerName:"Private Player",playerNumber:"77",quantity:28},id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",now=Date.parse("2026-12-13T01:00:00Z");
test("new URLs contain no club/player names, old URL fields are not reflected",()=>{
 const url=new URL(teamDesignQuoteHref(d),"https://kalethon.com");
 assert.equal(url.searchParams.get("design"),"1");
 assert.equal(url.searchParams.has("teamName"),false);assert.equal(url.searchParams.has("playerName"),false);assert.equal(url.searchParams.has("playerNumber"),false);
 const q=Object.fromEntries(url.searchParams);const p=teamDesignQuotePrefill({...q,teamName:d.teamName,playerName:d.playerName,playerNumber:d.playerNumber,handoff:id});
 const clean=sanitiseLegacyTeamQuoteUrl({...q,teamName:d.teamName,playerName:d.playerName,playerNumber:d.playerNumber,handoff:id});
 assert.ok(clean);assert.doesNotMatch(clean,/Private|playerName|teamName|playerNumber/);assert.equal(new URL(clean,"https://kalethon.com").searchParams.get("handoff"),id);
 assert.equal(sanitiseLegacyTeamQuoteUrl(Object.fromEntries(new URL(clean,"https://kalethon.com").searchParams)),null);
 assert.equal(p.handoffId,id);assert.equal(p.publicKey,teamDesignPublicKey(d));assert.doesNotMatch(p.notes,/Private Club|Private Player|77/);
 const raw=JSON.stringify({version:2,id,savedAt:now,design:d,roster:[]});
 assert.match(teamDesignQuoteNotes(readTeamDesignHandoff(raw,id,p.publicKey,now).design).notes,/Private Club/);
 assert.throws(()=>readTeamDesignHandoff(raw,"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",p.publicKey,now));
 assert.throws(()=>readTeamDesignHandoff(raw,id,p.publicKey,now+7200001));
 assert.throws(()=>readTeamDesignHandoff(raw,id,teamDesignPublicKey({...d,quantity:29}),now));
 assert.throws(()=>readTeamDesignHandoff(null,id,p.publicKey,now));
});
test("public team pages share dock without enabling private proof routes",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("components/mobile-shopping-dock.tsx"),/\["\/pro\/designer","\/pro\/quote"\]\.includes\(pathname\)/);
 assert.match(read("app/manifest.ts"),/url: "\/pro\/designer"/);
 assert.match(read("app/pro/quote/quote-form.tsx"),/if\(designRequired\)/);
});
