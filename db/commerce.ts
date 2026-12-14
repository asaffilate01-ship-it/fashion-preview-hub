import type { AdminSection } from "@/lib/staff-permissions";
import { featuredProducts } from "@/lib/featured-products";
import { ensureCommerceSchema } from "./bootstrap";
import type { CommerceInventoryRow, OrderPackingDetails, CommerceOrder, CommerceOverview, CommerceProduct, CommerceQuestion, StockMovement, StorefrontProduct } from "@/lib/commerce-types";

const seedProducts = [
  ["court-polo-bone", "KAL-POLO-BONE", "court-polo-bone", "Court Polo", "Polos", "Sport-to-city polo", "/catalog/court-polo-k.webp", 8500, 3600],
  ["court-polo-oxblood", "KAL-POLO-OXB", "court-polo-oxblood", "Court Polo — Oxblood", "Polos", "Sport-to-city polo", "/catalog/court-polo-oxblood.webp", 8500, 3600],
  ["casual-contrast-polo", "KAL-CASUAL-OXB", "casual-contrast-polo", "Casual Contrast Polo", "Polos", "Relaxed lifestyle polo", "/media/campaign-polo-960.webp", 8500, 3500],
  ["links-golf-polo", "KAL-GOLF-SAGE", "links-golf-polo", "Links Golf Polo", "Polos", "Technical golf shirt", "/collections/golf.jpg", 8500, 3700],
  ["baseline-tennis-polo", "KAL-TENNIS-BONE", "baseline-tennis-polo", "Baseline Tennis Polo", "Polos", "Lightweight tennis shirt", "/collections/tennis.jpg", 8500, 3600],
  ["performance-tee-ink", "KAL-TEE-INK", "performance-tee-ink", "Performance Tee", "Tops", "Technical T-shirt", "/try-on/form-tee.jpg", 7600, 2900],
  ["poise-hoodie-bone", "KAL-HOOD-BONE", "poise-hoodie-bone", "Poise Pullover Hoodie", "Layers", "Pullover hoodie", "/catalog/poise-pullover-hoodie.webp", 12500, 5200],
  ["poise-hoodie-sage", "KAL-HOOD-SAGE", "poise-hoodie-sage", "Poise Pullover Hoodie — Sage", "Layers", "Pullover hoodie", "/catalog/poise-pullover-hoodie-sage.webp", 12500, 5200],
  ["club-hoodie-bone", "KAL-CLUB-HOOD", "club-hoodie-bone", "Club Pullover Hoodie", "Layers", "Heavyweight pullover", "/media/campaign-hoodie-track-960.webp", 12500, 5400],
  ["club-zip-hoodie", "KAL-ZIP-NAVY", "club-zip-hoodie", "Club Zip Hoodie", "Layers", "Heavyweight full-zip hoodie", "/media/club-zip-hoodie-960.webp", 13300, 5800],
  ["club-zip-hoodie-stone", "KAL-ZIP-STONE", "club-zip-hoodie-stone", "Club Zip Hoodie — Stone", "Layers", "Heavyweight full-zip hoodie", "/catalog/club-zip-hoodie-stone.webp", 13300, 5800],
  ["motion-jogger-stone", "KAL-JOG-STONE", "motion-jogger-stone", "Motion Jogger", "Bottoms", "Full-length jogger", "/try-on/motion-jogger.jpg", 11000, 4400],
  ["court-short-navy", "KAL-SHORT-NAVY", "court-short-navy", "Court Short", "Bottoms", "Lined technical short", "/try-on/court-short-photo.webp", 7800, 3100],
  ["court-skirt-oxblood", "KAL-SKORT-OXB", "court-skirt-oxblood", "Court Skort", "Bottoms", "Tennis skirt and short", "/try-on/court-skort-photo.webp", 9200, 3800],
  ["club-tracksuit-ink", "KAL-SET-INK", "club-tracksuit-ink", "Club Tracksuit", "Sets", "Jacket and jogger set", "/media/campaign-hoodie-track-960.webp", 22500, 9800],
] as const;

async function db() {
  const { env } = await import("cloudflare:workers");
  if (!env.DB) throw new Error("COMMERCE_DB_BINDING_MISSING");
  await ensureCommerceSchema(env.DB);
  return env.DB;
}

function rows<T>(result: D1Result<T> | null) {
  return result?.results ?? [];
}

export async function seedCommerceCatalogue() {
  const database = await db();
  const count = await database.prepare("SELECT COUNT(*) AS count FROM commerce_products").first<{ count: number }>();
  if (Number(count?.count ?? 0) > 0) return;
  const now = new Date().toISOString();
  const statements = seedProducts.flatMap(([id, sku, slug, name, category, productType, image, price, cost], index) => [
    database.prepare("INSERT OR IGNORE INTO commerce_products (id, sku, slug, name, category, product_type, description, image, price, cost, active, featured, track_inventory, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, ?, ?)").bind(id, sku, slug, name, category, productType, `${productType} from the finished KALËTHON edit.`, image, price, cost, index < 6 ? 1 : 0, now, now),
    database.prepare("INSERT OR IGNORE INTO commerce_inventory (id, product_id, sku, option_name, size, colour, stock_on_hand, stock_reserved, reorder_point, updated_at) VALUES (?, ?, ?, 'Core run', 'All sizes', 'Standard', 0, 0, 4, ?)").bind(`inv-${id}`, id, sku, now),
  ]);
  await database.batch(statements);
}

