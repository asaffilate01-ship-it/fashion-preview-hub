import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import FactoryWorkspace from "./factory-workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Factory operations",robots:{index:false,follow:false}};
export default async function FactoryPage(){
 const user=await requireAdminPage("/admin/specifications/factory");
 if(!user.sections.some(s=>s==="production"||s==="overview"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications">← Manufacturing standards</Link><Link href="/admin/specifications/samples">Sample register ↗</Link><Link href="/admin/specifications/procurement">Purchase authorisations ↗</Link><span>KALËTHON / Factory operations</span></header>
 <div className={styles.hero}><p className={styles.kicker}>Sourcing / cost planning / quality</p><h1>Factory <em>operations.</em></h1><p>Qualify suppliers, cost approved physical samples and record lot inspection evidence with independent review and version history.</p></div>
 <p className={styles.notice}>Internal evidence only. Supplier qualification is a recorded human review, not a verified external certification. Costings are GBP estimates, not purchase orders. Inspection review never releases stock or publishes a product. Attach actual signed evidence in the controlled company document system.</p>
 <FactoryWorkspace canProduce={user.sections.includes("production")} canReview={user.sections.includes("overview")} actor={user.email.trim().toLowerCase()} now={new Date().toISOString()}/></main>;
}
