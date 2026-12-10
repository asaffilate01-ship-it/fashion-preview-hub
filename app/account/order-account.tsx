"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {returnReasons,type AccountOrder,type AccountCursor} from "@/lib/customer-account-policy";
import styles from "./account.module.css";
const money=(n:number,currency:string)=>{try{return new Intl.NumberFormat("en-GB",{style:"currency",currency:currency.toUpperCase()}).format(n/100);}catch{return (n/100).toFixed(2)+" "+currency.toUpperCase();}};
const display=(value:string)=>value.replace(/_/g," ");
export default function OrderAccount(){
 const [orders,setOrders]=useState<AccountOrder[]>([]);
 const [next,setNext]=useState<AccountCursor|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(true);
 const [selected,setSelected]=useState("");
 const [reason,setReason]=useState("");
 const [notes,setNotes]=useState("");
 const [message,setMessage]=useState("");
 const load=useCallback(async(cursor:AccountCursor|null,signal?:AbortSignal)=>{
  const query=cursor?"?"+new URLSearchParams({before:cursor.createdAt,order:cursor.orderNumber}):"";
  try{const response=await fetch("/api/account/orders"+query,{cache:"no-store",signal});const data=await response.json();if(!response.ok)throw Error(data.message||"Order history unavailable");if(!signal?.aborted){setOrders(old=>cursor?[...old,...data.orders.filter((r:AccountOrder)=>!old.some(o=>o.orderNumber===r.orderNumber))]:data.orders);setNext(data.next);setError("");}}
  catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:"Order history unavailable");}finally{if(!signal?.aborted)setBusy(false);}
 },[]);
 useEffect(()=>{const controller=new AbortController();const timer=window.setTimeout(()=>{void load(null,controller.signal);},0);return()=>{window.clearTimeout(timer);controller.abort();};},[load]);
 async function requestReturn(){
  if(busy||!selected||!reason||notes.trim().length<10)return;setBusy(true);setError("");setMessage("");
  try{const response=await fetch("/api/account/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderNumber:selected,reason,notes})});const data=await response.json();if(!response.ok)throw Error(data.message||"Return enquiry unavailable");setOrders(old=>old.map(o=>o.orderNumber===selected?{...o,returnStatus:data.returnStatus}:o));setMessage("A return enquiry is recorded for "+selected+". The team will review it. This is not an authorised refund or return shipping label.");setSelected("");setReason("");setNotes("");}catch(e){setError(e instanceof Error?e.message:"Return enquiry unavailable");}finally{setBusy(false);}
 }
 return <section className={styles.panel}><div className={styles.top}><h2>Order history</h2><button className={styles.secondary} disabled={busy} onClick={()=>{setBusy(true);setSelected("");void load(null);}}>Refresh</button></div>
 {error&&<p role="alert" className={styles.notice}>{error}</p>}{message&&<p role="status" className={styles.notice}>{message}</p>}
 {busy&&!orders.length?<p role="status">Checking your orders…</p>:!orders.length&&!error?<p>No orders currently match your verified email. If you used another email, sign in with that address or <Link href="/contact">contact client services</Link>.</p>:null}
 <div className={styles.orders}>{orders.map(o=><article key={o.orderNumber} className={styles.order}><div><p className={styles.kicker}>{new Date(o.createdAt).toLocaleDateString("en-GB")}</p><h3>{o.orderNumber}</h3><strong>{money(o.total,o.currency)}</strong></div><dl><div><dt>Order</dt><dd>{display(o.status)}</dd></div><div><dt>Payment</dt><dd>{display(o.paymentStatus)}</dd></div><div><dt>Fulfilment</dt><dd>{display(o.fulfilmentStatus)}</dd></div></dl>
 {o.returnStatus?<p>Return enquiry: {display(o.returnStatus)}. <Link href="/contact">Contact the team for further help.</Link></p>:<button type="button" className={styles.secondary} disabled={busy} aria-expanded={selected===o.orderNumber} onClick={()=>{setSelected(selected===o.orderNumber?"":o.orderNumber);setReason("");setNotes("");setMessage("");}}>Request return assistance</button>}
 {selected===o.orderNumber&&<div className={styles.form}><label>Reason<select value={reason} disabled={busy} onChange={e=>setReason(e.target.value)}><option value="">Choose a reason</option>{returnReasons.map(r=><option key={r}>{r}</option>)}</select></label><label>Tell us which item and what happened<textarea value={notes} disabled={busy} maxLength={2000} onChange={e=>setNotes(e.target.value)} placeholder="Do not include card details or other sensitive information."/></label><p>Submitting an enquiry does not limit your statutory rights. You can also contact us directly. Do not ship goods until the team confirms return instructions.</p><button className={styles.action} type="button" disabled={busy||!reason||notes.trim().length<10} onClick={()=>void requestReturn()}>Send return enquiry</button></div>}</article>)}</div>
 {next&&<button type="button" className={styles.secondary} disabled={busy} onClick={()=>{setBusy(true);void load(next);}}>Load earlier orders</button>}
 <p>Fulfilment updates are recorded by our team and may not reflect the carrier&apos;s latest tracking event. For a tracking link, refund or address correction, <Link href="/contact">contact client services</Link>.</p></section>;
}
