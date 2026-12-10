"use client";
import {useState} from "react";
import {assessSizeStock,stockPlanCsv,type StockPlan} from "@/lib/size-stock-plan";
import styles from "../readiness/readiness.module.css";
type Plan=StockPlan&{name:string};
export default function SizeStockForm({plans}:{plans:Plan[]}){
  const [sku,setSku]=useState("");
  const [counts,setCounts]=useState<Record<string,string>>({});
  const plan=plans.find(p=>p.sku===sku);
  const result=plan?assessSizeStock(plan,counts):null;
  function download(){
    if(!plan||!result?.balanced)return;
    const url=URL.createObjectURL(new Blob([stockPlanCsv(plan,counts)],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="kalethon-size-count-"+plan.sku.replace(/[^a-zA-Z0-9-]/g,"-")+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className={styles.check} style={{maxWidth:760}}><label>Colourway <select value={sku} onChange={e=>{setSku(e.target.value);setCounts({});}} style={{display:"block",width:"100%",minHeight:44,border:"1px solid #b9b1a6",padding:8}}><option value="">Choose a design</option>{plans.map(p=><option key={p.sku} value={p.sku}>{p.name}</option>)}</select></label>
    {plan&&result&&<><p>{plan.onHand} on hand · {plan.reserved} reserved · {result.total} counted</p>{!result.eligible&&<p role="status">Existing reservations or multiple inventory rows require manual reconciliation before export.</p>}<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(100px,1fr))",gap:12}}>{plan.sizes.map(size=><label key={size}>{size}<input type="number" inputMode="numeric" min={0} max={1000000} step={1} value={counts[size]??""} onChange={e=>setCounts(v=>({...v,[size]:e.target.value}))} style={{width:"100%",minHeight:44,border:"1px solid #b9b1a6",padding:8}}/></label>)}</div>
    <p role="status">{result.balanced?"Physical counts balance. Export for review.":"Enter an explicit count for every size. The total must match pooled stock."}</p><button type="button" disabled={!result.balanced} onClick={download} style={{minHeight:44,border:"1px solid #7b836f",padding:10}}>Export reconciliation CSV</button></>}</section>;
}
