"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { recommendChartSize, sizeMeasurement, fitGroups, type FitGroup, type FitUnit } from "@/lib/size-charts";
import styles from "./fit-finder.module.css";

const labels: Record<FitGroup, string> = { "unisex-tops": "Tops and polos", "womens-bottoms": "Shorts, skirts and skorts", "mens-trousers": "Trousers and joggers" };

export default function FitFinder({ group: fixedGroup, allowedSizes, onSelect, isSet = false }: {
  group?: FitGroup; allowedSizes?: readonly string[]; onSelect?: (size: string) => void; isSet?: boolean;
}) {
  const id = useId();
  const [group, setGroup] = useState<FitGroup>(fixedGroup ?? "unisex-tops");
  const [unit, setUnit] = useState<FitUnit>("cm");
  const [primary, setPrimary] = useState("");
  const [hip, setHip] = useState("");
  const [show, setShow] = useState(false);
  const clear = () => { setPrimary(""); setHip(""); setShow(false); };
  const result = show ? recommendChartSize({ group, unit, primary: primary === "" ? NaN : Number(primary), hip: hip === "" ? undefined : Number(hip), allowedSizes }) : undefined;
  return <section id={fixedGroup ? undefined : "fit-finder"} className={styles.finder} aria-labelledby={id + "-title"}>
    <div><p className={styles.eyebrow}>KALËTHON / Fit confidence</p><h2 id={id + "-title"}>Find your chart size.</h2>
      <p>Use a flexible tape around your body, not a garment. Measurements stay in this component; they are not saved or sent to a server.</p></div>
    {isSet && <p className={styles.note}>This set uses the tops chart for chest guidance only. Confirm the lower-half fit separately before ordering.</p>}
    <div className={styles.fields}>
      {!fixedGroup && <label>Garment chart<select value={group} onChange={(e) => { setGroup(e.target.value as FitGroup); clear(); }}>{fitGroups.map((value) => <option key={value} value={value}>{labels[value]}</option>)}</select></label>}
      <label>Unit<select value={unit} onChange={(e) => { setUnit(e.target.value as FitUnit); clear(); }}><option value="cm">Centimetres (cm)</option><option value="in">Inches (in)</option></select></label>
      <label>{group === "unisex-tops" ? "Chest / bust" : "Natural waist"} ({unit})<input type="number" inputMode="decimal" min="0" step="any" value={primary} autoComplete="off" onChange={(e) => { setPrimary(e.target.value); setShow(false); }} placeholder={unit === "cm" ? "e.g. 98" : "e.g. 38.5"}/></label>
      {group === "womens-bottoms" && <label>Fullest hip ({unit})<input type="number" inputMode="decimal" min="0" step="any" value={hip} autoComplete="off" onChange={(e) => { setHip(e.target.value); setShow(false); }} placeholder={unit === "cm" ? "e.g. 94" : "e.g. 37"}/></label>}
    </div>
    <div className={styles.actions}><button type="button" onClick={() => setShow(true)}>Check chart</button><button type="button" className={styles.secondary} onClick={clear}>Clear measurements</button><Link href={`/measurements#${group}`}>View chart ↗</Link></div>
    <div aria-live="polite" className={styles.result}>{result && <>
      <h3>{result.status === "match" ? "Chart match" : result.status === "review" ? "Review these sizes" : "No confirmed chart match"}</h3>
      <p>{result.message}</p>
      {result.sizes.length > 0 && <ul>{result.sizes.map((size) => <li key={size}><strong>{size}</strong> — {sizeMeasurement(size)}</li>)}</ul>}
      {onSelect && result.status === "match" && !isSet && result.sizes.length === 1 && <button type="button" onClick={() => onSelect(result.sizes[0])}>Use {result.sizes[0]} as my selection</button>}
    </>}</div>
    <p className={styles.note}>Chart guidance is not a guaranteed fit or evidence of size-level stock. Changing the unit or garment chart clears measurements.</p>
  </section>;
}
