"use client";
import {useState} from "react";
import {commonQualityRules,factoryBrief,filterManufacturingSpecs,manufacturingReferences,specGroups,stitchProfiles,type ManufacturingSpec} from "@/lib/manufacturing-specs";
import styles from "./specifications.module.css";
import Link from "next/link";
import {measurementsForFamily,familyMeasurementBrief} from "@/lib/manufacturing-measurements";
export default function SpecificationLibrary(){
 const [group,setGroup]=useState("");
 const [query,setQuery]=useState("");
 const [selected,setSelected]=useState("");
 const results=filterManufacturingSpecs(group,query);
 function download(s:ManufacturingSpec){
  const url=URL.createObjectURL(new Blob([factoryBrief(s),"\n\n",familyMeasurementBrief(s.id)],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=s.id+"-factory-brief-v0.2.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className={styles.library}>
  <section className={styles.controls} aria-label="Filter technical specifications">
   <label>Department<select value={group} onChange={e=>{setGroup(e.target.value);setSelected("");}}><option value="">All departments</option>{specGroups.map(g=><option key={g}>{g}</option>)}</select></label>
   <label>Search products<input value={query} maxLength={120} onChange={e=>{setQuery(e.target.value);setSelected("");}} placeholder="Hoodie, leather, cricket…"/></label>
   <p role="status">{results.length} draft specifications</p>
  </section>
  <details className={styles.common}><summary>Common quality rules — materials, stitching, printing, testing and approval</summary>{commonQualityRules.map(([title,rule])=><section key={title}><h3>{title}</h3><p>{rule}</p></section>)}</details>
  <section className={styles.grid} aria-label="Factory product briefs">{results.map(s=>{
   const p=stitchProfiles[s.profile];const open=selected===s.id;
   return <article key={s.id} className={styles.card}><div className={styles.kicker}>{s.id} / {s.group}</div><h2>{s.name}</h2><p className={styles.status}>{s.stage}</p><p><b>Material:</b> {s.material}</p><p><b>Weight / thickness:</b> {s.weight}</p><button type="button" aria-expanded={open} aria-controls={open?s.id+"-detail":undefined} onClick={()=>setSelected(open?"":s.id)}>{open?"Close specification":"View full specification"}</button>
   {open&&<div id={s.id+"-detail"} className={styles.details}>{[["Fit / range",s.fit],["Construction",s.construction],["Stitching",s.sewing??p.seams],["Thread / needle",s.sewing?"See product-specific sewing schedule; verify through sew trial.":p.thread],["Branding",s.decoration],["Product QC",s.quality??p.quality]].map(([label,value])=><section key={label}><h3>{label}</h3><p>{value}</p></section>)}{measurementsForFamily(s.id).map(block=><Link key={block.id} href={"/admin/specifications/measurements?block="+encodeURIComponent(block.id)} className={styles.measurementLink}>{block.id} · {block.name} · draft graded measurements ↗</Link>)}<p>Required attachments: signed BOM, measurement chart or drawing, artwork, approved sample and lab reports.</p><button type="button" onClick={()=>download(s)}>Download factory brief</button></div>}
   </article>;
  })}</section>
  {!results.length&&<p>No matching product. Change the department or search.</p>}
  <details className={styles.common}><summary>Reference methods and brand benchmarks</summary>{manufacturingReferences.map(([label,url])=><p key={url}><a href={url} target="_blank" rel="noreferrer">{label} ↗</a></p>)}</details>
 </div>;
}
