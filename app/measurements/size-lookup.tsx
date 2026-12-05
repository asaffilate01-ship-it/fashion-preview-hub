"use client";

import { useState } from "react";
import { lookupSizeGuide, sizeGuideGroups } from "@/lib/size-charts";
import styles from "./size-lookup.module.css";

export default function SizeLookup() {
  const [size, setSize] = useState("");
  const result = lookupSizeGuide(size);
  return (
    <section id="size-lookup" className={styles.lookup} aria-labelledby="lookup-title">
      <div>
        <h2 id="lookup-title">Check a size</h2>
        <label htmlFor="guide-size">Garment size</label>
        <select id="guide-size" value={size} onChange={event => setSize(event.target.value)}>
          <option value="">Choose a size</option>
          {sizeGuideGroups.map(group => <optgroup key={group.anchor} label={group.name}>
            {group.sizes.map(label => <option key={label} value={label}>{label}</option>)}
          </optgroup>)}
        </select>
      </div>
      <div className={styles.result} aria-live="polite">
        {result && <>
          <strong>{result.garmentGroup} · {result.size}</strong>
          <p>{result.bodyMeasurements}</p>
          <a href={result.guidePath}>See international conversions</a>
        </>}
      </div>
    </section>
  );
}
