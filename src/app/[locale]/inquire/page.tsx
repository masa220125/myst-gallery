import { Mail, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InquiryForm } from "@/components/InquiryForm";
import {
  buildWhatsAppUrl,
  isValidLocale,
  SITE_CONFIG,
} from "@/lib/constants";
import { getPublicArtworkByCode } from "@/lib/data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isJa = locale === "ja";
  return {
    title: isJa ? "購入相談・お問い合わせ" : "Inquire",
    description: isJa
      ? `${SITE_CONFIG.brandName} への作品購入相談、国際輸送のお見積り、オンライン内覧のご予約などのお問い合わせ窓口です。`
      : `Contact ${SITE_CONFIG.brandName} for private acquisition consultations, international shipping estimates, or online viewings.`,
    alternates: {
      canonical: `${SITE_CONFIG.siteUrl}/${locale}/inquire`,
      languages: {
        en: `${SITE_CONFIG.siteUrl}/en/inquire`,
        ja: `${SITE_CONFIG.siteUrl}/ja/inquire`,
        "x-default": `${SITE_CONFIG.siteUrl}/en/inquire`,
      },
    },
  };
}

export default async function InquirePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ artwork?: string | string[] }>;
}) {
  const [{ locale }, resolvedSearch] = await Promise.all([
    params,
    searchParams,
  ]);

  if (!isValidLocale(locale)) {
    notFound();
  }

  const isJa = locale === "ja";
  const rawCode = Array.isArray(resolvedSearch.artwork)
    ? resolvedSearch.artwork[0]
    : resolvedSearch.artwork;

  const targetArtwork = rawCode
    ? await getPublicArtworkByCode(rawCode.trim())
    : null;

  const targetTitle = targetArtwork
    ? isJa
      ? targetArtwork.title_ja
      : targetArtwork.title_en
    : null;

  const whatsappUrl = buildWhatsAppUrl({
    locale,
    artworkTitle: targetTitle ?? (isJa ? "一般お問い合わせ" : "General Inquiry"),
    artworkCode: targetArtwork?.artwork_code ?? "GENERAL",
    artworkUrl: targetArtwork
      ? `${SITE_CONFIG.siteUrl}/${locale}/artworks/${targetArtwork.artwork_code}`
      : `${SITE_CONFIG.siteUrl}/${locale}/inquire`,
  });

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
      <header className="border-b border-[var(--color-border)] pb-8">
        <p className="text-xs tracking-[0.22em] text-[var(--color-hanko)] uppercase">
          PRIVATE CONSULTATION
        </p>
        <h1
          className={`mt-3 text-3xl font-normal text-[var(--color-sumi)] sm:text-4xl ${
            isJa ? "font-ja-serif" : "font-en-serif sm:text-5xl"
          }`}
        >
          {isJa ? "購入相談・お問い合わせ" : "Private Consultation & Inquiries"}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-[1.9] text-[var(--color-sumi-muted)]">
          {isJa
            ? `作品のお迎え、国際輸送・関税のご相談、オンライン内覧、または取材・提携のご連絡まで承ります。担当者より${SITE_CONFIG.responseLeadTimeJa}にご返信いたします。`
            : `Reach out for acquisition inquiries, international shipping quotes, private online viewings, or press and curatorial requests. Our team responds ${SITE_CONFIG.responseLeadTimeEn}.`}
        </p>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        {/* 左：相談フォーム本体 */}
        <div className="lg:col-span-7">
          <InquiryForm
            locale={locale}
            artworkId={targetArtwork?.id ?? null}
            artworkCode={targetArtwork?.artwork_code ?? null}
            artworkTitle={targetTitle}
          />
        </div>

        {/* 右：補助連絡先・ご返信目安 */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <p className="text-xs tracking-[0.16em] text-[var(--color-sumi-muted)] uppercase">
              {isJa ? "ご返信の目安" : "Response Time"}
            </p>
            <p className="mt-2.5 text-sm leading-[1.85] text-[var(--color-sumi)]">
              {isJa
                ? `通常 ${SITE_CONFIG.responseLeadTimeJa}（日本時間・土日祝を除く）にご案内いたします。`
                : `We respond ${SITE_CONFIG.responseLeadTimeEn} (Japan Standard Time, excluding weekends and Japanese holidays).`}
            </p>
          </div>

          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <p className="text-xs tracking-[0.16em] text-[var(--color-sumi-muted)] uppercase">
              {isJa ? "直接のご連絡窓口" : "Direct Channels"}
            </p>

            <div className="mt-4 space-y-3">
              <a
                href={`mailto:${SITE_CONFIG.contactEmail}`}
                className="flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-washi)] px-4 py-3 text-xs text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]"
              >
                <Mail size={15} className="shrink-0 text-[var(--color-hanko)]" />
                <span className="break-all font-mono">
                  {SITE_CONFIG.contactEmail}
                </span>
              </a>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-washi)] px-4 py-3 text-xs text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]"
                >
                  <MessageCircle
                    size={15}
                    className="shrink-0 text-[var(--color-hanko)]"
                  />
                  <span>
                    {isJa
                      ? "WhatsAppで直接相談する（補助窓口）"
                      : "Message via WhatsApp"}
                  </span>
                </a>
              )}
            </div>
          </div>

          <div className="border border-[var(--color-border)] bg-[var(--color-washi)] p-6 text-xs leading-[1.85] text-[var(--color-sumi-muted)]">
            <p className="font-medium text-[var(--color-sumi)]">
              {isJa ? "個人情報の取り扱いについて" : "Privacy & Confidentiality"}
            </p>
            <p className="mt-2">
              {isJa
                ? "いただいたご相談内容・ご連絡先は、作品のご案内およびお取引の連絡のみに使用し、厳重に管理いたします。"
                : "Your contact details and inquiry messages are handled confidentially and used solely to respond to your request and coordinate acquisition."}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
