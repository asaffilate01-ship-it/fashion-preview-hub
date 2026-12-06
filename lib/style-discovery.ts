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
  const query = normalizeStyle(filters.query ?? "");
  const terms = query.split(/[^a-z0-9]+/).filter(Boolean);
  const selected = pieces.filter(({ design, price, availability }) => {
    if (query && !terms.length) return false;
    const fields = normalizeStyle([design.title, design.sku, design.category, design.colour, design.material,
      design.description, ...design.departments, ...design.sizes].join(" "));
    if (!terms.every((term) => fields.includes(term))) return false;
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
  return selected;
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
