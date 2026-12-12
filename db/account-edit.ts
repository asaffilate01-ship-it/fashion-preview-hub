import type {AccountEditSnapshot,EditCommand} from "@/lib/account-edit-policy";
type EditRow={revision:number;slugs_json:string};
type PreferenceRow={revision:number;opted_in:number;updated_at:string};
export async function readAccountEdit(db:D1Database,email:string,known:ReadonlySet<string>):Promise<AccountEditSnapshot>{
 const [edit,launch]=await Promise.all([
 db.prepare("SELECT revision,slugs_json FROM commerce_customer_edits WHERE customer_email=?").bind(email).first<EditRow>(),
 db.prepare("SELECT revision,opted_in,updated_at FROM commerce_launch_preferences WHERE customer_email=?").bind(email).first<PreferenceRow>()]);
 const saved:unknown=edit?JSON.parse(edit.slugs_json):[];
 if(!Array.isArray(saved))throw Error("Invalid saved record.");
 return {edit:{revision:edit?.revision??0,slugs:[...new Set(saved.filter((s):s is string=>typeof s==="string"&&known.has(s)))].slice(0,50)},launch:{revision:launch?.revision??0,optedIn:launch?.opted_in===1,updatedAt:launch?.updated_at??null}};
}
export async function writeAccountEdit(db:D1Database,email:string,cmd:EditCommand,now:string){
 let result;
 if(cmd.action==="edit"){
  const value=JSON.stringify(cmd.slugs);
  result=cmd.revision===0?await db.prepare("INSERT INTO commerce_customer_edits(customer_email,revision,slugs_json,updated_at) VALUES(?,1,?,?) ON CONFLICT(customer_email) DO NOTHING").bind(email,value,now).run():await db.prepare("UPDATE commerce_customer_edits SET revision=revision+1,slugs_json=?,updated_at=? WHERE customer_email=? AND revision=?").bind(value,now,email,cmd.revision).run();
 }else if(!cmd.optedIn){
  // Withdrawal is accepted even from a stale device. Re-consent requires current revision.
  result=await db.prepare("INSERT INTO commerce_launch_preferences(customer_email,revision,opted_in,consent_version,updated_at) VALUES(?,1,0,?,?) ON CONFLICT(customer_email) DO UPDATE SET revision=revision+1,opted_in=0,consent_version=excluded.consent_version,updated_at=excluded.updated_at").bind(email,cmd.consentVersion,now).run();
 }else{
  result=cmd.revision===0?await db.prepare("INSERT INTO commerce_launch_preferences(customer_email,revision,opted_in,consent_version,updated_at) VALUES(?,1,1,?,?) ON CONFLICT(customer_email) DO NOTHING").bind(email,cmd.consentVersion,now).run():await db.prepare("UPDATE commerce_launch_preferences SET revision=revision+1,opted_in=1,consent_version=?,updated_at=? WHERE customer_email=? AND revision=?").bind(cmd.consentVersion,now,email,cmd.revision).run();
 }
 return result.meta?.changes===1;
}
