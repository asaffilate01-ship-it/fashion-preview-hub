// Internal records only. No purchase, payment, supplier communication or stock movement.
export const kinds=["supplier","costing","inspection"] as const;
export type Kind=typeof kinds[number];
export type Status="draft"|"submitted"|"reviewed"|"rejected"|"suspended"|"quarantined";
export type FactoryRecord={id:string;kind:Kind;version:number;status:Status;details:Record<string,string>;createdBy:string;actor:string;note:string;at:string};
export const fields={
 supplier:[["legalName","Supplier legal name"],["factory","Factory / site"],["country","Country"],["scope","Product capabilities"],["registration","Registration evidence ref"],["audit","Factory audit evidence ref"],["traceability","Material traceability evidence ref"],["compliance","Applicable compliance evidence ref"],["quality","Quality management evidence ref"],["validUntil","Review valid until (YYYY-MM-DD)"]],
 costing:[["supplierId","Qualified supplier record"],["sampleId","Approved sample record"],["quantity","Planned units"],["unitPence","Unit manufacturing cost (GBP pence)"],["toolingPence","Tooling / setup (GBP pence)"],["freightPence","Estimated freight (GBP pence)"],["otherPence","Other estimated charges (GBP pence)"],["quoteRef","Supplier quote reference"],["validUntil","Quote valid until (YYYY-MM-DD)"]],
 inspection:[["costingId","Reviewed costing record"],["lot","Supplier batch / lot"],["received","Units presented for inspection"],["examined","Units inspected"],["critical","Critical defects observed"],["major","Major defective units"],["minor","Minor defective units"],["report","Signed inspection report reference"],["decision","Inspector decision (pass / fail)"],["plan","Sampling plan / acceptance criteria reference"]]
} as const;
export function isKind(x:unknown):x is Kind{return typeof x==="string"&&(kinds as readonly string[]).includes(x);}
export function isRecordId(x:unknown):x is string{return typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);}
function field(x:unknown){if(typeof x!=="string"||x.trim().length===0||x.trim().length>300||/[\x00-\x1f]/.test(x))throw Error("Enter all required fields (maximum 300 characters).");return x.trim();}
function integer(x:string,max:number,min=0){if(!/^(0|[1-9]\d*)$/.test(x)||!Number.isSafeInteger(Number(x))||Number(x)<min||Number(x)>max)throw Error("Enter whole numbers within the permitted limits.");return Number(x);}
export function validDate(date:string,now:string){return /^\d{4}-\d{2}-\d{2}$/.test(date)&&!isNaN(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date&&date>=now.slice(0,10);}
export function costingTotal(d:Record<string,string>){
 const qty=integer(d.quantity,100000,1);
 const total=qty*integer(d.unitPence,10000000,1)+integer(d.toolingPence,100000000)+integer(d.freightPence,100000000)+integer(d.otherPence,100000000);
 if(!Number.isSafeInteger(total))throw Error("Costing exceeds numeric limits.");
 return {qty,total,unitEquivalent:Math.ceil(total/qty)};
}
export function validateDetails(kind:Kind,input:unknown,now:string){
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid record details.");
 const x=input as Record<string,unknown>;
 const d=Object.fromEntries(fields[kind].map(([key])=>[key,field(x[key])]));
 if(kind==="supplier"||kind==="costing"){if(!validDate(d.validUntil,now))throw Error("Valid-until date must be a real date today or later.");}
 if(kind==="costing"){if(!isRecordId(d.supplierId)||!isRecordId(d.sampleId))throw Error("Choose valid supplier and sample IDs.");costingTotal(d);}
 if(kind==="inspection"){
  if(!isRecordId(d.costingId))throw Error("Choose a valid costing ID.");
  const received=integer(d.received,100000,1),examined=integer(d.examined,received,1);
  const critical=integer(d.critical,examined),major=integer(d.major,examined),minor=integer(d.minor,examined);
  if(critical+major+minor>examined)throw Error("Classify each defective unit once by its most severe defect.");
  if(!["pass","fail"].includes(d.decision))throw Error("Choose pass or fail based on the signed inspection report.");
  if(critical&&d.decision!=="fail")throw Error("Critical defects require a failed inspection.");
 }
 return d;
}
export function transitionRecord(r:FactoryRecord,action:unknown,staff:{actor:string;production:boolean;reviewer:boolean;note:unknown},now:string):FactoryRecord{
 const actor=staff.actor.trim().toLowerCase();
 if(!actor)throw Error("Staff identity required.");
 let status:Status;
 if(action==="submit"){
  if(!staff.production||r.status!=="draft")throw Error("Only production staff can submit a draft.");
  status="submitted";
 }else if(action==="review"||action==="reject"){
  if(!staff.reviewer||r.status!=="submitted"||r.createdBy===actor||r.actor===actor)throw Error("An independent authorised reviewer is required.");
  status=action==="reject"?"rejected":r.kind==="inspection"&&r.details.decision==="fail"?"quarantined":"reviewed";
 }else if(action==="suspend"){
  if(!staff.reviewer||r.kind!=="supplier"||r.status!=="reviewed")throw Error("Only an authorised reviewer can suspend a qualified supplier.");
  status="suspended";
 }else throw Error("Unknown record action.");
 const note=action==="submit"?"Submitted for independent review":field(staff.note);
 if(status==="submitted"||status==="reviewed")validateDetails(r.kind,r.details,now);
 return {...r,version:r.version+1,status,actor,note,at:now};
}
export function qualifiedSupplier(r:FactoryRecord|null,now:string){return Boolean(r&&r.kind==="supplier"&&r.status==="reviewed"&&validDate(r.details.validUntil,now));}
export function factoryStatus(r:FactoryRecord,now:string){
 if(r.kind==="supplier"&&r.status==="reviewed")return qualifiedSupplier(r,now)?"Qualified (review recorded)":"Qualification expired";
 if(r.kind==="costing"&&r.status==="reviewed")return validDate(r.details.validUntil,now)?"Cost reviewed — not an order":"Quote expired";
 if(r.kind==="inspection"&&r.status==="reviewed")return "Inspection reviewed — no stock release";
 if(r.status==="quarantined")return "Quarantine recorded — no stock release";
 return r.status;
}
