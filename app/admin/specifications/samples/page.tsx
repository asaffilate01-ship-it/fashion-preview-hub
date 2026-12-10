import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import SampleRegister from "./sample-register";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Manufacturing sample evidence register",robots:{index:false,follow:false}};
export default async function SamplesPage(){
 const user=await requireAdminPage("/admin/specifications/samples");
 if(!user.sections.some(s=>s==="production"||s==="overview"||s==="products"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications">← Manufacturing standards</Link><span>KALËTHON / Sample evidence</span></header><div className={styles.hero}><p className={styles.kicker}>Versioned factory records</p><h1>Sample <em>register.</em></h1><p>Record supplier, model, material lot, graded block and evidence references. Production staff submit samples; a different authorised reviewer records the decision.</p></div><p className={styles.notice}>Internal reference register only. Evidence references are not uploaded files or verified certificates. Sample approval does not create purchase orders, publish products or authorise bulk manufacture.</p><SampleRegister canProduce={user.sections.includes("production")} canReview={user.sections.includes("overview")} actor={user.email.trim().toLowerCase()}/></main>;
}
