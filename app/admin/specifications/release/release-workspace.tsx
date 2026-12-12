"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import type {FactoryRecord} from "@/lib/factory-operations";
import type {SampleRevision} from "@/lib/manufacturing-sample-policy";
import type {EvidenceCheck} from "@/lib/product-release-evidence";
import styles from "../samples/samples.module.css";
const api="/api/admin/product-release";
type Product={sku:string;name:string;active:number};
export default function ReleaseWorkspace(){
 const [products,setProducts]=useState<Product[]>([]);
 const [samples,setSamples]=useState<SampleRevision[]>([]);
 const [costings,setCostings]=useState<FactoryRecord[]>([]);
 const [inspections,setInspections]=useState<FactoryRecord[]>([]);
 const [sku,setSku]=useState("");
 const [sample,setSample]=useState("");
 const [costing,setCosting]=useState("");
 const [inspection,setInspection]=useState("");
 const [checks,setChecks]=useState<EvidenceCheck[]|null>(null);
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState("");
 const load=useCallback(async(signal?:AbortSignal)=>{
  try{
   const read=async(path:string)=>{const r=await fetch(path,{cache:"no-store",signal});const d=await r.json();if(!r.ok)throw Error(d.message||"Register unavailable");return d;};
   const [p,s,c,i]=await Promise.all([read(api),read("/api/admin/manufacturing-samples"),read("/api/admin/factory-operations?kind=costing"),read("/api/admin/factory-operations?kind=inspection")]);
   if(!signal?.aborted){setProducts(p.products);setSamples(s.samples);setCostings(c.records);setInspections(i.records);setError("");}
  }catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:"Read failed");}finally{if(!signal?.aborted)setBusy(false);}
 },[]);
 useEffect(()=>{const c=new AbortController();const timer=window.setTimeout(()=>{void load(c.signal);},0);return()=>{window.clearTimeout(timer);c.abort();};},[load]);
 async function check(){
  if(!sku||busy)return;setBusy(true);setChecks(null);setError("");
  const q=new URLSearchParams({sku});if(sample)q.set("sample",sample);if(costing)q.set("costing",costing);if(inspection)q.set("inspection",inspection);
  try{const r=await fetch(api+"?"+q,{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.message||"Evidence check unavailable");setChecks(d.checks);}catch(e){setError(e instanceof Error?e.message:"Read failed");}finally{setBusy(false);}
 }
 const selectedSamples=samples.filter(s=>s.details.model.trim().toLowerCase()===sku.trim().toLowerCase());
 const selectedCostings=costings.filter(c=>c.details.sampleId===sample);
 const selectedInspections=inspections.filter(i=>i.details.costingId===costing);
 return <div className={styles.layout}><section className={styles.panel}><h2>Evidence selection</h2>
 <p>Latest 200 catalogue SKUs, 50 samples and 100 records per factory register. An absent item may be outside this view.</p>
 <label>Catalogue SKU<select value={sku} disabled={busy} onChange={e=>{setSku(e.target.value);setSample("");setCosting("");setInspection("");setChecks(null);}}><option value="">Select SKU</option>{products.map(p=><option key={p.sku} value={p.sku}>{p.sku} / {p.name}{p.active?"":" (inactive)"}</option>)}</select></label>
 <label>Matching physical sample<select value={sample} disabled={busy||!sku} onChange={e=>{setSample(e.target.value);setCosting("");setInspection("");setChecks(null);}}><option value="">None selected</option>{selectedSamples.map(s=><option key={s.id} value={s.id}>{s.details.model} / {s.details.colourway} / {s.status}</option>)}</select></label>
 <label>Linked costing<select value={costing} disabled={busy||!sample} onChange={e=>{setCosting(e.target.value);setInspection("");setChecks(null);}}><option value="">None selected</option>{selectedCostings.map(c=><option key={c.id} value={c.id}>{c.details.quoteRef} / {c.status}</option>)}</select></label>
 <label>Linked inspection<select value={inspection} disabled={busy||!costing} onChange={e=>{setInspection(e.target.value);setChecks(null);}}><option value="">None selected</option>{selectedInspections.map(i=><option key={i.id} value={i.id}>{i.details.lot} / {i.status}</option>)}</select></label>
 <button type="button" disabled={busy||!sku} onClick={()=>void check()}>Check current evidence</button><button type="button" disabled={busy} onClick={()=>{setBusy(true);setChecks(null);void load();}}>Refresh registers</button>
 <Link href="/admin/specifications/samples">Physical sample register ↗</Link><Link href="/admin/specifications/factory">Supplier and factory register ↗</Link></section>
 <section className={styles.panel}><h2>Current evidence checks</h2>{checks&&<div className={styles.notice}><p><strong>{checks.filter(c=>c.state==="blocked").length} blocked · {checks.filter(c=>c.state==="attention").length} need attention · {checks.filter(c=>c.state==="matched").length} matched</strong></p><p>Manual review remains mandatory. The checks use the latest records and do not authorise publication.</p></div>}{error&&<p className={styles.notice} role="alert">{error}</p>}{busy&&<p role="status">Checking records…</p>}
 {checks?checks.map(c=><article key={c.name} className={styles.history}><b>{c.name} · {c.state==="matched"?"Record matched":c.state==="blocked"?"Missing / blocked":c.state==="attention"?"Needs attention":"Manual verification"}</b><p>{c.detail}</p></article>):<p>Select a catalogue SKU and any supporting records. Missing selections remain blocked, not approved.</p>}
 <p className={styles.notice}>No automated release or go-live decision is issued.</p></section></div>;
}
