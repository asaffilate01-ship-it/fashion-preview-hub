import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import InvoiceWorkspace from "./workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Supplier invoice evidence",robots:{index:false,follow:false}};
export default async function SupplierInvoicesPage(){
 const u=await requireAdminPage("/admin/specifications/supplier-invoices");if(!u.sections.some(s=>s==="overview"||s==="production"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications/supplier-orders">← Supplier orders</Link><Link href="/admin/specifications/receiving">Warehouse receiving</Link><span>KALËTHON / Procurement control</span></header><div className={styles.hero}><p className={styles.kicker}>Three-way evidence review</p><h1>Supplier invoice <em>evidence.</em></h1><p>Compare a full supplier invoice against the approved purchase and independently counted, posted receipt.</p></div><p className={styles.notice}>Internal evidence only. A matched record is not a tax invoice, payable approval or payment instruction. Confirm the comparable GBP cost basis externally. Partial invoices, credits, multiple receipts and foreign currencies need separate reconciliation.</p><InvoiceWorkspace owner={u.sections.includes("overview")} production={u.sections.includes("production")} actor={u.email.trim().toLowerCase()}/></main>;
}
