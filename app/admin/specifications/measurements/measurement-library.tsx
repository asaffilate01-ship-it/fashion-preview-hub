"use client";
import {useState} from "react";
import {measurementBlocks,measurementCsv,measurementNotice,fitEase,draftWomenBust,draftMenTopAnchors,draftMenWaistHips,braBands,braCups,gloveMasses,draftHandSizes,leatherDimensions,type MeasurementTable} from "@/lib/manufacturing-measurements";
import {unisexTopSizes,womenBottomSizes,menBottomSizes} from "@/lib/size-charts";
import styles from "./measurements.module.css";

function DataTable({title,head,rows}:{title:string;head:readonly string[];rows:readonly (readonly (string|number|null)[])[]}){
 return <div className={styles.tableWrap} role="region" aria-label={title} tabIndex={0}><table><caption>{title}</caption><thead><tr>{head.map((h,i)=><th scope="col" key={i}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=>j===0?<th scope="row" key={j}>{v}</th>:<td key={j}>{v??"—"}</td>)}</tr>)}</tbody></table></div>;
}
function PomDiagram({table}:{table:MeasurementTable}){
 const isBottom=table.headers[1]==="A Waist"&&table.headers.length===7;
 const skirt=table.headers[1]==="A Waist"&&!isBottom;
 const bra=table.headers.includes("B Band")||table.kind==="b";
 const dress=table.headers[1]==="A Bust"&&!bra;
 const outline=isBottom?"M70 40H210L216 103 202 259H153L140 115 127 259H78L64 103Z":skirt?"M90 42H190L226 224H54Z":bra?"M77 51L98 22 114 28 123 70Q140 92 157 70L166 28 182 22 203 51 192 149H88Z":dress?"M91 30L115 25 123 53Q140 65 157 53L165 25 189 30 173 114 218 250H62L107 114Z":"M56 67L100 36Q140 70 180 36L224 67 250 119 204 137 190 110V258H90V110L76 137 30 119Z";
 const lines=isBottom?[[70,46,210,46,"A"],[68,92,212,92,"B"],[140,49,140,113,"C"],[145,119,153,255,"D"],[79,249,127,249,"E"],[73,119,131,119,"F"]]:skirt?[[90,47,190,47,"A"],[81,91,199,91,"B"],[233,42,233,224,"C"],[54,224,226,224,"D"]]:bra?[[89,100,191,100,"A"],[89,145,191,145,"B"],[211,29,211,149,"C"],[99,26,114,26,"D"],[196,125,196,149,"E"]]:dress?[[107,83,173,83,"A"],[108,114,172,114,"B"],[63,249,217,249,"C"],[230,30,230,250,"D"],[91,22,189,22,"E"]]:[[90,116,190,116,"A"],[90,180,190,180,"B"],[90,252,190,252,"C"],[100,29,180,29,"D"],[265,37,265,258,"E"],[56,68,30,119,"F"]];
 return <figure className={styles.diagram}><svg viewBox="0 0 280 280" role="img" aria-label="Representative flat garment points of measurement, not a cutting pattern"><path d={outline} fill="#e5ded1" stroke="#525a48" strokeWidth="1.5"/>{lines.map(([x1,y1,x2,y2,label])=><g key={label}><path d={`M${x1} ${y1}L${x2} ${y2}`} stroke="#6e1f2d" strokeWidth="1.5" strokeDasharray="4 2"/><circle cx={x1} cy={y1} r="2.3" fill="#6e1f2d"/><circle cx={x2} cy={y2} r="2.3" fill="#6e1f2d"/><text x={(Number(x1)+Number(x2))/2+5} y={(Number(y1)+Number(y2))/2-4} fontSize="10" fontWeight="bold" fill="#6e1f2d">{label}</text></g>)}</svg><figcaption>Illustrative measurement points. The product-specific signed drawing controls all measurements.</figcaption></figure>;
}
export default function MeasurementLibrary({initial}:{initial:string}){
 const [id,setId]=useState(initial);
 const [query,setQuery]=useState("");
 const block=measurementBlocks.find(b=>b.id===id)??measurementBlocks[0];
 const results=measurementBlocks.filter(b=>[b.id,b.name,...b.families].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 function download(table:MeasurementTable){
  const url=URL.createObjectURL(new Blob([measurementCsv(block,table)],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=block.id+"-"+table.kind+"-v0.2-DRAFT.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className={styles.workspace}>
 <details className={styles.panel}><summary>International reference, specialist dimensions and fit rules</summary>
  <p>Body measurements and nominal market labels are reference only. Draft bust/hip/waist anchors are not approved retail sizing.</p>
  <DataTable title="Men / unisex body references (cm)" head={["Size","Chest","UK","EU","USA","Draft chest midpoint","Draft waist","Draft hip"]} rows={unisexTopSizes.map((r,i)=>[r[0],r[1],r[4],r[3],r[5],...draftMenTopAnchors[i]])}/>
  <DataTable title="Women’s body references (cm)" head={["UK","EU","USA","Waist","Hip","Draft bust"]} rows={womenBottomSizes.map((r,i)=>[r[0],r[3],r[4],r[1],r[2],draftWomenBust[i]])}/>
  <DataTable title="Men’s waist references (cm)" head={["UK / USA waist","EU","Waist cm","Draft hip"]} rows={menBottomSizes.map((r,i)=>[r[0],r[2],r[1],draftMenWaistHips[i]])}/>
  <DataTable title="Independent trouser leg codes" head={["Code","Inseam in","Inseam cm"]} rows={[["Short",30,76.2],["Regular",32,81.3],["Long",34,86.4]]}/>
  <DataTable title="Proposed fit development" head={["Fit","Chest / bust full ease","Use"]} rows={fitEase}/>
  <DataTable title="Proposed sports bra band labels" head={["UK / US","EU reference","Draft body underbust cm"]} rows={braBands}/>
  <DataTable title="Indicative cup labels — separate cup development required" head={["UK","EU","US (varies)"]} rows={braCups}/>
  <DataTable title="Boxing glove nominal mass — not a protection or fit rating" head={["oz","g per glove"]} rows={gloveMasses}/>
  <DataTable title="Draft combat hand size — physical fit trial required" head={["Size","Hand circumference cm"]} rows={draftHandSizes}/>
  <DataTable title="Proposed leather model dimensions — external cm" head={["Model","L","H","D","Additional POM"]} rows={leatherDimensions}/>
  <p>Leather dimensions are not approved capacity or protection claims. Starting tolerances: bag dimensions ±0.5 cm; wallets and purses ±0.2 cm. Belt length buckle pin to centre hole; nominal 75–110 cm in 5 cm steps. Exact leather, equipment and protective drawings need engineering review. No guessed cup geometry, safe loads or certification.</p>
 </details>
 <section className={styles.panel} aria-label="Choose prototype measurement block">
 <div className={styles.controls}><label>Search block or family<input value={query} onChange={e=>setQuery(e.target.value)} maxLength={120} placeholder="Hoodie, KL-A01, P-GOLFT…"/></label><label>Measurement block<select value={results.some(r=>r.id===id)?id:""} onChange={e=>setId(e.target.value)}><option value="" disabled>Choose a block</option>{results.map(b=><option key={b.id} value={b.id}>{b.id} / {b.name}</option>)}</select></label></div>
 <p role="status">{results.length} matching blocks. Currently showing {block.name}.</p>
 </section>
 <article className={styles.panel}><p className={styles.kicker}>{block.id} / source PDF p. {block.page}</p><h2>{block.name}</h2><p>{block.fit} · Linked product families: {block.families.join(", ")}</p><p className={styles.warning}>{measurementNotice}</p>
 {block.tables.map(table=><section className={styles.block} key={table.kind}><div className={styles.diagramRow}><PomDiagram table={table}/><div><h3>{table.title}</h3><p>{table.definition}</p><p>Major dimensions ±1.0 cm; small openings and shoulders ±0.5 cm unless the signed drawing is stricter. Grade increments are differences between adjacent rows.</p><button type="button" onClick={()=>download(table)}>Export draft measurement CSV</button></div></div>
 <DataTable title={table.title+" — finished targets (cm except nominal labels)"} head={table.headers} rows={table.rows}/>
 {table.kind==="b"&&<p className={styles.warning}>Band geometry only. Do not derive cup depth or support from this table.</p>}</section>)}
 <p>Approval requires actual samples, graded patterns, BOM, material lot, lab report and signed POM revision. This read-only library does not authorise production or create retail stock.</p></article>
 </div>;
}
