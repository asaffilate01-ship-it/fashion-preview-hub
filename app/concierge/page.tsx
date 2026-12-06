import type { Metadata } from "next";
import SiteNavigation from "@/components/site-navigation";
import { getPublishedCatalogue } from "@/db/commerce";
import { featuredProducts } from "@/lib/featured-products";
import { stylePieces } from "@/lib/style-discovery";
import { getAdminIdentity } from "@/lib/admin-auth";
import { conciergePilotConfigured } from "@/lib/concierge-provider";
import Concierge from "./concierge-client";
import styles from "./concierge.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Style Concierge", description: "Your considered KALËTHON shopping brief, connected to the actual collection.", alternates: { canonical: "/concierge" }, robots: { index: false, follow: true } };
export default async function ConciergePage() {
  const [catalogue, staff] = await Promise.all([
    getPublishedCatalogue({ seed: false }).catch(() => null),
    conciergePilotConfigured() ? getAdminIdentity("overview") : Promise.resolve(null),
  ]);
  return <main className={styles.page}><SiteNavigation/><Concierge pieces={stylePieces(featuredProducts, catalogue)} live={catalogue !== null} pilot={Boolean(staff)}/></main>;
}
