import Link from "next/link";
import {requireAdminPage} from "@/lib/admin-auth";
import {readSchemaReadiness} from "@/db/schema-readiness";
import styles from "../readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Database schema preflight",robots:{index:false,follow:false}};
export default async function SchemaReadinessPage(){
 await requireAdminPage("/admin/readiness/schema","overview");
 let db:D1Database|undefined;
 try{const {env}=await import("cloudflare:workers");db=env.DB;}catch{/* Read-only unavailable state. */}
 const checks=await readSchemaReadiness(db);
 const labels={present:"Objects readable",missing:"Objects missing",drift:"Column mismatch / unavailable",unavailable:"Cannot verify"};
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/readiness">← Release readiness</Link><span>KALËTHON / Database preflight</span></header><div className={styles.hero}><p className={styles.kicker}>Read-only migration inventory</p><h1>Schema <em>preflight.</em></h1><p>Check the expected object and column contracts before enabling any operational feature.</p></div><p className={styles.notice}>No schema bootstrap, migrations, record reads, external calls or secret values. Presence is not proof of an applied migration, constraints, data integrity, gateway isolation or backup recovery. Use the documented operator migration procedure on the verified database.</p><section className={styles.grid} aria-label="Schema contract checks">{checks.map(c=><article key={c.id} className={styles.check}><div className={styles.checkHead}><h2>{c.title}</h2><span className={styles.status} data-state={c.state==="present"?"verified-read":"blocked"}>{labels[c.state]}</span></div><p>{c.detail}</p><p>Source: <code style={{overflowWrap:"anywhere"}}>{c.source}</code></p>{c.missing.length>0&&<ul>{c.missing.map(m=><li key={m} style={{overflowWrap:"anywhere",fontSize:13}}>{m}</li>)}</ul>}</article>)}</section><footer className={styles.footer}><Link href="/admin/readiness">Integration settings</Link><Link href="/admin">Operations dashboard</Link></footer></main>;
}
