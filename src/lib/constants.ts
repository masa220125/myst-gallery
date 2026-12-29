import type { ArtworkCategory, ArtworkStatus, Locale } from "@/types/database";

export const SUPPORTED_LOCALES: readonly Locale[] = ["en", "ja"] as const;
export const DEFAULT_LOCALE: Locale =
  process.env.NEXT_PUBLIC_DEFAULT_LOCALE === "ja" ? "ja" : "en";

/** 機能必須Cookie（手動言語切替の記憶のみ・トラッキング不使用） */
export const LOCALE_COOKIE_NAME = "myst_locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1年

/**
 * サイト共通定数（商標確認後に名称変更が必要になった場合もここを一括差し替え可能）
 */
export const SITE_CONFIG = {
  brandName: "MYST GALLERY",
  shortName: "MYST",
  identifier: "myst",
  companyNameJa: "MYST株式会社",
  companyNameEn: "MYST Inc.",
  siteUrl: (
    process.env.NEXT_PUBLIC_SITE_URL || "https://myst-gallery.com"
  ).replace(/\/$/, ""),
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL || "info@myst-gallery.com",
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(
    /[^\d]/g,
    ""
  ),
  privacyPolicyVersion: "v1.0",
  responseLeadTimeJa: "通常2営業日以内（日本時間・JST）",
  responseLeadTimeEn: "usually within 2 business days (JST)",
} as const;

export function isValidLocale(value: string): value is Locale {
  return value === "en" || value === "ja";
}

/**
 * 仕様書6-4の価格フォーマット: ¥500,000（Approx. $3,330 USD）
 */
export function formatArtworkPrice(
  priceJpy: number,
  usdJpyRate: number,
  priceUsdOverride?: number | null
): {
  jpyFormatted: string;
  usdApprox: number;
  usdFormatted: string;
  combined: string;
} {
  const safeRate = usdJpyRate > 0 ? usdJpyRate : 150;
  const usdApprox =
    priceUsdOverride && priceUsdOverride > 0
      ? Math.round(priceUsdOverride)
      : Math.round((priceJpy / safeRate) / 10) * 10;

  const jpyFormatted = `¥${priceJpy.toLocaleString("en-US")}`;
  const usdFormatted = `$${usdApprox.toLocaleString("en-US")} USD`;

  return {
    jpyFormatted,
    usdApprox,
    usdFormatted,
    combined: `${jpyFormatted}（Approx. ${usdFormatted}）`,
  };
}

/**
 * WhatsApp補助CTAのURL生成（作品名と作品URLを自動セット）
 */
export function buildWhatsAppUrl(params: {
  locale: Locale;
  artworkTitle?: string;
  artworkCode?: string;
  artworkUrl?: string;
}): string | null {
  if (!SITE_CONFIG.whatsappNumber) {
    return null;
  }

  let message: string;
  if (params.artworkTitle && params.artworkCode && params.artworkUrl) {
    message =
      params.locale === "ja"
        ? `こんにちは。${SITE_CONFIG.brandName}の作品「${params.artworkTitle}」（${params.artworkCode}）について購入相談を希望します。\n${params.artworkUrl}`
        : `Hello, I would like to inquire about "${params.artworkTitle}" (${params.artworkCode}) at ${SITE_CONFIG.brandName}.\n${params.artworkUrl}`;
  } else {
    message =
      params.locale === "ja"
        ? `こんにちは。${SITE_CONFIG.brandName}の作品について相談したいです。`
        : `Hello, I would like to make an inquiry regarding ${SITE_CONFIG.brandName}.`;
  }

  return `https://wa.me/${SITE_CONFIG.whatsappNumber}?text=${encodeURIComponent(
    message
  )}`;
}

export const CATEGORY_LABELS: Record<
  ArtworkCategory,
  { ja: string; en: string }
> = {
  flat_light: {
    ja: "平面・軽量工芸",
    en: "Flat & Lightweight Crafts",
  },
  sculptural_functional: {
    ja: "立体・実用工芸",
    en: "Sculptural & Functional Crafts",
  },
};

export const STATUS_LABELS: Record<ArtworkStatus, { ja: string; en: string }> =
  {
    draft: { ja: "下書き", en: "Draft" },
    available: { ja: "ご案内可能", en: "Available" },
    on_hold: { ja: "商談中", en: "On Hold" },
    sold: { ja: "ご成約済み（アーカイブ）", en: "Sold (Archive)" },
    archived: { ja: "非公開アーカイブ", en: "Archived" },
  };

/** 仕様書6-2：デジタル落款ページ常時表示免責文面（折りたたみ不可） */
export const DIGITAL_SEAL_DISCLAIMER = {
  ja: "本デジタル落款は作家本人の承認履歴およびデータ改ざん防止の記録であり、ブロックチェーン登録のみで法的真贋や日本製を保証するものではありません。",
  en: "This Digital Seal is a tamper-evident record of the artist's approval history and artwork metadata. Blockchain timestamping alone does not constitute a legal guarantee of authenticity or Japanese origin.",
} as const;

export const PRICE_NOTE = {
  ja: (rateUpdatedAt: string) =>
    `送料・関税別／為替により変動（参考レート更新日：${rateUpdatedAt}）／最終金額は売主との商談時に確定`,
  en: (rateUpdatedAt: string) =>
    `Excluding shipping & customs duties / Subject to exchange rate fluctuations (Reference rate updated: ${rateUpdatedAt}) / Final price confirmed directly with the seller during consultation`,
} as const;
