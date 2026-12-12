import { lookupSizeGuide, fitGroups, fitGroupForSizes, recommendChartSize, sizeMeasurement } from "@/lib/size-charts";
import { coordinatedLooks, lookOccasions } from "@/lib/coordinated-looks";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { getPublishedCatalogue } from "@/db/commerce";
import { featuredProducts, productSizeGuide } from "@/lib/featured-products";
import { rateLimitResponse } from "@/lib/rate-limit";
import { briefSchema } from "@/lib/concierge-brief";
import { discoverConcierge } from "@/lib/concierge-discovery";
import { stylePieces, filterStylePieces, comparisonSlugs, styleOccasions, styleSorts, catalogueSearchTerms, catalogueSearchScore, designSearchFields, sizeStockSnapshot, stockScope, sizeStockState, verifiedSizeStock, type StylePiece } from "@/lib/style-discovery";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const limited = rateLimitResponse(request, "catalogue-mcp", 60, 60);
  if (limited) return limited;

  const server = new McpServer({ name: "kalethon-catalogue", version: "1.0.0" });
  server.registerTool("search_catalogue", {
    description: "Search published KALËTHON merchandise by name, SKU, colour or material. Optional size and confirmed-stock filters use verified size records where present. Pooled stock cannot prove size availability.",
    inputSchema: {
      query: z.string().trim().min(1).max(100),
      limit: z.number().int().min(1).max(20).default(8),
      size: z.string().trim().min(1).max(16).optional().describe("A design size. With inStockOnly, requires verified positive stock in that exact size."),
      inStockOnly: z.boolean().optional().describe("Only return positive tracked stock; with size, require verified size stock."),
      maxPricePence: z.number().int().nonnegative().optional().describe("Inclusive maximum unit price in GBP pence."),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ query, limit, inStockOnly, maxPricePence, size }) => {
    try {
      const products = await getPublishedCatalogue({ seed: false });
      const designs = new Map(featuredProducts.map((piece) => [piece.sku, piece]));
      const terms = catalogueSearchTerms(query);
      if (!terms.length) return { isError: true, content: [{ type: "text", text: "Enter a product, category, colour, material or SKU." }] };
      const matches = products.flatMap((product) => {
        if (inStockOnly && (!product.tracked || !Number.isSafeInteger(product.available) || product.available <= 0)) return [];
        if (!Number.isSafeInteger(product.price) || product.price < 0 || (maxPricePence !== undefined && product.price > maxPricePence)) return [];
        const piece = designs.get(product.sku);
        if(size){if(!piece||!piece.sizes.some(label=>label.toLowerCase()===size.toLowerCase()))return [];
          const counts=verifiedSizeStock(piece,product);
          const label=piece.sizes.find(s=>s.toLowerCase()===size.toLowerCase())!;
          if(inStockOnly&&(!counts||counts[label]<=0))return [];
        }
        const score = catalogueSearchScore(query, product.name, [product.category, product.productType, product.description, product.sku, ...(piece ? designSearchFields(piece) : [])]);
        return score >= 0 ? [{product,score}] : [];
      }).sort((a,b)=>b.score-a.score);
      const items = matches.slice(0, limit).map(({product}) => {
        const piece = designs.get(product.sku);
        const snapshot=piece?stylePieces([piece],[product])[0]:undefined;
        return {
          name: product.name, sku: product.sku, currency: "GBP", priceMinorUnits: product.price,
          availability: product.tracked ? (product.available > 0 ? "in_stock" : "out_of_stock") : "untracked",
          designSizes: piece?.sizes, colour: piece?.colour, material: piece?.material,
          availabilityScope: snapshot?stockScope(snapshot):"Product-level stock only; individual size availability is unverified",
          ...(snapshot?{sizeStock:sizeStockSnapshot(snapshot),...(size?{selectedSizeStock:sizeStockState(snapshot,size)}:{})}:{}),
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
  const describePiece = (piece:StylePiece) => {const {design,price,availability}=piece;return ({
    slug: design.slug, sku: design.sku, name: design.title, colour: design.colour, material: design.material,
    currency: "GBP", priceMinorUnits: price, availability, availabilityScope: stockScope(piece), sizeStock:sizeStockSnapshot(piece),
    designSizes: design.sizes, finish: design.finish, productUrl: `https://kalethon.com/products/${design.slug}`,
    sizeGuideUrl: new URL(productSizeGuide(design), "https://kalethon.com").href,
  });};
  const unavailable = () => ({ isError: true as const, content: [{ type: "text" as const, text: "The live catalogue is unavailable. Prices and availability could not be verified." }] });
  server.registerTool("find_style_pieces", {
    description: "Find published KALËTHON designs for a shopping brief using factual filters. Returns catalogue links, unit prices and separate product/size availability. With size and inStockOnly, only verified positive stock for that size matches. No orders or customer data.",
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
    description: "Compare two or three distinct published product slugs from KALËTHON. Reports verified size snapshots when available, otherwise unverified. No exact fit or reservation claim. Read only.",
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
  server.registerTool("recommend_chart_size", {
    description: "Match body measurements to the published size chart. Only send measurements with the user's explicit permission; otherwise link to the browser-local fit finder. Not a fit guarantee, stock check or set sizing. For bottoms use the appropriate chart.",
    inputSchema: {
      consent: z.literal(true).describe("User explicitly permitted sending these measurements to KALËTHON."),
      group: z.enum(fitGroups),
      unit: z.enum(["cm", "in"]),
      primary: z.number().positive().max(250).describe("Chest/bust for tops, natural waist for bottoms."),
      hip: z.number().positive().max(250).optional().describe("Required for the women's bottoms chart."),
      productSlug: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ group, unit, primary, hip, productSlug }) => {
    const design = productSlug ? featuredProducts.find((item) => item.slug === productSlug) : undefined;
    if (productSlug && (!design || fitGroupForSizes(design.sizes) !== group)) return { isError: true, content: [{ type: "text", text: "Product or size chart does not match. Use the product's size guide." }] };
    const result = recommendChartSize({ group, unit, primary, hip, allowedSizes: design?.sizes });
    return { content: [{ type: "text", text: JSON.stringify({ ...result, chartRanges: result.sizes.map((size) => ({ size, bodyMeasurements: sizeMeasurement(size) })), guideUrl: `https://kalethon.com/measurements#${group}`, disclaimer: "Chart guidance only; fit and size-level availability are not confirmed. For a set, chest guidance applies only to the top." }) }] };
  });
  server.registerTool("find_coordinated_looks", {
    description: "Find editorial garment pairings with live catalogue prices and product-level stock, optionally by anchor product slug, occasion and total garment budget. No purchase, bundle discount or exact fit claim.",
    inputSchema: {
      occasion: z.enum(lookOccasions).optional(),
      anchor: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
      maxTotalPence: z.number().int().nonnegative().max(1000000).optional(),
      inStockOnly: z.boolean().optional(),
      limit: z.number().int().min(1).max(12).default(6),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ limit, ...filters }) => {
    try {
      const catalogue = await getPublishedCatalogue({ seed: false });
      const looks = coordinatedLooks(stylePieces(featuredProducts, catalogue), filters);
      return { content: [{ type: "text", text: JSON.stringify({ total: looks.length, currency: "GBP", priceScope: "garment prices only; delivery excluded", looks: looks.slice(0, limit).map(({ definition, pieces, total, allInStock }) => ({ id: definition.id, title: definition.title, stylingNote: definition.note, combinedPriceMinorUnits: total, allProductsInStock: allInStock, pieces: pieces.map(describePiece), looksUrl: "https://kalethon.com/looks" })) }) }] };
    } catch { return unavailable(); }
  });
  server.registerTool("discover_style_brief", {
    description: "Match a reviewed shopping brief to real published KALËTHON garments or curated looks. Empty preferences mean any. Budget is a unit price for pieces and combined garment price for looks. For looks every garment must match the collection and stock, and at least one garment must match colour, size and keywords together; when confirmed stock is requested, that matching size must be verified. No personal data, order or payment actions.",
    inputSchema: briefSchema.shape,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async (input) => {
    const brief = briefSchema.safeParse(input);
    if (!brief.success) return { isError: true, content: [{ type: "text", text: "Invalid shopping preferences." }] };
    try {
      const catalogue = await getPublishedCatalogue({ seed: false });
      const result = discoverConcierge(stylePieces(featuredProducts, catalogue), brief.data);
      return { content: [{ type: "text", text: JSON.stringify({ mode: result.mode, total: result.total, currency: "GBP", priceScope: "garment prices only; delivery excluded", items: result.items.map(describePiece), looks: result.looks.map(({ definition, pieces, total, allInStock }) => ({ title: definition.title, id: definition.id, stylingNote: definition.note, combinedPriceMinorUnits: total, allProductsInStock: allInStock, pieces: pieces.map(describePiece) })), conciergeUrl: "https://kalethon.com/concierge" }) }] };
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
