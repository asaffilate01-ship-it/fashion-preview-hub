import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import SiteNavigation from "@/components/site-navigation";
import { featuredProducts } from "@/lib/featured-products";
import { getPublishedCatalogue } from "@/db/commerce";
import { formatGBP } from "@/lib/store";
import { journalArticles } from "@/lib/journal";
import { sportCollections } from "@/lib/sports";
import { kalethonDepartments } from "@/lib/kalethon-departments";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Search", description: "Search KALËTHON luxury collections, garments, sports and journal guides.", alternates: { canonical: "/search" }, robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const safeQuery = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const terms = normalize(safeQuery).split(/[^a-z0-9]+/).filter(Boolean);
  const matches = (fields: string[]) => {
    const text = normalize(fields.join(" "));
    return (!safeQuery || terms.length > 0) && terms.every((term) => text.includes(term));
  };
  const published = await getPublishedCatalogue({ seed: false }).catch(() => null);
  const bySku = new Map(featuredProducts.map(piece => [piece.sku, piece]));
  const editorialFields = (piece: typeof featuredProducts[number]) => [
    piece.title, piece.category, piece.colour, piece.material, piece.description, piece.sku, ...piece.departments, ...piece.sizes,
  ];
  const garments = published === null ? featuredProducts.filter(piece => matches(editorialFields(piece))).map(piece => ({
    href: `/products/${piece.slug}`, title: piece.title, image: piece.image, subtitle: `${piece.colour} · ${piece.material}`, offer: "",
  })) : published.flatMap(product => {
    const piece = bySku.get(product.sku);
    if (!matches([product.name, product.category, product.productType, product.sku, product.description,
      ...(piece ? editorialFields(piece) : [])])) return [];
    return [{
      href: piece ? `/products/${piece.slug}` : `/#product-${encodeURIComponent(product.id)}`,
      title: product.name, image: product.image, subtitle: piece ? `${piece.colour} · ${piece.material}` : product.productType,
      offer: `${formatGBP(product.price)} · ${product.tracked ? (product.available > 0 ? "Product stock available" : "Out of stock") : "Stock not tracked"}`,
    }];
  });
  const sports = sportCollections.filter((sport) => matches([sport.name, sport.description, ...sport.products.map((product) => product.name)]));
  const stories = journalArticles.filter((article) => matches([article.title, article.dek, article.category, ...article.keywords]));
  const departments = kalethonDepartments.filter((department) => matches([
    department.title, department.kicker, department.description,
    ...department.categories.flatMap((category) => [category.title, ...category.products]),
  ]));
  const resultCount = garments.length + sports.length + stories.length + departments.length;
  return <main className="search-page">
    <SiteNavigation />
    <section className="search-heading"><p className="eyebrow">Find your KALËTHON</p><h1>Search fashion,<br/><em>sport and leather.</em></h1><form action="/search"><label htmlFor="site-search">What are you looking for?</label><div><input id="site-search" name="q" defaultValue={safeQuery} placeholder="Try sage hoodie, leather bags or cricket…" maxLength={100}/><button type="submit">Search</button></div></form></section>
    <section className="search-results" aria-live="polite"><p><Link href="/concierge" style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>Need styling inspiration? Describe your edit ↗</Link></p><p><Link href={`/stylist?q=${encodeURIComponent(safeQuery)}`} style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>Refine by colour, design size, occasion and budget in Style Studio ↗</Link></p><p>{safeQuery ? `${resultCount} results for “${safeQuery}”` : "Browse everything"}</p>
      {published === null && <aside className="search-service" role="status">Live product prices and stock are temporarily unavailable. You can still browse collection guides.</aside>}
      {resultCount === 0 && <div className="search-empty"><h2>No exact match yet.</h2><p>Try a garment, sport, colour or fabric, or browse the finished collection.</p><Link href="/#pieces">Shop all garments ↗</Link></div>}
      {garments.length > 0 && <div className="search-group"><h2>Garments</h2><div>{garments.map((piece) => (
        <Link href={piece.href} key={piece.href}>
          <Image src={piece.image} alt="" width={164} height={160} unoptimized/>
          <span><b>{piece.title}</b><small>{piece.subtitle}</small>{piece.offer && <small className="search-offer">{piece.offer}</small>}</span>
          <strong>View piece ↗</strong>
        </Link>
      ))}</div></div>}
      {departments.length > 0 && <div className="search-group"><h2>Collections</h2><div>{departments.map((department) => (
        <Link className="search-text-result" href={`/collections/${department.slug}`} key={department.slug}>
          <span><b>{department.title}</b><small>{department.kicker} · {department.categories.map((category) => category.title).join(" / ")}</small></span>
          <strong>Explore ↗</strong>
        </Link>
      ))}</div></div>}
      {sports.length > 0 && <div className="search-group"><h2>Sports</h2><div>{sports.map((sport) => <Link href={`/sport/${sport.slug}`} key={sport.slug}><Image src={sport.image} alt="" width={164} height={160} unoptimized/><span><b>{sport.name} clothing</b><small>{sport.eyebrow}</small></span><strong>Explore ↗</strong></Link>)}</div></div>}
      {stories.length > 0 && <div className="search-group"><h2>Journal</h2><div>{stories.map((article) => <Link href={`/journal/${article.slug}`} key={article.slug}><Image src={article.image} alt="" width={164} height={160} unoptimized/><span><b>{article.title}</b><small>{article.category} · {article.readTime}</small></span><strong>Read ↗</strong></Link>)}</div></div>}
    </section>
  </main>;
}
