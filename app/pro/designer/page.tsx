import type { Metadata } from "next";
import {headers} from "next/headers";
import {customerEmail} from "@/lib/customer-account-policy";
import {teamTemplatesEnabled} from "@/lib/team-designer";
import Link from "next/link";
import SiteNavigation from "@/components/site-navigation";
import TeamKitDesigner from "./team-kit-designer";
import styles from "./designer.module.css";

export const metadata: Metadata = {
  title: "Custom Team Kit Designer",
  description: "Explore original KALËTHON football, cricket, rugby, basketball and volleyball kit concepts with colours, patterns, player names and numbers before requesting a quotation.",
  alternates: { canonical: "/pro/designer" },
  openGraph: {
    title: "KALËTHON | Team & Pro Kit Designer",
    description: "Create an original sports kit visual brief and submit it for review. No payment or confirmed production order.",
    images: ["/editorial/team-design.svg"],
  },
};

export const dynamic="force-dynamic";
export default async function TeamDesignerPage() {
  const showTemplates=teamTemplatesEnabled(process.env)&&Boolean(customerEmail((await headers()).get("oai-authenticated-user-email")));
  return (
    <main className={styles.page}>
      <SiteNavigation />
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/">KALËTHON</Link><span aria-hidden="true">/</span>
        <Link href="/collections/team-pro">Team & Pro</Link><span aria-hidden="true">/</span>
        <span>Kit designer</span>
      </nav>
      <TeamKitDesigner accountTemplates={showTemplates}/>
      <p style={{padding:"24px",textAlign:"center"}}><Link href="/account#professional" prefetch={false} style={{textDecoration:"underline"}}>Your KALËTHON account and professional enquiries ↗</Link></p>
    </main>
  );
}
