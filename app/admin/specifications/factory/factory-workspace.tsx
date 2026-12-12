"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {kinds,fields,costingTotal,factoryStatus,qualifiedSupplier,type Kind,type FactoryRecord} from "@/lib/factory-operations";
import type {SampleRevision} from "@/lib/manufacturing-sample-policy";
import styles from "../samples/samples.module.css";
const api="/api/admin/factory-operations";
const titles={supplier:"Supplier qualification",costing:"Procurement costing",inspection:"Batch inspection"};
const caption=(r:FactoryRecord)=>r.details.legalName||r.details.quoteRef||r.details.lot||r.id;
const money=(p:number)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(p/100);
export default function FactoryWorkspace({canProduce,canReview,actor,now}:{canProduce:boolean;canReview:boolean;actor:string;now:string}){
 const [kind,setKind]=useState<Kind>("supplier");
 const [records,setRecords]=useState<FactoryRecord[]>([]);
 const [suppliers,setSuppliers]=useState<FactoryRecord[]>([]);
 const [costings,setCostings]=useState<FactoryRecord[]>([]);
 const [samples,setSamples]=useState<SampleRevision[]>([]);
 const [selected,setSelected]=useState<FactoryRecord|null>(null);
 const [history,setHistory]=useState<FactoryRecord[]>([]);
 const [form,setForm]=useState<Record<string,string>>({});
 const [note,setNote]=useState("");
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [creating,setCreating]=useState(false);
 const [query,setQuery]=useState("");
 const load=useCallback(async(signal?:AbortSignal)=>{
  try{
   const read=async(path:string)=>{const r=await fetch(path,{cache:"no-store",signal});const data=await r.json();if(!r.ok)throw Error(data.message||"Register unavailable");return data;};
   const [s,c,i,p]=await Promise.all([read(api+"?kind=supplier"),read(api+"?kind=costing"),read(api+"?kind=inspection"),read("/api/admin/manufacturing-samples")]);
   if(!signal?.aborted){setSuppliers(s.records);setCostings(c.records);setSamples(p.samples);setRecords(({supplier:s.records,costing:c.records,inspection:i.records})[kind]);setError("");}
  }catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:"Register unavailable");}finally{if(!signal?.aborted)setLoading(false);}
 },[kind]);
 useEffect(()=>{const c=new AbortController();const timer=window.setTimeout(()=>{void load(c.signal);},0);return()=>{window.clearTimeout(timer);c.abort();};},[load]);
 function switchKind(next:Kind){setKind(next);setSelected(null);setHistory([]);setCreating(false);setForm({});setNote("");setQuery("");setRecords([]);setLoading(true);setMessage("");}
 async function select(r:FactoryRecord){setSelected(r);setCreating(false);setNote("");setHistory([]);setBusy(true);setMessage("");setError("");try{const response=await fetch(api+"?id="+encodeURIComponent(r.id),{cache:"no-store"});const data=await response.json();if(!response.ok)throw Error(data.message);setHistory(data.history);if(data.history[0])setSelected(data.history[0]);}catch(e){setError(e instanceof Error?e.message:"History unavailable");}finally{setBusy(false);}}
 async function act(action:string){if(busy)return;setBusy(true);setError("");setMessage("");try{const response=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,kind,id:selected?.id,version:selected?.version,details:form,note})});const data=await response.json();if(!response.ok)throw Error(data.message||"Save failed");const r=data.record as FactoryRecord;setSelected(r);setCreating(false);setNote("");setMessage("Saved revision "+r.version+" — "+factoryStatus(r,now));await load();const h=await fetch(api+"?id="+encodeURIComponent(r.id),{cache:"no-store"});if(h.ok)setHistory((await h.json()).history);}catch(e){setError(e instanceof Error?e.message:"Save failed");}finally{setBusy(false);}}
 const qualified=suppliers.filter(s=>qualifiedSupplier(s,now));
 const supplier=qualified.find(s=>s.id===form.supplierId);
 const approved=samples.filter(s=>s.status==="sample-approved"&&supplier&&s.details.supplier.trim().toLowerCase()===supplier.details.legalName.trim().toLowerCase()&&s.details.factory.trim().toLowerCase()===supplier.details.factory.trim().toLowerCase());
 const shown=records.filter(r=>JSON.stringify(r.details).toLowerCase().includes(query.trim().toLowerCase()));
 const isReviewer=Boolean(canReview&&selected?.status==="submitted"&&selected.createdBy!==actor&&selected.actor!==actor);
 let total:null|ReturnType<typeof costingTotal>=null;
 try{if(kind==="costing")total=costingTotal(creating?form:selected?.details??{});}catch{/* incomplete draft */}
 const update=(key:string,value:string)=>setForm(prev=>({...prev,[key]:value,...(key==="supplierId"?{sampleId:""}:{})}));
 return <div className={styles.layout}>
 <section className={styles.panel}><h2>Operations</h2><label>Workspace<select value={kind} disabled={busy} onChange={e=>switchKind(e.target.value as Kind)}>{kinds.map(k=><option key={k} value={k}>{titles[k]}</option>)}</select></label>
 <p>{qualified.length} current qualified suppliers · {costings.filter(r=>r.status==="reviewed").length} reviewed costings. Counts cover the latest 100 records per type.</p>
 <label>Find records<input value={query} maxLength={120} onChange={e=>setQuery(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>void load()}>Refresh records</button>
 {canProduce&&<button type="button" disabled={busy} onClick={()=>{setCreating(true);setSelected(null);setForm(Object.fromEntries(fields[kind].map(([k])=>[k,""])));setHistory([]);setNote("");setMessage("");}}>New {kind} draft</button>}
 {loading?<p role="status">Loading records…</p>:!shown.length?<p>No matching records.</p>:null}
 <div className={styles.records}>{shown.map(r=><button key={r.id} type="button" disabled={busy} className={selected?.id===r.id?styles.active:""} onClick={()=>void select(r)}><strong>{caption(r)}</strong><span>{factoryStatus(r,now)}</span><small>Revision {r.version}</small></button>)}</div></section>
 <section className={styles.panel}><h2>{creating?"New "+titles[kind].toLowerCase():selected?caption(selected):titles[kind]}</h2>
 {error&&<p role="alert" className={styles.notice}>{error}</p>}{message&&<p role="status">{message}</p>}
 {creating&&<><fieldset disabled={busy} className={styles.fields}><legend>Evidence and planning details</legend>{fields[kind].map(([key,label])=><label key={key}>{label}{key==="supplierId"?<select value={form[key]??""} onChange={e=>update(key,e.target.value)}><option value="">Choose qualified supplier</option>{qualified.map(s=><option key={s.id} value={s.id}>{caption(s)} / {s.details.factory}</option>)}</select>:key==="sampleId"?<select value={form[key]??""} onChange={e=>update(key,e.target.value)}><option value="">Choose approved matching sample</option>{approved.map(s=><option key={s.id} value={s.id}>{s.details.model} / {s.details.colourway}</option>)}</select>:key==="costingId"?<select value={form[key]??""} onChange={e=>update(key,e.target.value)}><option value="">Choose reviewed costing</option>{costings.filter(c=>c.status==="reviewed").map(c=><option key={c.id} value={c.id}>{caption(c)}</option>)}</select>:key==="decision"?<select value={form[key]??""} onChange={e=>update(key,e.target.value)}><option value="">Choose documented result</option><option value="pass">Pass</option><option value="fail">Fail</option></select>:<input value={form[key]??""} maxLength={300} type={key==="validUntil"?"date":"text"} inputMode={/Pence$|^(quantity|received|examined|critical|major|minor)$/.test(key)?"numeric":undefined} onChange={e=>update(key,e.target.value)}/>}</label>)}</fieldset>
 {kind==="costing"&&<p>Supplier and approved sample must match exactly. Amounts are GBP pence (e.g. 1250 = £12.50). Estimates do not establish tax or duty treatment.</p>}
 {kind==="inspection"&&<p>Count each defective unit once at the highest severity. Attach a signed inspection report and sampling plan. Any critical defect requires fail. Failed reports remain recordable after suspension; a failed lot blocks subsequent pass records. No automatic AQL decision or stock receipt.</p>}
 <button type="button" disabled={busy||fields[kind].some(([k])=>!form[k]?.trim())} onClick={()=>void act("create")}>Save immutable draft</button></>}
 {total&&<p>Estimated total <b>{money(total.total)}</b> · {total.qty} units · {money(total.unitEquivalent)} per unit (rounded up; excludes unrecorded tax/duties).</p>}
 {selected&&<><p className={styles.notice}>{factoryStatus(selected,now)} · Revision {selected.version}</p><dl className={styles.fields}>{fields[kind].map(([k,label])=><div key={k}><dt><b>{label}</b></dt><dd style={{overflowWrap:"anywhere"}}>{selected.details[k]}</dd></div>)}</dl>
 {selected.kind==="costing"&&selected.status==="reviewed"&&<a className={styles.notice} href={"/api/admin/factory-operations/worksheet?id="+encodeURIComponent(selected.id)}>Download current internal procurement worksheet ↗</a>}
 {canProduce&&selected.status==="draft"&&<button type="button" disabled={busy} onClick={()=>void act("submit")}>Submit for independent review</button>}
 {(isReviewer||canReview&&selected.kind==="supplier"&&selected.status==="reviewed")&&<div className={styles.review}><label>Review decision / supporting reason<textarea value={note} maxLength={300} onChange={e=>setNote(e.target.value)}/></label><p>Verify actual evidence before recording a decision. This is not authorisation to purchase, ship or release stock.</p><div className={styles.actions}>{isReviewer?<><button type="button" disabled={busy||!note.trim()} onClick={()=>void act("reject")}>Reject record</button><button type="button" disabled={busy||!note.trim()} onClick={()=>void act("review")}>Record review</button></>:<button type="button" disabled={busy||!note.trim()} onClick={()=>void act("suspend")}>Suspend qualification</button>}</div></div>}
 <h3>Revision history</h3>{history.map(h=><article key={h.version} className={styles.history}><b>Revision {h.version} · {h.status}</b><small>{h.at} / {h.actor}</small><p>{h.note}</p></article>)}<p>To correct an immutable draft, create a new record and retain the old history.</p></>}
 {!creating&&!selected&&<p>Choose an existing record or create a draft. <Link href="/admin/specifications/samples">Open approved sample register ↗</Link></p>}
 </section></div>;
}
