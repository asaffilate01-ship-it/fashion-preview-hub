import type { MetadataRoute } from "next";
import { journalArticles } from "@/lib/journal";
import { sportCollections } from "@/lib/sports";
import { legalPages } from "@/lib/legal";
import { regions } from "@/lib/regions";
import { featuredProducts } from "@/lib/featured-products";
import { kalethonDepartments } from "@/lib/kalethon-departments";

const baseUrl = "https://kalethon.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date("2026-08-30T00:00:00Z");
  return [
    { url: baseUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/install`, lastModified: new Date("2026-12-14T00:00:00Z"), changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/divisions`, lastModified: new Date("2026-12-12T00:00:00Z"), changeFrequency: "monthly", priority: 0.85 },
    ...kalethonDepartments.map((department) => ({ url: `${baseUrl}/collections/${department.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.85 })),
    ...featuredProducts.map((product) => ({ url: `${baseUrl}/products/${product.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.75 })),
    { url: `${baseUrl}/delivery-to`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ...regions.map((region) => ({
      url: `${baseUrl}/delivery-to/${region.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${baseUrl}/stylist`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/looks`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/pro/designer`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 },
    { url: `${baseUrl}/measurements`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/try-on`, lastModified: now, changeFrequency: "monthly", priority: 0.75 },
    { url: `${baseUrl}/pro/quote`, lastModified: now, changeFrequency: "monthly", priority: 0.75 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.65 },
    { url: `${baseUrl}/journal`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    ...journalArticles.map((article) => ({
      url: `${baseUrl}/journal/${article.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...sportCollections.map((collection) => ({
      url: `${baseUrl}/sport/${collection.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    { url: `${baseUrl}/legal`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.5 },
    ...legalPages.map((page) => ({ url: `${baseUrl}/legal/${page.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.45 })),
  ];
}
