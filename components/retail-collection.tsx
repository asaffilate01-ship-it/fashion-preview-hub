"use client";

import { sizeMeasurement } from "@/lib/size-charts";
import { productSizeGuide, studioProductId } from "@/lib/featured-products";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useBag } from "@/components/bag-provider";
import { SavePiece } from "@/components/saved-edit";
import ResponsiveProductImage from "@/components/responsive-product-image";
import { formatGBP, type StoreBranding, type StoreColour, type StoreFinish, type StoreSleeve } from "@/lib/store";
import type { StorefrontProduct } from "@/lib/commerce-types";
import { featuredProducts } from "@/lib/featured-products";

type RetailCategory = "All" | "Polos" | "Tops" | "Layers" | "Bottoms" | "Sets";

type RetailProductBase = {
  sku: string;
  id: string;
  name: string;
  category: Exclude<RetailCategory, "All">;
  type: string;
  material: string;
  image: string;
  crop?: "top-left" | "top-centre" | "top-right" | "bottom-left" | "bottom-right";
  amount: number;
  colour: StoreColour;
  collarColour: StoreColour;
  cuffColour: StoreColour;
  finish: StoreFinish;
  sleeve: StoreSleeve;
  branding: StoreBranding;
  signatureOnImage?: boolean;
  signatureTone?: "ink" | "bone" | "oxblood";
  sizes: string[];
  note: string;
  available?: number;
  tracked?: boolean;
};

type RetailColourway = {
  key: string;
  label: string;
  colour: StoreColour;
  collarColour: StoreColour;
  cuffColour: StoreColour;
  managedId?: string;
  image?: string;
  signatureTone?: "ink" | "bone" | "oxblood";
  amount?: number;
  sizeAvailability?:Record<string,number>;
  available?: number;
  tracked?: boolean;
};

type RetailProduct = RetailProductBase & { colourways: RetailColourway[] };

const categories: RetailCategory[] = ["All", "Polos", "Tops", "Layers", "Bottoms", "Sets"];

