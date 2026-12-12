import test from "node:test";
import assert from "node:assert/strict";
import { divisions, divisionForDepartment, separateServices } from "../lib/kalethon-divisions.ts";
import { kalethonDepartments } from "../lib/kalethon-departments.ts";
import { getDepartmentEditorial } from "../lib/kalethon-editorial.ts";
import { readBoundedJson, BodyTooLargeError } from "../lib/bounded-json.ts";

test("all eight departments have exactly one division with stable quote slugs and editorial art",()=>{
 const slugs=divisions.flatMap(d=>[...d.departments]);
 assert.equal(new Set(slugs).size,slugs.length);
 assert.deepEqual([...slugs].sort(),kalethonDepartments.map(d=>d.slug).sort());
 for(const slug of slugs) assert.ok(divisionForDepartment(slug));
 for(const d of divisions) assert.ok(getDepartmentEditorial(d.visualDepartment));
 for(const slug of ["fight","leather","studio","equipment"]) assert.equal(divisionForDepartment(slug).mode,"enquiry");
 assert.equal(divisionForDepartment("team-pro").mode,"design");
 assert.equal(divisionForDepartment("play"),undefined);
 assert.equal(divisionForDepartment("venue"),undefined);
 assert.equal(separateServices.length,2);
});
test("bounded JSON enforces actual bytes with or without a content length",async()=>{
 const req=(body,headers={})=>new Request("http://localhost/",{method:"POST",body,headers});
 assert.deepEqual(await readBoundedJson(req('{"a":1}'),7),{a:1});
 await assert.rejects(readBoundedJson(req('{"a":1}'),6),BodyTooLargeError);
 await assert.rejects(readBoundedJson(req('{}',{"Content-Length":"100"}),5),BodyTooLargeError);
 const stream=new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode('{"a":"'));controller.enqueue(new TextEncoder().encode('0123456789"}'));controller.close();}});
 await assert.rejects(readBoundedJson(new Request("http://localhost/",{method:"POST",body:stream,duplex:"half"}),10),BodyTooLargeError);
 await assert.rejects(readBoundedJson(req("bad"),10),SyntaxError);
});
test("division hub renders every branded division, links to the actual quote and designer, and keeps booking products separate",async()=>{
 const {default:worker}=await import("../dist/server/index.js");
 const response=await worker.fetch(new Request("http://localhost/divisions",{headers:{accept:"text/html"}}),{ASSETS:{fetch:async()=>new Response(null,{status:404})}},{waitUntil(){},passThroughOnException(){}});
 assert.equal(response.status,200);
 const html=await response.text();
 for(const d of divisions) assert.ok(html.includes(d.name.replace("&","&amp;"))||html.includes(d.name),d.name);
 for(const slug of kalethonDepartments.map(d=>d.slug)) assert.ok(html.includes('href="/collections/'+slug+'"'),slug);
 assert.match(html,/href="\/pro\/designer"/);
 assert.match(html,/Concept illustration/);
 assert.match(html,/No shared account, booking or payment connection is implied/);
});
