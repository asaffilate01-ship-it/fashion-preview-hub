import type {FactoryRecord} from "./factory-operations";
import type {SampleRevision} from "./manufacturing-sample-policy";
const currentDate=(date:string,now:string)=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&date>=now.slice(0,10);
const qualifiedSupplier=(r:FactoryRecord,now:string)=>r.kind==="supplier"&&r.status==="reviewed"&&currentDate(r.details.validUntil,now);
export type CatalogueEvidenceProduct={id:string;sku:string;slug:string;name:string;active:number;tracked:number;inventoryRows:number;sizeRows:number;available:number};
export type EvidenceCheck={name:string;state:"matched"|"attention"|"blocked"|"manual";detail:string};
export type Dossier={product:CatalogueEvidenceProduct|null;sample:SampleRevision|null;costing:FactoryRecord|null;supplier:FactoryRecord|null;inspection:FactoryRecord|null;designColour:string|null;knownFamily:boolean;lotBlocked?:boolean};
// Design-specific mapping for the existing featured range; no guessed mapping for custom products.
const families:Record<string,string>={"KAL-POLO-BONE":"KL-L05","KAL-POLO-OXB":"KL-L05","KAL-CASUAL-OXB":"KL-L05","KAL-GOLF-SAGE":"KL-S02","KAL-TENNIS-BONE":"KL-S03","KAL-TEE-INK":"KL-S01","KAL-HOOD-BONE":"KL-L01","KAL-HOOD-SAGE":"KL-L01","KAL-CLUB-HOOD":"KL-L01","KAL-ZIP-NAVY":"KL-L02","KAL-ZIP-STONE":"KL-L02","KAL-JOG-STONE":"KL-L07","KAL-SHORT-NAVY":"KL-S08","KAL-SKORT-OXB":"KL-S07","KAL-SET-INK":"KL-L08"};
export const familyForRetailSku=(sku:string)=>Object.hasOwn(families,sku)?families[sku]:null;
const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
export function releaseChecks(d:Dossier,now:string):EvidenceCheck[]{
 const {product:p,sample:s,costing:c,supplier:v,inspection:i}=d;
 if(!p)return [{name:"Catalogue SKU",state:"blocked",detail:"No existing catalogue SKU matches the selected reference."}];
 const sampleMatched=Boolean(s&&s.status==="sample-approved"&&same(s.details.model,p.sku)&&d.knownFamily&&familyForRetailSku(p.sku)===s.details.family);
 const colourMatched=Boolean(sampleMatched&&s&&d.designColour&&same(s.details.colourway,d.designColour));
 const supplierMatched=Boolean(sampleMatched&&s&&v&&qualifiedSupplier(v,now)&&same(v.details.legalName,s.details.supplier)&&same(v.details.factory,s.details.factory));
 const costingMatched=Boolean(supplierMatched&&c&&c.kind==="costing"&&c.status==="reviewed"&&c.details.supplierId===v?.id&&c.details.sampleId===s?.id&&c.details._supplierVersion===String(v?.version)&&c.details._sampleVersion===String(s?.version)&&currentDate(c.details.validUntil,now));
 const inspectionMatched=Boolean(costingMatched&&colourMatched&&!d.lotBlocked&&i&&i.kind==="inspection"&&i.status==="reviewed"&&i.details.costingId===c?.id&&i.details._costingVersion===String(c?.version)&&i.details._supplierId===v?.id&&i.details.decision==="pass"&&Number(i.details.critical)===0);
 return [
  {name:"Catalogue SKU",state:"matched",detail:p.sku+" / "+p.name+" — "+(p.active?"currently published":"not currently published")+". This check does not change publication."},
  {name:"Physical sample",state:sampleMatched?"matched":"blocked",detail:sampleMatched?"Approved sample matches the exact catalogue SKU and designated manufacturing family; revision "+s!.version+".":"A reviewed physical sample using this exact SKU and its designated manufacturing family is required."},
  {name:"Colourway",state:colourMatched?"matched":d.designColour?"blocked":"attention",detail:colourMatched?"Sample colourway matches the existing featured design.":d.designColour?"Sample colourway must match "+d.designColour+".":"No canonical colourway exists for this catalogue record; confirm the physical model and colour manually."},
  {name:"Supplier qualification",state:supplierMatched?"matched":"blocked",detail:supplierMatched?"Current reviewed supplier and factory match the physical sample.":"Supplier qualification must be current and match the sample's legal supplier and factory."},
  {name:"Procurement costing",state:costingMatched?"matched":"blocked",detail:costingMatched?"Reviewed, unexpired GBP estimate links the selected supplier and approved sample.":"A reviewed current costing must pin the current supplier and sample revisions. Legacy or superseded evidence must be reviewed again."},
  {name:"Lot inspection",state:inspectionMatched?"matched":"blocked",detail:d.lotBlocked?"A failed report exists for this supplier and lot. Selecting a separate pass cannot clear the hold.":inspectionMatched?"Reviewed pass record pins this costing revision; no critical defects recorded.":"A reviewed passed inspection for the selected costing revision and matching colourway is required. Stale evidence or quarantine cannot pass."},
  {name:"Physical inventory",state:!p.tracked||p.available<=0?"attention":p.sizeRows>0?"matched":"attention",detail:!p.tracked?"Inventory tracking is disabled.":p.sizeRows>0?p.sizeRows+" verified-size rows; "+p.available+" total available units. Confirm stock belongs to the approved lot.":"Stock is pooled or absent. Confirm actual physical counts and reservation integrity."},
  {name:"Final release decision",state:"manual",detail:"Human review must verify actual signed SKU-level drawings, measurements, material and batch identity, lab evidence, legal labels, photography, approved costs, tax, shipping, returns, price and stock. No record or calculation authorises manufacture, dispatch or publication."}
 ];
}
