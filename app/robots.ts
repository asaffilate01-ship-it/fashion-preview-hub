import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/account"] },
    sitemap: "https://kalethon.com/sitemap.xml",
    host: "https://kalethon.com",
  };
}
