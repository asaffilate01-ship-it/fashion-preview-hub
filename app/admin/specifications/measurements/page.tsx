import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-auth";
import { measurementBlocks,measurementNotice } from "@/lib/manufacturing-measurements";
import MeasurementLibrary from "./measurement-library";
import styles from "../../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Manufacturing measurement library v0.2",robots:{index:false,follow:false}};
export default async function MeasurementsPage({searchParams}:{searchParams:Promise<{block?:string}>}){
 const user=await requireAdminPage("/admin/specifications/measurements");
 if(!user.sections.some(s=>s==="products"||s==="production"||s==="overview"))redirect("/admin");
 const params=await searchParams;
 const initial=measurementBlocks.find(b=>b.id===params.block)?.id??measurementBlocks[0].id;
 return <main className={styles.page}><header className={styles.header}><Link href="/admin/specifications">← Manufacturing standards</Link><span>KALËTHON / International sizing v0.2</span></header>
 <div className={styles.hero}><p className={styles.kicker}>Factory library / {measurementBlocks.length} graded prototype blocks</p><h1>Measure with <em>precision.</em></h1><p>UK, EU and US reference labels, separate men’s and women’s development blocks, specialist dimensions and the original v0.2 factory tables.</p></div>
 <p className={styles.notice}>{measurementNotice} The original PDF includes the individual product illustrations. The web guide below uses representative points of measurement.</p><MeasurementLibrary initial={initial}/></main>;
}
