"use client";
import {useState} from "react";
import styles from "../readiness/readiness.module.css";
type Plan={sku:string;name:string;sizes:string[];onHand:number;reserved:number;rows:number};
export default function SizeActivationForm({plans,enabled}:{plans:Plan[];enabled:boolean}){
  const [sku,setSku]=useState("");
  const [counts,setCounts]=useState<Record<string,string>>({});
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [converted,setConverted]=useState<string[]>([]);
  const plan=plans.find(p=>p.sku===sku);
  const complete=Boolean(plan&&plan.sizes.every(size=>/^\d+$/.test(counts[size]??"")&&Number(counts[size])<=1000000));
  const total=plan?.sizes.reduce((sum,size)=>sum+Number(counts[size]||0),0)??0;
  const eligible=Boolean(plan&&plan.rows===1&&plan.reserved===0&&!converted.includes(plan.sku));
  async function submit(){
    if(!plan||!enabled||!eligible||!complete||total!==plan.onHand||!confirmed||busy)return;
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/admin/size-stock",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sku,expected:plan.onHand,confirmed,counts:Object.fromEntries(plan.sizes.map(size=>[size,Number(counts[size])]))})});
      const body=await response.json();
      if(!response.ok)throw Error(body.message||"Conversion failed");
      setConverted(v=>[...v,sku]);setMessage("Verified size stock converted. Recheck stock and checkout before reopening orders.");setSku("");setCounts({});setConfirmed(false);
    }catch(error){setMessage(error instanceof Error?error.message:"Conversion failed");}finally{setBusy(false);}
  }
  return <section className={styles.check} style={{maxWidth:760}}><label>Colourway <select value={sku} onChange={e=>{setSku(e.target.value);setCounts({});setConfirmed(false);setMessage("");}} style={{display:"block",width:"100%",minHeight:44,border:"1px solid #b9b1a6",padding:8}}><option value="">Choose a design</option>{plans.map(p=><option key={p.sku} value={p.sku} disabled={p.rows!==1||p.reserved!==0||converted.includes(p.sku)}>{p.name} — {p.rows===1&&p.reserved===0&&!converted.includes(p.sku)?p.onHand+" pooled":"converted or reserved"}</option>)}</select></label>
    {plan&&<><p>{plan.onHand} pooled units · {plan.reserved} reserved · {total} counted</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(100px,1fr))",gap:12}}>{plan.sizes.map(size=><label key={size}>{size}<input type="number" inputMode="numeric" min={0} max={1000000} step={1} value={counts[size]??""} onChange={e=>{setCounts(v=>({...v,[size]:e.target.value}));setConfirmed(false);}} style={{width:"100%",minHeight:44,border:"1px solid #b9b1a6",padding:8}}/></label>)}</div>
    <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I counted every size and confirmed all provider sessions have settled.</label>
    <button type="button" disabled={!enabled||!eligible||!complete||total!==plan.onHand||!confirmed||busy} onClick={()=>void submit()} style={{minHeight:44,border:"1px solid #7b836f",padding:10}}>Convert exact size stock</button></>}
    <p role="status">{message}</p></section>;
}
