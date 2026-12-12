import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import SiteNavigation from "@/components/site-navigation";
import { SavePiece } from "@/components/saved-edit";
import SizeStockSummary from "@/components/size-stock-summary";
import { featuredProducts, productSizeGuide } from "@/lib/featured-products";
import { getPublishedCatalogue } from "@/db/commerce";
import { formatGBP } from "@/lib/store";
import { stylePieces, comparisonSlugs, availabilityLabels } from "@/lib/style-discovery";
import styles from "../stylist/studio.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compare pieces", alternates: { canonical: "/compare" }, robots: { index: false, follow: true } };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ piece?: string | string[] }> }) {
  const { piece } = await searchParams;
  const slugs = comparisonSlugs(piece);
  const catalogue = await getPublishedCatalogue({ seed: false }).catch(() => null);
  const all = new Map(stylePieces(featuredProducts, catalogue).map((entry) => [entry.design.slug, entry]));
  const pieces = slugs.flatMap((slug) => { const entry = all.get(slug); return entry ? [entry] : []; });
  return <main className={styles.page}><SiteNavigation/><div className={styles.shell}>
    <header className={styles.intro}><div><p className={styles.eyebrow}>KALËTHON / Considered choices</p><h1>Compare <em>pieces.</em></h1><p>Review the details before choosing your next piece. Compare up to three designs.</p></div><div className={styles.quickLinks}><Link href="/stylist">Back to Style Studio ↗</Link><Link href="/saved">Your saved edit ↗</Link></div></header>
    {catalogue === null && <p role="status" className={styles.notice}>Live catalogue unavailable. Prices and stock cannot be verified.</p>}
    {Array.isArray(piece) && new Set(piece).size > 3 && <p className={styles.notice}>Only the first three valid distinct selections are compared.</p>}
    {pieces.length !== slugs.length && <p className={styles.notice}>Some selected pieces are unknown or no longer published.</p>}
    {pieces.length < 2 ? <div className={styles.empty}><h2>Choose at least two available designs.</h2><Link href="/stylist">Find pieces to compare ↗</Link></div> :
      <section aria-label="Product comparison" className={styles.comparison} style={{ "--comparison-count": pieces.length } as CSSProperties}>
        {pieces.map(piece => {const {design,price,availability}=piece;return <article key={design.slug}>
          <Link className={styles.photo} href={`/products/${design.slug}`}><Image src={design.image} alt={`KALËTHON ${design.title}`} fill sizes="(max-width: 560px) 100vw, 50vw" unoptimized/></Link>
          <h2><Link href={`/products/${design.slug}`}>{design.title}</Link></h2>
          <dl>{[["Colour",design.colour],["Material",design.material],["Category",design.category],["Finish",design.finish],["Design sizes",design.sizes.join(" · ")],["Unit price",price === null ? "Not verified" : formatGBP(price)],["Stock",availabilityLabels[availability]]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <SizeStockSummary piece={piece}/><Link className={styles.secondary} href={productSizeGuide(design)}>Size guide ↗</Link><SavePiece slug={design.slug}/><Link className={styles.primary} href={`/products/${design.slug}`}>View piece ↗</Link>
        </article>;})}
      </section>}
  </div></main>;
}
