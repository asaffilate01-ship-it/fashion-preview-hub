import type {FactoryRecord} from "./factory-operations";
import type {SampleRevision} from "./manufacturing-sample-policy";
const currentDate=(date:string,now:string)=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&date>=now.slice(0,10);
const qualifiedSupplier=(r:FactoryRecord,now:string)=>r.kind==="supplier"&&r.status==="reviewed"&&currentDate(r.details.validUntil,now);
export type CatalogueEvidenceProduct={id:string;sku:string;slug:string;name:string;active:number;tracked:number;inventoryRows:number;sizeRows:number;available:number};
export type EvidenceCheck={name:string;state:"matched"|"attention"|"blocked"|"manual";detail:string};
export type Dossier={product:CatalogueEvidenceProduct|null;sample:SampleRevision|null;costing:FactoryRecord|null;supplier:FactoryRecord|null;inspection:FactoryRecord|null;designColour:string|null;knownFamily:boolean};
const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
export function releaseChecks(d:Dossier,now:string):EvidenceCheck[]{
 const {product:p,sample:s,costing:c,supplier:v,inspection:i}=d;
 if(!p)return [{name:"Catalogue SKU",state:"blocked",detail:"No existing catalogue SKU matches the selected reference."}];
 const sampleMatched=Boolean(s&&s.status==="sample-approved"&&same(s.details.model,p.sku)&&d.knownFamily);
 const colourMatched=Boolean(sampleMatched&&s&&d.designColour&&same(s.details.colourway,d.designColour));
 const supplierMatched=Boolean(sampleMatched&&s&&v&&qualifiedSupplier(v,now)&&same(v.details.legalName,s.details.supplier)&&same(v.details.factory,s.details.factory));
 const costingMatched=Boolean(supplierMatched&&c&&c.kind==="costing"&&c.status==="reviewed"&&c.details.supplierId===v?.id&&c.details.sampleId===s?.id&&currentDate(c.details.validUntil,now));
 const inspectionMatched=Boolean(costingMatched&&i&&i.kind==="inspection"&&i.status==="reviewed"&&i.details.costingId===c?.id&&i.details.decision==="pass"&&Number(i.details.critical)===0);
 return [
  {name:"Catalogue SKU",state:"matched",detail:p.sku+" / "+p.name+" — "+(p.active?"currently published":"not currently published")+". This check does not change publication."},
  {name:"Physical sample",state:sampleMatched?"matched":"blocked",detail:sampleMatched?"Approved sample matches the exact catalogue SKU and known manufacturing family; revision "+s!.version+".":"A reviewed physical sample using this exact SKU and a known product family is required."},
  {name:"Colourway",state:colourMatched?"matched":"attention",detail:colourMatched?"Sample colourway matches the existing featured design.":d.designColour?"Sample colourway must match "+d.designColour+".":"No canonical colourway exists for this catalogue record; confirm the physical model and colour manually."},
  {name:"Supplier qualification",state:supplierMatched?"matched":"blocked",detail:supplierMatched?"Current reviewed supplier and factory match the physical sample.":"Supplier qualification must be current and match the sample's legal supplier and factory."},
  {name:"Procurement costing",state:costingMatched?"matched":"blocked",detail:costingMatched?"Reviewed, unexpired GBP estimate links the selected supplier and approved sample.":"A reviewed current costing must link the same supplier and sample."},
  {name:"Lot inspection",state:inspectionMatched?"matched":"blocked",detail:inspectionMatched?"Reviewed pass record links this costing; no critical defects recorded.":"A reviewed passed inspection for the selected costing is required. Quarantine or rejected results cannot pass."},
  {name:"Physical inventory",state:!p.tracked||p.available<=0?"attention":p.sizeRows>0?"matched":"attention",detail:!p.tracked?"Inventory tracking is disabled.":p.sizeRows>0?p.sizeRows+" verified-size rows; "+p.available+" total available units. Confirm stock belongs to the approved lot.":"Stock is pooled or absent. Confirm actual physical counts and reservation integrity."},
  {name:"Final release decision",state:"manual",detail:"Human review must verify actual signed SKU-level drawings, measurements, material and batch identity, lab evidence, legal labels, photography, approved costs, tax, shipping, returns, price and stock. No record or calculation authorises manufacture, dispatch or publication."}
 ];
}
