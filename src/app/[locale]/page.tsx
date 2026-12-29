import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtworkCard } from "@/components/ArtworkCard";
import { isValidLocale, SITE_CONFIG } from "@/lib/constants";
import { getFeaturedArtworks, getSiteRuntimeSettings } from "@/lib/data";

export const revalidate = 60;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  const isJa = locale === "ja";
  const [featuredArtworks, settings] = await Promise.all([
    getFeaturedArtworks(),
    getSiteRuntimeSettings(),
  ]);

  const pillars = isJa
    ? [
        {
          index: "01",
          title: "工房と手仕事の記録",
          body: "完成品だけでなく、土地の風土・素材・作家の手元を静かな映像と文章で記録し、作品の背景ごとお伝えします。",
        },
        {
          index: "02",
          title: "デジタル落款（承認履歴）",
          body: "作家本人の承認日と作品情報をSHA-256でハッシュ化し、OpenTimestampsで改ざん不能な記録として公開します。",
        },
        {
          index: "03",
          title: "一対一の購入相談",
          body: "一点ものの高額工芸だからこそ、配送・関税・状態確認まで担当者・売主と直接ご相談のうえでお迎えいただけます。",
        },
      ]
    : [
        {
          index: "01",
          title: "Studio Provenance & Craft",
          body: "Each piece is presented with quiet documentation of its region, materials, and studio process—preserving the story behind the object.",
        },
        {
          index: "02",
          title: "Digital Seal Record",
          body: "Artisan approval dates and artwork metadata are hashed via SHA-256 and timestamped through OpenTimestamps for tamper-evident verification.",
        },
        {
          index: "03",
          title: "Direct Consultation",
          body: "Because every work is singular, acquisition proceeds through personal consultation covering condition, crating, shipping, and customs.",
        },
      ];

  return (
    <div>
      {/* ヒーローセクション */}
      <section className="border-b border-[var(--color-border)] bg-[var(--color-washi)]">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28 lg:py-36">
          <p className="text-xs tracking-[0.24em] text-[var(--color-hanko)] uppercase">
            {isJa
              ? "CURATED JAPANESE TRADITIONAL CRAFTS"
              : "CURATED JAPANESE TRADITIONAL CRAFTS"}
          </p>

          <h1
            className={`mt-6 max-w-3xl text-3xl font-normal text-[var(--color-sumi)] sm:text-5xl ${
              isJa
                ? "font-ja-serif leading-[1.55]"
                : "font-en-serif leading-[1.2] sm:text-6xl"
            }`}
          >
            {isJa
              ? "日本の手仕事を、物語と静かな証明とともに。"
              : "Japanese Craftsmanship, Preserved in Quiet Provenance."}
          </h1>

          <p className="mt-8 max-w-2xl text-sm leading-[2] text-[var(--color-sumi-muted)] sm:text-base">
            {isJa
              ? `${SITE_CONFIG.brandName} は、日本各地の作家による一点ものの伝統工芸を、工房の記録とデジタル落款を添えてご紹介するキュレーションギャラリーです。`
              : `${SITE_CONFIG.brandName} presents singular works by Japanese artisans, accompanied by studio documentation, tamper-evident Digital Seals, and personal acquisition guidance.`}
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href={`/${locale}/artworks`}
              className="inline-flex items-center gap-2.5 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-7 py-3.5 text-xs tracking-[0.16em] text-[var(--color-washi)] uppercase transition-shoji hover:bg-[var(--color-hanko-hover)]"
            >
              <span>{isJa ? "作品一覧を見る" : "Explore Collection"}</span>
              <ArrowRight size={15} />
            </Link>

            <Link
              href={`/${locale}/about`}
              className="inline-flex items-center gap-2 border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-7 py-3.5 text-xs tracking-[0.16em] text-[var(--color-sumi)] uppercase transition-shoji hover:border-[var(--color-sumi)]"
            >
              {isJa ? "ご購入の流れ・デジタル落款" : "Acquisition & Digital Seal"}
            </Link>
          </div>
        </div>
      </section>

      {/* 厳選作品セクション（最大6点） */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
              {isJa ? "SELECTED WORKS" : "SELECTED WORKS"}
            </p>
            <h2
              className={`mt-2 text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl ${
                isJa ? "font-ja-serif" : "font-en-serif text-3xl sm:text-4xl"
              }`}
            >
              {isJa ? "厳選作品" : "Featured Collection"}
            </h2>
          </div>

          <Link
            href={`/${locale}/artworks`}
            className="inline-flex items-center gap-2 text-xs tracking-[0.14em] text-[var(--color-sumi)] uppercase transition-shoji hover:text-[var(--color-hanko)]"
          >
            <span>{isJa ? "すべての作品を見る" : "View All Works"}</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {featuredArtworks.length > 0 ? (
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {featuredArtworks.map((artwork) => (
              <ArtworkCard
                key={artwork.id}
                artwork={artwork}
                locale={locale}
                usdJpyRate={settings.usdJpyRate}
              />
            ))}
          </div>
        ) : (
          <div className="mt-10 border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-16 text-center">
            <p
              className={`text-lg text-[var(--color-sumi)] ${
                isJa ? "font-ja-serif" : "font-en-serif text-xl"
              }`}
            >
              {isJa
                ? "現在、展示作品を準備しております。"
                : "New curated works are currently being prepared for exhibition."}
            </p>
            <p className="mt-3 text-xs text-[var(--color-sumi-muted)]">
              {isJa
                ? "先行案内や作品のご相談はお問い合わせフォームより承ります。"
                : "For private previews or acquisition inquiries, please contact our gallery."}
            </p>
          </div>
        )}
      </section>

      {/* 3つの約束 */}
      <section className="border-y border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
            {isJa ? "PHILOSOPHY" : "PHILOSOPHY"}
          </p>
          <h2
            className={`mt-2 text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl ${
              isJa ? "font-ja-serif" : "font-en-serif text-3xl sm:text-4xl"
            }`}
          >
            {isJa
              ? `${SITE_CONFIG.brandName} のかたち`
              : `How ${SITE_CONFIG.brandName} Works`}
          </h2>

          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {pillars.map((pillar) => (
              <div
                key={pillar.index}
                className="border-t border-[var(--color-border)] pt-6"
              >
                <p className="font-mono text-xs tracking-[0.16em] text-[var(--color-hanko)]">
                  {pillar.index}
                </p>
                <h3
                  className={`mt-3 text-lg font-normal text-[var(--color-sumi)] ${
                    isJa ? "font-ja-serif" : "font-en-serif text-2xl"
                  }`}
                >
                  {pillar.title}
                </h3>
                <p className="mt-3 text-sm leading-[1.9] text-[var(--color-sumi-muted)]">
                  {pillar.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 個別相談CTA */}
      <section className="mx-auto max-w-4xl px-5 pt-20 text-center sm:px-8 sm:pt-24">
        <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
          {isJa ? "PRIVATE CONSULTATION" : "PRIVATE CONSULTATION"}
        </p>
        <h2
          className={`mt-3 text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl ${
            isJa ? "font-ja-serif" : "font-en-serif text-4xl"
          }`}
        >
          {isJa
            ? "作品のお迎え・海外配送についてお気軽にご相談ください"
            : "Begin a Private Consultation"}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-[1.9] text-[var(--color-sumi-muted)]">
          {isJa
            ? `一点ものの状態確認・オンライン内覧・国際輸送のお見積りなど、担当者より${SITE_CONFIG.responseLeadTimeJa}にご案内いたします。`
            : `For condition reports, private online viewings, or international shipping estimates, our team responds ${SITE_CONFIG.responseLeadTimeEn}.`}
        </p>
        <div className="mt-8">
          <Link
            href={`/${locale}/inquire`}
            className="inline-flex items-center gap-2.5 border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-8 py-3.5 text-xs tracking-[0.16em] text-[var(--color-washi)] uppercase transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)]"
          >
            <span>{isJa ? "購入相談・お問い合わせへ" : "Contact Gallery"}</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
