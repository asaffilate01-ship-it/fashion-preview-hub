"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {manufacturingSpecs} from "@/lib/manufacturing-specs";
import {measurementsForFamily} from "@/lib/manufacturing-measurements";
import {emptyDetails,evidenceFields,missingEvidence,type SampleDetails,type SampleRevision} from "@/lib/manufacturing-sample-policy";
import styles from "./samples.module.css";
const api="/api/admin/manufacturing-samples";
const fields=[["model","Model / SKU reference"],["colourway","Colourway"],["supplier","Supplier legal name"],["factory","Factory / location"],["revision","Pattern / sample revision"],["sizeSet","Size set / fit block"],["materialLot","Mill / tannery / material lot"]] as const;
export default function SampleRegister({canProduce,canReview,actor}:{canProduce:boolean;canReview:boolean;actor:string}){
 const [samples,setSamples]=useState<SampleRevision[]>([]);
 const [selected,setSelected]=useState<SampleRevision|null>(null);
 const [history,setHistory]=useState<SampleRevision[]>([]);
 const [form,setForm]=useState<SampleDetails>(emptyDetails);
 const [note,setNote]=useState("");
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [creating,setCreating]=useState(false);
 const load=useCallback(async(signal?:AbortSignal)=>{
  try{const r=await fetch(api,{cache:"no-store",signal});const d=await r.json();if(!r.ok)throw Error(d.message||"Register unavailable");if(!signal?.aborted){setSamples(d.samples);setError("");}}
  catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:"Register unavailable");}finally{if(!signal?.aborted)setLoading(false);}
 },[]);
 useEffect(()=>{const c=new AbortController();const timer=window.setTimeout(()=>{void load(c.signal);},0);return()=>{window.clearTimeout(timer);c.abort();};},[load]);
 const select=async(s:SampleRevision)=>{
  setSelected(s);setCreating(false);setForm(s.details);setNote("");setMessage("");setHistory([]);
  setBusy(true);try{const r=await fetch(api+"?id="+encodeURIComponent(s.id),{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.message);const latest=d.history[0] as SampleRevision|undefined;if(latest){setSelected(latest);setForm(latest.details);}setHistory(d.history);}catch(e){setError(e instanceof Error?e.message:"History unavailable");}finally{setBusy(false);}
 };
 const change=(key:keyof SampleDetails,value:string)=>setForm(v=>({...v,[key]:value}));
 const editable=canProduce&&(creating||selected?.status==="draft"||selected?.status==="changes-requested");
 const review=Boolean(canReview&&selected?.status==="submitted"&&selected.actor!==actor&&selected.createdBy!==actor);
 const blocks=measurementsForFamily(form.family);
 const missing=missingEvidence(form);
 async function save(action:string){
  if(busy)return;setBusy(true);setError("");setMessage("");
  try{const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,id:selected?.id,version:selected?.version,details:form,note})});const d=await r.json();if(!r.ok)throw Error(d.message||"Save failed");const next=d.sample as SampleRevision;setSelected(next);setCreating(false);setForm(next.details);setNote("");setMessage("Saved revision "+next.version+" — "+next.status+". No bulk release.");
  await load();const h=await fetch(api+"?id="+encodeURIComponent(next.id),{cache:"no-store"});if(h.ok)setHistory((await h.json()).history);
  }catch(e){setError(e instanceof Error?e.message:"Save failed");}finally{setBusy(false);}
 }
 return <div className={styles.layout}>
 <section className={styles.panel}><header><h2>Recent samples</h2><button type="button" disabled={busy} onClick={()=>void load()}>Refresh</button></header><p>Latest 50 records.</p>{canProduce&&<button type="button" disabled={busy} onClick={()=>{setCreating(true);setSelected(null);setForm({...emptyDetails,evidence:{...emptyDetails.evidence}});setHistory([]);setMessage("");setNote("");}}>New sample draft</button>}
 {loading&&<p>Loading register…</p>}{!loading&&!samples.length&&<p>No records returned.</p>}
 <div className={styles.records}>{samples.map(s=><button type="button" key={s.id} disabled={busy} className={selected?.id===s.id?styles.active:""} onClick={()=>void select(s)}><strong>{s.details.model}</strong><span>{s.details.family} · {s.status} · rev {s.version}</span><small>{s.details.supplier}</small></button>)}</div></section>
 <section className={styles.panel}><h2>{creating?"New draft":selected?selected.details.model:"Select a sample"}</h2>
 {error&&<p className={styles.notice} role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 {(creating||selected)&&<><p>{creating?"Draft evidence record":selected!.status+" · revision "+selected!.version}</p><fieldset disabled={!editable||busy} className={styles.fields}><legend>Factory and product details</legend>
 <label>Product family<select value={form.family} onChange={e=>{const family=e.target.value;const mapped=measurementsForFamily(family);setForm(v=>({...v,family,block:mapped[0]?.id??"model-specific"}));}}><option value="">Select a family</option>{manufacturingSpecs.map(s=><option key={s.id} value={s.id}>{s.id} / {s.name}</option>)}</select></label>
 <label>Measurement block<select value={form.block} onChange={e=>change("block",e.target.value)}><option value="">Choose block</option>{blocks.length?blocks.map(b=><option key={b.id} value={b.id}>{b.id} / {b.name}</option>):<option value="model-specific">Model-specific drawing</option>}</select></label>
 {fields.map(([k,label])=><label key={k}>{label}<input value={form[k]} maxLength={200} onChange={e=>change(k,e.target.value)}/></label>)}
 <label className={styles.wide}>Notes<textarea value={form.notes} maxLength={1500} onChange={e=>change("notes",e.target.value)}/></label>
 </fieldset>{form.block&&form.block!=="model-specific"&&<Link href={"/admin/specifications/measurements?block="+encodeURIComponent(form.block)}>View draft measurement reference ↗</Link>}
 <fieldset disabled={!editable||busy} className={styles.fields}><legend>Evidence references (document IDs, not actual uploads)</legend>{evidenceFields.map(([key,label])=><label key={key}>{label}<input value={form.evidence[key]} maxLength={300} onChange={e=>setForm(v=>({...v,evidence:{...v.evidence,[key]:e.target.value}}))}/></label>)}</fieldset>
 {editable&&<><p>{missing.length?missing.length+" evidence/detail references outstanding.":"Evidence references complete; physical evidence still requires human verification."}</p><div className={styles.actions}><button type="button" disabled={busy||!form.family||!form.model||!form.supplier||!form.revision} onClick={()=>void save(creating?"create":"save")}>{creating?"Create draft":"Save revision"}</button>{!creating&&<button type="button" disabled={busy||missing.length>0} onClick={()=>void save("submit")}>Submit for review</button>}</div></>}
 {selected?.status==="submitted"&&!review&&<p className={styles.notice}>Waiting for an independent authorised reviewer.</p>}
 {review&&<div className={styles.review}><label>Review decision and evidence assessment<textarea value={note} maxLength={1000} onChange={e=>setNote(e.target.value)}/></label><p>Confirm the actual signed drawings, size samples, lab evidence and QC records outside this register. Approval does not release manufacture.</p><div className={styles.actions}><button type="button" disabled={busy||!note.trim()} onClick={()=>void save("request-changes")}>Request changes</button><button type="button" disabled={busy||!note.trim()} onClick={()=>void save("approve")}>Approve physical sample</button></div></div>}
 {canReview&&selected?.status==="sample-approved"&&selected.createdBy!==actor&&<div className={styles.review}><label>Reason to withdraw sample approval<textarea value={note} maxLength={1000} onChange={e=>setNote(e.target.value)}/></label><p>Withdraw approval when physical evidence is no longer valid. Existing history remains. Related costings need fresh review.</p><button type="button" disabled={busy||!note.trim()} onClick={()=>void save("revoke")}>Withdraw approval / request changes</button></div>}
 <h3>Revision history</h3>{history.map(h=><article key={h.version} className={styles.history}><b>Rev {h.version} · {h.status}</b><small>{h.at} / {h.actor}</small><p>{h.note||"Evidence updated"}</p></article>)}
 </>}
 </section></div>;
}
