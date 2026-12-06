import { lookupSizeGuide } from "@/lib/size-charts";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { getPublishedCatalogue } from "@/db/commerce";
import { featuredProducts, productSizeGuide } from "@/lib/featured-products";
import { rateLimitResponse } from "@/lib/rate-limit";
import { stylePieces, filterStylePieces, comparisonSlugs, styleOccasions, styleSorts, type StylePiece } from "@/lib/style-discovery";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const limited = rateLimitResponse(request, "catalogue-mcp", 60, 60);
  if (limited) return limited;

  const server = new McpServer({ name: "kalethon-catalogue", version: "1.0.0" });
  server.registerTool("search_catalogue", {
    description: "Search published KALËTHON merchandise by name, SKU, colour or material. Availability applies to the whole product. Listed sizes describe the design. Stock is pooled across sizes.",
    inputSchema: {
      query: z.string().trim().min(1).max(100),
      limit: z.number().int().min(1).max(20).default(8),
      inStockOnly: z.boolean().optional().describe("Only return tracked products with positive available stock."),
      maxPricePence: z.number().int().nonnegative().optional().describe("Inclusive maximum unit price in GBP pence."),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ query, limit, inStockOnly, maxPricePence }) => {
    try {
      const products = await getPublishedCatalogue({ seed: false });
      const designs = new Map(featuredProducts.map((piece) => [piece.sku, piece]));
      const normalize = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
      const terms = normalize(query).split(/[^a-z0-9]+/).filter(Boolean);
      if (!terms.length) return { isError: true, content: [{ type: "text", text: "Enter a product, category, colour, material or SKU." }] };
      const matches = products.filter((product) => {
        if (inStockOnly && (!product.tracked || product.available <= 0)) return false;
        if (maxPricePence !== undefined && product.price > maxPricePence) return false;
        const piece = designs.get(product.sku);
        const fields = normalize([product.name, product.category, product.productType, product.description, product.sku, piece?.colour, piece?.material, piece?.description, ...(piece?.departments ?? [])].join(" "));
        return terms.every((term) => fields.includes(term));
      });
      const items = matches.slice(0, limit).map((product) => {
        const piece = designs.get(product.sku);
        return {
          name: product.name, sku: product.sku, currency: "GBP", priceMinorUnits: product.price,
          availability: product.tracked ? (product.available > 0 ? "in_stock" : "out_of_stock") : "untracked",
          designSizes: piece?.sizes, colour: piece?.colour, material: piece?.material,
          availabilityScope: "product-level; individual size stock is not verified",
          sizeGuideUrl: piece ? new URL(productSizeGuide(piece), "https://kalethon.com").href : undefined,
          productUrl: piece ? `https://kalethon.com/products/${piece.slug}` : `https://kalethon.com/#product-${encodeURIComponent(product.id)}`,
        };
      });
      return { content: [{ type: "text", text: JSON.stringify({ total: matches.length, items }) }] };
    } catch {
      return { isError: true, content: [{ type: "text", text: "The live catalogue is unavailable. Prices and availability could not be verified." }] };
    }
  });
  server.registerTool("lookup_size_guide", {
    description: "Look up body measurements from the public KALËTHON size chart. Accepts a garment label such as M, UK 10 or 34R. This tool does not report inventory.",
    inputSchema: { size: z.string().trim().min(1).max(16) },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ size }) => {
    const entry = lookupSizeGuide(size);
    if (!entry) return { isError: true, content: [{ type: "text", text: "Size label not found in the KALËTHON guide. Use a label such as M, UK 10 or 34R." }] };
    const { guidePath, ...measurements } = entry;
    return { content: [{ type: "text", text: JSON.stringify({
      ...measurements, guideUrl: new URL(guidePath, "https://kalethon.com").href,
    }) }] };
  });
  const describePiece = ({ design, price, availability }: StylePiece) => ({
    slug: design.slug, sku: design.sku, name: design.title, colour: design.colour, material: design.material,
    currency: "GBP", priceMinorUnits: price, availability, availabilityScope: "product-level; size-level stock is not verified",
    designSizes: design.sizes, finish: design.finish, productUrl: `https://kalethon.com/products/${design.slug}`,
    sizeGuideUrl: new URL(productSizeGuide(design), "https://kalethon.com").href,
  });
  const unavailable = () => ({ isError: true as const, content: [{ type: "text" as const, text: "The live catalogue is unavailable. Prices and availability could not be verified." }] });
  server.registerTool("find_style_pieces", {
    description: "Find published KALËTHON designs for a shopping brief using factual filters. Returns exact catalogue links, unit prices and product-level stock. Design sizes are not size-level availability. No orders or customer data.",
    inputSchema: {
      query: z.string().trim().max(100).optional(),
      department: z.enum(["men", "women", "sport"]).optional(),
      colour: z.enum(["Bone", "Ink", "Navy", "Oxblood", "Sage", "Stone"]).optional(),
      size: z.string().trim().min(1).max(16).optional(),
      occasion: z.enum(styleOccasions).optional(),
      maxPricePence: z.number().int().nonnegative().max(1000000).optional(),
      inStockOnly: z.boolean().optional(),
      sort: z.enum(styleSorts).optional(),
      limit: z.number().int().min(1).max(20).default(8),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ limit, ...filters }) => {
    try {
      const catalogue = await getPublishedCatalogue({ seed: false });
      const matches = filterStylePieces(stylePieces(featuredProducts, catalogue), filters);
      return { content: [{ type: "text", text: JSON.stringify({ total: matches.length, items: matches.slice(0, limit).map(describePiece) }) }] };
    } catch { return unavailable(); }
  });
  server.registerTool("compare_style_pieces", {
    description: "Compare two or three distinct published product slugs from KALËTHON. Does not imply exact fit or size-level stock. Read only.",
    inputSchema: { slugs: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).min(2).max(3) },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ slugs }) => {
    const distinct = comparisonSlugs(slugs);
    if (distinct.length < 2) return { isError: true, content: [{ type: "text", text: "Choose at least two distinct product slugs." }] };
    try {
      const catalogue = await getPublishedCatalogue({ seed: false });
      const bySlug = new Map(stylePieces(featuredProducts, catalogue).map((item) => [item.design.slug, item]));
      const items = distinct.flatMap((slug) => { const item = bySlug.get(slug); return item ? [describePiece(item)] : []; });
      if (items.length !== distinct.length) return { isError: true, content: [{ type: "text", text: "One or more selected designs are not published. Search for current pieces first." }] };
      return { content: [{ type: "text", text: JSON.stringify({ items }) }] };
    } catch { return unavailable(); }
  });
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true, maxRequestBodySize: 8192 });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
