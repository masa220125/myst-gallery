"use client";

import {
  ExternalLink,
  Inbox,
  Mail,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SITE_CONFIG } from "@/lib/constants";
import type { InquiryStatus } from "@/types/database";

interface RelatedArtworkInfo {
  artwork_code?: string;
  title_ja?: string;
  title_en?: string;
}

interface AdminInquiry {
  id: string;
  inquiry_number?: string | null;
  artwork_id?: string | null;
  customer_name: string;
  customer_email: string;
  country_region?: string | null;
  preferred_contact?: string | null;
  message?: string | null;
  locale?: string | null;
  status?: string | null;
  internal_memo?: string | null;
  last_contacted_at?: string | null;
  created_at?: string | null;
  artworks?: RelatedArtworkInfo | RelatedArtworkInfo[] | null;
}

function normalizeStatus(raw: string | null | undefined): InquiryStatus {
  switch (raw) {
    case "guided":
    case "in_negotiation":
    case "closed_won":
    case "closed_lost":
      return raw;
    default:
      return "new";
  }
}

function extractArtwork(
  raw: RelatedArtworkInfo | RelatedArtworkInfo[] | null | undefined
): RelatedArtworkInfo | null {
  if (!raw) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

function formatDateTimeJa(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getContactMethodLabel(method: string | null | undefined): string {
  switch (method) {
    case "email":
      return "メール（Email）";
    case "whatsapp":
      return "WhatsApp";
    case "online_meeting":
      return "オンライン面談（Zoom等）";
    case "other":
      return "その他";
    default:
      return method || "メール";
  }
}

const STATUS_CONFIG: Record<
  InquiryStatus,
  { label: string; className: string }
> = {
  new: {
    label: "新着・未対応",
    className:
      "border-[var(--color-hanko)]/50 bg-[var(--color-hanko)]/10 text-[var(--color-hanko)]",
  },
  guided: {
    label: "一次案内済",
    className:
      "border-[var(--color-border-strong)] bg-[var(--color-washi)] text-[var(--color-sumi)]",
  },
  in_negotiation: {
    label: "商談中",
    className:
      "border-[var(--color-sumi)] bg-[var(--color-washi)] text-[var(--color-sumi)]",
  },
  closed_won: {
    label: "成約完了",
    className:
      "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]",
  },
  closed_lost: {
    label: "終了・見送り",
    className:
      "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)]",
  },
};

export default function AdminInquiriesPage() {
  const router = useRouter();

  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [filterStatus, setFilterStatus] = useState<"all" | InquiryStatus>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // 編集フォーム用ステート
  const [editStatus, setEditStatus] = useState<InquiryStatus>("new");
  const [editMemo, setEditMemo] = useState("");

  const selectInquiry = useCallback((row: AdminInquiry | null) => {
    if (!row) {
      setSelectedId(null);
      setEditStatus("new");
      setEditMemo("");
      return;
    }
    setSelectedId(row.id);
    setEditStatus(normalizeStatus(row.status));
    setEditMemo(row.internal_memo ?? "");
  }, []);

  const loadInquiries = useCallback(
    async (focusId?: string | null) => {
      setErrorMsg(null);
      try {
        const res = await fetch("/api/admin?resource=inquiries", {
          cache: "no-store",
        });

        if (res.status === 401) {
          const data = (await res.json().catch(() => ({}))) as {
            reason?: string;
          };
          const query =
            data.reason === "mfa_required"
              ? "?step=mfa"
              : data.reason === "forbidden_email"
                ? "?error=forbidden"
                : "";
          router.replace(`/admin/login${query}`);
          return;
        }

        const data = (await res.json()) as {
          ok?: boolean;
          inquiries?: AdminInquiry[];
          error?: string;
        };

        if (!res.ok || !data.ok) {
          throw new Error(data.error || "購入相談一覧の取得に失敗しました。");
        }

        const list = data.inquiries ?? [];
        setInquiries(list);

        const targetId = focusId !== undefined ? focusId : selectedId;
        if (targetId) {
          const found =
            list.find((item) => item.id === targetId) ?? list[0] ?? null;
          selectInquiry(found);
        } else if (list.length > 0) {
          selectInquiry(list[0]);
        } else {
          selectInquiry(null);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "読み込み中にエラーが発生しました。"
        );
      } finally {
        setLoading(false);
      }
    },
    [router, selectInquiry, selectedId]
  );

  useEffect(() => {
    void loadInquiries();
    // 初回マウント時のみ読み込み
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(() => {
    const acc = {
      all: inquiries.length,
      new: 0,
      guided: 0,
      in_negotiation: 0,
      closed_won: 0,
      closed_lost: 0,
    };
    for (const item of inquiries) {
      acc[normalizeStatus(item.status)] += 1;
    }
    return acc;
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      const st = normalizeStatus(item.status);
      if (filterStatus !== "all" && st !== filterStatus) return false;
      if (!q) return true;

      const aw = extractArtwork(item.artworks);
      const haystack = [
        item.inquiry_number,
        item.customer_name,
        item.customer_email,
        item.country_region,
        aw?.artwork_code,
        aw?.title_ja,
        aw?.title_en,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [inquiries, filterStatus, searchQuery]);

  const selectedInquiry = useMemo(
    () => inquiries.find((item) => item.id === selectedId) ?? null,
    [inquiries, selectedId]
  );

  async function handleUpdateInquiry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedInquiry) return;

    setNotice(null);
    setErrorMsg(null);
    setBusy(true);

    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_inquiry",
          payload: {
            id: selectedInquiry.id,
            status: editStatus,
            internal_memo: editMemo,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "対応状況の更新に失敗しました。");
      }

      setNotice("対応ステータス・社内メモを保存しました。");
      await loadInquiries(selectedInquiry.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "更新に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  async function handleRedactPii() {
    if (!selectedInquiry) return;
    const refNo =
      selectedInquiry.inquiry_number || selectedInquiry.id.slice(0, 8);

    const confirmed = window.confirm(
      `受付番号「${refNo}」の個人情報（氏名・メールアドレス・相談本文）を匿名マスク（[REDACTED]）しますか？\n※一度実行すると元に戻せません。`
    );
    if (!confirmed) return;

    setNotice(null);
    setErrorMsg(null);
    setBusy(true);

    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "redact_inquiry_pii",
          payload: { id: selectedInquiry.id },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "個人情報マスク処理に失敗しました。");
      }

      setNotice(`受付番号「${refNo}」の個人情報をマスクしました。`);
      await loadInquiries(selectedInquiry.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "マスク処理に失敗しました。"
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-[var(--color-sumi-muted)]">
        購入相談データを読み込んでいます...
      </div>
    );
  }

  const selectedArtwork = extractArtwork(selectedInquiry?.artworks);
  const isRedacted =
    selectedInquiry?.customer_name === "[REDACTED]" ||
    selectedInquiry?.customer_email === "redacted@invalid.local";

  const replySubject = selectedInquiry
    ? `[${SITE_CONFIG.brandName}] Re: ${
        selectedInquiry.locale === "ja"
          ? "お問い合わせありがとうございます"
          : "Your Consultation Request"
      } (${selectedInquiry.inquiry_number || selectedInquiry.id.slice(0, 8)})`
    : "";

  const mailtoHref =
    selectedInquiry && !isRedacted
      ? `mailto:${encodeURIComponent(
          selectedInquiry.customer_email
        )}?subject=${encodeURIComponent(replySubject)}`
      : null;

  return (
    <div className="space-y-8">
      {/* ヘッダー */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
            INQUIRIES &amp; CONSULTATIONS
          </p>
          <h1 className="mt-1.5 font-ja-serif text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl">
            購入相談・お問い合わせ管理
          </h1>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void loadInquiries(selectedId)}
          className="inline-flex cursor-pointer items-center gap-1.5 self-start border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)] sm:self-auto"
        >
          <RefreshCw size={13} />
          <span>最新状態に更新</span>
        </button>
      </div>

      {/* 通知・エラー */}
      {notice && (
        <div className="border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-3 text-xs text-[var(--color-sumi)]">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="border border-[var(--color-hanko)]/50 bg-[var(--color-hanko)]/5 px-4 py-3 text-xs text-[var(--color-hanko)]"
        >
          {errorMsg}
        </div>
      )}

      {/* フィルター＆検索バー */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: `すべて（${counts.all}）` },
              { key: "new", label: `新着（${counts.new}）` },
              { key: "guided", label: `一次案内済（${counts.guided}）` },
              {
                key: "in_negotiation",
                label: `商談中（${counts.in_negotiation}）`,
              },
              { key: "closed_won", label: `成約完了（${counts.closed_won}）` },
              {
                key: "closed_lost",
                label: `終了・見送り（${counts.closed_lost}）`,
              },
            ] as const
          ).map((tab) => {
            const active = filterStatus === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterStatus(tab.key)}
                className={`cursor-pointer border px-3 py-1.5 text-xs tracking-[0.06em] transition-shoji ${
                  active
                    ? "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]"
                    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)] hover:text-[var(--color-sumi)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--color-sumi-muted)]"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="受付番号・氏名・国・作品番号で検索"
            className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pr-3 pl-9 text-xs text-[var(--color-sumi)] focus:border-[var(--color-sumi)]"
          />
        </div>
      </div>

      {/* メイン2カラム */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* 左：相談リスト */}
        <aside className="lg:col-span-5">
          {filteredInquiries.length === 0 ? (
            <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center text-xs text-[var(--color-sumi-muted)]">
              <Inbox
                size={22}
                className="mx-auto mb-2 text-[var(--color-sumi-muted)]"
              />
              該当する購入相談はありません。
            </div>
          ) : (
            <ul className="max-h-[720px] divide-y divide-[var(--color-border)] overflow-y-auto border border-[var(--color-border)] bg-[var(--color-surface)]">
              {filteredInquiries.map((item) => {
                const st = normalizeStatus(item.status);
                const badge = STATUS_CONFIG[st];
                const aw = extractArtwork(item.artworks);
                const isSelected = item.id === selectedId;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setNotice(null);
                        setErrorMsg(null);
                        selectInquiry(item);
                      }}
                      className={`w-full cursor-pointer p-4 text-left transition-shoji ${
                        isSelected
                          ? "bg-[var(--color-washi)]"
                          : "hover:bg-[var(--color-washi)]/60"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`border px-2 py-0.5 text-[10px] ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--color-sumi-muted)]">
                          {formatDateTimeJa(item.created_at)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-medium text-[var(--color-sumi)]">
                          {item.customer_name}
                        </p>
                        <span className="font-mono text-[11px] text-[var(--color-sumi-muted)]">
                          {item.inquiry_number || item.id.slice(0, 8)}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-[var(--color-sumi-muted)]">
                        {item.country_region || "地域未入力"} ・{" "}
                        {item.locale === "ja" ? "日本語フォーム" : "英語フォーム"}
                      </p>

                      <p className="mt-1.5 truncate text-[11px] text-[var(--color-sumi-muted)]">
                        {aw?.artwork_code
                          ? `対象：${aw.title_ja || aw.title_en || ""} (${aw.artwork_code})`
                          : "一般お問い合わせ"}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* 右：選択中の相談詳細＆対応フォーム */}
        <div className="lg:col-span-7">
          {!selectedInquiry ? (
            <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center text-xs text-[var(--color-sumi-muted)]">
              左の一覧から購入相談を選択してください。
            </div>
          ) : (
            <div className="space-y-6 border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
              {/* 上部ヘッダー */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`border px-2.5 py-0.5 text-[11px] ${
                        STATUS_CONFIG[normalizeStatus(selectedInquiry.status)]
                          .className
                      }`}
                    >
                      {
                        STATUS_CONFIG[normalizeStatus(selectedInquiry.status)]
                          .label
                      }
                    </span>
                    <span className="font-mono text-xs text-[var(--color-sumi-muted)]">
                      {selectedInquiry.inquiry_number || selectedInquiry.id}
                    </span>
                  </div>
                  <h2 className="mt-2 font-ja-serif text-xl font-normal text-[var(--color-sumi)]">
                    {selectedInquiry.customer_name}
                  </h2>
                </div>

                {mailtoHref && (
                  <a
                    href={mailtoHref}
                    className="inline-flex items-center gap-2 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-4 py-2.5 text-xs tracking-[0.08em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)]"
                  >
                    <Mail size={14} />
                    <span>メールソフトで返信を作成</span>
                  </a>
                )}
              </div>

              {/* 基本情報テーブル */}
              <dl className="divide-y divide-[var(--color-border)] border-b border-[var(--color-border)] text-xs">
                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-[var(--color-sumi-muted)]">受信日時</dt>
                  <dd className="font-mono text-[var(--color-sumi)] sm:col-span-2">
                    {formatDateTimeJa(selectedInquiry.created_at)}
                  </dd>
                </div>

                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-[var(--color-sumi-muted)]">
                    メールアドレス
                  </dt>
                  <dd className="break-all font-mono text-[var(--color-sumi)] sm:col-span-2">
                    {selectedInquiry.customer_email}
                  </dd>
                </div>

                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-[var(--color-sumi-muted)]">
                    国・地域 / 送信言語
                  </dt>
                  <dd className="text-[var(--color-sumi)] sm:col-span-2">
                    {selectedInquiry.country_region || "—"} /{" "}
                    {selectedInquiry.locale === "ja"
                      ? "日本語（JA）"
                      : "英語（EN）"}
                  </dd>
                </div>

                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-[var(--color-sumi-muted)]">
                    希望連絡手段
                  </dt>
                  <dd className="text-[var(--color-sumi)] sm:col-span-2">
                    {getContactMethodLabel(selectedInquiry.preferred_contact)}
                  </dd>
                </div>

                <div className="grid gap-1 py-3 sm:grid-cols-3">
                  <dt className="text-[var(--color-sumi-muted)]">対象作品</dt>
                  <dd className="text-[var(--color-sumi)] sm:col-span-2">
                    {selectedArtwork?.artwork_code ? (
                      <Link
                        href={`/ja/artworks/${selectedArtwork.artwork_code}`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 text-[var(--color-hanko)] hover:underline"
                      >
                        <span>
                          {selectedArtwork.title_ja ||
                            selectedArtwork.title_en ||
                            selectedArtwork.artwork_code}
                        </span>
                        <span className="font-mono">
                          ({selectedArtwork.artwork_code})
                        </span>
                        <ExternalLink size={12} />
                      </Link>
                    ) : (
                      "一般お問い合わせ（特定作品の指定なし）"
                    )}
                  </dd>
                </div>

                {selectedInquiry.last_contacted_at && (
                  <div className="grid gap-1 py-3 sm:grid-cols-3">
                    <dt className="text-[var(--color-sumi-muted)]">
                      最終ステータス更新
                    </dt>
                    <dd className="font-mono text-[var(--color-sumi-muted)] sm:col-span-2">
                      {formatDateTimeJa(selectedInquiry.last_contacted_at)}
                    </dd>
                  </div>
                )}
              </dl>

              {/* 相談メッセージ本文 */}
              <div>
                <p className="text-xs font-medium text-[var(--color-sumi)]">
                  ご相談メッセージ本文
                </p>
                <div className="mt-2 min-h-[84px] whitespace-pre-line border border-[var(--color-border)] bg-[var(--color-washi)] p-4 text-xs leading-[1.9] text-[var(--color-sumi)]">
                  {selectedInquiry.message ? (
                    selectedInquiry.message
                  ) : (
                    <span className="text-[var(--color-sumi-muted)]">
                      {isRedacted
                        ? "（個人情報マスク済みのため本文は消去されています）"
                        : "（メッセージ本文の入力なし）"}
                    </span>
                  )}
                </div>
              </div>

              {/* ステータス更新＆社内メモ */}
              <form
                onSubmit={handleUpdateInquiry}
                className="space-y-4 border-t border-[var(--color-border)] pt-5"
              >
                <div className="max-w-xs">
                  <label
                    htmlFor="inquiry-status-select"
                    className="block text-xs font-medium text-[var(--color-sumi)]"
                  >
                    対応ステータス
                  </label>
                  <select
                    id="inquiry-status-select"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as InquiryStatus)
                    }
                    className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs text-[var(--color-sumi)]"
                  >
                    <option value="new">新着・未対応（New）</option>
                    <option value="guided">一次案内済（Guided）</option>
                    <option value="in_negotiation">
                      商談・見積進行中（In Negotiation）
                    </option>
                    <option value="closed_won">成約完了（Closed Won）</option>
                    <option value="closed_lost">
                      終了・見送り（Closed Lost）
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="inquiry-internal-memo"
                    className="block text-xs font-medium text-[var(--color-sumi)]"
                  >
                    社内対応メモ（お客さまには公開されません）
                  </label>
                  <textarea
                    id="inquiry-internal-memo"
                    rows={3}
                    maxLength={4000}
                    value={editMemo}
                    onChange={(e) => setEditMemo(e.target.value)}
                    placeholder="見積送付日、希望配送方法、商談メモなどを記録できます。"
                    className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs leading-relaxed text-[var(--color-sumi)]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-5 py-2.5 text-xs tracking-[0.1em] text-[var(--color-washi)] transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)] disabled:opacity-55"
                  >
                    <Save size={14} />
                    <span>{busy ? "保存中..." : "対応状況を保存する"}</span>
                  </button>

                  {!isRedacted && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRedactPii}
                      className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--color-border)] px-3.5 py-2 text-xs text-[var(--color-sumi-muted)] transition-shoji hover:border-[var(--color-hanko)] hover:text-[var(--color-hanko)]"
                    >
                      <ShieldAlert size={13} />
                      <span>個人情報を匿名マスク（削除請求対応）</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