const inventoryHoldSql = "COALESCE((SELECT id FROM commerce_order_changes WHERE order_id=commerce_orders.id AND field='safety' ORDER BY rowid DESC LIMIT 1),(SELECT CASE WHEN value LIKE 'reconciled: %' THEN '' ELSE id END FROM commerce_order_changes WHERE order_id=commerce_orders.id AND field='inventory' ORDER BY rowid DESC LIMIT 1),'')";

const orderSelect = `SELECT id, order_number AS orderNumber, status, payment_status AS paymentStatus, fulfilment_status AS fulfilmentStatus,
        COALESCE((SELECT id FROM commerce_order_changes WHERE order_id = commerce_orders.id AND field = 'status'
          ORDER BY rowid DESC LIMIT 1), '') AS statusRevision,
        COALESCE((SELECT id FROM commerce_order_changes WHERE order_id = commerce_orders.id AND field = 'fulfilmentStatus'
          ORDER BY rowid DESC LIMIT 1), '') AS fulfilmentRevision,
        ${inventoryHoldSql} AS inventoryHoldRevision,
        customer_name AS customerName, customer_email AS customerEmail, currency, subtotal, shipping, tax, total,
        created_at AS createdAt, updated_at AS updatedAt FROM commerce_orders`;

export async function findOrders(search: string, fulfilment: string, cursor: { createdAt: string; id: string } | null) {
  const database = await db();
  const filters: string[] = [];
  const values: string[] = [];
  if (search) {
    filters.push("(instr(lower(order_number), lower(?)) > 0 OR instr(lower(customer_name), lower(?)) > 0 OR instr(lower(customer_email), lower(?)) > 0)");
    values.push(search, search, search);
  }
  if (fulfilment) {
    filters.push("fulfilment_status = ?");
    values.push(fulfilment);
  }
  if (cursor) {
    filters.push("(created_at, id) < (?, ?)");
    values.push(cursor.createdAt, cursor.id);
  }
  const where = filters.length ? " WHERE " + filters.join(" AND ") : "";
  const result = await database.prepare(orderSelect + where + " ORDER BY created_at DESC, id DESC LIMIT 26").bind(...values).all<CommerceOrder>();
  const matches = rows(result);
  const orders = matches.slice(0, 25);
  const last = orders.at(-1);
  return { orders, next: matches.length > orders.length && last ? { createdAt: last.createdAt, id: last.id } : null };
}

export async function getCommerceOverview(sections: readonly AdminSection[]): Promise<CommerceOverview> {
  if (sections.includes("products") || sections.includes("inventory")) await seedCommerceCatalogue();
  const database = await db();
  const asOf=new Date(),cutoff=new Date(asOf.getTime()-30*86400000).toISOString(),until=asOf.toISOString();
  const period="julianday(created_at)>=julianday(?) AND julianday(created_at)<=julianday(?)";
  const paid="payment_status='paid' AND lower(trim(currency))='gbp' AND typeof(total)='integer' AND total>=0";
  const [productsResult, inventoryResult, ordersResult, questionsResult, metrics, salesResult, movementResult,questionCount] = await Promise.all([
    sections.includes("products") ? database.prepare("SELECT id, sku, slug, name, category, product_type AS productType, description, image, price, compare_at_price AS compareAtPrice, cost, active, featured, track_inventory AS trackInventory, created_at AS createdAt, updated_at AS updatedAt FROM commerce_products ORDER BY active DESC, category, name").all<CommerceProduct>() : null,
    sections.includes("inventory") ? database.prepare("SELECT i.id, i.product_id AS productId, p.name AS productName, i.sku, i.option_name AS optionName, i.size, i.colour, i.stock_on_hand AS stockOnHand, i.stock_reserved AS stockReserved, (i.stock_on_hand - i.stock_reserved) AS available, i.reorder_point AS reorderPoint, i.updated_at AS updatedAt FROM commerce_inventory i JOIN commerce_products p ON p.id = i.product_id ORDER BY available ASC, p.name").all<CommerceInventoryRow>() : null,
    sections.includes("orders") ? database.prepare(`${orderSelect} ORDER BY created_at DESC, id DESC LIMIT 8`).all<CommerceOrder>() : null,
    sections.includes("questions") ? database.prepare("SELECT id, customer_name AS customerName, customer_email AS customerEmail, order_number AS orderNumber, subject, message, status, priority, created_at AS createdAt, updated_at AS updatedAt FROM commerce_questions ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, created_at DESC LIMIT 100").all<CommerceQuestion>() : null,
    sections.includes("overview") ? database.prepare("SELECT COALESCE(SUM(CASE WHEN "+paid+" THEN total ELSE 0 END),0) AS revenue30, COALESCE(SUM(CASE WHEN "+paid+" THEN 1 ELSE 0 END),0) AS orders30, COALESCE(SUM(CASE WHEN "+paid+" AND typeof(subtotal)='integer' AND subtotal>=0 THEN subtotal ELSE 0 END),0) AS subtotal30, COALESCE(SUM(CASE WHEN "+paid+" AND (typeof(subtotal)<>'integer' OR subtotal<0) THEN 1 ELSE 0 END),0) AS invalidSubtotal, COALESCE(SUM(CASE WHEN NOT ("+paid+") THEN 1 ELSE 0 END),0) AS excluded30, (SELECT COUNT(*) FROM commerce_orders WHERE status NOT IN ('completed','cancelled','refunded')) AS openOrders FROM commerce_orders WHERE "+period).bind(cutoff,until).first<{revenue30:number;orders30:number;subtotal30:number;invalidSubtotal:number;excluded30:number;openOrders:number}>() : null,
    sections.includes("overview") ? database.prepare("SELECT date(created_at) AS date,SUM(total) AS revenue,COUNT(*) AS orders FROM commerce_orders WHERE "+period+" AND "+paid+" GROUP BY date(created_at) ORDER BY date").bind(cutoff,until).all<{date:string;revenue:number;orders:number}>() : null,
    sections.includes("inventory") ? database.prepare(`
      SELECT m.id, i.sku, m.quantity, m.movement_type AS movementType, m.note, m.created_at AS createdAt
      FROM commerce_inventory_movements m JOIN commerce_inventory i ON i.id = m.inventory_id
      ORDER BY m.created_at DESC, m.rowid DESC LIMIT 50
    `).all<StockMovement>() : null,
    sections.includes("questions")?database.prepare("SELECT COUNT(*) AS count FROM commerce_questions WHERE status<>'closed'").first<{count:number}>():null,
  ]);
  const products = rows(productsResult).map((item) => ({ ...item, active: Boolean(item.active), featured: Boolean(item.featured), trackInventory: Boolean(item.trackInventory) }));
  const inventory = rows(inventoryResult);
  const orders = rows(ordersResult);
  const questions = rows(questionsResult);
  const revenue30 = Number(metrics?.revenue30 ?? 0);
  const orders30 = Number(metrics?.orders30 ?? 0);
  // Historical cost and refund/settlement snapshots are not stored. Do not estimate profit from today's catalogue cost.
  const paidSubtotal30=metrics&&Number(metrics.invalidSubtotal)===0?Number(metrics.subtotal30):null;
  return {
    kpis: {
      revenue30,
      orders30,
      averageOrder: orders30 ? Math.round(revenue30 / orders30) : 0,
      grossProfit30: null,
      paidSubtotal30,
      excluded30: Number(metrics?.excluded30??0),
      openOrders: Number(metrics?.openOrders ?? 0),
      openQuestions: Number(questionCount?.count??0),
      lowStock: inventory.filter((item) => item.available > 0 && item.available <= item.reorderPoint).length,
      outOfStock: inventory.filter((item) => item.available <= 0).length,
    },
    movements: rows(movementResult), sales: rows(salesResult), products, inventory, orders, questions,
  };
}

