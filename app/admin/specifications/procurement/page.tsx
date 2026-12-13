import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import ProcurementWorkspace from "./procurement-workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Purchase authorisations",robots:{index:false,follow:false}};
export default async function ProcurementPage(){
 const user=await requireAdminPage("/admin/specifications/procurement");
 if(!user.sections.some(s=>s==="production"||s==="overview"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications/factory">← Factory operations</Link><Link href="/admin/specifications/receiving">Warehouse receiving ↗</Link><Link href="/admin/specifications/supplier-orders">Supplier order evidence ↗</Link><span>KALËTHON / Procurement</span></header><div className={styles.hero}><p className={styles.kicker}>Commercial control</p><h1>Purchase <em>authorisations.</em></h1><p>Record a balanced variant breakdown and reviewed commercial references against current factory costing, supplier and sample evidence.</p></div><p className={styles.notice}>Internal approval only. No purchase order is issued, supplier notified, funds committed, inventory released or product published. Before any future issuance recheck all current evidence and commercial authority.</p><ProcurementWorkspace canSubmit={user.sections.includes("production")} canReview={user.sections.includes("overview")} actor={user.email.trim().toLowerCase()}/></main>;
}
