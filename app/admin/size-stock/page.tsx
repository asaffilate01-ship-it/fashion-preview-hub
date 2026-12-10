import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { featuredProducts } from "@/lib/featured-products";
import SizeStockForm from "./size-stock-form";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Size stock reconciliation",robots:{index:false,follow:false}};
export default async function SizeStockPage(){
  await requireAdminPage("/admin/size-stock","inventory");
  let plans:null|{sku:string;name:string;sizes:string[];onHand:number;reserved:number;rows:number}[]=null;
  try{
    const {env}=await import("cloudflare:workers");
    if(!env.DB)throw Error("missing binding");
    const result=await env.DB.prepare("SELECT p.sku,COALESCE(SUM(i.stock_on_hand),0) AS onHand,COALESCE(SUM(i.stock_reserved),0) AS reserved,COUNT(i.id) AS rows FROM commerce_products p LEFT JOIN commerce_inventory i ON p.id=i.product_id WHERE p.track_inventory=1 GROUP BY p.id").all<{sku:string;onHand:number;reserved:number;rows:number}>();
    plans=featuredProducts.flatMap(design=>{const stock=result.results.find(row=>row.sku===design.sku);return stock?[{...stock,name:design.title,sizes:[...design.sizes]}]:[];});
  }catch{/* Missing DB must never be presented as empty stock. */}
  return <main className={styles.page}><header className={styles.header}><Link href="/admin">← Operations dashboard</Link><span>Inventory / physical reconciliation</span></header>
    <div className={styles.hero}><p className={styles.kicker}>Inventory preparation</p><h1>Size stock.</h1><p>Count actual units per approved size and compare with the current pooled inventory. Export a balanced worksheet for reviewed migration.</p></div>
    <p className={styles.notice}>Read-only preparation. No stock conversion, data write or checkout change occurs here. Pause new orders and drain all provider sessions before any eventual migration. Reconfirm the physical count and database snapshot.</p>
    {!plans?<p role="alert">Inventory database unavailable.</p>:plans.length?<SizeStockForm plans={plans}/>:<p>No matching tracked catalogue records.</p>}</main>;
}
