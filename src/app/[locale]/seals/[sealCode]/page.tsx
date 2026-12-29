import { ArrowLeft, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SealProofActions } from "@/components/SealProofActions";
import {
  DIGITAL_SEAL_DISCLAIMER,
  isValidLocale,
  SITE_CONFIG,
} from "@/lib/constants";
import { getPublicDigitalSealByCode } from "@/lib/data";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; sealCode: string }>;
}): Promise<Metadata> {
  const { locale, sealCode } = await params;
  if (!isValidLocale(locale)) return {};

  const data = await getPublicDigitalSealByCode(sealCode);
  if (!data) return {};

  const isJa = locale === "ja";
  const artworkTitle = isJa ? data.artwork.title_ja : data.artwork.title_en;
  const pagePath = `/seals/${data.seal.seal_code}`;

  return {
    title: isJa
      ? `デジタル落款 ${data.seal.seal_code}｜${artworkTitle}`
      : `Digital Seal ${data.seal.seal_code} | ${artworkTitle}`,
    description: isJa
      ? `${artworkTitle}（${data.artwork.artwork_code}）の作家承認履歴およびSHA-256・OpenTimestamps改ざん防止記録。`
      : `Artisan approval record and tamper-evident SHA-256 / OpenTimestamps certificate for ${artworkTitle} (${data.artwork.artwork_code}).`,
    alternates: {
      canonical: `${SITE_CONFIG.siteUrl}/${locale}${pagePath}`,
      languages: {
        en: `${SITE_CONFIG.siteUrl}/en${pagePath}`,
        ja: `${SITE_CONFIG.siteUrl}/ja${pagePath}`,
        "x-default": `${SITE_CONFIG.siteUrl}/en${pagePath}`,
      },
    },
  };
}

