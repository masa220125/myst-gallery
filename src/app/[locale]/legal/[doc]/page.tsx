import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DIGITAL_SEAL_DISCLAIMER,
  isValidLocale,
  SITE_CONFIG,
} from "@/lib/constants";
import type { Locale } from "@/types/database";

const VALID_DOCS = ["tokushoho", "privacy", "terms"] as const;
type LegalDoc = (typeof VALID_DOCS)[number];

function isValidDoc(value: string): value is LegalDoc {
  return (VALID_DOCS as readonly string[]).includes(value);
}

export function generateStaticParams() {
  const locales: Locale[] = ["en", "ja"];
  return locales.flatMap((locale) =>
    VALID_DOCS.map((doc) => ({ locale, doc }))
  );
}

const DOC_META: Record<
  LegalDoc,
  {
    jaTitle: string;
    enTitle: string;
    jaDesc: string;
    enDesc: string;
  }
> = {
  tokushoho: {
    jaTitle: "特定商取引法に基づく表記",
    enTitle: "Specified Commercial Transactions Act Notice",
    jaDesc: `${SITE_CONFIG.brandName} の特定商取引法に基づく表記。販売事業者、問い合わせ窓口、配送・返品条件をご案内します。`,
    enDesc: `Legal disclosure under Japan's Specified Commercial Transactions Act for ${SITE_CONFIG.brandName}.`,
  },
  privacy: {
    jaTitle: "プライバシーポリシー",
    enTitle: "Privacy Policy",
    jaDesc: `${SITE_CONFIG.brandName} における個人情報の取り扱い、Cookie不使用方針、およびお問い合わせ情報の管理について定めます。`,
    enDesc: `Privacy Policy of ${SITE_CONFIG.brandName}, detailing personal data handling, our cookie-free analytics policy, and data retention.`,
  },
  terms: {
    jaTitle: "利用規約",
    enTitle: "Terms of Service",
    jaDesc: `${SITE_CONFIG.brandName} のウェブサイト利用条件、購入相談の位置づけ、およびデジタル落款に関する免責事項を定めます。`,
    enDesc: `Terms of Service for ${SITE_CONFIG.brandName}, covering website use, non-binding consultations, and Digital Seal disclaimers.`,
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; doc: string }>;
}): Promise<Metadata> {
  const { locale, doc } = await params;
  if (!isValidLocale(locale) || !isValidDoc(doc)) return {};

  const meta = DOC_META[doc];
  const isJa = locale === "ja";
  const pagePath = `/legal/${doc}`;

  return {
    title: isJa ? meta.jaTitle : meta.enTitle,
    description: isJa ? meta.jaDesc : meta.enDesc,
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

export default async function LegalDocPage({
  params,
}: {
  params: Promise<{ locale: string; doc: string }>;
}) {
  const { locale, doc } = await params;
  if (!isValidLocale(locale) || !isValidDoc(doc)) {
    notFound();
  }

  const isJa = locale === "ja";
  const meta = DOC_META[doc];

  const navItems: { key: LegalDoc; label: string }[] = [
    {
      key: "tokushoho",
      label: isJa ? "特定商取引法に基づく表記" : "Legal Notice (Tokushoho)",
    },
    {
      key: "privacy",
      label: isJa ? "プライバシーポリシー" : "Privacy Policy",
    },
    {
      key: "terms",
      label: isJa ? "利用規約" : "Terms of Service",
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-5 py-14 sm:px-8 sm:py-20">
      {/* タブナビゲーション */}
      <nav
        aria-label={isJa ? "法務文書切替" : "Legal documents"}
        className="mb-10 flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-6"
      >
        {navItems.map((item) => {
          const active = item.key === doc;
          return (
            <Link
              key={item.key}
              href={`/${locale}/legal/${item.key}`}
              aria-current={active ? "page" : undefined}
              className={`border px-3.5 py-2 text-xs tracking-[0.06em] transition-shoji ${
                active
                  ? "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-sumi)]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* ヘッダー */}
      <header className="border-b border-[var(--color-border)] pb-8">
        <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
          LEGAL &amp; POLICIES
        </p>
        <h1
          className={`mt-2.5 text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl ${
            isJa ? "font-ja-serif" : "font-en-serif sm:text-4xl"
          }`}
        >
          {isJa ? meta.jaTitle : meta.enTitle}
        </h1>
        <p className="mt-3 text-xs text-[var(--color-sumi-muted)]">
          {isJa
            ? `最終改定日：${SITE_CONFIG.privacyPolicyVersion}`
            : `Last updated: ${SITE_CONFIG.privacyPolicyVersion}`}
        </p>
      </header>

      {/* 本文 */}
      <div className="mt-10 space-y-10 text-sm leading-[1.95] text-[var(--color-sumi)]">
        {doc === "tokushoho" && <TokushohoContent locale={locale} />}
        {doc === "privacy" && <PrivacyContent locale={locale} />}
        {doc === "terms" && <TermsContent locale={locale} />}
      </div>
    </div>
  );
}

function TokushohoContent({ locale }: { locale: Locale }) {
  const isJa = locale === "ja";

  const rows = isJa
    ? [
        {
          label: "販売事業者・運営",
          value: `${SITE_CONFIG.companyNameJa}（ギャラリー名：${SITE_CONFIG.brandName}）`,
        },
        {
          label: "運営統括責任者・所在地・電話番号",
          value: `ご請求があった場合、遅滞なくメールにて開示いたします（お問い合わせ窓口：${SITE_CONFIG.contactEmail}）。`,
        },
        {
          label: "メールアドレス",
          value: SITE_CONFIG.contactEmail,
        },
        {
          label: "販売価格",
          value:
            "各作品ページに表示する日本円（JPY）を基準価格とします。併記の米ドル（USD）表記は参考換算額です。",
        },
        {
          label: "商品代金以外の必要料金",
          value:
            "梱包費・国内外配送料・輸送保険料・銀行振込手数料、および海外配送時の関税・VAT・輸入消費税等は原則としてお客さま負担となります（個別見積り時に事前提示いたします）。",
        },
        {
          label: "お申し込み・ご成約方法",
          value:
            "当サイトの購入相談フォーム送信時点では売買契約は成立しません。個別のお見積りおよび条件合意後、ご案内する決済方法によるご入金確認をもってご成約となります。",
        },
        {
          label: "お支払い時期・方法",
          value:
            "個別のご案内メール・ご請求書に記載の期日までに、指定の方法（銀行振込・オンライン決済等）にてお支払いください。",
        },
        {
          label: "引き渡し時期",
          value:
            "ご入金確認後、専用梱包および輸出手続きの完了次第発送いたします（通常5〜14営業日程度。特注木箱や輸出書類が必要な場合は個別にご案内します）。",
        },
        {
          label: "返品・キャンセル",
          value:
            "一点ものの伝統工芸作品という性質上、発送後のお客さま都合による返品・交換はお受けしておりません。万一輸送中の破損が生じた場合は、到着後7日以内に写真とともにご連絡ください。付帯する輸送保険にて誠実に対応いたします。",
        },
      ]
    : [
        {
          label: "Operator",
          value: `${SITE_CONFIG.companyNameEn} (Operating as ${SITE_CONFIG.brandName})`,
        },
        {
          label: "Representative, Address & Phone",
          value: `Disclosed without delay upon request via email (${SITE_CONFIG.contactEmail}).`,
        },
        {
          label: "Contact Email",
          value: SITE_CONFIG.contactEmail,
        },
        {
          label: "Pricing",
          value:
            "Prices listed in Japanese Yen (JPY) on each artwork page serve as the base reference price. Displayed USD figures are indicative estimates.",
        },
        {
          label: "Additional Fees",
          value:
            "Custom crating, domestic/international shipping, transit insurance, bank transfer fees, and destination customs duties/VAT/import taxes are generally borne by the buyer and presented in advance during consultation.",
        },
        {
          label: "Contract Formation",
          value:
            "Submitting an inquiry form does not constitute a binding purchase. A contract is formed only after mutual written agreement on the final quote and receipt of payment.",
        },
        {
          label: "Payment Timing & Methods",
          value:
            "Payment is due by the date specified on the formal invoice via the designated settlement method (wire transfer or agreed online payment).",
        },
        {
          label: "Delivery Timing",
          value:
            "Works are dispatched following payment confirmation and fine-art crating (typically 5–14 business days; custom crating or export documentation timelines are advised individually).",
        },
        {
          label: "Returns & Cancellations",
          value:
            "Due to the singular nature of handcrafted artworks, returns or exchanges for buyer convenience are not accepted once shipped. In the event of transit damage, please notify us with photographs within 7 days of receipt so we can coordinate a transit insurance claim.",
        },
      ];

  return (
    <dl className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
      {rows.map((row) => (
        <div key={row.label} className="grid gap-2 py-5 sm:grid-cols-3">
          <dt className="text-xs font-medium tracking-[0.06em] text-[var(--color-sumi)]">
            {row.label}
          </dt>
          <dd className="text-sm text-[var(--color-sumi-muted)] sm:col-span-2">
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function PrivacyContent({ locale }: { locale: Locale }) {
  const isJa = locale === "ja";

  const sections = isJa
    ? [
        {
          title: "1. 取得する情報",
          body: "当ギャラリーは、購入相談・お問い合わせフォームを通じて、お名前、メールアドレス、お住まいの国・地域、ご希望の連絡手段、およびご相談内容を取得します。",
        },
        {
          title: "2. 利用目的",
          body: "取得した個人情報は、(1) ご相談への返信・作品案内・お見積りの作成、(2) ご成約後の梱包・配送・保険手続きおよびアフターサポート、(3) 不正送信・スパム対策の目的にのみ利用します。",
        },
        {
          title: "3. Cookieおよびアクセス解析について",
          body: "当サイトでは広告配信や行動追跡を目的としたサードパーティCookieを使用していません。手動で選択された表示言語（英語／日本語）を保持するための機能必須Cookieのみを使用します。閲覧数やボタンクリック等の改善計測は、個人を特定しない匿名カウントのみを記録します。",
        },
        {
          title: "4. デジタル落款への個人情報非掲載",
          body: "公開されるデジタル落款ページおよびブロックチェーン上のタイムスタンプ記録（SHA-256ハッシュ値）には、買主さまの氏名・住所・メールアドレス等の個人情報は一切含まれません。",
        },
        {
          title: "5. 第三者提供・委託",
          body: "法令に基づく場合を除き、ご本人の同意なく個人情報を第三者へ提供しません。ただし、メール配信（Resend）、データベース管理（Supabase）、不正送信防止（Cloudflare Turnstile）、および配送手続きに必要な範囲で信頼できる委託先を利用します。",
        },
        {
          title: "6. 開示・訂正・削除のご請求",
          body: `ご本人からの個人情報の開示・訂正・削除のご希望は、${SITE_CONFIG.contactEmail} までご連絡ください。ご本人確認のうえ速やかに対応いたします。`,
        },
      ]
    : [
        {
          title: "1. Information We Collect",
          body: "When you submit a consultation or inquiry form, we collect your name, email address, country/region, preferred contact method, and inquiry message.",
        },
        {
          title: "2. How We Use Your Information",
          body: "We use your personal information solely to: (1) respond to your inquiries and prepare artwork/shipping quotes, (2) arrange crating, insured delivery, and post-acquisition support, and (3) prevent spam and automated abuse.",
        },
        {
          title: "3. Cookies & Privacy-First Analytics",
          body: "We do not use advertising or cross-site tracking cookies. Only a strictly necessary functional cookie is used to remember your manually selected language (EN/JA). Gallery engagement metrics are recorded strictly as anonymous counts without personal identifiers.",
        },
        {
          title: "4. No Personal Data in Digital Seals",
          body: "Public Digital Seal pages and their SHA-256 / OpenTimestamps blockchain records never include any buyer personal information such as names, addresses, or email addresses.",
        },
        {
          title: "5. Service Providers & Third Parties",
          body: "We do not sell or disclose your personal data to third parties except as required by law. We rely on trusted infrastructure providers strictly as necessary to operate this service (Supabase for database storage, Resend for transactional email, Cloudflare Turnstile for bot protection, and fine-art logistics partners for delivery).",
        },
        {
          title: "6. Your Rights & Contact",
          body: `To request access to, correction of, or deletion of your personal data, please contact us at ${SITE_CONFIG.contactEmail}. We will verify your request and respond promptly.`,
        },
      ];

  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.title}>
          <h2
            className={`text-base font-medium text-[var(--color-sumi)] ${
              isJa ? "font-ja-serif" : "font-en-serif text-xl"
            }`}
          >
            {section.title}
          </h2>
          <p className="mt-2.5 text-sm text-[var(--color-sumi-muted)]">
            {section.body}
          </p>
        </section>
      ))}
    </div>
  );
}

function TermsContent({ locale }: { locale: Locale }) {
  const isJa = locale === "ja";

  const sections = isJa
    ? [
        {
          title: "1. 適用範囲",
          body: `本規約は、${SITE_CONFIG.companyNameJa}（以下「当社」）が運営する ${SITE_CONFIG.brandName} のウェブサイトおよび関連する購入相談サービスの利用条件を定めるものです。`,
        },
        {
          title: "2. 購入相談の位置づけと一点ものの在庫",
          body: "当サイトに掲載される作品は原則として一点ものです。購入相談フォームの送信時点では売買契約は成立せず、同時期に複数のご相談があった場合は、商談進行およびご入金確認の順序等によりご案内いたします。",
        },
        {
          title: "3. 価格・参考為替レート",
          body: "日本円（JPY）を基準価格とします。併記される米ドル（USD）価格は目安であり、実際のお支払い額は成約時のレート・決済手数料・配送料等を含めた最終見積書によって確定します。",
        },
        {
          title: "4. デジタル落款に関する免責",
          body: DIGITAL_SEAL_DISCLAIMER.ja,
        },
        {
          title: "5. 知的財産権",
          body: "当サイトに掲載された作品写真、工房動画、文章、デザインその他のコンテンツに関する著作権・知的財産権は、当社または各作家に帰属します。無断転載・商用利用を禁じます。",
        },
        {
          title: "6. 準拠法・管轄",
          body: "本規約は日本法を準拠法とし、本サービスに関して生じた紛争については、東京地方裁判所を第一審の専属的合意管轄裁判所とします。",
        },
      ]
    : [
        {
          title: "1. Scope",
          body: `These Terms govern your access to and use of the ${SITE_CONFIG.brandName} website and consultation services operated by ${SITE_CONFIG.companyNameEn}.`,
        },
        {
          title: "2. Non-Binding Consultations & Singular Works",
          body: "Works presented on this site are generally one-of-a-kind. Submitting an inquiry does not reserve a work or create a binding purchase contract. Availability is confirmed individually during consultation and finalized upon settlement.",
        },
        {
          title: "3. Pricing & Exchange Rates",
          body: "Japanese Yen (JPY) is the base reference currency. Displayed USD amounts are indicative only; final totals including shipping, crating, and applicable fees are confirmed in writing prior to settlement.",
        },
        {
          title: "4. Digital Seal Disclaimer",
          body: DIGITAL_SEAL_DISCLAIMER.en,
        },
        {
          title: "5. Intellectual Property",
          body: "All photography, studio films, texts, and visual designs on this website are the intellectual property of MYST GALLERY or the respective artisans and may not be reproduced or used commercially without prior written permission.",
        },
        {
          title: "6. Governing Law & Jurisdiction",
          body: "These Terms are governed by the laws of Japan. Any disputes arising from these Terms or our services shall be subject to the exclusive jurisdiction of the Tokyo District Court in the first instance.",
        },
      ];

  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.title}>
          <h2
            className={`text-base font-medium text-[var(--color-sumi)] ${
              isJa ? "font-ja-serif" : "font-en-serif text-xl"
            }`}
          >
            {section.title}
          </h2>
          <p className="mt-2.5 text-sm text-[var(--color-sumi-muted)]">
            {section.body}
          </p>
        </section>
      ))}
    </div>
  );
}
