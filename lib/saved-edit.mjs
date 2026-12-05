// Only product slugs, never customer details, images, prices or checkout data.
export const SAVED_EDIT_KEY = "kalethon-saved-edit-v1";
export const MAX_SAVED = 50;
export function readSaved(raw, knownSlugs) {
  try {
    const value = JSON.parse(raw || "[]");
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((slug) => typeof slug === "string" && knownSlugs.has(slug)))].slice(0, MAX_SAVED);
  } catch { return []; }
}
export function toggleSaved(slugs, slug, knownSlugs) {
  if (!knownSlugs.has(slug)) return slugs;
  return slugs.includes(slug) ? slugs.filter((item) => item !== slug) : [slug, ...slugs].slice(0, MAX_SAVED);
}
