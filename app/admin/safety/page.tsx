import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import SafetyWorkspace from "./workspace";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Product safety withdrawal",robots:{index:false,follow:false}};
export default async function SafetyPage(){
 const u=await requireAdminPage("/admin/safety","overview");if(!u.sections.includes("orders")||!u.sections.includes("products")||!u.sections.includes("inventory"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin">← Operations</Link><Link href="/admin/specifications">Manufacturing</Link><span>KALËTHON / Safety control</span></header><div className={styles.hero}><p className={styles.kicker}>Persistent whole-SKU restriction</p><h1>Product <em>safety.</em></h1><p>Record an actual product safety incident and withdraw the whole catalogue SKU. Review all matching orders, including late paid orders.</p></div><p className={styles.notice}>Emergency use only. This is a conservative whole-SKU hold, not exact lot-to-customer traceability. No automatic release, customer notice, refund, physical quarantine or carrier cancellation. Follow the separate safety incident and regulatory procedure, including already printed slips and shipped goods.</p><SafetyWorkspace/></main>;
}