export async function getPublishedCatalogue(options: { seed?: boolean } = {}): Promise<StorefrontProduct[]> {
  if (options.seed !== false) await seedCommerceCatalogue();
  const { env } = await import("cloudflare:workers");
  const database = env.DB;
  if (!database) throw new Error("COMMERCE_DB_BINDING_MISSING");
  const result = await database.prepare("SELECT p.id, p.sku, p.slug, p.name, p.category, p.product_type AS productType, p.description, p.image, p.price, p.featured, p.track_inventory AS tracked, COALESCE(SUM(i.stock_on_hand - i.stock_reserved), 0) AS available, (SELECT json_group_object(v.size,MAX(0,v.stock_on_hand-v.stock_reserved)) FROM commerce_inventory v WHERE v.product_id=p.id AND v.option_name='Verified size') AS sizeJson FROM commerce_products p LEFT JOIN commerce_inventory i ON i.product_id = p.id WHERE p.active = 1 GROUP BY p.id ORDER BY p.featured DESC, p.category, p.created_at").all<StorefrontProduct & {sizeJson:string}>();
  return rows(result).map(({sizeJson,...product}) => {
    const parsed=JSON.parse(sizeJson||"{}") as Record<string,number>;
    return {...product,featured:Boolean(product.featured),tracked:Boolean(product.tracked),available:Number(product.available),...(Object.keys(parsed).length?{sizeAvailability:parsed}:{})};
  });
}

export async function getCommerceProductForCheckout(reference: string, size?:string) {
  const database = await db();
  const product=await database.prepare("SELECT p.id, p.sku, p.name, p.image, p.price, p.track_inventory AS tracked, COALESCE(SUM(i.stock_on_hand - i.stock_reserved), 0) AS available FROM commerce_products p LEFT JOIN commerce_inventory i ON i.product_id = p.id WHERE p.active = 1 AND (p.id = ? OR p.sku = ? OR p.slug = ?) GROUP BY p.id LIMIT 1").bind(reference, reference, reference).first<{id:string;sku:string;name:string;image:string;price:number;tracked:number;available:number}>();
  if(!product)return null;
  const variants=rows(await database.prepare("SELECT sku,size,stock_on_hand-stock_reserved AS available FROM commerce_inventory WHERE product_id=? AND option_name='Verified size'").bind(product.id).all<{sku:string;size:string;available:number}>());
  if(!variants.length)return {...product,inventorySku:undefined as string|undefined};
  const variant=variants.find(row=>row.size===size);
  if(!variant||!product.tracked)return null;
  return {...product,available:variant.available,inventorySku:variant.sku};
}

