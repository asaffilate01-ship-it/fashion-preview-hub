import Link from "next/link";
import {redirect} from "next/navigation";
import {requireAdminPage} from "@/lib/admin-auth";
import StockReleaseWorkspace from "./stock-release-workspace";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Controlled receipt stock posting",robots:{index:false,follow:false}};
export default async function StockReleasePage(){
 const u=await requireAdminPage("/admin/specifications/stock-release");
 if(!["overview","inventory","products","production"].every(s=>u.sections.includes(s as (typeof u.sections)[number])))redirect("/admin");
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications/receiving">← Warehouse receiving</Link><Link href="/admin/specifications/publication">Product publication ↗</Link><span>KALËTHON / Stock control</span></header><div className={styles.hero}><p className={styles.kicker}>Controlled maintenance only</p><h1>Receipt stock <em>posting.</em></h1><p>Match a complete independently counted delivery to current approved purchase, sample, supplier and lot inspection evidence.</p></div><p className={styles.notice}>This action adds actual units to existing verified-size inventory. It does not publish products. Do not use it until physical counts, duplicate stock checks, settled checkout sessions, recall procedures and production database migration have been verified. Failed lots, partial deliveries, concept products and pooled stock are excluded.</p><StockReleaseWorkspace/></main>;
}
