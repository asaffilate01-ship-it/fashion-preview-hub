"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {receiptState,type Receipt} from "@/lib/warehouse-receipts";
import type {FactoryRecord} from "@/lib/factory-operations";
import styles from "../samples/samples.module.css";
const api="/api/admin/warehouse-receipts";
const initial={costingId:"",deliveryRef:"",lineRef:"",lot:"",location:"",quantity:"",reportRef:""};
const fields=[["deliveryRef","Delivery note / packing list"],["lineRef","Delivery line reference"],["lot","Physical batch / lot"],["location","Segregated warehouse / bin"],["quantity","Units received"],["reportRef","Arrival document reference"]] as const;
export default function ReceivingWorkspace({canReceive,canReview,actor}:{canReceive:boolean;canReview:boolean;actor:string}){
 const [rows,setRows]=useState<Receipt[]>([]),[costs,setCosts]=useState<FactoryRecord[]>([]),[selected,setSelected]=useState(""),[form,setForm]=useState(initial),[query,setQuery]=useState(""),[busy,setBusy]=useState(true),[error,setError]=useState(""),[message,setMessage]=useState(""),[counted,setCounted]=useState(""),[damaged,setDamaged]=useState(""),[note,setNote]=useState("");
 const load=useCallback(async(signal?:AbortSignal)=>{
  try{
   const read=async(path:string)=>{const r=await fetch(path,{cache:"no-store",signal});const d=await r.json();if(!r.ok)throw Error(d.message||"Register unavailable");return d;};
   const [receipts,costings]=await Promise.all([read(api),read("/api/admin/factory-operations?kind=costing")]);
   if(!signal?.aborted){setRows(receipts.receipts);setCosts(costings.records.filter((r:FactoryRecord)=>r.status==="reviewed"));setError("");}
  }catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:"Register unavailable");}finally{if(!signal?.aborted)setBusy(false);}
 },[]);
 useEffect(()=>{const c=new AbortController();const timer=window.setTimeout(()=>void load(c.signal),0);return()=>{window.clearTimeout(timer);c.abort();};},[load]);
 const current=rows.find(r=>r.id===selected),filtered=rows.filter(r=>[r.model,r.details.deliveryRef,r.details.lot,r.details.location,r.details.lineRef].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 function choose(id:string){setSelected(id);setCounted("");setDamaged("");setNote("");setMessage("");setError("");}
 async function submit(action:"receive"|"review"){
  if(busy)return;setBusy(true);setError("");setMessage("");
  const details=action==="receive"?{...form,quantity:Number(form.quantity)}:{counted:Number(counted),damaged:Number(damaged),note};
  try{const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,id:selected,details})});const d=await r.json();if(!r.ok)throw Error(d.message||"Record failed");setSelected(d.receipt.id);setForm(initial);setCounted("");setDamaged("");setNote("");setMessage("Record saved. Goods remain held.");await load();}
  catch(e){setError(e instanceof Error?e.message:"Record failed");}finally{setBusy(false);}
 }
 const selectedCost=costs.find(c=>c.id===form.costingId);
 return <div className={styles.layout}>
 <section className={styles.panel}><h2>Held delivery lines</h2><p>Latest 100 receipts. Quantities are reported arrivals, not available inventory.</p><label>Find by delivery, model or lot<input value={query} maxLength={100} onChange={e=>setQuery(e.target.value)}/></label><button type="button" disabled={busy} onClick={()=>{setBusy(true);void load();}}>Refresh</button>{canReceive&&<button type="button" disabled={busy} onClick={()=>choose("")}>Record new arrival</button>}
 {busy&&<p role="status">Reading register…</p>}{!busy&&!filtered.length&&<p>No matching receipts.</p>}
 <div className={styles.records}>{filtered.map(r=><button key={r.id} type="button" disabled={busy} className={selected===r.id?styles.active:""} onClick={()=>choose(r.id)}><strong>{r.model} / {r.details.lot}</strong><span>{r.details.quantity} units · {r.details.deliveryRef}</span><small>{receiptState(r)}</small></button>)}</div></section>
 <section className={styles.panel}><h2>{current?current.model:"Record a physical arrival"}</h2>{error&&<p className={styles.notice} role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 {current?<><p className={styles.notice}>{receiptState(current)}. Do not release to available inventory.</p><dl className={styles.fields}>{[["Delivery / line",current.details.deliveryRef+" / "+current.details.lineRef],["Lot",current.details.lot],["Location",current.details.location],["Reported quantity",String(current.details.quantity)],["Total reported for costing",String(current.totalReported)],["Planned costing quantity",String(current.planned)],["Pinned sample revision",current.sampleVersion?String(current.sampleVersion):"Unpinned legacy record"],["Arrival evidence",current.details.reportRef],["Received by",current.receivedBy],["Recorded at",current.receivedAt],["Counted units",current.counted===null?"Pending":String(current.counted)],["Damaged units",current.damaged===null?"Pending":String(current.damaged)],["Reviewer",current.reviewedBy??"Pending"],["Review note",current.reviewNote??"Pending"]].map(([k,v])=><div key={k}><dt><b>{k}</b></dt><dd style={{overflowWrap:"anywhere"}}>{v}</dd></div>)}</dl>
 {current.sampleVersion===0&&<p className={styles.notice}>Legacy costing has no approved sample revision pin. Identify the physical model and investigate; count confirmation does not validate product identity.</p>}
 {current.totalReported>current.planned&&<p className={styles.notice}>Over-delivery against the reviewed estimate. Investigate before any future stock or payment approval.</p>}
 {canReview&&!current.reviewedBy&&current.receivedBy!==actor&&<fieldset disabled={busy} className={styles.fields}><legend>Independent physical count</legend><label>Counted units<input type="number" min="0" max="100000" step="1" value={counted} onChange={e=>setCounted(e.target.value)}/></label><label>Damaged units<input type="number" min="0" max="100000" step="1" value={damaged} onChange={e=>setDamaged(e.target.value)}/></label><label className={styles.wide}>Count evidence / explanation<textarea maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label><button type="button" disabled={busy||counted===""||damaged===""||note.trim().length<15} onClick={()=>void submit("review")}>Record independent count</button></fieldset>}
 {!current.reviewedBy&&current.receivedBy===actor&&<p>Another authorised reviewer must check this arrival.</p>}</>:canReceive?<><fieldset className={styles.fields} disabled={busy}><legend>Receipt evidence</legend><label className={styles.wide}>Reviewed costing<select value={form.costingId} onChange={e=>setForm(v=>({...v,costingId:e.target.value}))}><option value="">Select reviewed costing</option>{costs.map(c=><option value={c.id} key={c.id}>{c.details.quoteRef} / {c.details.quantity} planned units</option>)}</select></label>{fields.map(([k,label])=><label key={k}>{label}<input value={form[k]} maxLength={k==="reportRef"?250:100} type={k==="quantity"?"number":"text"} min={k==="quantity"?1:undefined} step={k==="quantity"?1:undefined} onChange={e=>setForm(v=>({...v,[k]:e.target.value}))}/></label>)}</fieldset>{selectedCost&&<p>Planned quantity: {selectedCost.details.quantity}. Record the actual count even if it exceeds this estimate.</p>}<button type="button" disabled={busy||Object.values(form).some(v=>!v.trim())} onClick={()=>void submit("receive")}>Record held delivery line</button></>:<p>Select a receipt for independent review.</p>}
 <Link href="/admin/specifications/factory">Supplier and QC evidence ↗</Link>
 </section></div>;
}
