import type { Metadata } from "next";
import Link from "next/link";
import { regions, regionGroups } from "@/lib/regions";
import { deliveryPolicy,deliveryMarketStatus,marketStatusLabels,publicDeliveryMarkets } from "@/lib/delivery-policy";
import SocialLinks from "@/components/social-links";
import SiteNavigation from "@/components/site-navigation";
import styles from "./delivery.module.css";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Delivery markets and international sizing",description:"Explore KALËTHON market guides, current delivery configuration and international sizing. Confirm services, charges and timing before ordering.",alternates:{canonical:"/delivery-to"},openGraph:{title:"KALËTHON / Delivery markets",description:"Market guides and current delivery configuration.",url:"/delivery-to",images:["/og.jpg"]}};
export default function DeliveryHub(){
 const policy=deliveryPolicy(process.env),markets=publicDeliveryMarkets(policy);
 const additional=markets.filter(m=>!regions.some(r=>r.countryCode===m.code));
 return <main className={styles.page}><SiteNavigation/><div className={styles.shell}>
 <header className={styles.hero}><p className={styles.kicker}>KALËTHON / Client services</p><h1>Beyond <em>borders.</em></h1><p>Discover our market guides and international sizing. Delivery availability depends on the destination and the current checkout configuration.</p></header>
 <section className={styles.status} aria-label="Current delivery configuration"><h2>{policy.mode==="managed"?"Configured destinations":policy.mode==="legacy"?"Address selection only":"Delivery configuration unavailable"}</h2>
 <p>{policy.mode==="managed"?"Delivery-rate settings exist for the destinations below. The provider, charges and delivery timing must still be confirmed before you pay.":policy.mode==="legacy"?"Some delivery addresses may be selectable at checkout, but shipping service, charges and timing are not verified here. Contact client services before ordering.":"Delivery settings could not be confirmed. Contact client services for assistance."}</p>
 {markets.length>0&&<ul className={styles.markets}>{markets.map(m=><li key={m.code}>{m.label}</li>)}</ul>}
 <nav className={styles.links} aria-label="Delivery assistance"><Link href="/contact">Discuss your delivery ↗</Link><Link href="/bag">Review your bag ↗</Link><Link href="/legal/delivery">Delivery policy ↗</Link><Link href="/measurements">International size guide ↗</Link></nav>
 </section>
 <section aria-label="Editorial market guides"><div className={styles.sectionHeading}><h2>Explore market guides.</h2><p>These are regional style and sizing guides, not guaranteed delivery offers.</p></div>
 {regionGroups.map(g=><section key={g.market} className={styles.group}><h3>{g.label}</h3><div className={styles.grid}>{regions.filter(r=>r.market===g.market).map(r=><Link key={r.slug} href={"/delivery-to/"+r.slug}><span className={styles.kicker}>{marketStatusLabels[deliveryMarketStatus(policy,r.countryCode)]}</span><strong>{r.name}</strong><span>Market guide ↗</span></Link>)}</div></section>)}
 {additional.length>0&&<section className={styles.group}><h3>Other configured or selectable destinations</h3><div className={styles.grid}>{additional.map(m=><Link key={m.code} href="/contact"><span className={styles.kicker}>{marketStatusLabels[m.status]}</span><strong>{m.label}</strong><span>Ask client services ↗</span></Link>)}</div></section>}
 </section></div><footer className="journal-footer"><Link href="/">KALËTHON</Link><p>Poise in motion.</p><SocialLinks/></footer></main>;
}