/** Explicit maintenance-only conversion. Never invent counts or discard history. */
export async function convertCommerceSizeStock(input:unknown, actor:string) {
  if(process.env.KALETHON_SIZE_CONVERSION_ENABLED!=="true"||process.env.CHECKOUT_ENABLED?.trim().toLowerCase()!=="false")throw Error("Size conversion is disabled until maintenance is enabled and checkout is explicitly paused.");
  if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid stock plan.");
  const plan=input as {sku?:unknown;expected?:unknown;counts?:unknown;confirmed?:unknown};
  const design=featuredProducts.find(p=>p.sku===plan.sku);
  if(!design||plan.confirmed!==true||!Number.isSafeInteger(plan.expected)||Number(plan.expected)<0||!plan.counts||typeof plan.counts!=="object"||Array.isArray(plan.counts))throw Error("Select a known design and confirm physical stock and settled sessions.");
  const counts=plan.counts as Record<string,unknown>;
  if(Object.keys(counts).length!==design.sizes.length||design.sizes.some(size=>!Object.hasOwn(counts,size)||!Number.isSafeInteger(counts[size])||Number(counts[size])<0||Number(counts[size])>1000000)||design.sizes.reduce((sum,size)=>sum+Number(counts[size]),0)!==plan.expected)throw Error("Every approved size requires a physical count and totals must match pooled stock.");
  const database=await db();
  const pool=await database.prepare("SELECT i.id,i.product_id AS productId FROM commerce_inventory i JOIN commerce_products p ON p.id=i.product_id WHERE p.sku=? AND i.sku=p.sku AND i.size='All sizes' AND p.track_inventory=1").bind(design.sku).first<{id:string;productId:string}>();
  if(!pool)throw Error("A tracked pooled inventory record is required.");
  const now=new Date().toISOString();
  const audit=crypto.randomUUID();
  const statements:D1PreparedStatement[]=[];
  for(const [index,size] of design.sizes.entries()){
    const id=crypto.randomUUID();
    const sku=design.sku+"--"+size.replace(/ /g,"-");
    const quantity=Number(counts[size]);
    // A null product_id aborts the entire D1 batch if the pool has changed.
    if(index===0)statements.push(database.prepare(`INSERT INTO commerce_inventory (id,product_id,sku,option_name,size,colour,stock_on_hand,stock_reserved,reorder_point,updated_at)
      VALUES (?,(SELECT i.product_id FROM commerce_inventory i JOIN commerce_products p ON p.id=i.product_id WHERE i.id=? AND p.sku=? AND p.track_inventory=1 AND i.sku=p.sku AND i.size='All sizes' AND i.stock_on_hand=? AND i.stock_reserved=0
      AND (SELECT COUNT(*) FROM commerce_inventory WHERE product_id=i.product_id)=1
      AND NOT EXISTS (SELECT 1 FROM commerce_checkout_requests WHERE sku=p.sku)
      AND NOT EXISTS (SELECT 1 FROM commerce_checkout_allocations WHERE inventory_id=i.id)),?,'Verified size',?,?,?,0,4,?)`).bind(id,pool.id,design.sku,Number(plan.expected),sku,size,design.colour,quantity,now));
    else statements.push(database.prepare("INSERT INTO commerce_inventory (id,product_id,sku,option_name,size,colour,stock_on_hand,stock_reserved,reorder_point,updated_at) VALUES (?,?,?,'Verified size',?,?,?,0,4,?)").bind(id,pool.productId,sku,size,design.colour,quantity,now));
    if(quantity>0)statements.push(database.prepare("INSERT INTO commerce_inventory_movements (id,inventory_id,movement_type,quantity,reference,note,created_at) VALUES (?,?,'size_conversion',?,?,?,?)").bind(crypto.randomUUID(),id,quantity,audit,"Counted allocation by "+actor,now));
  }
  statements.push(database.prepare("UPDATE commerce_inventory SET stock_on_hand=0,updated_at=? WHERE id=?").bind(now,pool.id));
  if(Number(plan.expected)>0)statements.push(database.prepare("INSERT INTO commerce_inventory_movements (id,inventory_id,movement_type,quantity,reference,note,created_at) VALUES (?,?,'size_conversion',?,?,?,?)").bind(crypto.randomUUID(),pool.id,-Number(plan.expected),audit,"Pooled transfer by "+actor,now));
  try{await database.batch(statements);}catch{throw Error("Conversion blocked: stock, reservations or existing size records changed. Refresh and reconcile.");}
  return {sku:design.sku};
}

