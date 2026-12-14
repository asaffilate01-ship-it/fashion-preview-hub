import type {Metadata} from "next";
import Link from "next/link";
import SiteNavigation from "@/components/site-navigation";
import InstallPanel from "./install-panel";
import styles from "./install.module.css";
export const metadata:Metadata={title:"Install the KALËTHON web app",description:"Access the same KALËTHON shopping, collections, professional kit designer and account from your home screen.",alternates:{canonical:"/install"}};
export default function InstallPage(){return <main className={styles.page}><SiteNavigation/><div className={styles.shell}><header className={styles.hero}><p>KALËTHON / In your pocket</p><h1>One identity.<br/><em>Always within reach.</em></h1><p>Shop the collection, explore the divisions and design your team kit using the same KALËTHON website and account.</p></header><InstallPanel/><nav aria-label="Explore the web app" className={styles.links}><Link href="/divisions">Explore the divisions ↗</Link><Link href="/pro/designer">Teams &amp; Pro kit designer ↗</Link><Link href="/account" prefetch={false}>Your account ↗</Link><Link href="/contact">Contact client services ↗</Link></nav></div></main>;}
