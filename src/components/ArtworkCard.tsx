import Link from "next/link";
import {
  CATEGORY_LABELS,
  formatArtworkPrice,
  STATUS_LABELS,
} from "@/lib/constants";
import type { ArtworkWithRelations, Locale } from "@/types/database";

interface ArtworkCardProps {
  artwork: ArtworkWithRelations;
  locale: Locale;
  usdJpyRate: number;
}

export function ArtworkCard({
  artwork,
  locale,
  usdJpyRate,
}: ArtworkCardProps) {
  const isJa = locale === "ja";
  const title = isJa ? artwork.title_ja : artwork.title_en;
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

  const primaryMedia =
    artwork.artwork_media.find((m) => m.media_type === "image") ??
    artwork.artwork_media.find((m) => m.media_type === "room_image") ??
    artwork.artwork_media[0] ??
    null;

  const imageUrl =
    primaryMedia?.media_type === "video"
      ? primaryMedia.poster_url
      : primaryMedia?.url ?? null;

  const imageAlt = primaryMedia
    ? isJa
      ? primaryMedia.alt_ja || title
      : primaryMedia.alt_en || title
    : title;

  const price = formatArtworkPrice(
    artwork.price_jpy,
    usdJpyRate,
    artwork.price_usd_override
  );

  const statusLabel = STATUS_LABELS[artwork.status][locale];
  const categoryLabel = CATEGORY_LABELS[artwork.category][locale];

  return (
    <article className="group border border-[var(--color-border)] bg-[var(--color-surface)] transition-shoji hover:border-[var(--color-border-strong)]">
      <Link href={`/${locale}/artworks/${artwork.artwork_code}`} className="block">
        {/* 画像枠：比率を固定してCLS（読み込みズレ）を防止 */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--color-skeleton)]">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={imageAlt}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-shoji group-hover:opacity-95"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs tracking-[0.14em] text-[var(--color-sumi-muted)]">
              {artwork.artwork_code}
            </div>
          )}

          {/* 商談中・ご成約済みのみ静かにステータス表示 */}
          {artwork.status !== "available" && (
            <span
              className={`absolute top-3 left-3 border px-2.5 py-1 text-[11px] tracking-[0.1em] ${
                artwork.status === "sold"
                  ? "border-[var(--color-sumi)] bg-[var(--color-sumi)]/90 text-[var(--color-washi)]"
                  : "border-[var(--color-border-strong)] bg-[var(--color-washi)]/95 text-[var(--color-sumi)]"
              }`}
            >
              {statusLabel}
            </span>
          )}
        </div>

        {/* 作品情報 */}
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.12em] text-[var(--color-sumi-muted)]">
            <span>{categoryLabel}</span>
            <span className="font-mono">{artwork.artwork_code}</span>
          </div>

          <h3
            className={`mt-2.5 text-lg font-normal text-[var(--color-sumi)] transition-shoji group-hover:text-[var(--color-hanko)] ${
              isJa ? "font-ja-serif" : "font-en-serif text-xl"
            }`}
          >
            {title}
          </h3>

          {artistName && (
            <p className="mt-1.5 text-xs text-[var(--color-sumi-muted)]">
              {artistName}
              {artistRegion ? ` — ${artistRegion}` : ""}
            </p>
          )}

          <div className="mt-4 border-t border-[var(--color-border)] pt-3.5">
            {artwork.status === "sold" ? (
              <p className="text-xs tracking-[0.08em] text-[var(--color-sumi-muted)]">
                {statusLabel}
              </p>
            ) : (
              <p className="text-sm font-normal tracking-[0.03em] text-[var(--color-sumi)]">
                {price.combined}
              </p>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
