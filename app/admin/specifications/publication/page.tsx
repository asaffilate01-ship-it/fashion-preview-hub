import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import PublicationWorkspace from "./workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Controlled product publication",robots:{index:false,follow:false}};
export default async function PublicationPage(){
 const user=await requireAdminPage("/admin/specifications/publication");
 if(!user.sections.includes("products")||!user.sections.includes("inventory"))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications/release">← SKU evidence preflight</Link><Link href="/admin/specifications/stock-release">Receipt stock posting</Link><span>KALËTHON / Product release</span></header><div className={styles.hero}><p className={styles.kicker}>Independent review / Maintenance</p><h1>Product <em>publication.</em></h1><p>Review an exact existing inactive apparel SKU with one complete, unsold verified receipt and current manufacturing evidence.</p></div><p className={styles.notice}>Approval alone does not publish. A separate owner action during paused checkout rechecks current evidence and stock. Do not activate before verified labels, actual photographs, legal obligations, recall and inventory procedures. No concept ranges qualify.</p><PublicationWorkspace owner={user.sections.includes("overview")&&user.sections.includes("production")} actor={user.email.trim().toLowerCase()}/></main>;
}
