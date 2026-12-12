import type { ConciergeBrief } from "./concierge-brief";
import { filterStylePieces, type StylePiece } from "@/lib/style-discovery";
import { coordinatedLooks } from "@/lib/coordinated-looks";

/** The reviewed brief, not free-form model prose, determines catalogue results. */
export function discoverConcierge(pieces: readonly StylePiece[], brief: ConciergeBrief) {
  const { mode, query, department, colour, size, occasion, maxPricePence, inStockOnly } = brief;
  if (mode === "pieces") {
    const items = filterStylePieces(pieces, { query, department, colour, size, occasion, maxPricePence: maxPricePence ?? undefined, inStockOnly });
    return { mode, total: items.length, items: items.slice(0, 8), looks: [] };
  }
  const looks = coordinatedLooks(pieces, { occasion, maxTotalPence: maxPricePence ?? undefined, inStockOnly }).filter((look) =>
    (!department || look.pieces.every(({ design }) => design.departments.some((value) => value === department))) &&
    (!(query || colour || size) || filterStylePieces(look.pieces, { query, colour, size, inStockOnly }).length > 0));
  return { mode, total: looks.length, items: [], looks: looks.slice(0, 6) };
}
