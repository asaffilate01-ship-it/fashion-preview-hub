import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import {refundReviewSettings} from "@/lib/refund-review";
import RefundReviewClient from "./refund-review-client";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Provider refund review",robots:{index:false,follow:false}};
export default async function RefundReviewPage(){
 const staff=await requireAdminPage("/admin/refund-review","overview");if(!staff.sections.includes("orders"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin">← Operations dashboard</Link><Link href="/admin/refund-observations">Saved refund evidence ↗</Link><span>KALËTHON / Finance control</span></header><div className={styles.hero}><p className={styles.kicker}>Provider evidence / Read only</p><h1>Refund <em>review.</em></h1><p>Verify a recorded order against Stripe and distinguish confirmed refunds from pending, failed or canceled requests.</p></div><p className={styles.notice}>This review never sends a refund, changes order or stock status, edits the sales ledger or triggers a customer message. Results are a provider snapshot, not an authorisation or payout reconciliation.</p><RefundReviewClient enabled={Boolean(refundReviewSettings(process.env))}/></main>;
}