export async function saveCommerceProduct(input: Partial<CommerceProduct>) {
  const database = await db();
  const now = new Date().toISOString();
  const id = input.id?.trim() || crypto.randomUUID();
  const sku = String(input.sku ?? "").trim().toUpperCase();
  const name = String(input.name ?? "").trim();
  const slug = (String(input.slug ?? "").trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
  const category=String(input.category||"Other").trim(),productType=String(input.productType||"Garment").trim();
  const description=String(input.description??"").trim(),image=String(input.image??"").trim();
  const cost=input.cost??0,compare=input.compareAtPrice??null;
  const validMoney=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0&&Number(value)<=100000000;
  if (!/^[A-Z0-9][A-Z0-9_-]{0,99}$/.test(sku)||!name||name.length>160||! /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>120||!validMoney(input.price)||!validMoney(cost)||(compare!==null&&!validMoney(compare))||category.length>100||productType.length>160||description.length>8000) throw new Error("Invalid product details or price.");
  const existing=await database.prepare("SELECT sku,slug,active,track_inventory AS tracked,image,created_at AS createdAt,updated_at AS updatedAt FROM commerce_products WHERE id=?").bind(id).first<{sku:string;slug:string;active:number;tracked:number;image:string;createdAt:string;updatedAt:string}>();
  if(input.id&&!existing)throw Error("Product no longer exists. Refresh the catalogue.");
  if(existing&&(existing.updatedAt!==input.updatedAt))throw Error("Product changed. Refresh before saving.");
  const active=input.active===true;
  const tracked=input.trackInventory!==false;
  if(active&&!existing?.active)throw Error("New or archived products must remain unpublished until a dedicated release approval is implemented.");
  if(existing&&(existing.sku!==sku||existing.slug!==slug||Boolean(existing.tracked)!==tracked))throw Error("Existing SKU, slug and stock-tracking identity cannot change. Create a separate draft.");
  if(image&&image!==existing?.image&&(!/^\/[A-Za-z0-9][A-Za-z0-9/_\-.]*$/.test(image)||image.includes("..")||image.length>300))throw Error("Use an approved local product image path.");
  if(active&&(!image||!Number(input.price)))throw Error("Published products require a photograph and positive price.");
  // Compare-and-swap prevents stale editors reactivating an archived record.
  const updated=existing&&existing.updatedAt===now?new Date(Date.parse(now)+1).toISOString():now;
  const saved=await database.prepare("INSERT INTO commerce_products (id,sku,slug,name,category,product_type,description,image,price,compare_at_price,cost,active,featured,track_inventory,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,category=excluded.category,product_type=excluded.product_type,description=excluded.description,image=excluded.image,price=excluded.price,compare_at_price=excluded.compare_at_price,cost=excluded.cost,active=excluded.active,featured=excluded.featured,updated_at=excluded.updated_at WHERE commerce_products.updated_at=? AND commerce_products.sku=excluded.sku AND commerce_products.slug=excluded.slug AND commerce_products.track_inventory=excluded.track_inventory AND (excluded.active=0 OR commerce_products.active=1)").bind(id,sku,slug,name,category,productType,description,image,Number(input.price),compare,Number(cost),active?1:0,input.featured?1:0,tracked?1:0,existing?.createdAt??now,updated,existing?.updatedAt??"").run();
  if(!saved.meta?.changes)throw Error("Product changed. Refresh before saving.");
  await database.prepare("INSERT OR IGNORE INTO commerce_inventory (id,product_id,sku,option_name,size,colour,stock_on_hand,stock_reserved,reorder_point,updated_at) SELECT ?,id,sku,'Core run','All sizes','Standard',0,0,4,? FROM commerce_products WHERE id=? AND NOT EXISTS (SELECT 1 FROM commerce_inventory WHERE product_id=?)").bind("inv-"+id,now,id,id).run();
  return id;
}

export async function archiveCommerceProduct(id: string) {
  const database = await db();
  await database.prepare("UPDATE commerce_products SET active = 0, updated_at = ? WHERE id = ?").bind(new Date().toISOString(), id).run();
}

export async function adjustCommerceInventory(inventoryId: string, quantity: number, note = "Manual adjustment") {
  if (!Number.isInteger(quantity) || quantity === 0 || Math.abs(quantity) > 10000) throw new Error("Stock adjustment is not valid.");
  const database = await db();
  const now = new Date().toISOString();
  const movementId = crypto.randomUUID();
  const [movement] = await database.batch([
    database.prepare(`
      INSERT INTO commerce_inventory_movements (id, inventory_id, movement_type, quantity, note, created_at)
      SELECT ?, id, 'manual', ?, ?, ? FROM commerce_inventory
      WHERE id = ? AND (? > 0 OR stock_on_hand + ? >= stock_reserved)
        AND (option_name='Verified size' OR NOT EXISTS (SELECT 1 FROM commerce_inventory v WHERE v.product_id=commerce_inventory.product_id AND v.option_name='Verified size'))
    `).bind(movementId, quantity, note.slice(0, 300), now, inventoryId, quantity, quantity),
    database.prepare(`
      UPDATE commerce_inventory SET stock_on_hand = stock_on_hand + ?, updated_at = ?
      WHERE id = ? AND EXISTS (SELECT 1 FROM commerce_inventory_movements WHERE id = ?)
    `).bind(quantity, now, inventoryId, movementId),
  ]);
  if (!movement.meta?.changes) throw new Error("Stock could not be adjusted. Refresh inventory and check the available quantity.");
}

export async function updateCommerceOrder(id: string, field: string, previous: string, value: string, revision: string, actor: string) {
  if (field !== "status" && field !== "fulfilmentStatus") throw new Error("Invalid order field.");
  const column = field === "status" ? "status" : "fulfilment_status";
  const allowed = field === "status"
    ? ["new", "confirmed", "in_production", "completed", "cancelled", "refunded"]
    : ["unfulfilled", "processing", "packed", "shipped", "delivered", "returned"];
  if (!allowed.includes(value) || !allowed.includes(previous) || previous === value) throw new Error("Invalid status change.");
  const database = await db();
  const changeId = crypto.randomUUID();
  const now = new Date().toISOString();
  const needsClear=field==="fulfilmentStatus"&&["packed","shipped","delivered"].includes(value)||field==="status"&&value==="completed";
  const requiresRefund=field==="status"&&value==="refunded";
  const [change] = await database.batch([
    database.prepare(`
      INSERT INTO commerce_order_changes (id, order_id, field, previous, value, actor, created_at)
      SELECT ?, id, ?, ?, ?, ?, ? FROM commerce_orders WHERE id = ? AND ${column} = ?
        AND COALESCE((SELECT id FROM commerce_order_changes WHERE order_id = ? AND field = ? ORDER BY rowid DESC LIMIT 1), '') = ?
        AND (?=0 OR ${inventoryHoldSql}='') AND (?=0 OR payment_status='refunded')
    `).bind(changeId, field, previous, value, actor, now, id, previous, id, field, revision,needsClear?1:0,requiresRefund?1:0),
    database.prepare(`UPDATE commerce_orders SET ${column} = ?, updated_at = ?
      WHERE id = ? AND EXISTS (SELECT 1 FROM commerce_order_changes WHERE id = ?)`).bind(value, now, id, changeId),
  ]);
  return Boolean(change.meta?.changes);
}

// Audited acknowledgement, not a stock adjustment or refund.
export async function resolveInventoryHold(id:string,revision:string,evidence:string,actor:string){
  const note=evidence.trim();
  if(!id||!revision||revision.startsWith("safety:")||note.length<15||note.length>500)throw Error("Enter an inventory reconciliation reference and explanation (15–500 characters).");
  const database=await db();
  const result=await database.prepare("INSERT INTO commerce_order_changes (id,order_id,field,previous,value,actor,created_at) SELECT ?,id,'inventory','hold',?,?,? FROM commerce_orders WHERE id=? AND "+inventoryHoldSql+"=? AND NOT EXISTS(SELECT 1 FROM commerce_order_changes h WHERE h.order_id=commerce_orders.id AND h.field='safety')").bind(crypto.randomUUID(),"reconciled: "+note,actor,new Date().toISOString(),id,revision).run();
  return result.meta?.changes===1;
}

export async function updateCommerceQuestion(id: string, status: string, priority: string) {
  if (!["open", "waiting", "closed"].includes(status) || !["low", "normal", "high", "urgent"].includes(priority)) throw new Error("Question status is not valid.");
  const database = await db();
  await database.prepare("UPDATE commerce_questions SET status = ?, priority = ?, updated_at = ? WHERE id = ?").bind(status, priority, new Date().toISOString(), id).run();
}

export async function createCommerceQuestion(input: { customerName: string; customerEmail: string; orderNumber?: string; subject: string; message: string }) {
  const name = input.customerName.trim();
  const email = input.customerEmail.trim().toLowerCase();
  const subject = input.subject.trim();
  const message = input.message.trim();
  if (name.length < 2 || name.length > 100 || email.length > 254 || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) || subject.length < 3 || subject.length > 160 || message.length < 10 || message.length > 4000) throw new Error("Please complete every required field.");
  const database = await db();
  const now = new Date().toISOString();
  const cutoff = new Date(Date.now()-10*60*1000).toISOString();
  const saved=await database.prepare("INSERT INTO commerce_questions (id,customer_name,customer_email,order_number,subject,message,status,priority,created_at,updated_at) SELECT ?,?,?,?,?,?,'open','normal',?,? WHERE (SELECT COUNT(*) FROM commerce_questions WHERE lower(trim(customer_email))=? AND julianday(created_at)>=julianday(?))<3").bind(crypto.randomUUID(),name,email,input.orderNumber?.trim().slice(0,80)||null,subject,message,now,now,email,cutoff).run();
  if(saved.meta?.changes!==1)throw Error("Please wait before sending another question.");
}

