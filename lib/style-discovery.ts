import type { FeaturedProduct } from "./featured-products";
import type { StorefrontProduct } from "./commerce-types";

export const styleOccasions = ["everyday", "court", "golf", "training", "layers"] as const;
export const styleSorts = ["recommended", "price-low", "price-high", "name"] as const;
export type StyleFilters = {
  query?: string; department?: string; colour?: string; size?: string; occasion?: string;
  maxPricePence?: number; inStockOnly?: boolean; sort?: string;
};
export type StylePiece = {
  design: FeaturedProduct;
  price: number | null;
  availability: "in_stock" | "out_of_stock" | "untracked" | "unknown";
  /** Complete, reconciled rows only; never infer a size from pooled stock. */
  sizeAvailability?: Record<string, number>;
};
export const availabilityLabels: Record<StylePiece["availability"], string> = {
  in_stock: "Product stock available", out_of_stock: "Out of stock",
  untracked: "Stock not tracked", unknown: "Stock not verified",
};

const occasionIds: Record<string, readonly string[]> = {
  everyday: ["court-polo", "casual-polo", "poise-hoodie", "club-zip-hoodie", "motion-jogger", "club-tracksuit"],
  court: ["court-polo", "tennis-polo", "court-short", "court-skirt"],
  golf: ["golf-polo"],
  training: ["performance-tee", "motion-jogger", "club-tracksuit"],
  layers: ["poise-hoodie", "club-zip-hoodie", "club-tracksuit"],
};
export function normalizeStyle(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

const searchAliases: Record<string,string> = {
  hoodies: "hoodie", hoodie: "hoodie", jumper: "hoodie", jumpers: "hoodie",
  pullovers: "pullover", polos: "polo", tees: "tee", tshirt: "tee", tshirts: "tee",
  joggers: "jogger", trousers: "trouser", pants: "trouser",
  shorts: "short", skorts: "skort", skirts: "skirt", tracksuits: "tracksuit",
  zipup: "zip", zipped: "zip", zipper: "zip", tops: "top", jackets: "jacket",
};
export function catalogueSearchTerms(value: string): string[] {
  const normalized = normalizeStyle(value).replace(/[^a-z0-9]+/g, " ")
    .replace(/\bt\s+shirts?\b/g, "tee").replace(/\bzip\s+up\b/g, "zip")
    .replace(/\btrack\s+suits?\b/g, "tracksuit").replace(/\bjogging\s+bottoms?\b/g, "jogger").trim();
  return [...new Set(normalized.split(/\s+/).filter(Boolean).map(word => searchAliases[word] ?? word))];
}
export function designSearchFields(design: FeaturedProduct): string[] {
  const synonyms: Record<string,string> = {
    "court-polo": "court polo shirt", "casual-polo": "casual polo shirt",
    "golf-polo": "clubhouse polo shirt", "tennis-polo": "court polo shirt",
    "performance-tee": "technical t-shirt", "poise-hoodie": "hooded sweatshirt pullover",
    "club-zip-hoodie": "zip hoodie hooded sweatshirt", "motion-jogger": "jogging bottoms trouser",
    "club-tracksuit": "track suit matching set", "court-short": "court shorts",
    "court-skirt": "skort skirt",
  };
  return [design.title, design.sku, design.category, design.colour, design.material, design.description,
    ...design.departments, ...design.sizes, synonyms[design.productId] ?? ""];
}
/** Deterministic relevance. Every query term must match; no automatic widening. */
export function catalogueSearchScore(query: string, title: string, fields: readonly string[]): number {
  if (!query.trim()) return 0;
  const terms = catalogueSearchTerms(query);
  if (!terms.length) return -1;
  const tokens = catalogueSearchTerms([title,...fields].join(" "));
  const titleTokens = catalogueSearchTerms(title);
  const matches = (term: string, words: string[]) => words.some(word => word === term || (term.length >= 4 && word.startsWith(term)));
  if (!terms.every(term => matches(term,tokens))) return -1;
  return (titleTokens.join(" ") === terms.join(" ") ? 100 : 0) + terms.filter(term=>matches(term,titleTokens)).length * 10 + terms.length;
}

export type SizeStockState="available"|"sold_out"|"unverified"|"not_offered";
/** Only accept a complete, internally consistent snapshot for the known design. */
export function verifiedSizeStock(design:FeaturedProduct,item:StorefrontProduct|undefined){
  if(!item?.tracked||!item.sizeAvailability||!Number.isSafeInteger(item.available)||item.available<0)return undefined;
  const map=item.sizeAvailability;
  if(typeof map!=="object"||Array.isArray(map)||!design.sizes.length||Object.keys(map).length!==design.sizes.length)return undefined;
  const entries=design.sizes.map(size=>[size,Object.hasOwn(map,size)?map[size]:undefined] as const);
  if(entries.some(([,count])=>typeof count!=="number"||!Number.isSafeInteger(count)||count<0))return undefined;
  if(entries.reduce((sum,[,count])=>sum+Number(count),0)!==item.available)return undefined;
  return Object.fromEntries(entries) as Record<string,number>;
}
export function sizeStockState(piece:StylePiece,size:string):SizeStockState{
  const label=piece.design.sizes.find(s=>normalizeStyle(s)===normalizeStyle(size));
  if(!label)return "not_offered";
  if(!piece.sizeAvailability||!Object.hasOwn(piece.sizeAvailability,label))return "unverified";
  const n=piece.sizeAvailability[label];
  return Number.isSafeInteger(n)&&n>=0?(n>0?"available":"sold_out"):"unverified";
}
export function sizeStockSnapshot(piece:StylePiece){
  return Object.fromEntries(piece.design.sizes.map(size=>[size,sizeStockState(piece,size)]));
}
export function stockScope(piece:StylePiece){
  return piece.sizeAvailability?"Verified size records; availability may change before checkout":"Product-level stock only; individual size availability is unverified";
}
export function productChoiceLink(slug:string,size?:string){
  return "/products/"+encodeURIComponent(slug)+(size?"?size="+encodeURIComponent(size):"");
}
// A failed catalogue read differs from an empty or unpublished catalogue.
// Editorial fallback never manufactures a price or availability.
export function stylePieces(designs: readonly FeaturedProduct[], catalogue: readonly StorefrontProduct[] | null): StylePiece[] {
  const managed = new Map(catalogue?.map((item) => [item.sku, item]) ?? []);
  return designs.flatMap((design): StylePiece[] => {
    const item = managed.get(design.sku);
    if (!item && catalogue !== null) return [];
    const price = item && Number.isSafeInteger(item.price) && item.price >= 0 ? item.price : null;
    const availability = !item ? "unknown" : !item.tracked ? "untracked" :
      (!Number.isSafeInteger(item.available)||item.available<0) ? "unknown" : item.available > 0 ? "in_stock" : "out_of_stock";
    const sizeAvailability=verifiedSizeStock(design,item);
    return [{ design, price, availability,...(sizeAvailability?{sizeAvailability}:{}) }];
  });
}
export function filterStylePieces(pieces: readonly StylePiece[], filters: StyleFilters): StylePiece[] {
  const query = filters.query ?? "";
  const selected = pieces.filter((piece) => {
    const {design,price,availability}=piece;
    if (catalogueSearchScore(query, design.title, designSearchFields(design)) < 0) return false;
    if (filters.department && !design.departments.some((department) => department === filters.department)) return false;
    if (filters.colour && normalizeStyle(design.colour) !== normalizeStyle(filters.colour)) return false;
    if (filters.size && !design.sizes.some((size) => normalizeStyle(size) === normalizeStyle(filters.size!))) return false;
    if (filters.occasion && !occasionIds[filters.occasion]?.includes(design.productId)) return false;
    if (filters.maxPricePence !== undefined && (!Number.isSafeInteger(filters.maxPricePence) || filters.maxPricePence < 0 ||
      price === null || price > filters.maxPricePence)) return false;
    if (filters.inStockOnly && (availability !== "in_stock" || (filters.size && sizeStockState(piece,filters.size)!=="available"))) return false;
    return true;
  });
  if (filters.sort === "name") return selected.sort((a, b) => a.design.title.localeCompare(b.design.title, "en-GB"));
  if (filters.sort === "price-low" || filters.sort === "price-high") {
    const direction = filters.sort === "price-low" ? 1 : -1;
    return selected.sort((a, b) => a.price === null ? (b.price === null ? 0 : 1) :
      b.price === null ? -1 : direction * (a.price - b.price));
  }
  return query.trim() ? selected.sort((a,b)=>catalogueSearchScore(query,b.design.title,designSearchFields(b.design))-catalogueSearchScore(query,a.design.title,designSearchFields(a.design))) : selected;
}
export function comparisonSlugs(raw: string | string[] | undefined) {
  const values = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
  return [...new Set(values.filter((value) => /^[a-z0-9-]{1,80}$/.test(value)))].slice(0, 3);
}
export function parseBudget(value: string): number | undefined {
  if (value === "") return undefined;
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(value)) return NaN;
  const pence = Math.round(Number(value) * 100);
  return pence <= 1000000 ? pence : NaN;
}
