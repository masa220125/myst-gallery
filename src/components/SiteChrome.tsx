"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_COOKIE_NAME,
  SITE_CONFIG,
} from "@/lib/constants";
import type { Locale } from "@/types/database";

interface SiteChromeProps {
  locale: Locale;
  children: React.ReactNode;
}

export function SiteChrome({ locale, children }: SiteChromeProps) {
  const pathname = usePathname() || `/${locale}`;
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isJa = locale === "ja";

  const navItems = [
    {
      href: `/${locale}/artworks`,
      label: isJa ? "作品一覧" : "Collection",
    },
    {
      href: `/${locale}/about`,
      label: isJa ? "ご案内・ご購入の流れ" : "About & Acquisition",
    },
    {
      href: `/${locale}/inquire`,
      label: isJa ? "購入相談・お問い合わせ" : "Inquire",
    },
  ];

  const legalLinks = [
    {
      href: `/${locale}/legal/tokushoho`,
      label: isJa ? "特定商取引法に基づく表記" : "Legal Notice (Tokushoho)",
    },
    {
      href: `/${locale}/legal/privacy`,
      label: isJa ? "プライバシーポリシー" : "Privacy Policy",
    },
    {
      href: `/${locale}/legal/terms`,
      label: isJa ? "利用規約" : "Terms of Service",
    },
  ];

  function handleSwitchLocale(nextLocale: Locale) {
    if (nextLocale === locale) return;

    // 機能必須Cookieとして手動選択言語のみ保存（トラッキング不使用）
    document.cookie = `${LOCALE_COOKIE_NAME}=${nextLocale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax`;

    // 匿名KPI（switch_language）を非同期送信
    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: "switch_language",
        artwork_id: null,
        locale: nextLocale,
      }),
      keepalive: true,
    }).catch(() => {});

    // 現在のパスを維持して先頭の /en または /ja だけを差し替え
    const stripped = pathname.replace(/^\/(en|ja)(?=\/|$)/, "");
    const targetPath = `/${nextLocale}${stripped || ""}`;
    setMobileMenuOpen(false);
    router.push(targetPath);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-washi)] text-[var(--color-sumi)]">
      {/* ヘッダー（デジタル落款A4印刷時は非表示） */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-washi)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:h-20 sm:px-8">
          <Link
            href={`/${locale}`}
            className="font-en-serif text-lg font-medium tracking-[0.22em] text-[var(--color-sumi)] transition-shoji hover:text-[var(--color-hanko)] sm:text-xl"
          >
            {SITE_CONFIG.brandName}
          </Link>

          {/* PCナビゲーション */}
          <nav
            aria-label={isJa ? "メインナビゲーション" : "Main navigation"}
            className="hidden items-center gap-8 md:flex"
          >
            {navItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm tracking-[0.06em] transition-shoji ${
                    active
                      ? "text-[var(--color-hanko)]"
                      : "text-[var(--color-sumi-muted)] hover:text-[var(--color-sumi)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            {/* 言語切替（EN / JP） */}
            <div
              className="flex items-center gap-2 border-l border-[var(--color-border)] pl-6 text-xs tracking-[0.14em]"
              role="group"
              aria-label={isJa ? "言語切替" : "Language selector"}
            >
              <button
                type="button"
                onClick={() => handleSwitchLocale("en")}
                aria-pressed={locale === "en"}
                className={`cursor-pointer px-1 py-0.5 transition-shoji ${
                  locale === "en"
                    ? "border-b border-[var(--color-hanko)] font-medium text-[var(--color-sumi)]"
                    : "text-[var(--color-sumi-muted)] hover:text-[var(--color-sumi)]"
                }`}
              >
                EN
              </button>
              <span className="text-[var(--color-border-strong)]">/</span>
              <button
                type="button"
                onClick={() => handleSwitchLocale("ja")}
                aria-pressed={locale === "ja"}
                className={`cursor-pointer px-1 py-0.5 transition-shoji ${
                  locale === "ja"
                    ? "border-b border-[var(--color-hanko)] font-medium text-[var(--color-sumi)]"
                    : "text-[var(--color-sumi-muted)] hover:text-[var(--color-sumi)]"
                }`}
              >
                JP
              </button>
            </div>
          </nav>

          {/* モバイル右端：言語切替＋メニューボタン */}
          <div className="flex items-center gap-4 md:hidden">
            <div className="flex items-center gap-1.5 text-xs tracking-[0.12em]">
              <button
                type="button"
                onClick={() => handleSwitchLocale("en")}
                aria-pressed={locale === "en"}
                className={`cursor-pointer px-1 py-0.5 ${
                  locale === "en"
                    ? "border-b border-[var(--color-hanko)] font-medium text-[var(--color-sumi)]"
                    : "text-[var(--color-sumi-muted)]"
                }`}
              >
                EN
              </button>
              <span className="text-[var(--color-border-strong)]">/</span>
              <button
                type="button"
                onClick={() => handleSwitchLocale("ja")}
                aria-pressed={locale === "ja"}
                className={`cursor-pointer px-1 py-0.5 ${
                  locale === "ja"
                    ? "border-b border-[var(--color-hanko)] font-medium text-[var(--color-sumi)]"
                    : "text-[var(--color-sumi-muted)]"
                }`}
              >
                JP
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={
                mobileMenuOpen
                  ? isJa
                    ? "メニューを閉じる"
                    : "Close menu"
                  : isJa
                    ? "メニューを開く"
                    : "Open menu"
              }
              className="flex h-10 w-10 items-center justify-center border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi)]"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* モバイルメニュー */}
        {mobileMenuOpen && (
          <nav
            aria-label={isJa ? "モバイルメニュー" : "Mobile navigation"}
            className="border-t border-[var(--color-border)] bg-[var(--color-washi)] px-5 py-6 md:hidden"
          >
            <ul className="flex flex-col gap-4">
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1 text-base tracking-[0.05em] text-[var(--color-sumi)] transition-shoji hover:text-[var(--color-hanko)]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      {/* メインコンテンツ */}
      <main className="flex-1">{children}</main>

      {/* フッター（デジタル落款A4印刷時は非表示） */}
      <footer className="no-print mt-24 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <p className="font-en-serif text-lg tracking-[0.2em] text-[var(--color-sumi)]">
                {SITE_CONFIG.brandName}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-[var(--color-sumi-muted)]">
                {isJa
                  ? "日本の伝統工芸作品を、作家の背景と工房の記録、デジタル落款とともに世界へお届けするキュレーションギャラリー。"
                  : "A curated gallery presenting Japanese traditional crafts with studio documentation, provenance records, and personal consultation."}
              </p>
              <p className="mt-4 text-xs text-[var(--color-sumi-muted)]">
                {isJa ? SITE_CONFIG.companyNameJa : SITE_CONFIG.companyNameEn}
                <br />
                {SITE_CONFIG.contactEmail}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium tracking-[0.14em] text-[var(--color-sumi)] uppercase">
                {isJa ? "ご案内" : "Navigation"}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--color-sumi-muted)]">
                {navItems.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="transition-shoji hover:text-[var(--color-sumi)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-medium tracking-[0.14em] text-[var(--color-sumi)] uppercase">
                {isJa ? "法務・ポリシー" : "Legal & Policies"}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[var(--color-sumi-muted)]">
                {legalLinks.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="transition-shoji hover:text-[var(--color-sumi)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-sumi-muted)] sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()}{" "}
              {isJa ? SITE_CONFIG.companyNameJa : SITE_CONFIG.companyNameEn}.
              All rights reserved.
            </p>
            <p>
              {isJa
                ? "※当サイトは広告トラッキングCookieを使用していません。"
                : "No advertising or tracking cookies are used on this site."}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