export default async function DigitalSealPage({
  params,
}: {
  params: Promise<{ locale: string; sealCode: string }>;
}) {
  const { locale, sealCode } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const data = await getPublicDigitalSealByCode(sealCode);
  if (!data) {
    notFound();
  }

  const { seal, artwork } = data;
  const isJa = locale === "ja";

  const artworkTitle = isJa ? artwork.title_ja : artwork.title_en;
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
  const summaryText = isJa ? seal.summary_ja : seal.summary_en;

  const primaryMedia =
    artwork.artwork_media.find((m) => m.media_type === "image") ??
    artwork.artwork_media.find((m) => m.media_type === "room_image") ??
    artwork.artwork_media[0] ??
    null;
  const thumbnailUrl =
    primaryMedia?.media_type === "video"
      ? primaryMedia.poster_url
      : primaryMedia?.url ?? null;

  const isConfirmed = seal.chain_status === "confirmed";
  const statusLabel = isConfirmed
    ? isJa
      ? "Bitcoinブロックチェーン記録確定済み（OpenTimestamps）"
      : "Confirmed on Bitcoin Blockchain (OpenTimestamps)"
    : isJa
      ? "ブロックチェーン記録処理中（Pending）"
      : "Pending Blockchain Confirmation (OpenTimestamps)";

  const anchoredDateText = seal.anchored_at
    ? new Date(seal.anchored_at).toISOString().slice(0, 10)
    : null;

  const publicSealUrl = `${SITE_CONFIG.siteUrl}/${locale}/seals/${seal.seal_code}`;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-16">
      {/* 作品詳細へ戻る（印刷時は非表示） */}
      <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-4">
        <Link
          href={`/${locale}/artworks/${artwork.artwork_code}`}
          className="inline-flex items-center gap-2 text-xs tracking-[0.12em] text-[var(--color-sumi-muted)] transition-shoji hover:text-[var(--color-sumi)]"
        >
          <ArrowLeft size={14} />
          <span>
            {isJa ? "作品詳細ページへ戻る" : "Back to Artwork Details"}
          </span>
        </Link>

        <span className="font-mono text-xs text-[var(--color-sumi-muted)]">
          {seal.seal_code}
        </span>
      </div>

      {/* 証明書本体（A4印刷対応カード） */}
      <article className="border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 sm:p-12">
        {/* ヘッダー */}
        <header className="flex flex-col items-start justify-between gap-4 border-b border-[var(--color-border)] pb-8 sm:flex-row sm:items-end">
          <div>
            <p className="font-en-serif text-xs tracking-[0.26em] text-[var(--color-sumi-muted)] uppercase">
              {SITE_CONFIG.brandName} — DIGITAL SEAL
            </p>
            <h1
              className={`mt-2.5 text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl ${
                isJa ? "font-ja-serif" : "font-en-serif sm:text-4xl"
              }`}
            >
              {isJa
                ? "デジタル落款（承認履歴・改ざん防止記録）"
                : "Digital Seal & Provenance Record"}
            </h1>
          </div>

          {/* 落款印風バッジ */}
          <div className="border border-[var(--color-hanko)] px-3.5 py-2 text-right">
            <p className="text-[10px] tracking-[0.18em] text-[var(--color-hanko)] uppercase">
              SEAL CODE
            </p>
            <p className="mt-0.5 font-mono text-sm font-medium tracking-[0.08em] text-[var(--color-hanko)]">
              {seal.seal_code}
            </p>
          </div>
        </header>

        {/* 対象作品サマリー */}
        <section className="mt-8 grid gap-6 border-b border-[var(--color-border)] pb-8 sm:grid-cols-12 sm:items-center">
          {thumbnailUrl && (
            <div className="sm:col-span-4">
              <div className="aspect-[4/3] w-full overflow-hidden border border-[var(--color-border)] bg-[var(--color-skeleton)]">
                <img
                  src={thumbnailUrl}
                  alt={artworkTitle}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          )}

          <div className={thumbnailUrl ? "sm:col-span-8" : "sm:col-span-12"}>
            <p className="font-mono text-xs tracking-[0.12em] text-[var(--color-sumi-muted)]">
              {artwork.artwork_code}
            </p>
            <h2
              className={`mt-1.5 text-xl font-normal text-[var(--color-sumi)] sm:text-2xl ${
                isJa ? "font-ja-serif" : "font-en-serif sm:text-3xl"
              }`}
            >
              {artworkTitle}
            </h2>
            {artistName && (
              <p className="mt-1.5 text-sm text-[var(--color-sumi-muted)]">
                {artistName}
                {artistRegion ? ` — ${artistRegion}` : ""}
              </p>
            )}
            {summaryText && (
              <p className="mt-4 whitespace-pre-line text-sm leading-[1.9] text-[var(--color-sumi)]">
                {summaryText}
              </p>
            )}
          </div>
        </section>

        {/* 承認・タイムスタンプ検証情報 */}
        <section className="mt-8">
          <div className="flex items-center gap-2.5">
            {isConfirmed ? (
              <CheckCircle2
                size={18}
                className="shrink-0 text-[var(--color-hanko)]"
              />
            ) : (
              <Clock
                size={18}
                className="shrink-0 text-[var(--color-sumi-muted)]"
              />
            )}
            <p className="text-sm font-medium text-[var(--color-sumi)]">
              {statusLabel}
            </p>
          </div>

          <dl className="mt-6 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)] text-sm">
            <div className="grid gap-2 py-3.5 sm:grid-cols-3">
              <dt className="text-xs text-[var(--color-sumi-muted)]">
                {isJa ? "作家承認日" : "Artisan Approval Date"}
              </dt>
              <dd className="font-mono text-xs text-[var(--color-sumi)] sm:col-span-2">
                {seal.artist_approved_date}
              </dd>
            </div>

            {anchoredDateText && (
              <div className="grid gap-2 py-3.5 sm:grid-cols-3">
                <dt className="text-xs text-[var(--color-sumi-muted)]">
                  {isJa ? "ブロックチェーン確定日" : "Blockchain Anchored Date"}
                </dt>
                <dd className="font-mono text-xs text-[var(--color-sumi)] sm:col-span-2">
                  {anchoredDateText} (UTC)
                </dd>
              </div>
            )}

            <div className="grid gap-2 py-3.5 sm:grid-cols-3">
              <dt className="text-xs text-[var(--color-sumi-muted)]">
                {isJa ? "SHA-256 ハッシュ値" : "SHA-256 Digest"}
              </dt>
              <dd className="break-all font-mono text-xs leading-relaxed text-[var(--color-sumi)] sm:col-span-2">
                {seal.payload_sha256}
              </dd>
            </div>

            {seal.tx_reference && (
              <div className="grid gap-2 py-3.5 sm:grid-cols-3">
                <dt className="text-xs text-[var(--color-sumi-muted)]">
                  {isJa ? "タイムスタンプ参照" : "Timestamp Reference"}
                </dt>
                <dd className="break-all font-mono text-xs text-[var(--color-sumi)] sm:col-span-2">
                  {seal.tx_reference}
                </dd>
              </div>
            )}

            <div className="grid gap-2 py-3.5 sm:grid-cols-3">
              <dt className="text-xs text-[var(--color-sumi-muted)]">
                {isJa ? "公開確認URL" : "Public Record URL"}
              </dt>
              <dd className="break-all font-mono text-xs text-[var(--color-sumi-muted)] sm:col-span-2">
                {publicSealUrl}
              </dd>
            </div>
          </dl>
        </section>

        {/* 操作ボタン（印刷・コピー・.otsダウンロード・外部検証） */}
        <div className="mt-8">
          <SealProofActions
            locale={locale}
            sealCode={seal.seal_code}
            sha256Hash={seal.payload_sha256}
            otsProofBase64={seal.ots_proof_base64}
            verificationUrl={seal.verification_url}
          />
        </div>

        {/* 仕様書6-2：常時表示免責文面（折りたたみ不可） */}
        <aside className="mt-10 border border-[var(--color-border)] bg-[var(--color-washi)] p-5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              size={16}
              className="mt-0.5 shrink-0 text-[var(--color-sumi-muted)]"
            />
            <div>
              <p className="text-xs font-medium tracking-[0.1em] text-[var(--color-sumi)]">
                {isJa ? "デジタル落款に関する免責事項" : "Important Notice"}
              </p>
              <p className="mt-1.5 text-xs leading-[1.85] text-[var(--color-sumi-muted)]">
                {DIGITAL_SEAL_DISCLAIMER[locale]}
              </p>
            </div>
          </div>
        </aside>

        {/* 発行者フッター */}
        <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-[var(--color-border)] pt-5 text-[11px] text-[var(--color-sumi-muted)] sm:flex-row">
          <span>
            {isJa
              ? `発行：${SITE_CONFIG.brandName}（${SITE_CONFIG.companyNameJa}）`
              : `Issued by ${SITE_CONFIG.brandName} (${SITE_CONFIG.companyNameEn})`}
          </span>
          <span>
            {isJa
              ? "※本記録には買主の個人情報は一切含まれていません。"
              : "No buyer personal data is stored in this record."}
          </span>
        </footer>
      </article>
    </div>
  );
}
