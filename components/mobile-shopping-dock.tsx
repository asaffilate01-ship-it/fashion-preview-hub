"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Search, Heart, UserRound, ShoppingBag } from "lucide-react";
import { useBag } from "@/components/bag-provider";

const destinations = [
  { href: "/", label: "Shop", icon: House },
  { href: "/search", label: "Search", icon: Search },
  { href: "/saved", label: "Your edit", icon: Heart },
  { href: "/bag", label: "Bag", icon: ShoppingBag },
  { href: "/account", label: "Account", icon: UserRound },
] as const;

export default function MobileShoppingDock() {
  const pathname = usePathname();
  const { count, ready } = useBag();
  if (!pathname || /^\/(admin|legal)(\/|$)/.test(pathname) || (/^\/pro(\/|$)/.test(pathname)&&!["/pro/designer","/pro/quote"].includes(pathname))) return null;
  return <nav className="kalethon-mobile-dock" aria-label="Quick shopping navigation">
    {destinations.map(({ href, label, icon: Icon }) => {
      const active = href === "/" ? pathname === "/" || /^\/(collections|products|sport|divisions)(\/|$)/.test(pathname) || ["/pro/designer","/pro/quote"].includes(pathname) : pathname === href || pathname.startsWith(href + "/") || (href === "/search" && ["/stylist", "/looks", "/compare", "/concierge", "/try-on"].includes(pathname));
      return <Link href={href} key={href} prefetch={href === "/account" ? false : undefined} aria-current={active ? "page" : undefined}
        aria-label={href === "/bag" && ready ? `Bag with ${count} items` : undefined}>
        <span className="kalethon-dock-icon"><Icon size={21} strokeWidth={1.65} aria-hidden="true" />
          {href === "/bag" && ready && count > 0 && <small aria-hidden="true">{count}</small>}
        </span>
        <span>{label}</span>
      </Link>;
    })}
  </nav>;
}