export async function claimOverdueCheckoutSessions() {
  const database = await db();
  const now = Math.floor(Date.now() / 1000);
  const result = await database.prepare(`
    UPDATE commerce_checkout_requests SET next_check_at = ?
    WHERE session_id IN (
      SELECT session_id FROM commerce_checkout_requests WHERE expires_at <= ? AND next_check_at <= ?
      GROUP BY session_id ORDER BY MIN(next_check_at), MIN(expires_at) LIMIT 4
    ) RETURNING session_id AS id
  `).bind(now + 300, now, now).all<{ id: string }>();
  return [...new Set(rows(result).map(({ id }) => id))];
}

export async function reserveCheckoutStock(sessionId: string, expiresAt: number, lines: { sku: string; quantity: number; price: number; inventorySku?:string }[]) {
  if (!lines.length) return;
  const database = await db();
  const statements: D1PreparedStatement[] = [];
  for (const { sku, quantity, price, inventorySku } of lines) {
    const stockKey=inventorySku?"variant:"+inventorySku:sku;
    const scope=inventorySku?"i.option_name='Verified size' AND i.sku=?":"i.option_name<>'Verified size' AND NOT EXISTS (SELECT 1 FROM commerce_inventory v WHERE v.product_id=i.product_id AND v.option_name='Verified size')";
    const scopeArgs=inventorySku?[inventorySku]:[];
    // A failed named constraint rolls back the entire D1 batch, including earlier SKUs.
    statements.push(database.prepare(`
      INSERT INTO commerce_checkout_requests (session_id, sku, expires_at, quantity)
      SELECT ?, ?, ?, CASE WHEN COALESCE(SUM(MAX(0, i.stock_on_hand - i.stock_reserved)), 0) >= ? THEN ? ELSE 0 END
      FROM commerce_inventory i JOIN commerce_products p ON p.id = i.product_id
      WHERE p.sku = ? AND p.active = 1 AND p.track_inventory = 1 AND p.price = ? AND ${scope}
    `).bind(sessionId, stockKey, expiresAt, quantity, quantity, sku, price,...scopeArgs));
    statements.push(database.prepare(`
      WITH stock AS (
        SELECT i.id, i.stock_on_hand - i.stock_reserved AS available,
          COALESCE(SUM(i.stock_on_hand - i.stock_reserved) OVER (
            ORDER BY i.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
          ), 0) AS prior
        FROM commerce_inventory i JOIN commerce_products p ON p.id = i.product_id
        WHERE p.sku = ? AND i.stock_on_hand > i.stock_reserved AND ${scope}
      )
      INSERT INTO commerce_checkout_allocations (session_id, inventory_id, quantity)
      SELECT ?, id, MIN(available, ? - prior) FROM stock WHERE prior < ?
    `).bind(sku,...scopeArgs,sessionId,quantity,quantity));
  }
  statements.push(database.prepare(`
    UPDATE commerce_inventory SET stock_reserved = stock_reserved + a.quantity, updated_at = ?
    FROM commerce_checkout_allocations a WHERE a.session_id = ? AND a.inventory_id = commerce_inventory.id
  `).bind(new Date().toISOString(), sessionId));
  await database.batch(statements);
}

