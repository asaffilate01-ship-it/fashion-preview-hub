// Staff-only evidence register. Approval means a reviewed physical sample, not production release.
export const evidenceFields=[["bom","Approved BOM / material lot"],["drawing","Signed pattern / engineering drawing"],["fit","Physical fit / size set report"],["lab","Applicable laboratory / compliance reports"],["artwork","Artwork / decoration proof"],["qc","Sample QC / inspection report"]] as const;
export type EvidenceKey=typeof evidenceFields[number][0];
export type SampleDetails={family:string;model:string;colourway:string;supplier:string;factory:string;revision:string;block:string;sizeSet:string;materialLot:string;notes:string;evidence:Record<EvidenceKey,string>};
export type SampleStatus="draft"|"submitted"|"changes-requested"|"sample-approved";
export type SampleRevision={id:string;version:number;status:SampleStatus;details:SampleDetails;createdBy:string;actor:string;note:string;at:string};
export const emptyDetails:SampleDetails={family:"",model:"",colourway:"",supplier:"",factory:"",revision:"",block:"",sizeSet:"",materialLot:"",notes:"",evidence:{bom:"",drawing:"",fit:"",lab:"",artwork:"",qc:""}};
function clean(input:unknown,max=200){return typeof input==="string"&&input.trim().length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(input)?input.trim():null;}
export function validateSampleDetails(input:unknown,allowedFamilies:readonly string[],allowedBlocks:(family:string)=>readonly string[]):SampleDetails{
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid sample details.");
 const x=input as Record<string,unknown>;
 const result={...emptyDetails,evidence:{...emptyDetails.evidence}};
 for(const key of ["family","model","colourway","supplier","factory","revision","block","sizeSet","materialLot","notes"] as const){
  const v=clean(x[key],key==="notes"?1500:200);if(v===null)throw Error("Invalid "+key+".");result[key]=v;
 }
 if(!allowedFamilies.includes(result.family)||!result.model||!result.supplier||!result.revision)throw Error("Choose a product family and enter model, supplier and revision.");
 const blocks=allowedBlocks(result.family);
 if(blocks.length&&!blocks.includes(result.block))throw Error("Choose a measurement block linked to this family.");
 if(!blocks.length&&result.block!=="model-specific")throw Error("A model-specific approved drawing is required for this family.");
 if(!x.evidence||typeof x.evidence!=="object"||Array.isArray(x.evidence))throw Error("Invalid evidence references.");
 const refs=x.evidence as Record<string,unknown>;
 for(const [key] of evidenceFields){const value=clean(refs[key],300);if(value===null)throw Error("Invalid evidence reference.");result.evidence[key]=value;}
 return result;
}
export function missingEvidence(details:SampleDetails){
 const missing:string[]=[];
 for(const key of ["colourway","factory","sizeSet","materialLot"] as const)if(!details[key])missing.push(key);
 for(const [key,label] of evidenceFields)if(!details.evidence[key])missing.push(label);
 return missing;
}
export function transitionSample(current:SampleRevision,action:unknown,input:{actor:string;production:boolean;reviewer:boolean;details?:SampleDetails;note?:unknown}):SampleRevision{
 const actor=input.actor.trim().toLowerCase();
 if(!actor)throw Error("Staff identity required.");
 let status=current.status,details=current.details;
 const note=clean(input.note??"",1000);
 if(note===null)throw Error("Invalid review note.");
 if(action==="save"||action==="submit"){
  if(!input.production||!(status==="draft"||status==="changes-requested")||!input.details)throw Error("Only production staff can edit an open sample revision.");
  details=input.details;
  if(action==="submit"){
   const missing=missingEvidence(details);if(missing.length)throw Error("Complete evidence references before submitting: "+missing.join(", "));
   status="submitted";
  }
 }else if(action==="approve"||action==="request-changes"){
  if(!input.reviewer||status!=="submitted"||actor===current.actor||actor===current.createdBy)throw Error("An independent authorised reviewer must review the submitted sample.");
  if(!note)throw Error("Record the review decision and supporting reason.");
  if(missingEvidence(details).length)throw Error("Incomplete evidence cannot be reviewed.");
  status=action==="approve"?"sample-approved":"changes-requested";
 }else if(action==="revoke"){
  if(!input.reviewer||status!=="sample-approved"||actor===current.createdBy)throw Error("An independent authorised reviewer must withdraw sample approval.");
  if(!note)throw Error("Record the review decision and supporting reason.");
  status="changes-requested";
 }else throw Error("Unknown sample action.");
 return {...current,version:current.version+1,status,details,actor,note,at:new Date().toISOString()};
}
