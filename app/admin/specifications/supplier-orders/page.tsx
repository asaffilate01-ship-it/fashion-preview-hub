import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import SupplierOrderWorkspace from "./workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Supplier order evidence",robots:{index:false,follow:false}};
export default async function SupplierOrdersPage(){
 const u=await requireAdminPage("/admin/specifications/supplier-orders");if(!u.sections.some(s=>s==="production"||s==="overview"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications/procurement">← Purchase authorisations</Link><Link href="/admin/specifications/receiving">Warehouse receiving ↗</Link><Link href="/admin/specifications/supplier-invoices">Invoice evidence ↗</Link><span>KALËTHON / Supplier orders</span></header><div className={styles.hero}><p className={styles.kicker}>Internal preparation / external evidence</p><h1>Supplier order <em>register.</em></h1><p>Prepare a unique PO reference from independently approved procurement, and record evidence of separate authorised external actions.</p></div><p className={styles.notice}>Preparing a reference does not issue a PO. The register never sends an order, binds a supplier, accepts terms, pays or releases stock. Record external evidence only after the authorised business action occurred. Physical receipts must still be reported independently.</p><SupplierOrderWorkspace owner={u.sections.includes("overview")} production={u.sections.includes("production")} actor={u.email.trim().toLowerCase()}/></main>;
}
