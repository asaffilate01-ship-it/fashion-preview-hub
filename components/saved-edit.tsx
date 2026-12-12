"use client";

import Link from "next/link";
import Image from "next/image";
import { Heart } from "lucide-react";
import { useSyncExternalStore } from "react";
import { featuredProducts } from "@/lib/featured-products";
import { SAVED_EDIT_KEY, readSaved, toggleSaved } from "@/lib/saved-edit.mjs";

const known = new Set(featuredProducts.map((piece) => piece.slug));
const bySlug = new Map(featuredProducts.map((piece) => [piece.slug, piece]));
const changed = "kalethon:saved-edit";
let memory = "[]";
let memoryOnly = false;

function getSnapshot() {
  if (memoryOnly) return memory;
  try { return window.localStorage.getItem(SAVED_EDIT_KEY) || "[]"; }
  catch { return memory; }
}
function getServerSnapshot() { return "[]"; }
function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === SAVED_EDIT_KEY || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(changed, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changed, callback);
  };
}
function writeSaved(slugs: string[]) {
  memory = JSON.stringify(slugs);
  try {
    if (slugs.length) window.localStorage.setItem(SAVED_EDIT_KEY, memory);
    else window.localStorage.removeItem(SAVED_EDIT_KEY);
    memoryOnly = false;
  } catch { memoryOnly = true; }
  window.dispatchEvent(new Event(changed));
}
export function useSavedEdit(): string[] {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return readSaved(raw, known);
}
export function SavePiece({ slug }: { slug: string }) {
  const slugs = useSavedEdit();
  if (!known.has(slug)) return null;
  const saved = slugs.includes(slug);
  return <button className="kalethon-save-piece" type="button" aria-pressed={saved}
    onClick={() => writeSaved(toggleSaved(readSaved(getSnapshot(), known), slug, known))}>
    <Heart size={18} aria-hidden="true" fill={saved ? "currentColor" : "none"} />
    {saved ? "Saved to your edit" : "Save to your edit"}
  </button>;
}
export default function SavedEdit() {
  const slugs = useSavedEdit();
  return <section className="kalethon-edit-shell" aria-label="Saved pieces">
    <div className="kalethon-edit-heading">
      <p className="eyebrow">Your private collection</p>
      <h1>Your <em>edit.</em></h1>
      <p>Keep the pieces you love together. Prices, ordering and stock are confirmed on each product page.</p><p><Link href="/looks" style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>Discover coordinated looks ↗</Link></p>
      <p className="kalethon-edit-note">Saved on this browser when storage is available, not synced to an account. Clear your edit on a shared device.</p><p><Link href="/account" prefetch={false} style={{textDecoration:"underline",textUnderlineOffset:4}}>Open your private account and account edit ↗</Link></p>
      {slugs.length > 0 && <button type="button" className="kalethon-save-piece" onClick={() => writeSaved([])}>Clear saved pieces</button>}
    </div>
    <p role="status">{slugs.length} {slugs.length === 1 ? "piece" : "pieces"} saved</p>
    {slugs.length === 0 ? <div className="kalethon-edit-empty">
      <Heart size={36} strokeWidth={1} aria-hidden="true" />
      <h2>Make it yours.</h2><p>Save a piece from its product page to return to it here.</p>
      <Link href="/#pieces">Explore the collection ↗</Link>
    </div> : <div className="kalethon-edit-grid">{slugs.map((slug) => {
      const piece = bySlug.get(slug);
      if (!piece) return null;
      return <article key={slug}>
        <Link href={`/products/${piece.slug}`} className="kalethon-edit-image">
          <Image src={piece.image} alt={`KALËTHON ${piece.title}`} fill sizes="(max-width: 540px) 100vw, (max-width: 900px) 50vw, 33vw" unoptimized />
        </Link>
        <p>{piece.category} · {piece.colour}</p>
        <h2><Link href={`/products/${piece.slug}`}>{piece.title}</Link></h2>
        <p>{piece.material}</p>
        <SavePiece slug={piece.slug} />
      </article>;
    })}</div>}
  </section>;
}
