import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import PartnerTradeWorkspace from "./workspace";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Partner trade handovers",robots:{index:false,follow:false}};
export default async function PartnerTradePage(){
 const u=await requireAdminPage("/admin/partner-trade");
 if(!u.sections.includes("questions")||!u.sections.includes("handovers"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin">← Operations dashboard</Link><span>KALËTHON / Connect</span></header><div className={styles.hero}><p className={styles.kicker}>Business enquiries / Partner review</p><h1>Partner <em>handovers.</em></h1><p>Review approved partner demand across the specialist divisions before any commercial follow-up.</p></div><p className={styles.notice}>No personal contacts or player records are exchanged. Follow-up approval is not a quote, order or production commitment. Contact the partner through the agreed channel separately.</p><PartnerTradeWorkspace/></main>;
}
