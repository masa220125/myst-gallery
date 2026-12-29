import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteChrome } from "@/components/SiteChrome";
import { isValidLocale, SITE_CONFIG } from "@/lib/constants";
import { getSiteRuntimeSettings } from "@/lib/data";
import type { Locale } from "@/types/database";

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "ja" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    return {};
  }

  const isJa = locale === "ja";

  return {
    title: {
      default: isJa
        ? `${SITE_CONFIG.brandName}｜日本の伝統工芸キュレーションギャラリー`
        : `${SITE_CONFIG.brandName} | Curated Japanese Traditional Crafts`,
      template: `%s | ${SITE_CONFIG.brandName}`,
    },
    description: isJa
      ? "日本の伝統工芸作品を、作家の背景・工房の記録・デジタル落款とともに世界へお届けするキュレーションギャラリー。"
      : "Curated Japanese traditional crafts presented with studio stories, artisan approval records, and direct consultation.",
    alternates: {
      canonical: `${SITE_CONFIG.siteUrl}/${locale}`,
      languages: {
        en: `${SITE_CONFIG.siteUrl}/en`,
        ja: `${SITE_CONFIG.siteUrl}/ja`,
        "x-default": `${SITE_CONFIG.siteUrl}/en`,
      },
    },
    openGraph: {
      locale: isJa ? "ja_JP" : "en_US",
      alternateLocale: isJa ? ["en_US"] : ["ja_JP"],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const typedLocale: Locale = locale;
  const settings = await getSiteRuntimeSettings();

  if (settings.maintenanceMode) {
    const isJa = typedLocale === "ja";
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--color-washi)] px-6 py-16 text-center text-[var(--color-sumi)]">
        <p className="font-en-serif text-lg tracking-[0.22em] text-[var(--color-sumi-muted)]">
          {SITE_CONFIG.brandName}
        </p>
        <h1
          className={`mt-6 text-2xl font-normal sm:text-3xl ${
            isJa ? "font-ja-serif" : "font-en-serif"
          }`}
        >
          {isJa
            ? "ただいま展示入れ替え・メンテナンス中です"
            : "Currently Under Maintenance"}
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--color-sumi-muted)]">
          {isJa
            ? "ご不便をおかけいたします。公開再開まで今しばらくお待ちください。お急ぎのご相談は下記メールまでご連絡ください。"
            : "We are preparing our gallery updates and will return shortly. For urgent inquiries, please reach us at the email address below."}
        </p>
        <p className="mt-6 text-sm text-[var(--color-hanko)]">
          {SITE_CONFIG.contactEmail}
        </p>
      </div>
    );
  }

  return <SiteChrome locale={typedLocale}>{children}</SiteChrome>;
}
