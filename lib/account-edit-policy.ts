export const ACCOUNT_EDIT_CONSENT_VERSION="launch-email-v1";
export const MAX_ACCOUNT_EDIT=50;
export type AccountEdit={revision:number;slugs:string[]};
export type LaunchPreference={revision:number;optedIn:boolean;updatedAt:string|null};
export type AccountEditSnapshot={edit:AccountEdit;launch:LaunchPreference};
export type EditCommand={action:"edit";revision:number;slugs:string[]}|{action:"launch";revision:number;optedIn:boolean;consentVersion:string};
export function editPilotEnabled(env:Record<string,string|undefined>){
 return env.KALETHON_CUSTOMER_ACCOUNTS_ENABLED==="true"&&env.KALETHON_CUSTOMER_GATEWAY_VERIFIED==="true"&&(env.ADMIN_IDENTITY_PROVIDER||"sites")==="sites"&&env.KALETHON_ACCOUNT_EDIT_ENABLED==="true";
}
export function parseEditCommand(input:unknown,known:ReadonlySet<string>):EditCommand{
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid request.");
 const x=input as Record<string,unknown>;
 if(typeof x.revision!=="number"||!Number.isSafeInteger(x.revision)||x.revision<0||x.revision>=2147483647)throw Error("Invalid revision.");
 if(x.action==="edit"){
  if(Object.keys(x).sort().join(",")!=="action,revision,slugs"||!Array.isArray(x.slugs)||x.slugs.length>MAX_ACCOUNT_EDIT||x.slugs.some(s=>typeof s!=="string"||!known.has(s))||new Set(x.slugs).size!==x.slugs.length)throw Error("Select distinct known designs.");
  return {action:"edit",revision:x.revision,slugs:x.slugs as string[]};
 }
 if(x.action==="launch"){
  if(Object.keys(x).sort().join(",")!=="action,consentVersion,optedIn,revision"||typeof x.optedIn!=="boolean"||x.consentVersion!==ACCOUNT_EDIT_CONSENT_VERSION)throw Error("Confirm the current email preference wording.");
  return {action:"launch",revision:x.revision,optedIn:x.optedIn,consentVersion:ACCOUNT_EDIT_CONSENT_VERSION};
 }
 throw Error("Unknown action.");
}
export function mergeAccountEdit(account:readonly string[],device:readonly string[],known:ReadonlySet<string>){
 return [...new Set([...account,...device].filter(s=>known.has(s)))].slice(0,MAX_ACCOUNT_EDIT);
}
