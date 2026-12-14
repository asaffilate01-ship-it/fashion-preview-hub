import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import ReceivingWorkspace from "./receiving-workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Warehouse receiving",robots:{index:false,follow:false}};
export default async function ReceivingPage(){
 const user=await requireAdminPage("/admin/specifications/receiving");
 if(!user.sections.some(s=>s==="production"||s==="overview"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications">← Manufacturing standards</Link><Link href="/admin/specifications/factory">Factory operations ↗</Link><Link href="/admin/specifications/procurement">Purchase authorisations ↗</Link><Link href="/admin/specifications/supplier-orders">Supplier order evidence ↗</Link><Link href="/admin/specifications/supplier-invoices">Invoice evidence ↗</Link>{user.sections.includes("overview")&&user.sections.includes("inventory")&&user.sections.includes("products")&&user.sections.includes("production")&&<Link href="/admin/specifications/stock-release">Controlled stock posting ↗</Link>}<span>KALËTHON / Warehouse</span></header>
 <div className={styles.hero}><p className={styles.kicker}>Receiving / count reconciliation</p><h1>Goods <em>receiving.</em></h1><p>Record actual delivery lines, physical lot references, held location and independent count verification.</p></div>
 <p className={styles.notice}>Receiving itself keeps every receipt held, including independently confirmed counts. A separate controlled stock posting register is available only to fully authorised owners. This register does not establish a purchase commitment, pass QC, clear a quarantine or increase saleable stock. Unlinked deliveries must be segregated and investigated.</p>
 <ReceivingWorkspace canReceive={user.sections.includes("production")} canReview={user.sections.includes("overview")} actor={user.email.trim().toLowerCase()}/></main>;
}
