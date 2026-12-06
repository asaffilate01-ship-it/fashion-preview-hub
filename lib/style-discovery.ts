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

// A failed catalogue read differs from an empty or unpublished catalogue.
// Editorial fallback never manufactures a price or availability.
export function stylePieces(designs: readonly FeaturedProduct[], catalogue: readonly StorefrontProduct[] | null): StylePiece[] {
  const managed = new Map(catalogue?.map((item) => [item.sku, item]) ?? []);
  return designs.flatMap((design): StylePiece[] => {
    const item = managed.get(design.sku);
    if (!item && catalogue !== null) return [];
    const price = item && Number.isSafeInteger(item.price) && item.price >= 0 ? item.price : null;
    const availability = !item ? "unknown" : !item.tracked ? "untracked" :
      !Number.isFinite(item.available) ? "unknown" : item.available > 0 ? "in_stock" : "out_of_stock";
    return [{ design, price, availability }];
  });
}
export function filterStylePieces(pieces: readonly StylePiece[], filters: StyleFilters): StylePiece[] {
  const query = filters.query ?? "";
  const selected = pieces.filter(({ design, price, availability }) => {
    if (catalogueSearchScore(query, design.title, designSearchFields(design)) < 0) return false;
    if (filters.department && !design.departments.some((department) => department === filters.department)) return false;
    if (filters.colour && normalizeStyle(design.colour) !== normalizeStyle(filters.colour)) return false;
    if (filters.size && !design.sizes.some((size) => normalizeStyle(size) === normalizeStyle(filters.size!))) return false;
    if (filters.occasion && !occasionIds[filters.occasion]?.includes(design.productId)) return false;
    if (filters.maxPricePence !== undefined && (!Number.isSafeInteger(filters.maxPricePence) || filters.maxPricePence < 0 ||
      price === null || price > filters.maxPricePence)) return false;
    if (filters.inStockOnly && availability !== "in_stock") return false;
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
