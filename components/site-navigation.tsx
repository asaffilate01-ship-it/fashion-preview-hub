"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { kalethonDepartments } from "@/lib/kalethon-departments";
import { Menu, Search, ChevronRight, Heart } from "lucide-react";
import MobileShoppingDock from "@/components/mobile-shopping-dock";
import BagLink from "@/components/bag-link";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const primaryLinks = [
  { href: "/collections/men", label: "Men" },
  { href: "/collections/women", label: "Women" },
  { href: "/collections/sport", label: "Sport" },
  { href: "/collections/studio", label: "Studio" },
  { href: "/collections/equipment", label: "Sports goods" },
  { href: "/collections/leather", label: "Leather" },
  { href: "/collections/fight", label: "Fight" },
  { href: "/collections/team-pro", label: "Team & Pro" },
  { href: "/try-on", label: "Virtual room" },
  { href: "/stylist", label: "Style studio" },
] as const;

const sportLinks = ["Tennis", "Golf", "Padel", "Pickleball", "Running", "Training"] as const;

function Mark() {
  return <svg className="unified-brand-mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 8h11v48H8z" fill="currentColor"/><path d="m22 30 24-22h13L33 32z" fill="currentColor"/><path d="m22 34 12-4 25 26H45z" fill="currentColor"/></svg>;
}

export default function SiteNavigation({ home = false }: { home?: boolean }) {
  const pathname = usePathname();
  const [openPath,setOpenPath]=useState<string|null>(null);
  const browse=Boolean(pathname && openPath===pathname);
  const browseButton=useRef<HTMLButtonElement>(null);
  const navRef=useRef<HTMLElement>(null);
  useEffect(()=>{if(!browse)return;const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!navRef.current?.contains(e.target))setOpenPath(null);};const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpenPath(null);browseButton.current?.focus();}};document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};},[browse]);
  const active = (href: string) => Boolean(pathname && (href === "/collections/sport" && pathname.startsWith("/sport/") || !href.startsWith("/#") && href !== "/" && (pathname === href || pathname.startsWith(href + "/") || (href === "/stylist" && ["/looks", "/compare", "/concierge"].includes(pathname)))));

  return <><header className={`${home ? "site-header" : "journal-header"} unified-site-header`}>
    <Link className={home ? "brand" : "journal-brand unified-brand"} href="/" aria-label="KALËTHON home"><Mark/><span>KALËTHON</span></Link>
    <nav ref={navRef} className={home ? "primary-nav unified-desktop-nav" : "unified-desktop-nav"} aria-label="Primary navigation">
      {primaryLinks.filter(link=>!["/collections/equipment","/collections/studio","/try-on","/stylist"].includes(link.href)).map((link) => <Link className={active(link.href) ? "is-active" : ""} href={link.href} key={link.href} aria-current={pathname === link.href ? "page" : undefined}>{link.label}</Link>)}
      <button ref={browseButton} className="department-trigger" type="button" aria-expanded={browse} aria-controls={browse?"department-menu":undefined} onClick={()=>setOpenPath(browse?null:pathname)}>Explore <span aria-hidden="true">{browse?"−":"+"}</span></button>
      {browse && <div id="department-menu" className="department-menu" onKeyDown={event=>{if(event.key==="Escape"){setOpenPath(null);browseButton.current?.focus();}}}>
      {kalethonDepartments.map(dept=><section key={dept.slug}><Link onClick={()=>setOpenPath(null)} href={`/collections/${dept.slug}`}><strong>{dept.title} ↗</strong></Link>{dept.categories.map((category,index)=><Link key={category.title} onClick={()=>setOpenPath(null)} href={`/collections/${dept.slug}#category-${index+1}`}>{category.title}</Link>)}</section>)}
      <section><strong>Personal & professional</strong><Link onClick={()=>setOpenPath(null)} href="/divisions">All KALËTHON divisions</Link><Link onClick={()=>setOpenPath(null)} href="/try-on">Virtual viewing room</Link><Link onClick={()=>setOpenPath(null)} href="/stylist">Style studio</Link><Link onClick={()=>setOpenPath(null)} href="/pro/designer">Team kit designer</Link><Link onClick={()=>setOpenPath(null)} href="/pro/quote">Wholesale enquiries</Link><Link onClick={()=>setOpenPath(null)} href="/account" prefetch={false}>Your account / orders</Link><Link onClick={()=>setOpenPath(null)} href="/install">Install web app</Link></section>
      </div>}
    </nav>
    <div className="unified-header-actions">
      <Link className="unified-search" href="/search" aria-label="Search KALËTHON"><Search aria-hidden="true"/><span>Search</span></Link>
      <Link className="kalethon-header-saved" href="/saved" aria-label="Your saved edit" aria-current={pathname === "/saved" ? "page" : undefined}><Heart size={19} aria-hidden="true"/></Link>
      <BagLink className="unified-bag" />
      <Sheet>
        <SheetTrigger asChild><button className="mobile-menu-trigger" type="button" aria-label="Open navigation"><Menu aria-hidden="true"/><span>Menu</span></button></SheetTrigger>
        <SheetContent className="mobile-navigation-sheet" side="right">
          <SheetHeader className="mobile-navigation-heading"><SheetTitle><Mark/><span>KALËTHON</span></SheetTitle><SheetDescription>Luxury lifestyle, performance and craftsmanship.</SheetDescription></SheetHeader>
          <nav className="mobile-navigation-links" aria-label="Mobile navigation">
            {primaryLinks.map((link, index) => <SheetClose asChild key={link.href}><Link className={active(link.href) ? "is-active" : ""} href={link.href}><small>{String(index + 1).padStart(2, "0")}</small><span>{link.label}</span><b>↗</b></Link></SheetClose>)}
          </nav>
          <div className="mobile-sport-links"><p>Shop by sport</p><div>{sportLinks.map((sport) => <SheetClose asChild key={sport}><Link href={`/sport/${sport.toLowerCase()}`}>{sport}</Link></SheetClose>)}</div></div>
          <nav aria-label="More KALËTHON services" style={{ display: "grid", gap: 12, padding: "16px 4px" }}>
            {[{ href: "/divisions", label: "All KALËTHON divisions" }, { href: "/concierge", label: "Style concierge" }, { href: "/saved", label: "Your saved edit" }, { href: "/looks", label: "Coordinated looks" }, { href: "/pro/designer", label: "Team kit designer" }, { href: "/pro/quote", label: "Custom & wholesale enquiries" }, { href: "/measurements", label: "Size guide" }, { href: "/journal", label: "Journal" }, { href: "/account", label: "Your account / orders" }, { href: "/install", label: "Install web app" }, { href: "/contact", label: "Contact and support" }].map((item) => (
              <SheetClose asChild key={item.href}><Link href={item.href} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0", borderBottom: "1px solid #ddd" }}>{item.label}<ChevronRight size={16} aria-hidden="true" /></Link></SheetClose>
            ))}
          </nav>
          <div className="mobile-navigation-footer"><SheetClose asChild><Link href="/search"><Search/>Search the collection</Link></SheetClose><BagLink /></div>
        </SheetContent>
      </Sheet>
    </div>
  </header><MobileShoppingDock /></>;
}
