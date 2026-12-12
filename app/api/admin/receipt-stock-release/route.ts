import {NextResponse} from "next/server";
import {getAdminIdentity} from "@/lib/admin-auth";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {parseReceiptRelease,receiptReleaseEnabled,validateReceiptRelease} from "@/lib/receipt-stock-release";
import {getReceipt,listReceipts} from "@/db/warehouse-receipts";
import {getPurchaseRequest,listPurchaseRequests} from "@/db/purchase-authorisations";
import {latestFactoryRecord,listFactoryRecords,hasFailedLot} from "@/db/factory-operations";
import {latestSample} from "@/db/manufacturing-samples";
import {purchasePins} from "@/lib/purchase-authorisations";
import {familyForRetailSku} from "@/lib/product-release-evidence";
import {featuredProducts} from "@/lib/featured-products";
import {listStockReleases,postReceiptStock} from "@/db/receipt-stock-release";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
async function owner(){const u=await getAdminIdentity("overview");return u&&u.sections.includes("inventory")&&u.sections.includes("products")&&u.sections.includes("production")?u:null;}
async function database(){const {env}=await import("cloudflare:workers");if(!env.DB)throw Error("Database unavailable.");return env.DB;}
export async function GET(){
 if(!await owner())return reply({message:"Owner, product, production and inventory access required."},403);
 try{
 const db=await database();const [receipts,purchases,inspections,releases]=await Promise.all([listReceipts(db),listPurchaseRequests(db),listFactoryRecords(db,"inspection"),listStockReleases(db)]);
 return reply({enabled:receiptReleaseEnabled(process.env),receipts:receipts.filter(r=>r.reviewedBy&&featuredProducts.some(d=>d.sku===r.model)).map(r=>({id:r.id,model:r.model,lot:r.details.lot,quantity:r.details.quantity})),purchases:purchases.filter(p=>p.decision==="approved").map(p=>({id:p.id,model:p.pins.model,quantity:p.pins.quantity})),inspections:inspections.filter(i=>i.status==="reviewed"&&i.details.decision==="pass").map(i=>({id:i.id,lot:i.details.lot,report:i.details.report})),releases});
 }catch{return reply({message:"Release register unavailable. Verify the explicit receipt release migration and all evidence tables."},503);}
}
export async function POST(request:Request){
 const user=await owner();if(!user)return reply({message:"Owner, product, production and inventory access required."},403);
 let origin=new URL(request.url).origin;
 try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return reply({message:"Site configuration invalid."},503);}
 if(request.headers.get("origin")!==origin)return reply({message:"Same-origin request required."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply({message:"JSON required."},415);
 if(!receiptReleaseEnabled(process.env))return reply({message:"Stock posting disabled. Explicit maintenance and paused checkout required."},503);
 let input;try{input=parseReceiptRelease(await readBoundedJson(request,12000));}catch(e){return reply({message:"Complete the bounded release request."},e instanceof BodyTooLargeError?413:400);}
 try{
 const db=await database();const [receipt,purchase,inspection]=await Promise.all([getReceipt(db,input.receiptId),getPurchaseRequest(db,input.purchaseId),latestFactoryRecord(db,input.inspectionId)]);
 if(!receipt||!purchase||!inspection)return reply({message:"Receipt, approved purchase and inspection required."},409);
 const design=featuredProducts.find(d=>d.sku===receipt.model);
 if(!design)return reply({message:"Only exact existing apparel designs qualify."},409);
 const [costing,supplier,sample,failedLot]=await Promise.all([latestFactoryRecord(db,purchase.pins.costingId),latestFactoryRecord(db,purchase.pins.supplierId),latestSample(db,purchase.pins.sampleId),hasFailedLot(db,receipt.supplierId,receipt.details.lot)]);
 if(!costing||!supplier||!sample)return reply({message:"Current factory evidence required."},409);
 const now=new Date().toISOString(),current=purchasePins(costing,supplier,sample,now);
 const evidence={receipt,purchase,current,inspection,sample,design,family:familyForRetailSku(design.sku),failedLot};
 validateReceiptRelease(input,evidence,user.email);
 return reply(await postReceiptStock(db,input,evidence,user.email,now),201);
 }catch(e){const m=e instanceof Error?e.message:"";const safe=/^(Independent |Current |Receipt,|Only one|Physical |Tracked |Complete verified|Release blocked)/.test(m);return reply({message:safe?m:"Release unavailable. Verify schema and current evidence."},safe?409:503);}
}
