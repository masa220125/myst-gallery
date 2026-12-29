import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkActionLinks } from "@/components/ArtworkActionLinks";
import { ArtworkMediaGallery } from "@/components/ArtworkMediaGallery";
import { InquiryForm } from "@/components/InquiryForm";
import {
  buildWhatsAppUrl,
  CATEGORY_LABELS,
  formatArtworkPrice,
  isValidLocale,
  PRICE_NOTE,
  SITE_CONFIG,
  STATUS_LABELS,
} from "@/lib/constants";
import {
  getPublicArtworkByCode,
  getSiteRuntimeSettings,
  normalizeSeal,
} from "@/lib/data";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}): Promise<Metadata> {
  const { locale, code } = await params;
  if (!isValidLocale(locale)) return {};

  const artwork = await getPublicArtworkByCode(code);
  if (!artwork) return {};

  const isJa = locale === "ja";
  const title = isJa ? artwork.title_ja : artwork.title_en;
  const artistName = artwork.artist
    ? isJa
      ? artwork.artist.name_ja
      : artwork.artist.name_en
    : "";
  const story = (isJa ? artwork.story_ja : artwork.story_en).replace(/\s+/g, " ");
  const description = story.slice(0, 150);

  const primaryMedia =
    artwork.artwork_media.find((m) => m.media_type === "image") ??
    artwork.artwork_media.find((m) => m.media_type === "room_image") ??
    artwork.artwork_media[0] ??
    null;
  const ogImage =
    primaryMedia?.media_type === "video"
      ? primaryMedia.poster_url
      : primaryMedia?.url ?? undefined;

  const pagePath = `/artworks/${artwork.artwork_code}`;

  return {
    title: artistName ? `${title} — ${artistName}` : title,
    description,
    alternates: {
      canonical: `${SITE_CONFIG.siteUrl}/${locale}${pagePath}`,
      languages: {
        en: `${SITE_CONFIG.siteUrl}/en${pagePath}`,
        ja: `${SITE_CONFIG.siteUrl}/ja${pagePath}`,
        "x-default": `${SITE_CONFIG.siteUrl}/en${pagePath}`,
      },
    },
    openGraph: {
      title: artistName ? `${title} — ${artistName}` : title,
      description,
      url: `${SITE_CONFIG.siteUrl}/${locale}${pagePath}`,
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
  };
}

export default async function ArtworkDetailPage({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}) {
  const { locale, code } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const [artwork, settings] = await Promise.all([
    getPublicArtworkByCode(code),
    getSiteRuntimeSettings(),
  ]);

  if (!artwork) {
    notFound();
  }

  const isJa = locale === "ja";
  const title = isJa ? artwork.title_ja : artwork.title_en;
  const story = isJa ? artwork.story_ja : artwork.story_en;
  const materials = isJa ? artwork.materials_ja : artwork.materials_en;
  const shippingNote = isJa
    ? artwork.shipping_note_ja
    : artwork.shipping_note_en;

  const artistName = artwork.artist
    ? isJa
      ? artwork.artist.name_ja
      : artwork.artist.name_en
    : "";
  const artistRegion = artwork.artist
    ? isJa
      ? artwork.artist.region_ja
      : artwork.artist.region_en
    : "";
  const artistBio = artwork.artist
    ? isJa
      ? artwork.artist.bio_ja
      : artwork.artist.bio_en
    : "";

  const seal = normalizeSeal(artwork.digital_seals);
  const price = formatArtworkPrice(
    artwork.price_jpy,
    settings.usdJpyRate,
    artwork.price_usd_override
  );
  const isSold = artwork.status === "sold";
  const statusLabel = STATUS_LABELS[artwork.status][locale];
  const categoryLabel = CATEGORY_LABELS[artwork.category][locale];

  const artworkUrl = `${SITE_CONFIG.siteUrl}/${locale}/artworks/${artwork.artwork_code}`;
  const whatsappUrl = buildWhatsAppUrl({
    locale,
    artworkTitle: title,
    artworkCode: artwork.artwork_code,
    artworkUrl,
  });

  const primaryImage =
    artwork.artwork_media.find((m) => m.media_type === "image")?.url ??
    artwork.artwork_media.find((m) => m.media_type === "room_image")?.url ??
    undefined;

  // SEO向け構造化データ（VisualArtwork + Offer）
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: title,
    identifier: artwork.artwork_code,
    url: artworkUrl,
    image: primaryImage,
    description: story,
    artMedium: materials,
    creator: artistName
      ? {
          "@type": "Person",
          name: artistName,
        }
      : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "JPY",
      price: artwork.price_jpy,
      availability:
        artwork.status === "available"
          ? "https://schema.org/InStock"
          : artwork.status === "on_hold"
            ? "https://schema.org/LimitedAvailability"
            : "https://schema.org/SoldOut",
      url: artworkUrl,
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* パンくず・一覧へ戻る */}
      <div className="mb-8">
        <Link
          href={`/${locale}/artworks`}
          className="inline-flex items-center gap-2 text-xs tracking-[0.12em] text-[var(--color-sumi-muted)] transition-shoji hover:text-[var(--color-sumi)]"
        >
          <ArrowLeft size={14} />
          <span>{isJa ? "作品一覧へ戻る" : "Back to Collection"}</span>
        </Link>
      </div>

      {/* メイン2カラム：左＝ギャラリー、右＝基本情報＆導線 */}
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <ArtworkMediaGallery
            artworkId={artwork.id}
            artworkCode={artwork.artwork_code}
            title={title}
            media={artwork.artwork_media}
            locale={locale}
          />
        </div>

        <div className="flex flex-col justify-between lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tracking-[0.12em] text-[var(--color-sumi-muted)]">
              <span>{categoryLabel}</span>
              <span className="font-mono">{artwork.artwork_code}</span>
            </div>

            <div className="mt-3">
              <span
                className={`inline-block border px-2.5 py-0.5 text-[11px] tracking-[0.1em] ${
                  isSold
                    ? "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]"
                    : artwork.status === "on_hold"
                      ? "border-[var(--color-border-strong)] bg-[var(--color-washi)] text-[var(--color-sumi)]"
                      : "border-[var(--color-hanko)]/40 bg-[var(--color-hanko)]/5 text-[var(--color-hanko)]"
                }`}
              >
                {statusLabel}
              </span>
            </div>

            <h1
              className={`mt-4 text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl ${
                isJa ? "font-ja-serif leading-[1.45]" : "font-en-serif sm:text-4xl"
              }`}
            >
              {title}
            </h1>

            {artistName && (
              <p className="mt-2 text-sm text-[var(--color-sumi-muted)]">
                {artistName}
                {artistRegion ? ` — ${artistRegion}` : ""}
              </p>
            )}

            {/* 価格ブロック */}
            <div className="mt-6 border-y border-[var(--color-border)] py-5">
              {isSold ? (
                <p className="text-sm text-[var(--color-sumi-muted)]">
                  {isJa
                    ? "本作品はすでにコレクターのもとへお迎えいただきました。類似作品や制作のご相談は下記フォームより承ります。"
                    : "This singular work has been acquired. You may inquire below regarding similar pieces or future availability."}
                </p>
              ) : (
                <>
                  <p className="text-xs tracking-[0.12em] text-[var(--color-sumi-muted)] uppercase">
                    {isJa ? "参考価格" : "Reference Price"}
                  </p>
                  <p className="mt-1.5 text-xl font-normal tracking-[0.03em] text-[var(--color-sumi)]">
                    {price.combined}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-[var(--color-sumi-muted)]">
                    {PRICE_NOTE[locale](settings.rateUpdatedAt)}
                  </p>
                </>
              )}
            </div>

            {/* アクション導線 */}
            <div className="mt-6">
              <ArtworkActionLinks
                artworkId={artwork.id}
                locale={locale}
                sealCode={seal?.seal_code ?? null}
                whatsappUrl={whatsappUrl}
                isSold={isSold}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 作品ストーリー＆仕様詳細 */}
      <section className="mt-16 grid gap-12 border-t border-[var(--color-border)] pt-14 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
            STORY &amp; CRAFTSMANSHIP
          </p>
          <h2
            className={`mt-2 text-xl font-normal text-[var(--color-sumi)] sm:text-2xl ${
              isJa ? "font-ja-serif" : "font-en-serif sm:text-3xl"
            }`}
          >
            {isJa ? "作品の背景と手仕事" : "About the Work"}
          </h2>
          <p className="mt-5 whitespace-pre-line text-sm leading-[2] text-[var(--color-sumi)]">
            {story}
          </p>

          {/* 作家紹介 */}
          {artistName && artistBio && (
            <div className="mt-12 border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
              <p className="text-xs tracking-[0.18em] text-[var(--color-sumi-muted)] uppercase">
                ARTIST
              </p>
              <h3
                className={`mt-2 text-lg font-normal text-[var(--color-sumi)] ${
                  isJa ? "font-ja-serif" : "font-en-serif text-2xl"
                }`}
              >
                {artistName}
                {artistRegion && (
                  <span className="ml-2 font-ui text-xs text-[var(--color-sumi-muted)]">
                    （{artistRegion}）
                  </span>
                )}
              </h3>
              <p className="mt-4 whitespace-pre-line text-sm leading-[1.9] text-[var(--color-sumi-muted)]">
                {artistBio}
              </p>
            </div>
          )}
        </div>

        {/* 作品仕様テーブル */}
        <div className="lg:col-span-5">
          <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
            SPECIFICATIONS
          </p>
          <h2
            className={`mt-2 text-xl font-normal text-[var(--color-sumi)] sm:text-2xl ${
              isJa ? "font-ja-serif" : "font-en-serif sm:text-3xl"
            }`}
          >
            {isJa ? "作品仕様・配送について" : "Specifications & Shipping"}
          </h2>

          <dl className="mt-5 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)] text-sm">
            <div className="grid grid-cols-3 gap-3 py-3.5">
              <dt className="text-xs text-[var(--color-sumi-muted)]">
                {isJa ? "作品番号" : "Artwork Code"}
              </dt>
              <dd className="col-span-2 font-mono text-xs text-[var(--color-sumi)]">
                {artwork.artwork_code}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-3 py-3.5">
              <dt className="text-xs text-[var(--color-sumi-muted)]">
                {isJa ? "素材・技法" : "Materials"}
              </dt>
              <dd className="col-span-2 text-[var(--color-sumi)]">
                {materials}
              </dd>
            </div>

            <div className="grid grid-cols-3 gap-3 py-3.5">
              <dt className="text-xs text-[var(--color-sumi-muted)]">
                {isJa ? "サイズ" : "Dimensions"}
              </dt>
              <dd className="col-span-2 text-[var(--color-sumi)]">
                <span>{artwork.dimensions_cm}</span>
                {artwork.dimensions_inch && (
                  <span className="mt-0.5 block text-xs text-[var(--color-sumi-muted)]">
                    {artwork.dimensions_inch}
                  </span>
                )}
              </dd>
            </div>

            {artwork.weight_g !== null && (
              <div className="grid grid-cols-3 gap-3 py-3.5">
                <dt className="text-xs text-[var(--color-sumi-muted)]">
                  {isJa ? "重量" : "Weight"}
                </dt>
                <dd className="col-span-2 text-[var(--color-sumi)]">
                  {artwork.weight_g.toLocaleString("en-US")} g
                </dd>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 py-3.5">
              <dt className="text-xs text-[var(--color-sumi-muted)]">
                {isJa ? "梱包・配送" : "Shipping"}
              </dt>
              <dd className="col-span-2 whitespace-pre-line text-xs leading-relaxed text-[var(--color-sumi-muted)]">
                {shippingNote}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* 購入相談フォームセクション */}
      <section
        id="inquiry-section"
        className="mt-20 scroll-mt-24 border-t border-[var(--color-border)] pt-14"
      >
        <div className="mx-auto max-w-2xl">
          <p className="text-xs tracking-[0.2em] text-[var(--color-hanko)] uppercase">
            CONSULTATION
          </p>
          <h2
            className={`mt-2 text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl ${
              isJa ? "font-ja-serif" : "font-en-serif sm:text-4xl"
            }`}
          >
            {isSold
              ? isJa
                ? "類似作品・制作のご相談"
                : "Inquire About Similar Works"
              : isJa
                ? "この作品について購入相談する"
                : "Inquire About This Work"}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-sumi-muted)]">
            {isJa
              ? "国際輸送のお見積り、詳細な状態確認、オンライン内覧のご希望など、お気軽にお問い合わせください。"
              : "Request international shipping estimates, detailed condition photos, or a private online viewing."}
          </p>

          <div className="mt-8">
            <InquiryForm
              locale={locale}
              artworkId={artwork.id}
              artworkCode={artwork.artwork_code}
              artworkTitle={title}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
