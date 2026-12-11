import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import SiteNavigation from "@/components/site-navigation";
import { SavePiece } from "@/components/saved-edit";
import SizeStockSummary from "@/components/size-stock-summary";
import { featuredProducts, productSizeGuide } from "@/lib/featured-products";
import { getPublishedCatalogue } from "@/db/commerce";
import { formatGBP } from "@/lib/store";
import { stylePieces, parseBudget, availabilityLabels } from "@/lib/style-discovery";
import { coordinatedLooks, lookOccasions } from "@/lib/coordinated-looks";
import styles from "../stylist/studio.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Coordinated looks", description: "Explore curated KALËTHON garment pairings by occasion and budget.", alternates: { canonical: "/looks" }, robots: { index: false, follow: true } };
const labels = { everyday:"Everyday / sport to city", court:"Court / tennis", training:"Training", layers:"Layering" };

export default async function LooksPage({ searchParams }: { searchParams: Promise<Record<string,string|string[]|undefined>> }) {
  const params = await searchParams;
  const param = (key: string) => typeof params[key] === "string" ? params[key].slice(0,100) : "";
  const anchor = param("piece"), occasion = param("occasion"), budget = param("budget"), inStockOnly = param("stock") === "1";
  const maxTotalPence = parseBudget(budget);
  const anchoredDesign = featuredProducts.find((design) => design.slug === anchor);
  const valid = (!anchor || Boolean(anchoredDesign)) && (!occasion || lookOccasions.some((value) => value === occasion)) && !Number.isNaN(maxTotalPence);
  const catalogue = await getPublishedCatalogue({ seed: false }).catch(() => null);
  const looks = valid ? coordinatedLooks(stylePieces(featuredProducts,catalogue), { anchor, occasion, maxTotalPence, inStockOnly }) : [];
  return <main className={styles.page}><SiteNavigation/><div className={styles.shell}>
    <header className={styles.intro}><div><p className={styles.eyebrow}>KALËTHON / Curated combinations</p><h1>Wear it <em>together.</em></h1><p>Considered pairings for court, movement and city. Choose each piece and size separately; these are editorial suggestions, not bundled offers.</p></div><div className={styles.quickLinks}><Link href="/concierge">Style Concierge ↗</Link><Link href="/stylist">Style Studio ↗</Link><Link href="/saved">Your edit ↗</Link><Link href="/measurements#fit-finder">Find your chart size ↗</Link></div></header>
    <form action="/looks" className={styles.lookFilters} aria-label="Refine coordinated looks">
      {anchoredDesign && <input type="hidden" name="piece" value={anchoredDesign.slug}/>}
      <label>Occasion<select name="occasion" defaultValue={occasion}><option value="">Any occasion</option>{lookOccasions.map((value) => <option value={value} key={value}>{labels[value]}</option>)}</select></label>
      <label>Combined garment budget (£)<input type="number" name="budget" min="0" max="10000" step="0.01" placeholder="No limit" defaultValue={budget}/></label>
      <label className={styles.check}><input type="checkbox" name="stock" value="1" defaultChecked={inStockOnly}/> Only looks with tracked product stock</label>
      <button className={styles.primary} type="submit">Refine looks</button><Link className={styles.reset} href="/looks">Reset</Link>
    </form>
    {anchoredDesign && <p className={styles.notice}>Looks featuring {anchoredDesign.title}. <Link href="/looks">Browse every look ↗</Link></p>}
    {!valid && <p role="alert" className={styles.notice}>A filter is invalid. Review your selection or reset the filters.</p>}
    {catalogue === null && <p role="status" className={styles.notice}>Live catalogue unavailable. Editorial combinations have no verified price or stock. Budget and tracked-stock filters exclude these looks.</p>}
    <p className={styles.note} role="status">{looks.length} {looks.length === 1 ? "look" : "looks"} · product-level stock only; delivery charges excluded.</p>
    {looks.length === 0 ? <div className={styles.empty}><h2>No coordinated looks match.</h2><p>Try another occasion or return to the individual catalogue.</p><Link href="/looks">Reset filters ↗</Link><Link href="/stylist">Browse pieces ↗</Link></div> :
      <div className={styles.lookList}>{looks.map(({definition,pieces,total,allInStock}) => <section key={definition.id} className={styles.look} aria-label={definition.title}>
        <div className={styles.lookIntro}><p className={styles.eyebrow}>{labels[definition.occasion]}</p><h2>{definition.title}</h2><p>{definition.note}</p><strong>{total === null ? "Combined price not verified" : `Combined garment price: ${formatGBP(total)}`}</strong><p className={styles.note}>{allInStock ? "Each product has tracked stock. Review individual size availability below and confirm every size separately." : "Review availability for each piece."}</p>
        <Link className={styles.secondary} href={`/compare?${new URLSearchParams(pieces.map(({design}) => ["piece",design.slug])).toString()}`}>Compare pieces ↗</Link></div>
        <div className={styles.lookPieces}>{pieces.map(piece => {const {design,price,availability}=piece;return <article className={styles.piece} key={design.slug}>
          <Link className={styles.photo} href={`/products/${design.slug}`}><Image src={design.image} alt={`KALËTHON ${design.title}`} fill sizes="(max-width:560px) 100vw, (max-width:980px) 50vw, 30vw" unoptimized/></Link>
          <p className={styles.eyebrow}>{design.colour} / {design.category}</p><h3><Link href={`/products/${design.slug}`}>{design.title}</Link></h3><p>{design.material}</p>
          <p className={styles.price}>{price === null ? "Price not verified" : formatGBP(price)}</p><p className={styles.note}>{availabilityLabels[availability]}</p><SizeStockSummary piece={piece}/>
          <Link className={styles.secondary} href={productSizeGuide(design)}>Size guide ↗</Link><SavePiece slug={design.slug}/>
          <Link className={styles.primary} href={`/products/${design.slug}`}>Choose piece ↗</Link>
        </article>;})}</div>
      </section>)}</div>}
  </div></main>;
}
