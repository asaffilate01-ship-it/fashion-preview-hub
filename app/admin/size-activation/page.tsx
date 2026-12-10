import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { featuredProducts } from "@/lib/featured-products";
import SizeActivationForm from "./size-activation-form";
import styles from "../readiness/readiness.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Activate verified size stock",robots:{index:false,follow:false}};
export default async function SizeActivationPage(){
  const user=await requireAdminPage("/admin/size-activation","inventory");
  let plans:null|{sku:string;name:string;sizes:string[];onHand:number;reserved:number;rows:number}[]=null;
  if(user.sections.includes("products")){
    try{
      const {env}=await import("cloudflare:workers");
      if(!env.DB)throw Error("missing DB");
      const result=await env.DB.prepare("SELECT p.sku,COALESCE(SUM(i.stock_on_hand),0) AS onHand,COALESCE(SUM(i.stock_reserved),0) AS reserved,COUNT(i.id) AS rows FROM commerce_products p LEFT JOIN commerce_inventory i ON p.id=i.product_id WHERE p.track_inventory=1 GROUP BY p.id").all<{sku:string;onHand:number;reserved:number;rows:number}>();
      plans=featuredProducts.flatMap(design=>{const stock=result.results.find(row=>row.sku===design.sku);return stock?[{...stock,name:design.title,sizes:[...design.sizes]}]:[];});
    }catch{/* A missing database is not empty stock. */}
  }
  const enabled=process.env.KALETHON_SIZE_CONVERSION_ENABLED==="true"&&process.env.CHECKOUT_ENABLED?.trim().toLowerCase()==="false";
  return <main className={styles.page}><header className={styles.header}><Link href="/admin">← Operations dashboard</Link><span>Inventory / controlled migration</span></header>
  <div className={styles.hero}><p className={styles.kicker}>Verified inventory</p><h1>Activate size stock.</h1><p>Convert a physically counted colourway into independently reserved size SKUs. Existing stock totals and audit history are retained.</p></div>
  <p className={styles.notice}>{enabled?"Maintenance mode is enabled. Confirm all Stripe sessions have settled, including payments in progress.":"Conversion is disabled. Set KALETHON_SIZE_CONVERSION_ENABLED=true and CHECKOUT_ENABLED=false only after reviewing the deployment and draining provider sessions."} This operation cannot be reversed from this page.</p>
  {!user.sections.includes("products")?<p>Product permission is also required.</p>:!plans?<p role="alert">Inventory database unavailable.</p>:<SizeActivationForm plans={plans} enabled={enabled}/>}</main>;
}
