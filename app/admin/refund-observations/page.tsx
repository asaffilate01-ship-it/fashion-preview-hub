import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import ObservationWorkspace from "./workspace";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Refund evidence register",robots:{index:false,follow:false}};
export default async function RefundObservationsPage(){
 const u=await requireAdminPage("/admin/refund-observations","overview");if(!u.sections.includes("orders"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin">← Operations</Link><Link href="/admin/refund-review">Read current provider evidence</Link><span>KALËTHON / Finance evidence</span></header><div className={styles.hero}><p className={styles.kicker}>Immutable provider observations</p><h1>Refund <em>evidence.</em></h1><p>Record fresh matching Stripe refund observations against existing orders, with test/live separation and an explicit owner review note.</p></div><p className={styles.notice}>Historical snapshots are not settlement, accounting entries or live balances. Never sum repeated snapshots. Discrepancies require investigation. This workflow cannot send refunds, change payment status, inventory or issue customer messages.</p><ObservationWorkspace/></main>;
}
