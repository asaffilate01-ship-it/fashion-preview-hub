import type {CatalogueEvidenceProduct} from "@/lib/product-release-evidence";
export async function catalogueEvidenceProduct(db:D1Database,sku:string){
 return db.prepare("SELECT p.id,p.sku,p.slug,p.name,p.active,p.track_inventory AS tracked,COUNT(i.id) AS inventoryRows,COALESCE(SUM(CASE WHEN i.option_name='Verified size' THEN 1 ELSE 0 END),0) AS sizeRows,COALESCE(SUM(i.stock_on_hand-i.stock_reserved),0) AS available FROM commerce_products p LEFT JOIN commerce_inventory i ON i.product_id=p.id WHERE p.sku=? GROUP BY p.id").bind(sku).first<CatalogueEvidenceProduct>();
}
export async function releaseCatalogue(db:D1Database){
 const r=await db.prepare("SELECT sku,name,active FROM commerce_products ORDER BY active DESC,sku LIMIT 200").all<{sku:string;name:string;active:number}>();
 return r.results??[];
}