function endReservation(database: D1Database, sessionId: string, paid: boolean, now: string) {
  return [
    database.prepare(`
      UPDATE commerce_inventory SET stock_reserved = stock_reserved - a.quantity,
        stock_on_hand = stock_on_hand - ? * a.quantity, updated_at = ?
      FROM commerce_checkout_allocations a WHERE a.session_id = ? AND a.inventory_id = commerce_inventory.id
    `).bind(paid ? 1 : 0, now, sessionId),
    database.prepare("DELETE FROM commerce_checkout_allocations WHERE session_id = ?").bind(sessionId),
    database.prepare("DELETE FROM commerce_checkout_requests WHERE session_id = ?").bind(sessionId),
  ];
}

export async function releaseCheckoutStock(sessionId: string) {
  const database = await db();
  await database.batch(endReservation(database, sessionId, false, new Date().toISOString()));
}

export async function getOrderPackingDetails(id: string, includeHistory = true): Promise<OrderPackingDetails | null> {
  const database = await db();
  const order = await database.prepare("SELECT order_number AS orderNumber, shipping_address AS address,"+inventoryHoldSql+" AS inventoryHoldRevision FROM commerce_orders WHERE id = ?")
    .bind(id).first<{ orderNumber: string; address: string; inventoryHoldRevision:string }>();
  if (!order) return null;
  let address: Record<string, unknown> = {};
  try { address = JSON.parse(order.address) ?? {}; } catch { /* A legacy address may be unavailable. */ }
  const field = (key: string) => typeof address[key] === "string" ? address[key].trim() : "";
  const items = await database.prepare("SELECT name, sku, quantity, specification FROM commerce_order_items WHERE order_id = ? ORDER BY rowid")
    .bind(id).all<OrderPackingDetails["items"][number]>();
  const changes = includeHistory ? await database.prepare(`
    SELECT id, field, previous, value, actor, created_at AS createdAt FROM commerce_order_changes
    WHERE order_id = ? ORDER BY rowid DESC LIMIT 20
  `).bind(id).all<OrderPackingDetails["changes"][number]>() : null;
  return {
    orderNumber: order.orderNumber,
    inventoryHoldRevision:order.inventoryHoldRevision,
    changes: rows(changes),
    recipient: field("recipient"),
    addressLines: [field("line1"), field("line2"), field("city"), field("state"), field("postal_code"), field("country")].filter(Boolean),
    items: rows(items),
  };
}

type ShippingDetails = { name?: string; address?: Record<string, string | null> };

type PaidSession = {
  id: string;
  amount_total?: number;
  amount_subtotal?: number;
  total_details?: { amount_shipping?: number; amount_tax?: number };
  currency?: string;
  customer_details?: { email?: string; name?: string };
  shipping_details?: ShippingDetails;
  collected_information?: { shipping_details?: ShippingDetails | null };
  line_items?: { data?: Array<{ description?: string; quantity?: number; amount_total?: number; price?: { unit_amount?: number; product?: { name?: string; metadata?: Record<string, string> } } }> };
};

export async function paidOrderReference(sessionId: string) {
  const database = await db();
  const order = await database.prepare("SELECT order_number AS reference FROM commerce_orders WHERE stripe_session_id = ?")
    .bind(sessionId).first<{ reference: string }>();
  return order?.reference ?? null;
}

