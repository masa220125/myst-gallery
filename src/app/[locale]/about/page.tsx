import { ArrowRight, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DIGITAL_SEAL_DISCLAIMER,
  isValidLocale,
  SITE_CONFIG,
} from "@/lib/constants";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isJa = locale === "ja";
  return {
    title: isJa ? "ご案内・ご購入の流れ" : "About & Acquisition",
    description: isJa
      ? `${SITE_CONFIG.brandName} の理念、購入相談から国際配送までの流れ、およびデジタル落款（SHA-256・OpenTimestamps）の仕組みをご案内します。`
      : `Learn about ${SITE_CONFIG.brandName}, our personal acquisition process, international shipping, and our tamper-evident Digital Seal provenance records.`,
    alternates: {
      canonical: `${SITE_CONFIG.siteUrl}/${locale}/about`,
      languages: {
        en: `${SITE_CONFIG.siteUrl}/en/about`,
        ja: `${SITE_CONFIG.siteUrl}/ja/about`,
        "x-default": `${SITE_CONFIG.siteUrl}/en/about`,
      },
    },
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const isJa = locale === "ja";

  const steps = isJa
    ? [
        {
          step: "01",
          title: "作品を選ぶ・お問い合わせ",
          body: "各作品ページより、工房の記録・サイズ・素材をご覧のうえ、購入相談フォームまたはWhatsAppからご連絡ください。この時点では売買契約は成立しません。",
        },
        {
          step: "02",
          title: "個別のご案内・お見積り",
          body: `担当者より${SITE_CONFIG.responseLeadTimeJa}にご返信いたします。詳細な状態写真のご共有、オンライン内覧、配送先に応じた梱包・保険・国際送料のお見積りをご案内します。`,
        },
        {
          step: "03",
          title: "ご成約・お支払い",
          body: "条件にご納得いただけましたら、ご請求書またはご案内する決済方法にてお手続きいただきます。ご入金確認後、作品を正式にご成約（Sold）として確保いたします。",
        },
        {
          step: "04",
          title: "専用梱包・お届け・デジタル落款",
          body: "美術品仕様の梱包と輸送保険を付帯してお届けします。作品に紐づくデジタル落款URLはいつでも閲覧・A4印刷していただけます。",
        },
      ]
    : [
        {
          step: "01",
          title: "Explore & Inquire",
          body: "Review each work's studio documentation, dimensions, and materials, then submit a consultation request via the form or WhatsApp. Submitting an inquiry is non-binding.",
        },
        {
          step: "02",
          title: "Personal Consultation & Estimate",
          body: `Our team responds ${SITE_CONFIG.responseLeadTimeEn} with detailed condition photos, optional private video viewing, and a tailored quote covering bespoke crating, transit insurance, and international shipping.`,
        },
        {
          step: "03",
          title: "Confirmation & Settlement",
          body: "Once all details are agreed upon, we issue formal settlement instructions. Upon receipt of payment, the singular work is reserved and marked as Sold.",
        },
        {
          step: "04",
          title: "Insured Delivery & Digital Seal",
          body: "Your work is packed to fine-art standards and shipped with full tracking. Its permanent Digital Seal page remains accessible anytime for verification or A4 printing.",
        },
      ];

  const shippingPoints = isJa
    ? [
        {
          label: "梱包と保険",
          text: "作品の素材・重量に応じ、桐箱・緩衝材・専用木箱などの美術品仕様で梱包し、輸送保険を付帯して発送いたします。",
        },
        {
          label: "関税・輸入消費税",
          text: "日本国外へお届けする場合、お届け先国の関税・VAT・輸入消費税等は原則としてお客さまのご負担となります。事前におおよその目安をご案内可能です。",
        },
        {
          label: "返品・キャンセル",
          text: "一点ものの伝統工芸品という性質上、お客さま都合による返品はお受けしておりません。万一の輸送破損時は保険適用にて誠実に対応いたします。",
        },
      ]
    : [
        {
          label: "Crating & Insurance",
          text: "Each work is packed according to its fragility and weight—using paulownia boxes, archival cushioning, or custom crating—and shipped with transit insurance.",
        },
        {
          label: "Customs & Import Duties",
          text: "For destinations outside Japan, local customs duties, VAT, and import taxes are generally the responsibility of the recipient. We gladly assist with documentation and estimates.",
        },
        {
          label: "Returns & Transit Care",
          text: "Due to the singular nature of handcrafted works, all sales are final once shipped. In the rare event of transit damage, we handle insurance claims directly with you.",
        },
      ];

  return (
    <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8 sm:py-20">
      {/* ヘッダー */}
      <header className="border-b border-[var(--color-border)] pb-10">
        <p className="text-xs tracking-[0.22em] text-[var(--color-hanko)] uppercase">
          ABOUT &amp; ACQUISITION
        </p>
        <h1
          className={`mt-3 text-3xl font-normal text-[var(--color-sumi)] sm:text-4xl ${
            isJa ? "font-ja-serif" : "font-en-serif sm:text-5xl"
          }`}
        >
          {isJa
            ? "ご案内・ご購入の流れ"
            : `About ${SITE_CONFIG.brandName} & Acquisition`}
        </h1>
        <p className="mt-5 text-sm leading-[2] text-[var(--color-sumi-muted)] sm:text-base">
          {isJa
            ? `${SITE_CONFIG.brandName} は、日本の伝統工芸が持つ時間と手仕事の重みをそのまま届けるためのキュレーションギャラリーです。大量流通ではなく、一点ずつの背景・作家の承認記録・丁寧な個別相談を通じて、作品とコレクターをつなぎます。`
            : `${SITE_CONFIG.brandName} is a curated gallery dedicated to singular Japanese traditional crafts. Rather than mass retail, we connect collectors with artisans through studio storytelling, tamper-evident provenance records, and personal consultation.`}
        </p>
      </header>

      {/* ご購入の流れ（4ステップ） */}
      <section className="mt-14">
        <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
          ACQUISITION FLOW
        </p>
        <h2
          className={`mt-2 text-2xl font-normal text-[var(--color-sumi)] ${
            isJa ? "font-ja-serif" : "font-en-serif text-3xl"
          }`}
        >
          {isJa ? "作品をお迎えいただくまで" : "How Acquisition Works"}
        </h2>

        <ol className="mt-8 grid gap-6 sm:grid-cols-2">
          {steps.map((item) => (
            <li
              key={item.step}
              className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
            >
              <p className="font-mono text-xs tracking-[0.16em] text-[var(--color-hanko)]">
                STEP {item.step}
              </p>
              <h3
                className={`mt-2.5 text-lg font-normal text-[var(--color-sumi)] ${
                  isJa ? "font-ja-serif" : "font-en-serif text-2xl"
                }`}
              >
                {item.title}
              </h3>
              <p className="mt-3 text-sm leading-[1.9] text-[var(--color-sumi-muted)]">
                {item.body}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* デジタル落款の説明 */}
      <section className="mt-16 border-t border-[var(--color-border)] pt-14">
        <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
          DIGITAL SEAL
        </p>
        <h2
          className={`mt-2 text-2xl font-normal text-[var(--color-sumi)] ${
            isJa ? "font-ja-serif" : "font-en-serif text-3xl"
          }`}
        >
          {isJa
            ? "デジタル落款（承認履歴・改ざん防止記録）について"
            : "About the Digital Seal"}
        </h2>

        <div className="mt-5 space-y-4 text-sm leading-[1.95] text-[var(--color-sumi-muted)]">
          <p>
            {isJa
              ? "MYST GALLERY では、作家の承認日・作品番号・記録概要から算出した SHA-256 ハッシュ値を、オープンなタイムスタンプ規格「OpenTimestamps」を通じて Bitcoin ブロックチェーンへ記録しています。"
              : "For eligible works, MYST GALLERY computes a SHA-256 cryptographic digest of the artwork code, artisan approval date, and record summary, then anchors it to the Bitcoin blockchain via the open OpenTimestamps protocol."}
          </p>
          <p>
            {isJa
              ? "閲覧や検証にあたって仮想通貨ウォレットや専用アプリは一切不要です。どなたでも公開URLから確認・A4証明書として印刷でき、.ots 証明ファイルをダウンロードして第三者ツールで独立検証することも可能です。また、買主の個人情報は一切記録されません。"
              : "No cryptocurrency wallet or special account is required. Anyone can view the public record, print an A4 certificate, or download the .ots proof file for independent third-party verification. No buyer personal data is ever included."}
          </p>
        </div>

        {/* 常時表示免責 */}
        <aside className="mt-6 border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              size={16}
              className="mt-0.5 shrink-0 text-[var(--color-hanko)]"
            />
            <div>
              <p className="text-xs font-medium tracking-[0.08em] text-[var(--color-sumi)]">
                {isJa ? "デジタル落款の法的位置づけ" : "Scope of the Digital Seal"}
              </p>
              <p className="mt-1.5 text-xs leading-[1.85] text-[var(--color-sumi-muted)]">
                {DIGITAL_SEAL_DISCLAIMER[locale]}
              </p>
            </div>
          </div>
        </aside>
      </section>

      {/* 国際配送・関税 */}
      <section className="mt-16 border-t border-[var(--color-border)] pt-14">
        <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
          SHIPPING &amp; CUSTOMS
        </p>
        <h2
          className={`mt-2 text-2xl font-normal text-[var(--color-sumi)] ${
            isJa ? "font-ja-serif" : "font-en-serif text-3xl"
          }`}
        >
          {isJa
            ? "梱包・国際配送・関税について"
            : "Packaging, International Shipping & Customs"}
        </h2>

        <dl className="mt-6 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
          {shippingPoints.map((item) => (
            <div key={item.label} className="grid gap-2 py-5 sm:grid-cols-3">
              <dt className="text-xs font-medium tracking-[0.08em] text-[var(--color-sumi)]">
                {item.label}
              </dt>
              <dd className="text-sm leading-[1.9] text-[var(--color-sumi-muted)] sm:col-span-2">
                {item.text}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 下部CTA */}
      <div className="mt-16 flex flex-wrap items-center gap-4 border-t border-[var(--color-border)] pt-10">
        <Link
          href={`/${locale}/artworks`}
          className="inline-flex items-center gap-2 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-7 py-3.5 text-xs tracking-[0.14em] text-[var(--color-washi)] uppercase transition-shoji hover:bg-[var(--color-hanko-hover)]"
        >
          <span>{isJa ? "作品一覧を見る" : "Explore Collection"}</span>
          <ArrowRight size={14} />
        </Link>

        <Link
          href={`/${locale}/inquire`}
          className="inline-flex items-center gap-2 border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-7 py-3.5 text-xs tracking-[0.14em] text-[var(--color-sumi)] uppercase transition-shoji hover:border-[var(--color-sumi)]"
        >
          <span>{isJa ? "購入相談・お問い合わせ" : "Contact Gallery"}</span>
        </Link>
      </div>
    </div>
  );
}
