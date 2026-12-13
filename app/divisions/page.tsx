import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SiteNavigation from "@/components/site-navigation";
import { divisions, separateServices } from "@/lib/kalethon-divisions";
import { getKalethonDepartment } from "@/lib/kalethon-departments";
import { getDepartmentEditorial } from "@/lib/kalethon-editorial";
import styles from "./divisions.module.css";

export const metadata: Metadata = {
  title: "The world of KALËTHON",
  description: "Explore KALËTHON Lifestyle, Performance, Studio, Leather, Fight, Teams & Pro and Sports Goods.",
  alternates: { canonical: "/divisions" },
};
const status = { catalogue: "Explore existing designs", enquiry: "Concepts / enquiries", design: "Design & quotation" } as const;

export default function DivisionsPage() {
  return <main className={styles.page}>
    <SiteNavigation />
    <header className={styles.hero}>
      <p className={styles.kicker}>KALËTHON / The collection</p>
      <h1>One identity.<br/><em>Many disciplines.</em></h1>
      <p>From refined everyday clothing to specialist sport and craftsmanship. Discover each division, with a clear path to product details, bespoke design or a professional enquiry.</p>
    </header>
    <nav className={styles.jumps} aria-label="Division shortcuts">
      {divisions.map(division => <a key={division.id} href={"#" + division.id}>{division.name.replace("KALËTHON ", "")}</a>)}
    </nav>
    <section className={styles.grid} aria-label="KALËTHON divisions">
      {divisions.map(division => {
        const editorial = getDepartmentEditorial(division.visualDepartment);
        return <article id={division.id} key={division.id} className={styles.card}>
          {editorial && <div className={styles.media}><Image src={editorial.visual.src} alt={editorial.visual.alt} fill unoptimized sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"/>{editorial.visual.concept && <span>Concept illustration</span>}</div>}
          <div className={styles.body}>
            <p className={styles.kicker}>{status[division.mode]}</p>
            <h2>{division.name}</h2><p>{division.line}</p>
            <div className={styles.links}>
              {division.departments.map(slug => <Link key={slug} href={"/collections/" + slug}>{getKalethonDepartment(slug)?.title ?? slug} collection <span aria-hidden="true">↗</span></Link>)}
              {division.mode === "design" && <><Link href="/pro/designer">Create your team kit <span aria-hidden="true">↗</span></Link><Link href="/account#professional" prefetch={false}>Your KALËTHON account <span aria-hidden="true">↗</span></Link></>}
              <Link href={{pathname:"/pro/quote",query:{department:division.departments[0]}}}>Professional enquiry <span aria-hidden="true">↗</span></Link>
            </div>
            <small>{division.mode === "catalogue" ? "Current prices and availability are verified on product pages." : division.mode === "design" ? "Concept designs and quotations require approval before production." : "Not offered for checkout; specifications, samples and applicable testing require approval."}</small>
          </div>
        </article>;
      })}
    </section>
    <section className={styles.services} aria-labelledby="separate-services"><p className={styles.kicker}>Separate product domains</p><h2 id="separate-services">Beyond the collection.</h2><p>These services have their own booking workflows. No shared account, booking or payment connection is implied here.</p><div>{separateServices.map(service => <article key={service.name}><h3>{service.name}</h3><p>{service.description}</p></article>)}</div></section>
    <footer className={styles.footer}><Link href="/">Return to the collection</Link><Link href="/contact">Contact KALËTHON</Link><Link href="/delivery-to">Delivery information</Link></footer>
  </main>;
}
