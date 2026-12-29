import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/lib/constants";
import { getPublicSitemapEntries } from "@/lib/data";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_CONFIG.siteUrl;
  const now = new Date();

  const staticPaths = [
    { path: "", priority: 1.0, changeFrequency: "weekly" as const },
    { path: "/artworks", priority: 0.9, changeFrequency: "daily" as const },
    { path: "/about", priority: 0.7, changeFrequency: "monthly" as const },
    { path: "/inquire", priority: 0.7, changeFrequency: "monthly" as const },
    {
      path: "/legal/tokushoho",
      priority: 0.3,
      changeFrequency: "yearly" as const,
    },
    {
      path: "/legal/privacy",
      priority: 0.3,
      changeFrequency: "yearly" as const,
    },
    { path: "/legal/terms", priority: 0.3, changeFrequency: "yearly" as const },
  ];

  const entries: MetadataRoute.Sitemap = [];

  // 静的公開ページ（EN / JA）
  for (const item of staticPaths) {
    for (const locale of ["en", "ja"] as const) {
      entries.push({
        url: `${baseUrl}/${locale}${item.path}`,
        lastModified: now,
        changeFrequency: item.changeFrequency,
        priority: item.priority,
        alternates: {
          languages: {
            en: `${baseUrl}/en${item.path}`,
            ja: `${baseUrl}/ja${item.path}`,
          },
        },
      });
    }
  }

  // 公開作品・公開デジタル落款（下書きは自動除外）
  const { artworks, seals } = await getPublicSitemapEntries();

  for (const artwork of artworks) {
    const path = `/artworks/${artwork.artwork_code}`;
    const lastModified = artwork.updated_at ? new Date(artwork.updated_at) : now;

    for (const locale of ["en", "ja"] as const) {
      entries.push({
        url: `${baseUrl}/${locale}${path}`,
        lastModified,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: {
          languages: {
            en: `${baseUrl}/en${path}`,
            ja: `${baseUrl}/ja${path}`,
          },
        },
      });
    }
  }

  for (const seal of seals) {
    const path = `/seals/${seal.seal_code}`;
    const lastModified = seal.updated_at ? new Date(seal.updated_at) : now;

    for (const locale of ["en", "ja"] as const) {
      entries.push({
        url: `${baseUrl}/${locale}${path}`,
        lastModified,
        changeFrequency: "monthly",
        priority: 0.6,
        alternates: {
          languages: {
            en: `${baseUrl}/en${path}`,
            ja: `${baseUrl}/ja${path}`,
          },
        },
      });
    }
  }

  return entries;
}
