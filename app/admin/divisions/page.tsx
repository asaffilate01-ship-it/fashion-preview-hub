import Link from "next/link";
import {requireAdminPage} from "@/lib/admin-auth";
import {getPublishedCatalogue} from "@/db/commerce";
import {featuredProducts} from "@/lib/featured-products";
import {divisions} from "@/lib/kalethon-divisions";
import {divisionSummary} from "@/lib/partner-catalogue";
import {parsePartnerConfiguration} from "@/lib/partner-access";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Division operations",robots:{index:false,follow:false}};
export default async function DivisionOperations(){
 await requireAdminPage("/admin/divisions","overview");
 const catalogue=await getPublishedCatalogue({seed:false}).catch(()=>null);
 const rows=divisionSummary(featuredProducts,catalogue);
 const configured=process.env.KALETHON_PARTNER_API_ENABLED==="true"&&Boolean(parsePartnerConfiguration(process.env.KALETHON_PARTNER_CLIENTS));
 return <main className={styles.page}>
 <header className={styles.header}><Link href="/admin">← Operations dashboard</Link><span>KALËTHON / Divisions</span></header>
 <div className={styles.hero}><p className={styles.kicker}>Portfolio operations</p><h1>Division <em>control.</em></h1><p>Published design coverage and stock evidence by division. A design can appear in both Lifestyle and Performance; do not sum these rows as unique inventory.</p></div>
 <p className={styles.notice}>{catalogue===null?"Catalogue read unavailable. Unknown counts are shown as unavailable, not zero.":"Read-only published catalogue snapshot. No stock, prices or records have been changed."} Partner API: {configured?"configuration present; integration testing required":"off or incomplete"}.</p>
 <section className={styles.grid} aria-label="Division catalogue status">{divisions.map(d=>{
 const row=rows.find(r=>r.divisionId===d.id)!;
 return <article key={d.id} className={styles.check}><div className={styles.checkHead}><h2>{d.name}</h2><span className={styles.status}>{d.mode==="catalogue"?"Catalogue":d.mode==="design"?"Design & quote":"Enquiry only"}</span></div>
 <p>{d.line}</p><dl><dt>Known design records</dt><dd>{row.designs}</dd><dt>Matching published designs</dt><dd>{row.published??"Unavailable"}</dd><dt>Tracked products with positive stock</dt><dd>{row.trackedAvailable??"Unavailable"}</dd><dt>Complete verified size snapshots</dt><dd>{row.verifiedSizes??"Unavailable"}</dd></dl>
 {d.mode!=="catalogue"&&<p>Concepts and custom work require approved specifications, sample evidence and separate commercial release.</p>}
 <Link href={"/divisions#"+d.id}>Public division ↗</Link><Link href="/admin/specifications/release">SKU evidence preflight ↗</Link></article>;
 })}</section>
 <footer className={styles.footer}><Link href="/admin/readiness">Release readiness</Link><Link href="/admin/partner-trade">Partner enquiries</Link><Link href="/admin/specifications">Manufacturing</Link><Link href="/admin/size-stock">Stock reconciliation</Link><Link href="/divisions">Public division hub</Link></footer>
 </main>;
}
