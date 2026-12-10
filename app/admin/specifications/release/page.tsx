import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import ReleaseWorkspace from "./release-workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"SKU evidence readiness",robots:{index:false,follow:false}};
export default async function ProductReleasePage(){
 const user=await requireAdminPage("/admin/specifications/release");
 if(!user.sections.includes("overview")&&!(user.sections.includes("production")&&user.sections.includes("products")))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications">← Manufacturing standards</Link><span>KALËTHON / Product evidence</span></header>
 <div className={styles.hero}><p className={styles.kicker}>Technical release preflight</p><h1>SKU <em>readiness.</em></h1><p>Check the selected catalogue SKU against reviewed physical samples, supplier qualifications, procurement costing and inspection records.</p></div>
 <p className={styles.notice}>Read-only, internal evidence check. A matching record is not proof of compliance or a permission to publish or dispatch. This workspace does not mutate catalogue, stock or supplier orders.</p>
 <ReleaseWorkspace/></main>;
}