export async function recordPaidStripeOrder(eventId: string, eventType: string, session: PaidSession) {
  const database = await db();
  const existingReference = await paidOrderReference(session.id);
  const delivery = session.collected_information?.shipping_details ?? session.shipping_details;
  const shippingAddress = JSON.stringify(delivery?.address ? { ...delivery.address, recipient: delivery.name ?? "" } : {});
  if (existingReference) {
    if (delivery?.address) {
      await database.prepare("UPDATE commerce_orders SET shipping_address = ? WHERE stripe_session_id = ? AND shipping_address = '{}'").bind(shippingAddress, session.id).run();
    }
    return existingReference;
  }
  const now = new Date().toISOString();
  const orderId = crypto.randomUUID();
  const items = session.line_items?.data ?? [];
  const statements = [
    database.prepare("INSERT INTO commerce_order_counter (id, last_number) VALUES (1, 1) ON CONFLICT(id) DO UPDATE SET last_number = last_number + 1"),
    database.prepare("INSERT INTO commerce_orders (id, order_number, stripe_session_id, status, payment_status, fulfilment_status, customer_name, customer_email, currency, subtotal, shipping, tax, total, shipping_address, created_at, updated_at) VALUES (?, (SELECT printf('KAL-%08d', last_number) FROM commerce_order_counter WHERE id = 1), ?, 'new', 'paid', 'unfulfilled', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(orderId, session.id, session.customer_details?.name ?? delivery?.name ?? "", session.customer_details?.email ?? "", session.currency ?? "gbp", Number(session.amount_subtotal ?? session.amount_total ?? 0), Number(session.total_details?.amount_shipping ?? 0), Number(session.total_details?.amount_tax ?? 0), Number(session.amount_total ?? 0), shippingAddress, now, now),
    database.prepare("INSERT INTO commerce_webhook_events (id, event_type, processed_at) VALUES (?, ?, ?)").bind(eventId, eventType, now),
  ];
  for (const item of items) {
    const quantity = Number(item.quantity ?? 1);
    const total = Number(item.amount_total ?? 0);
    const unitAmount = Number(item.price?.unit_amount ?? Math.round(total / Math.max(1, quantity)));
    const metadata = item.price?.product?.metadata ?? {};
    const sku = metadata.sku ?? "";
    const inventorySku=metadata.inventory_sku||undefined;
    const stockKey=inventorySku?"variant:"+inventorySku:sku;
    const product = sku ? await database.prepare("SELECT id, track_inventory AS tracked FROM commerce_products WHERE sku = ?").bind(sku).first<{ id: string; tracked: number }>() : null;
    const itemId = crypto.randomUUID();
    statements.push(database.prepare("INSERT INTO commerce_order_items (id, order_id, product_id, sku, name, quantity, unit_amount, total_amount, specification) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(itemId, orderId, product?.id ?? null, inventorySku??sku, item.price?.product?.name ?? item.description ?? "KALËTHON garment", quantity, unitAmount, total, metadata.specification ?? ""));
    if(!product){
      statements.push(database.prepare("INSERT INTO commerce_order_changes (id,order_id,field,previous,value,actor,created_at) VALUES (?,?,'inventory','paid','Unknown SKU requires manual reconciliation','system',?)").bind(crypto.randomUUID(),orderId,now));
    } else if(product.tracked&&inventorySku){
      // Late paid sessions never substitute another size. Missing stock is audited.
      statements.push(database.prepare(`INSERT INTO commerce_inventory_movements (id,inventory_id,movement_type,quantity,reference,note,created_at)
        SELECT ?,id,'sale',-?, ?, (SELECT order_number FROM commerce_orders WHERE id=?),? FROM commerce_inventory
        WHERE product_id=? AND sku=? AND option_name='Verified size' AND stock_on_hand-stock_reserved>=?
        AND NOT EXISTS (SELECT 1 FROM commerce_checkout_requests WHERE session_id=? AND sku=?)`).bind(itemId,quantity,itemId,orderId,now,product.id,inventorySku,quantity,session.id,stockKey),
        database.prepare("UPDATE commerce_inventory SET stock_on_hand=stock_on_hand-?,updated_at=? WHERE id=(SELECT inventory_id FROM commerce_inventory_movements WHERE id=?)").bind(quantity,now,itemId),
        database.prepare(`INSERT INTO commerce_order_changes (id,order_id,field,previous,value,actor,created_at)
        SELECT ?,?,'inventory','paid','Size stock requires manual reconciliation','system',?
        WHERE NOT EXISTS (SELECT 1 FROM commerce_inventory_movements WHERE id=?) AND NOT EXISTS (SELECT 1 FROM commerce_checkout_requests WHERE session_id=? AND sku=?)`).bind(crypto.randomUUID(),orderId,now,itemId,session.id,stockKey));
    } else if (product?.tracked) {
      // Legacy payments may only consume pooled inventory; never substitute converted sizes.
      statements.push(
        database.prepare(`
          WITH stock AS (
            SELECT id, stock_on_hand - stock_reserved AS available,
              COALESCE(SUM(stock_on_hand - stock_reserved) OVER (
                ORDER BY id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
              ), 0) AS prior
            FROM commerce_inventory WHERE product_id = ? AND stock_on_hand > stock_reserved AND option_name<>'Verified size' AND NOT EXISTS (SELECT 1 FROM commerce_inventory v WHERE v.product_id=commerce_inventory.product_id AND v.option_name='Verified size')
          )
          INSERT INTO commerce_inventory_movements (id, inventory_id, movement_type, quantity, reference, note, created_at)
          SELECT ? || '/' || id, id, 'sale', -MIN(available, ? - prior), ?, (SELECT order_number FROM commerce_orders WHERE id = ?), ?
          FROM stock WHERE prior < ?
            AND NOT EXISTS (SELECT 1 FROM commerce_checkout_requests WHERE session_id = ? AND sku = ?)
        `).bind(product.id, itemId, quantity, itemId, orderId, now, quantity, session.id, sku),
        database.prepare(`
          UPDATE commerce_inventory AS i SET stock_on_hand = stock_on_hand + (
            SELECT quantity FROM commerce_inventory_movements WHERE id = ? || '/' || i.id
          ), updated_at = ?
          WHERE product_id = ? AND EXISTS (
            SELECT 1 FROM commerce_inventory_movements WHERE id = ? || '/' || i.id
          )
        `).bind(itemId, now, product.id, itemId),
        database.prepare(`INSERT INTO commerce_order_changes (id,order_id,field,previous,value,actor,created_at)
        SELECT ?,?,'inventory','paid','Pooled stock requires manual reconciliation','system',?
        WHERE COALESCE((SELECT -SUM(quantity) FROM commerce_inventory_movements WHERE reference=? AND movement_type='sale'),0) < ? AND NOT EXISTS (SELECT 1 FROM commerce_checkout_requests WHERE session_id=? AND sku=?)`).bind(crypto.randomUUID(),orderId,now,itemId,quantity,session.id,sku),
      );
    }
  }
  statements.push(database.prepare(`
    INSERT INTO commerce_inventory_movements (id, inventory_id, movement_type, quantity, reference, note, created_at)
    SELECT ? || '/' || inventory_id, inventory_id, 'sale', -quantity, ?, (SELECT order_number FROM commerce_orders WHERE id = ?), ?
    FROM commerce_checkout_allocations WHERE session_id = ?
  `).bind(orderId, orderId, orderId, now, session.id), ...endReservation(database, session.id, true, now));
  try {
    await database.batch(statements);
  } catch (error) {
    // A concurrent delivery may already have committed the entire session.
    const winner = await paidOrderReference(session.id);
    if (!winner) throw error;
    return winner;
  }
  const reference = await paidOrderReference(session.id);
  if (!reference) throw new Error("Paid order reference unavailable");
  return reference;
}