const rawProducts: RetailProductBase[] = [
  { sku: "court-polo-bone", id: "court-polo", name: "Court Polo", category: "Polos", type: "Sport-to-city polo", material: "220 GSM mercerised cotton piqué", image: "/catalog/court-polo-k.webp", amount: 8500, colour: "Bone", collarColour: "Navy", cuffColour: "Navy", finish: "Contrast trim", sleeve: "Short sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Structured cotton, navy tipping and the exact Kinetic K" },
  { sku: "court-polo-oxblood", id: "court-polo", name: "Court Polo — Oxblood", category: "Polos", type: "Sport-to-city polo", material: "220 GSM mercerised cotton piqué", image: "/catalog/court-polo-oxblood.webp", amount: 8500, colour: "Oxblood", collarColour: "Bone", cuffColour: "Bone", finish: "Contrast trim", sleeve: "Short sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Oxblood piqué, bone collar and cuff tipping, and the exact Kinetic K" },
  { sku: "casual-contrast-polo", id: "casual-polo", name: "Casual Contrast Polo", category: "Polos", type: "Relaxed lifestyle polo", material: "240 GSM soft cotton piqué", image: "/media/campaign-polo-960.webp", amount: 8500, colour: "Oxblood", collarColour: "Oxblood", cuffColour: "Oxblood", finish: "Clean", sleeve: "Short sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "A softer drape, open movement and understated K chest mark" },
  { sku: "links-golf-polo", id: "golf-polo", name: "Links Golf Polo", category: "Polos", type: "Technical golf shirt", material: "175 GSM stretch performance piqué", image: "/collections/golf.jpg", amount: 8500, colour: "Sage", collarColour: "Sage", cuffColour: "Sage", finish: "Sport piping", sleeve: "Short sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Longer back hem, shoulder rotation and a contrast inner placket" },
  { sku: "baseline-tennis-polo", id: "tennis-polo", name: "Baseline Tennis Polo", category: "Polos", type: "Lightweight tennis shirt", material: "175 GSM recycled stretch jersey", image: "/collections/tennis.jpg", amount: 8500, colour: "Bone", collarColour: "Oxblood", cuffColour: "Oxblood", finish: "Contrast trim", sleeve: "Short sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Breathable court cloth, movement gusset and oxblood tipping" },
  { sku: "performance-tee-ink", id: "performance-tee", name: "Performance Tee", category: "Tops", type: "Technical T-shirt", material: "240 GSM performance jersey", image: "/try-on/form-tee.jpg", amount: 7600, colour: "Ink", collarColour: "Ink", cuffColour: "Ink", finish: "Clean", sleeve: "Short sleeve", branding: "KALËTHON wordmark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Full KALËTHON wordmark and moisture-spreading stretch" },
  { sku: "poise-hoodie-bone", id: "poise-hoodie", name: "Poise Pullover Hoodie", category: "Layers", type: "Pullover hoodie", material: "420 GSM loopback cotton", image: "/catalog/poise-pullover-hoodie.webp", amount: 12500, colour: "Bone", collarColour: "Bone", cuffColour: "Bone", finish: "Clean", sleeve: "Long sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Structured hood and discreet Kinetic K" },
  { sku: "poise-hoodie-sage", id: "poise-hoodie", name: "Poise Pullover Hoodie — Sage", category: "Layers", type: "Pullover hoodie", material: "420 GSM loopback cotton", image: "/catalog/poise-pullover-hoodie-sage.webp", amount: 12500, colour: "Sage", collarColour: "Sage", cuffColour: "Sage", finish: "Clean", sleeve: "Long sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Heritage sage loopback with a bone Kinetic K chest mark" },
  { sku: "club-hoodie-bone", id: "poise-hoodie", name: "Club Pullover Hoodie", category: "Layers", type: "Relaxed heavyweight pullover", material: "480 GSM brushed fleece", image: "/media/campaign-hoodie-track-960.webp", amount: 12500, colour: "Bone", collarColour: "Bone", cuffColour: "Bone", finish: "Clean", sleeve: "Long sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Substantial fleece and exact tonal K icon" },
  { sku: "club-zip-hoodie", id: "club-zip-hoodie", name: "Club Zip Hoodie", category: "Layers", type: "Heavyweight full-zip hoodie", material: "450 GSM brushed loopback", image: "/media/club-zip-hoodie-960.webp", amount: 13300, colour: "Navy", collarColour: "Navy", cuffColour: "Navy", finish: "Clean", sleeve: "Long sleeve", branding: "KALËTHON wordmark", signatureOnImage: true, signatureTone: "bone", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Two-way zip and precisely aligned KALËTHON chest signature" },
  { sku: "club-zip-hoodie-stone", id: "club-zip-hoodie", name: "Club Zip Hoodie — Stone", category: "Layers", type: "Heavyweight full-zip hoodie", material: "450 GSM brushed loopback", image: "/catalog/club-zip-hoodie-stone.webp", amount: 13300, colour: "Stone", collarColour: "Stone", cuffColour: "Stone", finish: "Clean", sleeve: "Long sleeve", branding: "KALËTHON wordmark", signatureOnImage: true, signatureTone: "ink", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Warm stone loopback with an aligned ink KALËTHON chest signature" },
  { sku: "motion-jogger-stone", id: "motion-jogger", name: "Motion Jogger", category: "Bottoms", type: "Full-length jogger", material: "Structured double-knit", image: "/try-on/motion-jogger.jpg", amount: 11000, colour: "Stone", collarColour: "Stone", cuffColour: "Stone", finish: "Clean", sleeve: "Not applicable", branding: "K mark", sizes: ["28R", "30R", "32R", "34R", "36R", "38R", "40R", "42R"], note: "Articulated knee, zip pockets and K icon" },
  { sku: "court-short-navy", id: "court-short", name: "Court Short", category: "Bottoms", type: "Lined technical short", material: "Four-way stretch woven shell", image: "/try-on/court-short-photo.webp", amount: 7800, colour: "Navy", collarColour: "Navy", cuffColour: "Navy", finish: "Clean", sleeve: "Not applicable", branding: "K mark", sizes: ["UK 6", "UK 8", "UK 10", "UK 12", "UK 14", "UK 16", "UK 18", "UK 20", "UK 22", "UK 24"], note: "Full-coverage liner and exact K icon" },
  { sku: "court-skirt-oxblood", id: "court-skirt", name: "Court Skort", category: "Bottoms", type: "Tennis skirt and short", material: "Stretch woven construction", image: "/try-on/court-skort-photo.webp", amount: 9200, colour: "Oxblood", collarColour: "Oxblood", cuffColour: "Oxblood", finish: "Clean", sleeve: "Not applicable", branding: "K mark", sizes: ["UK 6", "UK 8", "UK 10", "UK 12", "UK 14", "UK 16", "UK 18", "UK 20", "UK 22", "UK 24"], note: "Opaque built-in short and K icon" },
  { sku: "club-tracksuit-ink", id: "club-tracksuit", name: "Club Tracksuit", category: "Sets", type: "Jacket and jogger set", material: "Coordinated brushed fleece", image: "/media/campaign-hoodie-track-960.webp", amount: 22500, colour: "Ink", collarColour: "Ink", cuffColour: "Ink", finish: "Clean", sleeve: "Long sleeve", branding: "K mark", sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL"], note: "Matched cloth, dye lot and K icon" },
];

function colourway(key: string, label: string, colour: StoreColour, collarColour: StoreColour = colour, cuffColour: StoreColour = collarColour, managedId?: string, image?: string, signatureTone?: RetailColourway["signatureTone"]): RetailColourway {
  return { key, label, colour, collarColour, cuffColour, managedId, image, signatureTone };
}

const colourwaySets: Record<string, RetailColourway[]> = {
  "court-polo-bone": [
    colourway("bone-navy", "Bone / Navy", "Bone", "Navy", "Navy", "court-polo-bone", "/catalog/court-polo-k.webp"),
    colourway("oxblood-bone", "Oxblood / Bone", "Oxblood", "Bone", "Bone", "court-polo-oxblood", "/catalog/court-polo-oxblood.webp"),
    colourway("navy-bone", "Navy / Bone", "Navy", "Bone", "Bone", undefined, "/catalog/colourways/court-polo-navy-bone.webp"),
    colourway("sage-navy", "Sage / Navy", "Sage", "Navy", "Navy", undefined, "/catalog/colourways/court-polo-sage-navy.webp"),
    colourway("stone-oxblood", "Stone / Oxblood", "Stone", "Oxblood", "Oxblood", undefined, "/catalog/colourways/court-polo-stone-oxblood.webp"),
  ],
  "casual-contrast-polo": [
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "casual-contrast-polo", "/media/campaign-polo-960.webp"),
    colourway("bone", "Bone", "Bone", "Bone", "Bone", undefined, "/catalog/colourways/casual-polo-bone.webp"),
    colourway("navy", "Navy", "Navy", "Navy", "Navy", undefined, "/catalog/colourways/casual-polo-navy.webp"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", undefined, "/catalog/colourways/casual-polo-sage.webp"),
    colourway("stone", "Stone", "Stone", "Stone", "Stone", undefined, "/catalog/colourways/casual-polo-stone.webp"),
  ],
  "links-golf-polo": [
    colourway("sage", "Sage", "Sage", "Sage", "Sage", "links-golf-polo", "/collections/golf.jpg"),
    colourway("navy-bone", "Navy / Bone", "Navy", "Navy", "Bone", undefined, "/catalog/colourways/golf-navy-bone.webp"),
    colourway("bone-sage", "Bone / Sage", "Bone", "Sage", "Sage", undefined, "/catalog/colourways/golf-bone-sage.webp"),
    colourway("oxblood-bone", "Oxblood / Bone", "Oxblood", "Oxblood", "Bone", undefined, "/catalog/colourways/golf-oxblood-bone.webp"),
    colourway("stone-navy", "Stone / Navy", "Stone", "Stone", "Navy", undefined, "/catalog/colourways/golf-stone-navy.webp"),
  ],
  "baseline-tennis-polo": [
    colourway("bone-oxblood", "Bone / Oxblood", "Bone", "Oxblood", "Oxblood", "baseline-tennis-polo", "/collections/tennis.jpg"),
    colourway("navy-bone", "Navy / Bone", "Navy", "Bone", "Bone", undefined, "/catalog/colourways/tennis-navy-bone.webp"),
    colourway("oxblood-bone", "Oxblood / Bone", "Oxblood", "Bone", "Bone", undefined, "/catalog/colourways/tennis-oxblood-bone.webp"),
    colourway("sage-bone", "Sage / Bone", "Sage", "Bone", "Bone", undefined, "/catalog/colourways/tennis-sage-bone.webp"),
    colourway("stone-navy", "Stone / Navy", "Stone", "Navy", "Navy", undefined, "/catalog/colourways/tennis-stone-navy.webp"),
  ],
  "performance-tee-ink": [
    colourway("ink", "Ink", "Ink", "Ink", "Ink", "performance-tee-ink", "/try-on/form-tee.jpg", "bone"),
    colourway("bone", "Bone", "Bone", "Bone", "Bone", undefined, "/catalog/colourways/performance-tee-bone.webp", "ink"),
    colourway("navy", "Navy", "Navy", "Navy", "Navy", undefined, "/catalog/colourways/performance-tee-navy.webp", "bone"),
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", undefined, "/catalog/colourways/performance-tee-oxblood.webp", "bone"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", undefined, "/catalog/colourways/performance-tee-sage.webp", "bone"),
  ],
  "poise-hoodie-bone": [
    colourway("bone", "Bone", "Bone", "Bone", "Bone", "poise-hoodie-bone", "/catalog/poise-pullover-hoodie.webp", "ink"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", "poise-hoodie-sage", "/catalog/poise-pullover-hoodie-sage.webp", "bone"),
    colourway("navy", "Navy", "Navy", "Navy", "Navy", undefined, "/catalog/colourways/poise-hoodie-navy.webp", "bone"),
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", undefined, "/catalog/colourways/poise-hoodie-oxblood.webp", "bone"),
    colourway("stone", "Stone", "Stone", "Stone", "Stone", undefined, "/catalog/colourways/poise-hoodie-stone.webp", "ink"),
  ],
  "club-hoodie-bone": [
    colourway("bone", "Bone", "Bone", "Bone", "Bone", "club-hoodie-bone", "/media/campaign-hoodie-track-960.webp", "ink"),
    colourway("ink", "Ink", "Ink", "Ink", "Ink", undefined, "/catalog/colourways/club-hoodie-ink.webp", "bone"),
    colourway("navy", "Navy", "Navy", "Navy", "Navy", undefined, "/catalog/colourways/club-hoodie-navy.webp", "bone"),
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", undefined, "/catalog/colourways/club-hoodie-oxblood.webp", "bone"),
    colourway("stone", "Stone", "Stone", "Stone", "Stone", undefined, "/catalog/colourways/club-hoodie-stone.webp", "ink"),
  ],
  "club-zip-hoodie": [
    colourway("navy", "Navy", "Navy", "Navy", "Navy", "club-zip-hoodie", "/media/club-zip-hoodie-960.webp", "bone"),
    colourway("stone", "Stone", "Stone", "Stone", "Stone", "club-zip-hoodie-stone", "/catalog/club-zip-hoodie-stone.webp", "ink"),
    colourway("ink", "Ink", "Ink", "Ink", "Ink", undefined, "/catalog/colourways/club-zip-hoodie-ink.webp", "bone"),
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", undefined, "/catalog/colourways/club-zip-hoodie-oxblood.webp", "bone"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", undefined, "/catalog/colourways/club-zip-hoodie-sage.webp", "bone"),
  ],
  "motion-jogger-stone": [
    colourway("stone", "Stone", "Stone", "Stone", "Stone", "motion-jogger-stone", "/try-on/motion-jogger.jpg"),
    colourway("ink", "Ink", "Ink", "Ink", "Ink", undefined, "/catalog/colourways/motion-jogger-ink.webp"),
    colourway("navy", "Navy", "Navy", "Navy", "Navy", undefined, "/catalog/colourways/motion-jogger-navy.webp"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", undefined, "/catalog/colourways/motion-jogger-sage.webp"),
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", undefined, "/catalog/colourways/motion-jogger-oxblood.webp"),
  ],
  "court-short-navy": [
    colourway("navy", "Navy", "Navy", "Navy", "Navy", "court-short-navy", "/try-on/court-short-photo.webp"),
    colourway("ink", "Ink", "Ink", "Ink", "Ink", undefined, "/catalog/colourways/court-short-ink.webp"),
    colourway("bone", "Bone", "Bone", "Bone", "Bone", undefined, "/catalog/colourways/court-short-bone.webp"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", undefined, "/catalog/colourways/court-short-sage.webp"),
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", undefined, "/catalog/colourways/court-short-oxblood.webp"),
  ],
  "court-skirt-oxblood": [
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "court-skirt-oxblood", "/try-on/court-skort-photo.webp"),
    colourway("navy", "Navy", "Navy", "Navy", "Navy", undefined, "/catalog/colourways/court-skort-navy.webp"),
    colourway("bone", "Bone", "Bone", "Bone", "Bone", undefined, "/catalog/colourways/court-skort-bone.webp"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", undefined, "/catalog/colourways/court-skort-sage.webp"),
    colourway("ink", "Ink", "Ink", "Ink", "Ink", undefined, "/catalog/colourways/court-skort-ink.webp"),
  ],
  "club-tracksuit-ink": [
    colourway("ink", "Ink", "Ink", "Ink", "Ink", "club-tracksuit-ink", "/catalog/colourways/club-tracksuit-ink.webp"),
    colourway("navy", "Navy", "Navy", "Navy", "Navy", undefined, "/catalog/colourways/club-tracksuit-navy.webp"),
    colourway("stone", "Stone", "Stone", "Stone", "Stone", undefined, "/catalog/colourways/club-tracksuit-stone.webp"),
    colourway("sage", "Sage", "Sage", "Sage", "Sage", undefined, "/catalog/colourways/club-tracksuit-sage.webp"),
    colourway("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", undefined, "/catalog/colourways/club-tracksuit-oxblood.webp"),
  ],
};

const groupedIds = new Set(["court-polo-oxblood", "poise-hoodie-sage", "club-zip-hoodie-stone"]);
const baseProducts: RetailProduct[] = rawProducts.filter((product) => !groupedIds.has(product.sku)).map((product) => ({
  ...product,
  colourways: colourwaySets[product.sku] ?? [colourway(product.colour.toLowerCase(), product.colour, product.colour, product.collarColour, product.cuffColour, product.sku, product.image, product.signatureTone)],
}));

function ProductColourImage({ product, selected }: { product: RetailProduct; selected: RetailColourway }) {
  return <ResponsiveProductImage key={selected.image ?? product.image} imgClassName={product.crop ? `capsule-crop crop-${product.crop}` : undefined} src={selected.image ?? product.image} alt={`${product.name} — ${selected.label}`} sizes="(max-width: 640px) 100vw, (max-width: 960px) 50vw, 33vw" />;
}

function ProductSignature({ branding, signatureTone: tone = "ink" }: Pick<RetailProduct, "branding" | "signatureTone">) {
  return (
    <div className={`product-signature ${branding === "K mark" ? "product-signature-mark" : "product-signature-word"} signature-${tone}`} aria-label={branding}>
      {branding === "K mark" ? (
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <path d="M8 8h11v48H8z" fill="currentColor" />
          <path d="m22 30 24-22h13L33 32z" fill="currentColor" />
          <path d="m22 34 12-4 25 26H45z" fill="currentColor" />
        </svg>
      ) : <span>KALËTHON</span>}
    </div>
  );
}

export default function RetailCollection() {
  const { addItem, ready: bagReady } = useBag();
  const [products, setProducts] = useState<RetailProduct[]>(baseProducts);
  const [catalogueReady, setCatalogueReady] = useState(false);
  const [catalogueError, setCatalogueError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [stockOnly, setStockOnly] = useState(false);
  const [sort, setSort] = useState("featured");
  const [category, setCategory] = useState<RetailCategory>("All");
  const [activeProduct, setActiveProduct] = useState<string | null>(null);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [selectedColours, setSelectedColours] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const productDetailSlugs = useMemo(() => new Set(featuredProducts.map((piece) => piece.slug)), []);
  const matchingProducts = useMemo(() => stockOnly ? products.map(product => ({
    ...product,
    colourways: product.colourways.filter(option => option.managedId && typeof option.available === "number" &&
      typeof option.tracked === "boolean" && (!option.tracked || option.available > 0)),
  })).filter(product => product.colourways.length) : products, [products, stockOnly]);

  const cards = useMemo(() => {
    const result = matchingProducts.filter(product => category === "All" || product.category === category).map(product => {
      const selected = product.colourways.find(option => option.key === selectedColours[product.sku])
        ?? product.colourways.find(option => typeof option.amount === "number") ?? product.colourways[0];
      return { product, selected };
    });
    if (sort !== "featured") result.sort((a, b) => {
      const left = a.selected.amount;
      const right = b.selected.amount;
      if (left === undefined) return right === undefined ? 0 : 1;
      if (right === undefined) return -1;
      return sort === "lowest" ? left - right : right - left;
    });
    return result;
  }, [matchingProducts, category, selectedColours, sort]);

  useEffect(() => {
    let active = true;
    void fetch("/api/catalog", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Catalogue unavailable");
      const body = await response.json() as { products?: StorefrontProduct[] };
      if (!active) return;
      if (!Array.isArray(body.products)) throw new Error("Invalid catalogue");
      const published = body.products;
      const publishedById = new Map(published.map((product) => [product.id, product]));
      const known = new Set(baseProducts.flatMap((product) => [product.sku, ...product.colourways.flatMap((option) => option.managedId ? [option.managedId] : [])]));
      const merged = baseProducts.filter((product) => product.colourways.some((option) => publishedById.has(option.managedId ?? product.sku))).map((product) => {
        const current = publishedById.get(product.sku) ?? product.colourways.map((option) => option.managedId ? publishedById.get(option.managedId) : undefined).find(Boolean)!;
        const colourways = product.colourways.map((option) => {
          const managed = option.managedId ? publishedById.get(option.managedId) : undefined;
          return managed ? { ...option, image: option.image ?? managed.image, amount: managed.price, available: managed.available, tracked: managed.tracked, sizeAvailability:managed.sizeAvailability } : option;
        });
        return { ...product, name: current.name.replace(/ — (Oxblood|Sage|Stone)$/u, ""), type: current.productType, note: current.description || product.note, image: current.image, amount: current.price, available: current.available, tracked: current.tracked, colourways };
      });
      const additions = published.filter((product) => !known.has(product.id)).map<RetailProduct>((product) => ({
        sku: product.id,
        id: product.id,
        name: product.name,
        category: categories.includes(product.category as RetailCategory) && product.category !== "All" ? product.category as RetailProduct["category"] : "Tops",
        type: product.productType,
        material: product.description || "KALËTHON performance construction",
        image: product.image,
        amount: product.price,
        colour: "Bone",
        collarColour: "Bone",
        cuffColour: "Bone",
        finish: "Clean",
        sleeve: product.category === "Bottoms" ? "Not applicable" : "Short sleeve",
        branding: "K mark",
        sizes: product.category === "Bottoms" ? ["UK 6", "UK 8", "UK 10", "UK 12", "UK 14", "UK 16", "UK 18"] : ["XS", "S", "M", "L", "XL", "2XL", "3XL"],
        note: product.description || "Finished KALËTHON design",
        available: product.available,
        tracked: product.tracked,
        colourways: [{ ...colourway("bone", "Bone", "Bone", "Bone", "Bone", product.id, product.image),
          amount: product.price, available: product.available, tracked: product.tracked, sizeAvailability:product.sizeAvailability }],
      }));
      setProducts([...merged, ...additions]);
      setCatalogueReady(true);
    }).catch(() => { if (active) setCatalogueError(true); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!catalogueReady || !window.location.hash.startsWith("#product-")) return;
    try {
      document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ block: "start" });
    } catch { /* Ignore a malformed fragment. */ }
  }, [catalogueReady]);

  const addStandardDesign = (product: RetailProduct, selected: RetailColourway) => {
    if (!catalogueReady || !selected.managedId || typeof selected.available !== "number" || typeof selected.tracked !== "boolean" || (selected.tracked && selected.available <= 0)) return;
    const size = selectedSizes[product.sku];
    if (!bagReady || !product.sizes.includes(size) || (selected.sizeAvailability&&(selected.sizeAvailability[size]??0)<=0)) return;
    addItem({
      productId: product.id,
      sku: selected.managedId ?? product.sku,
      unitAmount: selected.amount ?? product.amount,
      name: product.name,
      image: selected.image ?? product.image,
      previewMode: "photograph",
      bodyColour: selected.colour,
      collarColour: selected.collarColour,
      cuffColour: selected.cuffColour,
      sleeve: product.sleeve,
      branding: product.branding,
      fit: "Regular",
      finish: product.finish,
      size,
    });
    setMessage(`${product.name}, ${selected.label}, ${size}, added to your bag.`);
    setActiveProduct(null);
  };

  return (
    <section className="pieces retail-collection" id="pieces" aria-labelledby="pieces-title">
      <div className="retail-heading">
        <div>
          <p className="eyebrow">New arrivals / Made to order</p>
          <h2 id="pieces-title">The essential<br /><em>KALËTHON edit.</em></h2>
        </div>
        <div className="retail-heading-copy">
          <p>Choose a finished KALËTHON colourway, select your size and add it directly. Contrast collars, cuffs and piping are already resolved as part of each design.</p>
          <Link href="/measurements">International size and fit guide <span aria-hidden="true">↗</span></Link>
        </div>
      </div>

      <div className="retail-toolbar">
        <div className="retail-filters" role="group" aria-label="Filter the collection">
          {categories.map((option) => (
            <button className={category === option ? "is-selected" : ""} type="button" aria-pressed={category === option} onClick={() => { setCategory(option); setActiveProduct(null); }} key={option}>
              {option}<span>{option === "All" ? matchingProducts.length : matchingProducts.filter((product) => product.category === option).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="retail-discovery">
        <span role="status">{cards.length} {cards.length === 1 ? "piece" : "pieces"}</span>
        <label><input type="checkbox" checked={stockOnly} disabled={!catalogueReady}
          onChange={event => { setStockOnly(event.target.checked); setActiveProduct(null); }} /> Available to order</label>
        <label>Sort by <select value={sort} disabled={!catalogueReady} onChange={event => setSort(event.target.value)}>
          <option value="featured">Collection order</option><option value="lowest">Price: low to high</option>
          <option value="highest">Price: high to low</option>
        </select></label>
      </div>
      {catalogueError && <p role="alert" className="retail-recovery">Live prices and stock are unavailable. <button type="button"
        onClick={() => { setCatalogueError(false); setAttempt(value => value + 1); }}>Try again</button></p>}
      {catalogueReady && cards.length === 0 && <p className="retail-recovery">No pieces match this selection.
        {(category !== "All" || stockOnly) && <button type="button" onClick={() => { setCategory("All"); setStockOnly(false); }}>Clear filters</button>}</p>}
      <div className="retail-product-grid" data-count={cards.length}>
        {cards.map(({ product, selected: selectedColourway }) => {
          const isOpen = activeProduct === product.sku;
          const selectedSize = selectedSizes[product.sku] ?? "";
          const selectedAmount = selectedColourway.amount ?? product.amount;
          const selectedAvailable = selectedColourway.available ?? product.available;
          const selectedTracked = selectedColourway.tracked ?? product.tracked;
          // Only an explicit match to a published inventory record may be ordered.
          // Additional colour swatches are previews until merchandise is approved and stocked.
          const optionPublished = catalogueReady && Boolean(selectedColourway.managedId) && typeof selectedColourway.available === "number" && typeof selectedColourway.tracked === "boolean";
          const canPurchase = optionPublished && (!selectedTracked || Number(selectedAvailable) > 0);
          return (
            <article className="retail-product-card" id={`product-${product.sku}`} key={product.sku}>
              <div className="retail-product-image">
                <ProductColourImage product={product} selected={selectedColourway} />
                {product.signatureOnImage && <ProductSignature branding={product.branding} signatureTone={selectedColourway.signatureTone ?? product.signatureTone} />}
                <span>{product.category}</span>
                <b>Made to order</b>
                <small className="retail-image-caption">{selectedColourway.label} · finished colourway</small>
              </div>
              <div className="retail-product-copy">
                <div><p>{product.type}</p><h3>{productDetailSlugs.has(selectedColourway.managedId ?? product.sku) ? <Link href={`/products/${selectedColourway.managedId ?? product.sku}`} style={{ color: "inherit", textDecoration: "none" }}>{product.name}</Link> : product.name}</h3>{productDetailSlugs.has(selectedColourway.managedId ?? product.sku) && <Link href={`/products/${selectedColourway.managedId ?? product.sku}`} style={{ display: "inline-block", marginTop: 8, fontSize: 13, textDecoration: "underline", color: "inherit" }}>Details & sizing ↗</Link>}</div>
                <strong>{optionPublished ? formatGBP(selectedAmount) : catalogueReady ? "Price on release" : catalogueError ? "Price unavailable" : "Checking price…"}</strong>
                <span>{product.material}</span>
                <small>{product.note}</small>
                <div className="retail-branding"><span>Signature</span><ProductSignature branding={product.branding} signatureTone="ink" /><b>{product.branding === "K mark" ? "Kinetic K icon" : "Full KALËTHON wordmark"}</b></div>
                <div className="retail-colourways" role="group" aria-label={`Choose a ${product.name} colour`}>
                  <div><span>Colour</span><b>{selectedColourway.label}</b><small>{product.colourways.length} options</small></div>
                  <div>{product.colourways.map((option) => <button type="button" className={option.key === selectedColourway.key ? "is-selected" : ""} aria-pressed={option.key === selectedColourway.key} aria-label={option.label} title={option.label} onClick={() => { setSelectedColours((current) => ({ ...current, [product.sku]: option.key })); setActiveProduct(null); }} key={option.key}><i className={`swatch-${option.colour.toLowerCase()}`} /><i className={`swatch-${option.collarColour.toLowerCase()}`} /></button>)}</div>
                </div>
              </div>
              <div className="retail-product-actions">
                 {selectedColourway.managedId && productDetailSlugs.has(selectedColourway.managedId) && <SavePiece slug={selectedColourway.managedId} />}
                <button type="button" aria-expanded={isOpen} disabled={!canPurchase} onClick={() => setActiveProduct(isOpen ? null : product.sku)}>{catalogueError ? "Availability unavailable" : !catalogueReady ? "Checking availability…" : !optionPublished ? "Colourway coming soon" : !canPurchase ? "Out of stock" : "Choose size"}</button>
                <Link href={`/try-on?product=${encodeURIComponent(studioProductId(product.sku, product.id))}&colour=${encodeURIComponent(selectedColourway.colour)}`}>Virtual try-on <span aria-hidden="true">↗</span></Link>
              </div>
              {isOpen && <div className="retail-quick-add">
                <div><b>Choose size</b><Link href={productSizeGuide(product)}>Size guide</Link></div>
                <div className="retail-size-scroll" role="group" aria-label={`Choose ${product.name} size`}>
                  {product.sizes.map((size) => <button className={selectedSize === size ? "is-selected" : ""} type="button" aria-pressed={selectedSize === size} disabled={Boolean(selectedColourway.sizeAvailability&&(selectedColourway.sizeAvailability[size]??0)<=0)} onClick={() => setSelectedSizes((current) => ({ ...current, [product.sku]: size }))} key={size}>{size}</button>)}
                </div>
                <p className="size-measurement" role="status">{sizeMeasurement(selectedSize)}</p>
                <button className="retail-add-button" type="button" disabled={!canPurchase || !selectedSize || !bagReady || Boolean(selectedColourway.sizeAvailability&&(selectedColourway.sizeAvailability[selectedSize]??0)<=0)} onClick={() => addStandardDesign(product, selectedColourway)}>{selectedSize ? `Add ${selectedSize} to bag · ${formatGBP(selectedAmount)}` : "Select a size to add to bag"}</button>
                <small>Finished design: {selectedColourway.colour} body, {selectedColourway.collarColour} collar, {selectedColourway.cuffColour} trim, {product.finish.toLowerCase()}, regular fit and {product.branding === "K mark" ? "discreet Kinetic K chest mark" : "aligned full KALËTHON wordmark"}.</small>
              </div>}
            </article>
          );
        })}
      </div>

      <p className="retail-message" role="status" aria-live="polite">{message}</p>
      <div className="retail-assurance" aria-label="KALËTHON shopping assurances">
        <span><b>01</b>International sizing</span>
        <span><b>02</b>Material specifications</span>
        <span><b>03</b>Private virtual try-on</span>
        <span><b>04</b>Secure checkout</span>
      </div>
    </section>
  );
}
