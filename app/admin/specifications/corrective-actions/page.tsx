import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import CorrectiveWorkspace from "./workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Corrective actions and reinspection",robots:{index:false,follow:false}};
export default async function CorrectiveActionsPage(){
 const user=await requireAdminPage("/admin/specifications/corrective-actions");
 if(!user.sections.some(s=>s==="production"||s==="overview"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications">← Manufacturing standards</Link><Link href="/admin/specifications/receiving">Held goods ↗</Link><span>KALËTHON / Quality</span></header>
 <div className={styles.hero}><p className={styles.kicker}>Corrective and preventive action / CAPA</p><h1>Quality <em>recovery.</em></h1><p>Keep the failed inspection, root cause, containment, corrective evidence and new reinspection report together.</p></div>
 <p className={styles.notice}>All failed lots remain held. Independent acceptance of a reinspection document does not certify the product or clear quarantine. Physical evidence and a separate authorised stock-release process are required.</p>
 <CorrectiveWorkspace canSubmit={user.sections.includes("production")} canReview={user.sections.includes("overview")} actor={user.email.trim().toLowerCase()}/></main>;
}
