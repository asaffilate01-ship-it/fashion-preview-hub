import type { StylePiece } from "./style-discovery";

export const lookOccasions = ["everyday", "court", "training", "layers"] as const;
export type LookOccasion = typeof lookOccasions[number];
export type LookDefinition = { id: string; title: string; occasion: LookOccasion; note: string; slugs: readonly string[] };
export const lookDefinitions: readonly LookDefinition[] = [
  { id: "court-bone-navy", title: "Court in contrast", occasion: "court", note: "Bone and navy, with a technical court short.", slugs: ["court-polo-bone", "court-short-navy"] },
  { id: "court-oxblood", title: "The oxblood court edit", occasion: "court", note: "A restrained oxblood accent with integrated-coverage skort.", slugs: ["baseline-tennis-polo", "court-skirt-oxblood"] },
  { id: "city-in-stone", title: "City in stone", occasion: "everyday", note: "Relaxed piqué and structured joggers.", slugs: ["casual-contrast-polo", "motion-jogger-stone"] },
  { id: "training-ink", title: "Movement in ink", occasion: "training", note: "A technical tee with a coordinated track set.", slugs: ["performance-tee-ink", "club-tracksuit-ink"] },
  { id: "sage-layer", title: "The sage layer", occasion: "layers", note: "Heavyweight sage cotton and warm stone joggers.", slugs: ["poise-hoodie-sage", "motion-jogger-stone"] },
  { id: "zip-layer", title: "Layer in navy", occasion: "layers", note: "A clean zip layer over a contrast-trim polo.", slugs: ["club-zip-hoodie", "court-polo-bone"] },
];
export type CoordinatedLook = { definition: LookDefinition; pieces: StylePiece[]; total: number | null; allInStock: boolean };
export function coordinatedLooks(pieces: readonly StylePiece[], filters: {
  occasion?: string; anchor?: string; maxTotalPence?: number; inStockOnly?: boolean;
} = {}, definitions = lookDefinitions): CoordinatedLook[] {
  const bySlug = new Map(pieces.map((piece) => [piece.design.slug, piece]));
  return definitions.flatMap((definition): CoordinatedLook[] => {
    if (filters.occasion && definition.occasion !== filters.occasion) return [];
    if (filters.anchor && !definition.slugs.includes(filters.anchor)) return [];
    const members = definition.slugs.flatMap((slug) => {
      const piece = bySlug.get(slug);
      return piece ? [piece] : [];
    });
    if (members.length < 2 || members.length !== definition.slugs.length || new Set(definition.slugs).size !== members.length) return [];
    const total = members.every(({ price }) => price !== null && Number.isSafeInteger(price) && price >= 0) ?
      members.reduce((sum, { price }) => sum + (price ?? 0), 0) : null;
    const verifiedTotal = total !== null && Number.isSafeInteger(total) ? total : null;
    const allInStock = members.every((piece) => piece.availability === "in_stock");
    if (filters.inStockOnly && !allInStock) return [];
    if (filters.maxTotalPence !== undefined && (!Number.isSafeInteger(filters.maxTotalPence) || filters.maxTotalPence < 0 ||
      verifiedTotal === null || verifiedTotal > filters.maxTotalPence)) return [];
    return [{ definition, pieces: members, total: verifiedTotal, allInStock }];
  });
}
