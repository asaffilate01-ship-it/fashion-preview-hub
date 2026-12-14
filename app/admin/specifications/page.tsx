import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { manufacturingSpecs,specPreamble } from "@/lib/manufacturing-specs";
import SpecificationLibrary from "./specification-library";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Manufacturing specifications",robots:{index:false,follow:false}};
export default async function SpecificationsPage(){
 const user=await requireAdminPage("/admin/specifications");
 if(!user.sections.some(s=>s==="products"||s==="production"||s==="overview"))redirect("/admin");
 return <main className={styles.page}>
  <header className={styles.header}><Link href="/admin">← Operations dashboard</Link><span>KALËTHON / Technical standards</span></header>
  <div className={styles.hero}><p className={styles.kicker}>Product development / {manufacturingSpecs.length} draft specifications</p><h1>Manufacturing <em>standards.</em></h1><p>{specPreamble}</p></div>
  <p className={styles.notice}>Reference library only. Download a factory brief, attach signed drawings and test evidence, and review with the supplier. This page cannot approve samples, create stock, certify products or publish listings.</p>
  <div className={styles.footer}><Link href="/admin/specifications/measurements">International sizing and 59 graded POM tables ↗</Link><Link href="/admin/specifications/samples">Sample evidence register ↗</Link>{user.sections.some(s=>s==="production"||s==="overview")&&<><Link href="/admin/specifications/factory">Factory operations / sourcing and QC ↗</Link><Link href="/admin/specifications/procurement">Purchase authorisations ↗</Link><Link href="/admin/specifications/supplier-orders">Supplier order evidence ↗</Link><Link href="/admin/specifications/receiving">Warehouse receiving ↗</Link><Link href="/admin/specifications/corrective-actions">Corrective actions / reinspection ↗</Link></>}{(user.sections.includes("overview")||(user.sections.includes("production")&&user.sections.includes("products")))&&<Link href="/admin/specifications/release">SKU evidence readiness ↗</Link>}{user.sections.includes("overview")&&user.sections.includes("inventory")&&user.sections.includes("products")&&user.sections.includes("production")&&<Link href="/admin/specifications/stock-release">Controlled stock posting ↗</Link>}{user.sections.includes("products")&&user.sections.includes("inventory")&&<Link href="/admin/specifications/publication">Product publication ↗</Link>}{user.sections.includes("overview")&&<Link href="/admin/safety">Product safety withdrawal ↗</Link>}</div><SpecificationLibrary/>
 </main>;
}
