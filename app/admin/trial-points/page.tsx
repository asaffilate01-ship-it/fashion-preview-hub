import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import {membershipEnabled,pointsRate} from "@/lib/membership-policy";
import {refundReviewSettings} from "@/lib/refund-review";
import TrialPointsWorkspace from "./workspace";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Membership trial ledger",robots:{index:false,follow:false}};
export default async function TrialPointsPage(){
 const u=await requireAdminPage("/admin/trial-points","overview");if(!u.sections.includes("orders"))redirect("/admin");
 const enabled=membershipEnabled(process.env)&&process.env.KALETHON_TRIAL_POINTS_ENABLED==="true"&&refundReviewSettings(process.env)?.mode==="test";
 return <main className={styles.page}><header className={styles.header}><Link href="/admin">← Operations</Link><Link href="/admin/refund-review">Refund review</Link><span>KALËTHON / Membership</span></header><div className={styles.hero}><p className={styles.kicker}>Owner-controlled test ledger</p><h1>Membership <em>trial.</em></h1><p>Post a reviewed test-order credit or void it after a confirmed refund.</p></div><p className={styles.notice}>This workflow cannot accept live Stripe orders, take payments, issue refunds, change stock, redeem points or send campaigns. Existing customer accounts and Teams & Pro remain on the main site.</p><TrialPointsWorkspace enabled={enabled} rate={pointsRate(process.env)}/></main>;
}
