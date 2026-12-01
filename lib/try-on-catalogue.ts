import type { StoreColour } from "@/lib/store";

type TryOnColourway = {
  key: string;
  label: string;
  body: StoreColour;
  collar: StoreColour;
  cuff: StoreColour;
  image?: string;
};

type TryOnProduct = {
  id: string;
  name: string;
  detail: string;
  image: string;
  colourways: TryOnColourway[];
};

function colour(key: string, label: string, body: StoreColour, collar: StoreColour = body, cuff: StoreColour = collar, image?: string): TryOnColourway {
  return { key, label, body, collar, cuff, image };
}

export const tryOnProducts: TryOnProduct[] = [
  {
    id: "court-polo",
    name: "The Court Polo",
    detail: "Mercerised cotton piqué / contrast trim",
    image: "/catalog/court-polo-k.webp",
    colourways: [
      colour("bone-navy", "Bone / Navy", "Bone", "Navy", "Navy", "/catalog/court-polo-k.webp"),
      colour("oxblood-bone", "Oxblood / Bone", "Oxblood", "Bone", "Bone", "/catalog/court-polo-oxblood.webp"),
      colour("navy-bone", "Navy / Bone", "Navy", "Bone", "Bone", "/catalog/colourways/court-polo-navy-bone.webp"),
      colour("sage-navy", "Sage / Navy", "Sage", "Navy", "Navy", "/catalog/colourways/court-polo-sage-navy.webp"),
      colour("stone-oxblood", "Stone / Oxblood", "Stone", "Oxblood", "Oxblood", "/catalog/colourways/court-polo-stone-oxblood.webp"),
    ],
  },
  {
    id: "casual-polo",
    name: "The Casual Contrast Polo",
    detail: "Soft cotton piqué / relaxed drape",
    image: "/media/campaign-polo-960.webp",
    colourways: [
      colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/media/campaign-polo-960.webp"),
      colour("bone", "Bone", "Bone", "Bone", "Bone", "/catalog/colourways/casual-polo-bone.webp"),
      colour("navy", "Navy", "Navy", "Navy", "Navy", "/catalog/colourways/casual-polo-navy.webp"),
      colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/colourways/casual-polo-sage.webp"),
      colour("stone", "Stone", "Stone", "Stone", "Stone", "/catalog/colourways/casual-polo-stone.webp"),
    ],
  },
  {
    id: "golf-polo",
    name: "The Links Golf Polo",
    detail: "Stretch performance piqué / golf cut",
    image: "/collections/golf.jpg",
    colourways: [
      colour("sage", "Sage", "Sage", "Sage", "Sage", "/collections/golf.jpg"),
      colour("navy-bone", "Navy / Bone", "Navy", "Navy", "Bone", "/catalog/colourways/golf-navy-bone.webp"),
      colour("bone-sage", "Bone / Sage", "Bone", "Sage", "Sage", "/catalog/colourways/golf-bone-sage.webp"),
      colour("oxblood-bone", "Oxblood / Bone", "Oxblood", "Oxblood", "Bone", "/catalog/colourways/golf-oxblood-bone.webp"),
      colour("stone-navy", "Stone / Navy", "Stone", "Stone", "Navy", "/catalog/colourways/golf-stone-navy.webp"),
    ],
  },
  {
    id: "tennis-polo",
    name: "The Baseline Tennis Polo",
    detail: "Recycled stretch jersey / court cut",
    image: "/collections/tennis.jpg",
    colourways: [
      colour("bone-oxblood", "Bone / Oxblood", "Bone", "Oxblood", "Oxblood", "/collections/tennis.jpg"),
      colour("navy-bone", "Navy / Bone", "Navy", "Bone", "Bone", "/catalog/colourways/tennis-navy-bone.webp"),
      colour("oxblood-bone", "Oxblood / Bone", "Oxblood", "Bone", "Bone", "/catalog/colourways/tennis-oxblood-bone.webp"),
      colour("sage-bone", "Sage / Bone", "Sage", "Bone", "Bone", "/catalog/colourways/tennis-sage-bone.webp"),
      colour("stone-navy", "Stone / Navy", "Stone", "Navy", "Navy", "/catalog/colourways/tennis-stone-navy.webp"),
    ],
  },
  {
    id: "performance-tee",
    name: "The Form Tee",
    detail: "Performance jersey / KALËTHON wordmark",
    image: "/try-on/form-tee.jpg",
    colourways: [colour("ink", "Ink", "Ink", "Ink", "Ink", "/try-on/form-tee.jpg"), colour("bone", "Bone", "Bone", "Bone", "Bone", "/catalog/colourways/performance-tee-bone.webp"), colour("navy", "Navy", "Navy", "Navy", "Navy", "/catalog/colourways/performance-tee-navy.webp"), colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/catalog/colourways/performance-tee-oxblood.webp"), colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/colourways/performance-tee-sage.webp")],
  },
  {
    id: "poise-hoodie",
    name: "The Poise Pullover Hoodie",
    detail: "Loopback cotton / structured hood",
    image: "/catalog/poise-pullover-hoodie.webp",
    colourways: [colour("bone", "Bone", "Bone", "Bone", "Bone", "/catalog/poise-pullover-hoodie.webp"), colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/poise-pullover-hoodie-sage.webp"), colour("navy", "Navy", "Navy", "Navy", "Navy", "/catalog/colourways/poise-hoodie-navy.webp"), colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/catalog/colourways/poise-hoodie-oxblood.webp"), colour("stone", "Stone", "Stone", "Stone", "Stone", "/catalog/colourways/poise-hoodie-stone.webp")],
  },
  {
    id: "club-pullover", name: "The Club Pullover Hoodie", detail: "480 GSM brushed fleece",
    image: "/media/campaign-hoodie-track-960.webp",
    colourways: [
      colour("bone", "Bone", "Bone", "Bone", "Bone", "/media/campaign-hoodie-track-960.webp"),
      colour("ink", "Ink", "Ink", "Ink", "Ink", "/catalog/colourways/club-hoodie-ink.webp"),
      colour("navy", "Navy", "Navy", "Navy", "Navy", "/catalog/colourways/club-hoodie-navy.webp"),
      colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/catalog/colourways/club-hoodie-oxblood.webp"),
      colour("stone", "Stone", "Stone", "Stone", "Stone", "/catalog/colourways/club-hoodie-stone.webp"),
    ],
  },
  {
    id: "club-zip-hoodie",
    name: "The Club Zip Hoodie",
    detail: "Brushed loopback / two-way zip",
    image: "/media/club-zip-hoodie-960.webp",
    colourways: [colour("navy", "Navy", "Navy", "Navy", "Navy", "/media/club-zip-hoodie-960.webp"), colour("stone", "Stone", "Stone", "Stone", "Stone", "/catalog/club-zip-hoodie-stone.webp"), colour("ink", "Ink", "Ink", "Ink", "Ink", "/catalog/colourways/club-zip-hoodie-ink.webp"), colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/catalog/colourways/club-zip-hoodie-oxblood.webp"), colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/colourways/club-zip-hoodie-sage.webp")],
  },
  {
    id: "motion-jogger",
    name: "The Motion Jogger",
    detail: "Structured double-knit / articulated knee",
    image: "/try-on/motion-jogger.jpg",
    colourways: [colour("stone", "Stone", "Stone", "Stone", "Stone", "/try-on/motion-jogger.jpg"), colour("ink", "Ink", "Ink", "Ink", "Ink", "/catalog/colourways/motion-jogger-ink.webp"), colour("navy", "Navy", "Navy", "Navy", "Navy", "/catalog/colourways/motion-jogger-navy.webp"), colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/colourways/motion-jogger-sage.webp"), colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/catalog/colourways/motion-jogger-oxblood.webp")],
  },
  {
    id: "court-short",
    name: "The Women’s Court Short",
    detail: "Stretch woven shell / integrated liner",
    image: "/try-on/court-short-photo.webp",
    colourways: [colour("navy", "Navy", "Navy", "Navy", "Navy", "/try-on/court-short-photo.webp"), colour("ink", "Ink", "Ink", "Ink", "Ink", "/catalog/colourways/court-short-ink.webp"), colour("bone", "Bone", "Bone", "Bone", "Bone", "/catalog/colourways/court-short-bone.webp"), colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/colourways/court-short-sage.webp"), colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/catalog/colourways/court-short-oxblood.webp")],
  },
  {
    id: "court-skirt",
    name: "The Women’s Court Skort",
    detail: "Stretch woven shell / integrated short",
    image: "/try-on/court-skort-photo.webp",
    colourways: [colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/try-on/court-skort-photo.webp"), colour("navy", "Navy", "Navy", "Navy", "Navy", "/catalog/colourways/court-skort-navy.webp"), colour("bone", "Bone", "Bone", "Bone", "Bone", "/catalog/colourways/court-skort-bone.webp"), colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/colourways/court-skort-sage.webp"), colour("ink", "Ink", "Ink", "Ink", "Ink", "/catalog/colourways/court-skort-ink.webp")],
  },
  {
    id: "club-tracksuit",
    name: "The Club Tracksuit",
    detail: "Coordinated brushed fleece set",
    image: "/media/campaign-hoodie-track-960.webp",
    colourways: [
      colour("ink", "Ink", "Ink", "Ink", "Ink", "/catalog/colourways/club-tracksuit-ink.webp"),
      colour("navy", "Navy", "Navy", "Navy", "Navy", "/catalog/colourways/club-tracksuit-navy.webp"),
      colour("stone", "Stone", "Stone", "Stone", "Stone", "/catalog/colourways/club-tracksuit-stone.webp"),
      colour("sage", "Sage", "Sage", "Sage", "Sage", "/catalog/colourways/club-tracksuit-sage.webp"),
      colour("oxblood", "Oxblood", "Oxblood", "Oxblood", "Oxblood", "/catalog/colourways/club-tracksuit-oxblood.webp"),
    ],
  },
];
