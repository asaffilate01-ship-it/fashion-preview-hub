import { z } from "zod";

export const briefModes = ["pieces", "looks"] as const;
export const briefDepartments = ["", "men", "women", "sport"] as const;
export const briefColours = ["", "Bone", "Ink", "Navy", "Oxblood", "Sage", "Stone"] as const;
export const briefOccasions = ["", "everyday", "court", "golf", "training", "layers"] as const;
export const briefSizes = ["", "XS", "S", "M", "L", "XL", "2XL", "3XL", "28R", "30R", "32R", "34R", "36R", "38R", "40R", "42R", "UK 6", "UK 8", "UK 10", "UK 12", "UK 14", "UK 16", "UK 18", "UK 20", "UK 22", "UK 24"] as const;
export const briefSchema = z.object({
  mode: z.enum(briefModes),
  query: z.string().trim().max(100),
  department: z.enum(briefDepartments),
  colour: z.enum(briefColours),
  size: z.enum(briefSizes),
  occasion: z.enum(briefOccasions),
  maxPricePence: z.number().int().min(0).max(1000000).nullable(),
  inStockOnly: z.boolean(),
}).strict();
export type ConciergeBrief = z.infer<typeof briefSchema>;
export const emptyBrief: ConciergeBrief = {
  mode: "pieces", query: "", department: "", colour: "", size: "", occasion: "", maxPricePence: null, inStockOnly: false,
};
export const briefJsonSchema = {
  type: "object", additionalProperties: false,
  required: ["mode", "query", "department", "colour", "size", "occasion", "maxPricePence", "inStockOnly"],
  properties: {
    mode: { type: "string", enum: briefModes },
    query: { type: "string", maxLength: 100 },
    department: { type: "string", enum: briefDepartments },
    colour: { type: "string", enum: briefColours },
    size: { type: "string", enum: briefSizes },
    occasion: { type: "string", enum: briefOccasions },
    maxPricePence: { anyOf: [{ type: "integer", minimum: 0, maximum: 1000000 }, { type: "null" }] },
    inStockOnly: { type: "boolean" },
  },
};

export function parseLocalBrief(prompt: string): { brief: ConciergeBrief; notices: string[] } {
  const value = prompt.slice(0, 600).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const brief = { ...emptyBrief };
  const notices: string[] = [];
  if (!value.trim()) return { brief, notices: ["Enter a shopping brief, or choose the preferences directly."] };
  if (/\b(?:not|without|except|exclude|avoid|instead|rather|no)\b/.test(value)) {
    return { brief, notices: ["Exclusions and negative wording need manual review. Set the desired preferences directly."] };
  }
  brief.mode = /\b(?:outfits?|looks?|pairings?|combinations?|ensembles?)\b/.test(value) ? "looks" : "pieces";
  const pick = <T extends string>(matches: T[], label: string, fallback: T): T => {
    if (matches.length > 1) notices.push("Multiple " + label + " detected; choose the intended one.");
    return matches.length === 1 ? matches[0] : fallback;
  };
  const depts: ConciergeBrief["department"][] = [];
  if (/\b(?:men|mens|man)\b/.test(value)) depts.push("men");
  if (/\b(?:women|womens|woman)\b/.test(value)) depts.push("women");
  if (/\bsport\s+collection\b/.test(value)) depts.push("sport");
  brief.department = pick(depts, "collections", "");
  brief.colour = pick(briefColours.filter((colour) => colour && new RegExp("\\b" + colour.toLowerCase() + "\\b").test(value)), "colours", "");
  const occasions: ConciergeBrief["occasion"][] = [];
  if (/\b(?:everyday|casual|weekend|city)\b/.test(value)) occasions.push("everyday");
  if (/\b(?:court|tennis)\b/.test(value)) occasions.push("court");
  if (/\b(?:golf|clubhouse)\b/.test(value)) occasions.push("golf");
  if (/\b(?:training|gym|workout)\b/.test(value)) occasions.push("training");
  if (/\b(?:layers?|layering)\b/.test(value)) occasions.push("layers");
  brief.occasion = pick(occasions, "occasions", "");
  const sizeMatch = [...value.matchAll(/\bsize\s+(uk\s*\d{1,2}|(?:[2-3]xl|xs|xl|s|m|l)|\d{2}r)\b/g)].map((match) => match[1].toUpperCase().replace(/^UK\s*/, "UK "));
  const knownSizes = briefSizes.filter((size) => size && sizeMatch.includes(size));
  brief.size = pick(knownSizes, "sizes", "");
  if (sizeMatch.length && !knownSizes.length) notices.push("The requested design size was not recognised.");
  const terms = [
    [/\bpolos?\b/, "polo"], [/\bhoodies?\b/, "hoodie"], [/\b(?:t-shirts?|tees?)\b/, "tee"],
    [/\bjoggers?\b/, "jogger"], [/\btracksuits?\b/, "tracksuit"], [/\bshorts?\b/, "short"],
    [/\bskorts?\b/, "skort"], [/\bskirts?\b/, "skirt"], [/\bcotton\b/, "cotton"],
    [/\bleather\b/, "leather"], [/\bjackets?\b/, "jacket"],
  ] as const;
  brief.query = terms.filter(([pattern]) => pattern.test(value)).map(([, term]) => term).join(" ");
  if (brief.mode === "looks" && brief.query.includes(" ")) notices.push("All search terms must match the same garment in a look; simplify the garment keywords if needed.");
  const budgets = [...value.matchAll(/(?:£\s*|\b(?:under|below|up to|at most|max(?:imum)?|budget(?: of)?)\s+(?:£\s*)?)(\d{1,5}(?:\.\d{1,2})?)(?![\d.,])/g)];
  if (budgets.length === 1) {
    const pence = Math.round(Number(budgets[0][1]) * 100);
    if (pence <= 1000000) brief.maxPricePence = pence;
    else notices.push("Budget exceeds the supported £10,000 limit.");
  } else if (budgets.length > 1) notices.push("Multiple budgets detected; set one maximum.");
  else if (/£|\b(?:budget|under|below|gbp|pounds)\b/.test(value)) notices.push("Budget was not recognised; enter it manually.");
  if (/\b(?:in stock|available stock|tracked stock)\b/.test(value)) brief.inStockOnly = true;
  if (/\b(?:cheapest|cheaper|discount|sale|delivery|shipping|returns?|order|refund|bespoke|custom)\b/.test(value)) notices.push("This tool does not confirm discounts, delivery, existing orders or bespoke requests.");
  notices.push("Review every preference before searching. Other wording, exclusions and unsupported requirements are not automatically applied.");
  return { brief, notices };
}

export function readModelBrief(value: unknown): ConciergeBrief | null {
  if (!value || typeof value !== "object") return null;
  const response = value as { status?: unknown; output?: unknown };
  if (response.status !== "completed" || !Array.isArray(response.output)) return null;
  const text: string[] = [];
  for (const item of response.output) {
    if (!item || item.type !== "message" || !Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (part?.type === "refusal") return null;
      if (part?.type === "output_text" && typeof part.text === "string") text.push(part.text);
    }
  }
  if (text.length !== 1 || text[0].length > 4096) return null;
  try {
    const result = briefSchema.safeParse(JSON.parse(text[0]));
    return result.success ? result.data : null;
  } catch { return null; }
}
