"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {useSavedEdit} from "@/components/saved-edit";
import {featuredProducts} from "@/lib/featured-products";
import {ACCOUNT_EDIT_CONSENT_VERSION,mergeAccountEdit,type AccountEditSnapshot,type EditCommand} from "@/lib/account-edit-policy";
import styles from "./account.module.css";
const bySlug=new Map(featuredProducts.map(p=>[p.slug,p])),known=new Set(bySlug.keys());
export default function AccountEditPanel(){
 const local=useSavedEdit();
 const [snapshot,setSnapshot]=useState<AccountEditSnapshot|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(""),[message,setMessage]=useState(""),[opt,setOpt]=useState(false);
 const load=useCallback(async(signal?:AbortSignal)=>{
 try{const r=await fetch("/api/account/edit",{cache:"no-store",signal});const data=await r.json();if(!r.ok)throw Error(data.message||"Unavailable");if(!signal?.aborted){setSnapshot(data);setOpt(data.launch.optedIn);setError("");}}
 catch(e){if(!signal?.aborted){setSnapshot(null);setError(e instanceof Error?e.message:"Unavailable");}}finally{if(!signal?.aborted)setBusy(false);}
 },[]);
 useEffect(()=>{const c=new AbortController();const timer=window.setTimeout(()=>void load(c.signal),0);return()=>{window.clearTimeout(timer);c.abort();};},[load]);
 async function save(cmd:EditCommand){
 if(busy||!snapshot)return;setBusy(true);setMessage("");setError("");
 try{const r=await fetch("/api/account/edit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(cmd),cache:"no-store"});const data=await r.json();if(!r.ok){if(r.status===409)setSnapshot(null);throw Error(data.message||"Unavailable");}setSnapshot(data);setOpt(data.launch.optedIn);setMessage(cmd.action==="edit"?"Account edit saved. This browser's edit was not changed.":data.launch.optedIn?"Launch email preference recorded. No campaign has been sent.":"Launch emails are not requested.");}
 catch(e){setError(e instanceof Error?e.message:"Could not save");}finally{setBusy(false);}
 }
 return <section className={styles.panel} id="account-edit"><div className={styles.top}><h2>Your account edit</h2><button type="button" className={styles.secondary} disabled={busy} onClick={()=>{setBusy(true);setMessage("");void load();}}>Refresh</button></div>
 <p>Keep a private edit across signed-in devices. Your existing browser edit remains separate; importing it is optional and never automatically copies private account data to a shared device.</p>
 {error&&<p role="alert" className={styles.notice}>{error}</p>}{message&&<p role="status" className={styles.notice}>{message}</p>}{busy&&!snapshot&&<p role="status">Checking your account edit…</p>}
 {snapshot&&<><div className={styles.top}><p>{snapshot.edit.slugs.length} saved designs in your account</p><Link href="/saved">View browser edit ↗</Link></div>
 {!snapshot.edit.slugs.length&&<p>Your account edit is empty. Add designs from your browser edit when ready.</p>}
 <div className={styles.editList}>{snapshot.edit.slugs.map(slug=><div key={slug}><Link href={"/products/"+slug}>{bySlug.get(slug)?.title??slug}</Link><button className={styles.secondary} type="button" disabled={busy} onClick={()=>void save({action:"edit",revision:snapshot.edit.revision,slugs:snapshot.edit.slugs.filter(s=>s!==slug)})}>Remove</button></div>)}</div>
 <div className={styles.top}><button type="button" className={styles.action} disabled={busy||snapshot.edit.slugs.length>=50||!local.some(s=>!snapshot.edit.slugs.includes(s))} onClick={()=>void save({action:"edit",revision:snapshot.edit.revision,slugs:mergeAccountEdit(snapshot.edit.slugs,local,known)})}>Add browser saved designs</button>{snapshot.edit.slugs.length>0&&<button type="button" className={styles.secondary} disabled={busy} onClick={()=>void save({action:"edit",revision:snapshot.edit.revision,slugs:[]})}>Clear account edit</button>}</div>
 <div className={styles.form}><h3>Launch email preferences</h3><p>Optional product and collection launch emails from KALËTHON. This is separate from order messages and is not a loyalty or discount enrolment.</p><label className={styles.preference}><input type="checkbox" checked={opt} disabled={busy} onChange={e=>setOpt(e.target.checked)}/>I would like KALËTHON to email me about new collections and product launches.</label><button type="button" className={styles.action} disabled={busy||opt===snapshot.launch.optedIn} onClick={()=>void save({action:"launch",revision:snapshot.launch.revision,optedIn:opt,consentVersion:ACCOUNT_EDIT_CONSENT_VERSION})}>Save email preference</button><p>Currently {snapshot.launch.optedIn?"opted in":"not opted in"}. You may withdraw at any time. <Link href="/legal/privacy-policy">Privacy information</Link> · <Link href="/contact">Contact client services</Link>.</p></div></>}
 </section>;
}
