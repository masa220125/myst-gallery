import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkCard } from "@/components/ArtworkCard";
import {
  CATEGORY_LABELS,
  isValidLocale,
  PRICE_NOTE,
  SITE_CONFIG,
} from "@/lib/constants";
import { getPublicArtworks, getSiteRuntimeSettings } from "@/lib/data";
import type { ArtworkCategory } from "@/types/database";

export const revalidate = 60;

function parseCategory(value: string | string[] | undefined): ArtworkCategory | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "flat_light" || raw === "sculptural_functional") {
    return raw;
  }
  return undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isJa = locale === "ja";
  return {
    title: isJa ? "作品一覧" : "Collection",
    description: isJa
      ? `${SITE_CONFIG.brandName} がご紹介する日本の伝統工芸作品一覧。平面・軽量工芸および立体・実用工芸をご覧いただけます。`
      : `Explore the curated collection of Japanese traditional crafts at ${SITE_CONFIG.brandName}.`,
    alternates: {
      canonical: `${SITE_CONFIG.siteUrl}/${locale}/artworks`,
      languages: {
        en: `${SITE_CONFIG.siteUrl}/en/artworks`,
        ja: `${SITE_CONFIG.siteUrl}/ja/artworks`,
        "x-default": `${SITE_CONFIG.siteUrl}/en/artworks`,
      },
    },
  };
}

export default async function ArtworksPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const [{ locale }, resolvedSearch] = await Promise.all([
    params,
    searchParams,
  ]);

  if (!isValidLocale(locale)) {
    notFound();
  }

  const isJa = locale === "ja";
  const selectedCategory = parseCategory(resolvedSearch.category);

  const [artworks, settings] = await Promise.all([
    getPublicArtworks(selectedCategory),
    getSiteRuntimeSettings(),
  ]);

  const tabs: { key: ArtworkCategory | "all"; label: string; href: string }[] = [
    {
      key: "all",
      label: isJa ? "すべて" : "All Works",
      href: `/${locale}/artworks`,
    },
    {
      key: "flat_light",
      label: CATEGORY_LABELS.flat_light[locale],
      href: `/${locale}/artworks?category=flat_light`,
    },
    {
      key: "sculptural_functional",
      label: CATEGORY_LABELS.sculptural_functional[locale],
      href: `/${locale}/artworks?category=sculptural_functional`,
    },
  ];

  const activeKey = selectedCategory ?? "all";

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
      {/* ヘッダー */}
      <div className="border-b border-[var(--color-border)] pb-8">
        <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
          COLLECTION
        </p>
        <h1
          className={`mt-2 text-3xl font-normal text-[var(--color-sumi)] sm:text-4xl ${
            isJa ? "font-ja-serif" : "font-en-serif sm:text-5xl"
          }`}
        >
          {isJa ? "作品一覧" : "Curated Collection"}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--color-sumi-muted)]">
          {isJa
            ? "すべての作品は一点ものです。各作品ページより工房の記録、デジタル落款、および個別の購入相談へお進みいただけます。"
            : "Every work is singular. Select any piece to view its studio documentation, Digital Seal record, and consultation options."}
        </p>

        {/* ジャンル絞り込みタブ */}
        <nav
          aria-label={isJa ? "ジャンル絞り込み" : "Filter by category"}
          className="mt-8 flex flex-wrap gap-2.5"
        >
          {tabs.map((tab) => {
            const isActive = tab.key === activeKey;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={`border px-4 py-2 text-xs tracking-[0.1em] transition-shoji ${
                  isActive
                    ? "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]"
                    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-sumi)]"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* 作品グリッド */}
      {artworks.length > 0 ? (
        <>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {artworks.map((artwork) => (
              <ArtworkCard
                key={artwork.id}
                artwork={artwork}
                locale={locale}
                usdJpyRate={settings.usdJpyRate}
              />
            ))}
          </div>

          <p className="mt-12 border-t border-[var(--color-border)] pt-6 text-xs leading-relaxed text-[var(--color-sumi-muted)]">
            {PRICE_NOTE[locale](settings.rateUpdatedAt)}
          </p>
        </>
      ) : (
        <div className="mt-12 border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-16 text-center">
          <p
            className={`text-lg text-[var(--color-sumi)] ${
              isJa ? "font-ja-serif" : "font-en-serif text-xl"
            }`}
          >
            {isJa
              ? "該当する公開作品は現在準備中です。"
              : "No published works are currently listed in this category."}
          </p>
          <p className="mt-3 text-xs text-[var(--color-sumi-muted)]">
            {isJa
              ? "他のジャンルをご覧いただくか、個別にお問い合わせください。"
              : "Please explore another category or reach out for private inquiries."}
          </p>
        </div>
      )}
    </div>
  );
}
