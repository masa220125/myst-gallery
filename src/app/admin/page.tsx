import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Inbox,
  Layers,
  Settings,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-auth";
import { getSiteRuntimeSettings } from "@/lib/data";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { AnalyticsEventName } from "@/types/database";

export const dynamic = "force-dynamic";

interface RecentInquiryRow {
  id: string;
  inquiry_number?: string | null;
  customer_name?: string | null;
  country_region?: string | null;
  status?: string | null;
  created_at?: string | null;
  artworks?:
    | { artwork_code?: string; title_ja?: string }
    | { artwork_code?: string; title_ja?: string }[]
    | null;
}

const EVENT_LABELS: Record<AnalyticsEventName, string> = {
  view_artwork: "作品詳細ページの閲覧",
  play_craft_video: "工房動画の再生",
  click_digital_seal: "デジタル落款の閲覧クリック",
  start_inquiry_form: "相談フォームの入力開始",
  submit_inquiry_form: "購入相談フォームの送信完了",
  click_whatsapp_cta: "WhatsApp補助窓口のクリック",
  switch_language: "表示言語の切替（EN / JP）",
};

function formatDateJa(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function getInquiryStatusBadge(status: string | null | undefined) {
  switch (status) {
    case "guided":
      return {
        label: "一次案内済",
        className:
          "border-[var(--color-border-strong)] bg-[var(--color-washi)] text-[var(--color-sumi)]",
      };
    case "in_negotiation":
      return {
        label: "商談中",
        className:
          "border-[var(--color-sumi)] bg-[var(--color-washi)] text-[var(--color-sumi)]",
      };
    case "closed_won":
      return {
        label: "成約完了",
        className:
          "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]",
      };
    case "closed_lost":
      return {
        label: "終了・見送り",
        className:
          "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)]",
      };
    default:
      return {
        label: "新着・未対応",
        className:
          "border-[var(--color-hanko)]/50 bg-[var(--color-hanko)]/10 text-[var(--color-hanko)]",
      };
  }
}

export default async function AdminDashboardPage() {
  const auth = await requireAdminPage();
  const supabase = createServiceRoleClient();

  const thirtyDaysAgoIso = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const [
    { data: artworks },
    { count: newInquiriesCount },
    { data: recentInquiriesRaw },
    { data: seals },
    { data: recentEvents },
    settings,
  ] = await Promise.all([
    supabase.from("artworks").select("status"),
    supabase
      .from("inquiries")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("inquiries")
      .select("*, artworks(artwork_code, title_ja)")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("digital_seals").select("chain_status"),
    supabase
      .from("analytics_events")
      .select("event_name")
      .gte("created_at", thirtyDaysAgoIso)
      .limit(5000),
    getSiteRuntimeSettings(),
  ]);

  const artworkCounts = {
    draft: 0,
    available: 0,
    on_hold: 0,
    sold: 0,
    archived: 0,
  };
  for (const row of artworks ?? []) {
    const s = (row as { status?: string }).status;
    if (s && s in artworkCounts) {
      artworkCounts[s as keyof typeof artworkCounts] += 1;
    }
  }

  let pendingSealsCount = 0;
  let confirmedSealsCount = 0;
  for (const row of seals ?? []) {
    const st = (row as { chain_status?: string }).chain_status;
    if (st === "confirmed") confirmedSealsCount += 1;
    else pendingSealsCount += 1;
  }

  const eventCounts: Record<string, number> = {};
  for (const ev of recentEvents ?? []) {
    const name = (ev as { event_name?: string }).event_name;
    if (name) {
      eventCounts[name] = (eventCounts[name] ?? 0) + 1;
    }
  }

  const recentInquiries = (recentInquiriesRaw ??
    []) as unknown as RecentInquiryRow[];
  const unreadCount = newInquiriesCount ?? 0;
  const publicWorksCount =
    artworkCounts.available + artworkCounts.on_hold + artworkCounts.sold;

  return (
    <div className="space-y-8">
      {/* ページ見出し */}
      <div className="border-b border-[var(--color-border)] pb-6">
        <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
          OVERVIEW
        </p>
        <h1 className="mt-1.5 font-ja-serif text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl">
          ギャラリー運営ダッシュボード
        </h1>
      </div>

      {/* 注意バナー：メンテナンス中 / MFA未設定 */}
      {settings.maintenanceMode && (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--color-hanko)] bg-[var(--color-hanko)]/5 p-4 text-xs text-[var(--color-sumi)]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              size={16}
              className="shrink-0 text-[var(--color-hanko)]"
            />
            <span>
              現在<strong>メンテナンスモードが有効</strong>
              です（公開ページはメンテナンス案内表示になっています）。
            </span>
          </div>
          <Link
            href="/admin/settings"
            className="underline underline-offset-4 hover:text-[var(--color-hanko)]"
          >
            サイト設定で解除する
          </Link>
        </div>
      )}

      {!auth.mfaVerified && (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 text-xs text-[var(--color-sumi)]">
          <div className="flex items-center gap-2.5">
            <ShieldAlert
              size={16}
              className="shrink-0 text-[var(--color-hanko)]"
            />
            <span>
              管理画面の保護を強化するため、二段階認証（MFA）の有効化をおすすめします。
            </span>
          </div>
          <Link
            href="/admin/login?step=enroll"
            className="border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-3.5 py-1.5 text-[11px] tracking-[0.08em] text-[var(--color-washi)] transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)]"
          >
            今すぐMFAを設定
          </Link>
        </div>
      )}

      {/* 主要サマリー4カード */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/inquiries"
          className="group border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-shoji hover:border-[var(--color-border-strong)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--color-sumi-muted)]">
            <span>新着・未対応の購入相談</span>
            <Inbox
              size={15}
              className={
                unreadCount > 0
                  ? "text-[var(--color-hanko)]"
                  : "text-[var(--color-sumi-muted)]"
              }
            />
          </div>
          <p
            className={`mt-3 font-mono text-3xl font-normal ${
              unreadCount > 0
                ? "text-[var(--color-hanko)]"
                : "text-[var(--color-sumi)]"
            }`}
          >
            {unreadCount}
            <span className="ml-1 font-ui text-xs text-[var(--color-sumi-muted)]">
              件
            </span>
          </p>
          <p className="mt-3 inline-flex items-center gap-1 text-[11px] text-[var(--color-sumi-muted)] group-hover:text-[var(--color-sumi)]">
            <span>相談一覧を開く</span>
            <ArrowRight size={12} />
          </p>
        </Link>

        <Link
          href="/admin/artworks"
          className="group border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-shoji hover:border-[var(--color-border-strong)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--color-sumi-muted)]">
            <span>公開ページ掲載作品</span>
            <Layers size={15} />
          </div>
          <p className="mt-3 font-mono text-3xl font-normal text-[var(--color-sumi)]">
            {publicWorksCount}
            <span className="ml-1 font-ui text-xs text-[var(--color-sumi-muted)]">
              点
            </span>
          </p>
          <p className="mt-3 text-[11px] text-[var(--color-sumi-muted)]">
            販売中 {artworkCounts.available} / 商談中 {artworkCounts.on_hold} /
            成約済 {artworkCounts.sold} / 下書き {artworkCounts.draft}
          </p>
        </Link>

        <Link
          href="/admin/artworks"
          className="group border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-shoji hover:border-[var(--color-border-strong)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--color-sumi-muted)]">
            <span>デジタル落款（OTS）</span>
            {pendingSealsCount > 0 ? (
              <Clock size={15} className="text-[var(--color-sumi-muted)]" />
            ) : (
              <CheckCircle2 size={15} className="text-[var(--color-hanko)]" />
            )}
          </div>
          <p className="mt-3 font-mono text-3xl font-normal text-[var(--color-sumi)]">
            {confirmedSealsCount}
            <span className="ml-1 font-ui text-xs text-[var(--color-sumi-muted)]">
              確定
            </span>
          </p>
          <p className="mt-3 text-[11px] text-[var(--color-sumi-muted)]">
            ブロックチェーン確定待ち：{pendingSealsCount} 件
          </p>
        </Link>

        <Link
          href="/admin/settings"
          className="group border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-shoji hover:border-[var(--color-border-strong)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--color-sumi-muted)]">
            <span>参考為替レート（USD換算）</span>
            <Settings size={15} />
          </div>
          <p className="mt-3 font-mono text-2xl font-normal text-[var(--color-sumi)]">
            ¥{settings.usdJpyRate}
            <span className="ml-1 font-ui text-xs text-[var(--color-sumi-muted)]">
              / USD
            </span>
          </p>
          <p className="mt-3 text-[11px] text-[var(--color-sumi-muted)]">
            レート基準日：{settings.rateUpdatedAt}
          </p>
        </Link>
      </section>

      {/* 下段2カラム：左＝最新の購入相談、右＝直近30日の匿名KPI */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* 最新の購入相談（最大5件） */}
        <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
            <h2 className="font-ja-serif text-base font-normal text-[var(--color-sumi)]">
              最近の購入相談・お問い合わせ
            </h2>
            <Link
              href="/admin/inquiries"
              className="inline-flex items-center gap-1 text-xs text-[var(--color-sumi-muted)] hover:text-[var(--color-hanko)]"
            >
              <span>すべて見る</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {recentInquiries.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--color-sumi-muted)]">
              まだ購入相談の履歴はありません。
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {recentInquiries.map((inq) => {
                const badge = getInquiryStatusBadge(inq.status);
                const relArtwork = Array.isArray(inq.artworks)
                  ? inq.artworks[0]
                  : inq.artworks;

                return (
                  <li
                    key={inq.id}
                    className="flex flex-col justify-between gap-2 py-3.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`border px-2 py-0.5 text-[10px] ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--color-sumi-muted)]">
                          {inq.inquiry_number || inq.id.slice(0, 8)}
                        </span>
                        <span className="font-medium text-[var(--color-sumi)]">
                          {inq.customer_name || "（氏名なし）"}
                        </span>
                        {inq.country_region && (
                          <span className="text-[var(--color-sumi-muted)]">
                            （{inq.country_region}）
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--color-sumi-muted)]">
                        {relArtwork?.artwork_code
                          ? `対象作品：${relArtwork.title_ja || ""} (${relArtwork.artwork_code})`
                          : "一般お問い合わせ"}
                      </p>
                    </div>

                    <span className="shrink-0 font-mono text-[11px] text-[var(--color-sumi-muted)]">
                      {formatDateJa(inq.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 直近30日の匿名KPI */}
        <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
            <h2 className="font-ja-serif text-base font-normal text-[var(--color-sumi)]">
              直近30日間の匿名行動KPI
            </h2>
            <BarChart3 size={16} className="text-[var(--color-sumi-muted)]" />
          </div>

          <dl className="mt-2 divide-y divide-[var(--color-border)] text-xs">
            {(Object.entries(EVENT_LABELS) as [AnalyticsEventName, string][]).map(
              ([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between py-3"
                >
                  <dt className="text-[var(--color-sumi-muted)]">{label}</dt>
                  <dd className="font-mono text-sm text-[var(--color-sumi)]">
                    {(eventCounts[key] ?? 0).toLocaleString("en-US")}
                  </dd>
                </div>
              )
            )}
          </dl>

          <p className="mt-4 text-[11px] leading-relaxed text-[var(--color-sumi-muted)]">
            ※Cookieや個人識別子を使わない匿名イベント集計です。
          </p>
        </section>
      </div>
    </div>
  );
}
