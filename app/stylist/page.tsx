import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import SiteNavigation from "@/components/site-navigation";
import { SavePiece } from "@/components/saved-edit";
import SizeStockSummary from "@/components/size-stock-summary";
import { featuredProducts, productSizeGuide, studioProductId } from "@/lib/featured-products";
import { formatGBP, storeColours } from "@/lib/store";
import { getPublishedCatalogue } from "@/db/commerce";
import { stylePieces, filterStylePieces, parseBudget, styleOccasions, styleSorts, availabilityLabels, productChoiceLink } from "@/lib/style-discovery";
import styles from "./studio.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Style Studio", description: "Find your KALËTHON edit by occasion, colour, size and budget.", alternates: { canonical: "/stylist" }, robots: { index: false, follow: true } };

const occasions = { everyday: "Everyday / sport to city", court: "Court / tennis", golf: "Golf / clubhouse", training: "Training", layers: "Layering" };
const sizes = [...new Set(featuredProducts.flatMap((piece) => [...piece.sizes]))];
const departments = ["men", "women", "sport"];

export default async function StyleStudio({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const param = (key: string) => typeof params[key] === "string" ? params[key].slice(0, 100) : "";
  const query = param("q").trim();
  const department = param("department"), colour = param("colour"), size = param("size"), occasion = param("occasion");
  const budget = param("budget"), sort = param("sort") || "recommended", inStockOnly = param("stock") === "1";
  const maxPricePence = parseBudget(budget);
  const valid = (!department || departments.includes(department)) && (!colour || storeColours.some((c) => c === colour)) &&
    (!size || sizes.includes(size)) && (!occasion || styleOccasions.some((o) => o === occasion)) &&
    styleSorts.some((s) => s === sort) && !Number.isNaN(maxPricePence);
  const catalogue = await getPublishedCatalogue({ seed: false }).catch(() => null);
  const activeCount=[query,department,colour,size,occasion,budget,inStockOnly?"stock":"",sort!=="recommended"?sort:""].filter(Boolean).length;
  const matches = valid ? filterStylePieces(stylePieces(featuredProducts, catalogue), { query, department, colour, size, occasion, maxPricePence, inStockOnly, sort }) : [];
  return <main className={styles.page}>
    <SiteNavigation />
    <div className={styles.shell}>
      <header className={styles.intro}>
        <div><p className={styles.eyebrow}>KALËTHON / Personal discovery</p><h1>Style <em>studio.</em></h1>
          <p>A considered edit for the way you move. Choose what matters and explore actual catalogue pieces, without an account.</p></div>
        <div className={styles.quickLinks}><Link href="/concierge">Describe your edit ↗</Link><Link href="/saved">Your saved edit ↗</Link><Link href="/looks">Coordinated looks ↗</Link><Link href="/measurements#fit-finder">Fit & sizing ↗</Link><Link href="/try-on">Virtual room ↗</Link></div>
      </header>
      <div className={styles.workspace}>
        <aside className={styles.filterPanel}>
          <form action="/stylist" className={styles.filters} aria-label="Style preferences">
            <h2>Refine your edit <span className={styles.filterCount}>{activeCount||"All"}</span></h2>
            <label>Search<input name="q" defaultValue={query} maxLength={100} placeholder="Sage, polo, cotton…" /></label>
            <label>Occasion<select name="occasion" defaultValue={occasion}><option value="">Any occasion</option>{styleOccasions.map((o) => <option key={o} value={o}>{occasions[o]}</option>)}</select></label>
            <label>Collection<select name="department" defaultValue={department}><option value="">All collections</option><option value="men">Men</option><option value="women">Women</option><option value="sport">Sport</option></select></label>
            <label>Colour<select name="colour" defaultValue={colour}><option value="">Any colour</option>{storeColours.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Design size<select name="size" defaultValue={size}><option value="">Any size</option>{sizes.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Maximum unit price (£)<input name="budget" type="number" min="0" max="10000" step="0.01" defaultValue={budget} placeholder="No limit" /></label>
            <label>Sort<select name="sort" defaultValue={sort}><option value="recommended">Curated order</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name A–Z</option></select></label>
            <label className={styles.check}><input type="checkbox" name="stock" value="1" defaultChecked={inStockOnly}/> Only confirmed stock</label>
            <p className={styles.note}>With a size selected, confirmed stock requires a verified positive count for that size. Pooled stock is excluded from this combination. Without a size, the filter uses product-level stock. Delivery is excluded.</p>
            <button className={styles.primary} type="submit">Find my pieces</button><Link className={styles.reset} href="/stylist">Reset preferences</Link>
          </form>
        </aside>
        <section className={styles.results} aria-labelledby="style-results">
          <div className={styles.resultsHeading}><h2 id="style-results">{matches.length} {matches.length === 1 ? "piece" : "pieces"} in your edit</h2><p>Save a favourite or select up to three pieces to compare.</p><div className={styles.appliedFilters} aria-label="Current preferences">{[query,department,colour,size,occasion,budget?"Up to £"+budget:"",inStockOnly?(size?"Verified size stock":"Product stock"):""].filter(Boolean).map((v,i)=><span key={i}>{v}</span>)}{activeCount>0&&<Link href="/stylist">Clear filters</Link>}</div></div>
          {!valid && <p className={styles.notice} role="alert">A filter is invalid. Review your choices or reset your preferences.</p>}
          {catalogue === null && <p className={styles.notice} role="status">Live catalogue unavailable. Editorial designs may be shown, without prices or stock claims. Budget and tracked-stock filters exclude unverified pieces.</p>}
          {matches.length === 0 ? <div className={styles.empty}><h3>No matching pieces.</h3><p>Try another colour, size or occasion. Remove the confirmed-stock filter to browse designs whose exact size stock is not verified. If live prices are unavailable, remove the budget filter.</p><Link href="/stylist">Start a new edit ↗</Link></div> :
            <form action="/compare" aria-label="Compare pieces" className={styles.compareForm}>
              <div className={styles.compareBar}><span>Compare materials, colour, price and design sizes.</span><button className={styles.secondary} type="submit">Compare selected ↗</button></div>
              <div className={styles.grid}>{matches.map(piece => {const {design,price,availability}=piece;return <article className={styles.piece} key={design.slug}>
                <Link href={productChoiceLink(design.slug,size)} className={styles.photo}><Image src={design.image} alt={`KALËTHON ${design.title}`} fill sizes="(max-width: 560px) 100vw, (max-width: 1150px) 50vw, 30vw" unoptimized /></Link>
                <p className={styles.eyebrow}>{design.category} / {design.colour}</p><h3><Link href={productChoiceLink(design.slug,size)}>{design.title}</Link></h3>
                <p>{design.material}</p><p className={styles.price}>{price === null ? "Price not verified" : formatGBP(price)}</p><p className={styles.note}>{availabilityLabels[availability]}</p><SizeStockSummary piece={piece} selected={size||undefined}/>
                <div className={styles.pieceActions}><Link href={productSizeGuide(design)}>Size guide</Link><Link href={`/try-on?product=${encodeURIComponent(studioProductId(design.slug, design.productId))}&colour=${encodeURIComponent(design.colour)}`}>Try on ↗</Link></div>
                <SavePiece slug={design.slug}/><label className={styles.check}><input type="checkbox" name="piece" value={design.slug}/> Compare {design.title}</label>
              </article>;})}</div>
              <button className={styles.primary} type="submit">Compare selected pieces ↗</button>
            </form>}
        </section>
      </div>
    </div>
  </main>;
}
