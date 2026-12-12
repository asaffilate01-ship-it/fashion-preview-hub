import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { releaseReadiness, type ReadinessState } from "@/lib/release-readiness";
import styles from "./readiness.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Release readiness", robots: { index: false, follow: false } };
const labels: Record<ReadinessState,string> = {
  "verified-read": "Read verified", configured: "Settings present", attention: "Needs attention", blocked: "Blocked", optional: "Optional / off", manual: "Manual verification",
};
export default async function ReadinessPage() {
  await requireAdminPage("/admin/readiness", "overview");
  const checks = await releaseReadiness();
  const blocked = checks.filter(check=>check.state==="blocked").length;
  const attention = checks.filter(check=>check.state==="attention").length;
  const verified = checks.filter(check=>check.state==="verified-read").length;
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/admin">← Operations dashboard</Link><span>KALËTHON / Release control</span></header>
    <div className={styles.hero}><p className={styles.kicker}>Production visibility</p><h1>Release <em>readiness.</em></h1><p>Read-only diagnostics of this deployment. A successful catalogue read is not the same as a working checkout or verified provider connection.</p></div>
    <section className={styles.summary} aria-label="Readiness summary">
      <div><strong>{blocked}</strong><span>Blocked checks</span></div><div><strong>{attention}</strong><span>Needs attention</span></div><div><strong>{verified}</strong><span>Verified reads</span></div>
    </section>
    <p className={styles.notice}>No secrets, personal data, writes, payments or paid AI calls. Reload this page to refresh. Always complete manual end-to-end checks before accepting real orders.</p>
    <section className={styles.grid} aria-label="Integration checks">{checks.map(check=><article key={check.name} className={styles.check}><div className={styles.checkHead}><h2>{check.name}</h2><span data-state={check.state} className={styles.status}>{labels[check.state]}</span></div><p>{check.detail}</p></article>)}</section>
    <footer className={styles.footer}><Link href="/admin">Manage commerce ↗</Link><Link href="/admin/divisions">Division operations ↗</Link><Link href="/admin/readiness/schema">Database schema preflight ↗</Link><Link href="/admin/refund-review">Provider refund review ↗</Link><Link href="/admin/specifications">Manufacturing specifications ↗</Link><Link href="/admin/size-stock">Prepare size stock ↗</Link><Link href="/concierge">Open Style Concierge ↗</Link><Link href="/contact">Customer contact page ↗</Link></footer>
  </main>;
}
