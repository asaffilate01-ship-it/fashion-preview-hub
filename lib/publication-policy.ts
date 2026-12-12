export const publicationFields=[["labelRef","Approved labels / care instructions"],["photoRef","Approved product photography"],["safetyRef","Signed technical and safety evidence"],["commercialRef","Approved price, tax, delivery and returns"],["recallRef","Traceability and withdrawal procedure"]] as const;
export type PublicationReferences=Record<(typeof publicationFields)[number][0],string>;
export type PublicationInput={releaseId:string;sku:string;references:PublicationReferences;note:string;confirmed:true};
export type PublicationCandidate={productId:string;sku:string;revision:string;releaseId:string;price:number;quantity:number};
export type PublicationRequest={id:string;candidate:PublicationCandidate;references:PublicationReferences;note:string;requestedBy:string;requestedAt:string;decision:"approved"|"rejected"|null;reviewedBy:string|null;reviewedAt:string|null;reviewNote:string|null;publishedAt:string|null;publishedBy:string|null};
export const publicationId=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function publicationEnabled(env:Record<string,string|undefined>){return env.KALETHON_PUBLICATION_ENABLED==="true"&&env.CHECKOUT_ENABLED?.trim().toLowerCase()==="false";}
function record(x:unknown){if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid request.");return x as Record<string,unknown>;}
function note(x:unknown,min:number,max:number){if(typeof x!=="string"||x.trim().length<min||x.trim().length>max||/[\x00-\x1f]/.test(x))throw Error("Complete required evidence references.");return x.trim();}
export function parsePublicationInput(x:unknown):PublicationInput{
 const v=record(x),refs=record(v.references);
 if(Object.keys(v).sort().join(",")!=="confirmed,note,references,releaseId,sku"||v.confirmed!==true||!publicationId(v.releaseId)||typeof v.sku!=="string"||!/^[A-Z0-9-]{1,120}$/.test(v.sku)||Object.keys(refs).sort().join(",")!==publicationFields.map(([k])=>k).sort().join(","))throw Error("Complete the publication evidence.");
 const references=Object.fromEntries(publicationFields.map(([k])=>[k,note(refs[k],3,180)])) as PublicationReferences;
 return {releaseId:v.releaseId,sku:v.sku,references,note:note(v.note,30,500),confirmed:true};
}
export function parsePublicationReview(x:unknown){const v=record(x);if(!publicationId(v.id)||(v.decision!=="approved"&&v.decision!=="rejected")||Object.keys(v).sort().join(",")!=="decision,id,note")throw Error("Invalid review.");return {id:v.id,decision:v.decision as "approved"|"rejected",note:note(v.note,15,500)};}
export function parsePublicationCommit(x:unknown){const v=record(x);if(!publicationId(v.id)||v.confirmed!==true||Object.keys(v).sort().join(",")!=="confirmed,id,note")throw Error("Explicit publication confirmation required.");return {id:v.id,note:note(v.note,30,500),confirmed:true as const};}
