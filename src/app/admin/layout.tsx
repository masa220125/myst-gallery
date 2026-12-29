import { ExternalLink, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAdminAuthState } from "@/lib/admin-auth";
import { SITE_CONFIG } from "@/lib/constants";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: `管理画面 | ${SITE_CONFIG.brandName}`,
    template: `%s | 管理画面 - ${SITE_CONFIG.brandName}`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAdminAuthState();

  const navItems = [
    { href: "/admin", label: "ダッシュボード" },
    { href: "/admin/artworks", label: "作品・作家・落款" },
    { href: "/admin/inquiries", label: "購入相談" },
    { href: "/admin/settings", label: "サイト設定" },
  ];

  return (
    <div className="min-h-dvh bg-[var(--color-washi)] text-[var(--color-sumi)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-6">
            <Link
              href={auth.authorized ? "/admin" : "/admin/login"}
              className="flex items-center gap-2.5"
            >
              <span className="font-en-serif text-base font-medium tracking-[0.2em] text-[var(--color-sumi)]">
                {SITE_CONFIG.brandName}
              </span>
              <span className="border border-[var(--color-border-strong)] bg-[var(--color-washi)] px-2 py-0.5 text-[10px] tracking-[0.14em] text-[var(--color-sumi-muted)] uppercase">
                ADMIN
              </span>
            </Link>

            {auth.authorized && (
              <nav
                aria-label="管理画面ナビゲーション"
                className="hidden items-center gap-5 md:flex"
              >
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="text-xs tracking-[0.06em] text-[var(--color-sumi-muted)] transition-shoji hover:text-[var(--color-hanko)]"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {auth.authorized && (
              <>
                {auth.mfaVerified ? (
                  <span className="inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-washi)] px-2.5 py-1 text-[11px] text-[var(--color-sumi)]">
                    <ShieldCheck size={13} className="text-[var(--color-hanko)]" />
                    <span>MFA保護中</span>
                  </span>
                ) : (
                  <Link
                    href="/admin/login?step=enroll"
                    className="inline-flex items-center gap-1 border border-[var(--color-hanko)]/50 bg-[var(--color-hanko)]/5 px-2.5 py-1 text-[11px] text-[var(--color-hanko)] transition-shoji hover:bg-[var(--color-hanko)]/10"
                  >
                    <ShieldAlert size={13} />
                    <span>MFA（二段階認証）を設定</span>
                  </Link>
                )}

                {auth.email && (
                  <span className="hidden font-mono text-[11px] text-[var(--color-sumi-muted)] sm:inline">
                    {auth.email}
                  </span>
                )}
              </>
            )}

            <Link
              href="/ja"
              target="_blank"
              className="inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-washi)] px-2.5 py-1 text-[11px] text-[var(--color-sumi-muted)] transition-shoji hover:border-[var(--color-sumi)] hover:text-[var(--color-sumi)]"
            >
              <span>公開サイト</span>
              <ExternalLink size={12} />
            </Link>

            {auth.authorized && (
              <Link
                href="/admin/login?logout=1"
                className="inline-flex items-center gap-1 border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-[11px] text-[var(--color-sumi-muted)] transition-shoji hover:border-[var(--color-hanko)] hover:text-[var(--color-hanko)]"
              >
                <LogOut size={12} />
                <span>ログアウト</span>
              </Link>
            )}
          </div>
        </div>

        {/* モバイル用サブナビ */}
        {auth.authorized && (
          <nav
            aria-label="管理画面モバイルメニュー"
            className="flex gap-4 overflow-x-auto border-t border-[var(--color-border)] bg-[var(--color-washi)] px-5 py-2.5 text-xs md:hidden"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="shrink-0 text-[var(--color-sumi-muted)] hover:text-[var(--color-hanko)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        {children}
      </main>
    </div>
  );
}
