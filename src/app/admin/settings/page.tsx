"use client";

import {
  AlertTriangle,
  Calculator,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatArtworkPrice, SITE_CONFIG } from "@/lib/constants";

interface RuntimeSettings {
  usdJpyRate: number;
  rateUpdatedAt: string;
  maintenanceMode: boolean;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AdminSettingsPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [usdJpyRate, setUsdJpyRate] = useState("150");
  const [rateUpdatedAt, setRateUpdatedAt] = useState(todayIsoDate());
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  const loadSettings = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin?resource=settings", {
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
        settings?: RuntimeSettings;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.settings) {
        throw new Error(data.error || "サイト設定の取得に失敗しました。");
      }

      setUsdJpyRate(String(data.settings.usdJpyRate));
      setRateUpdatedAt(data.settings.rateUpdatedAt || todayIsoDate());
      setMaintenanceMode(Boolean(data.settings.maintenanceMode));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "読み込み中にエラーが発生しました。"
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);

    const parsedRate = Number(usdJpyRate);
    if (!Number.isFinite(parsedRate) || parsedRate <= 0 || parsedRate > 10000) {
      setErrorMsg(
        "為替レートは 1〜10000 の範囲の半角数値で入力してください（例: 155）。"
      );
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(rateUpdatedAt)) {
      setErrorMsg("レート基準日は YYYY-MM-DD 形式で選択してください。");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_settings",
          payload: {
            usd_jpy_rate: parsedRate,
            rate_updated_at: rateUpdatedAt,
            maintenance_mode: maintenanceMode,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "設定の保存に失敗しました。");
      }

      setNotice("サイト設定を保存し、公開ページの表示を更新しました。");
      await loadSettings();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "保存に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-[var(--color-sumi-muted)]">
        サイト設定を読み込んでいます...
      </div>
    );
  }

  const numericRate = Number(usdJpyRate);
  const previewRate =
    Number.isFinite(numericRate) && numericRate > 0 ? numericRate : 150;
  const samplePreview = formatArtworkPrice(300000, previewRate, null);

  return (
    <div className="space-y-8">
      {/* ヘッダー */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
            SITE SETTINGS
          </p>
          <h1 className="mt-1.5 font-ja-serif text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl">
            サイト設定・運用管理
          </h1>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void loadSettings()}
          className="inline-flex cursor-pointer items-center gap-1.5 self-start border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)] sm:self-auto"
        >
          <RefreshCw size={13} />
          <span>設定を再読み込み</span>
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

      <div className="grid gap-8 lg:grid-cols-12">
        {/* 左：設定変更フォーム */}
        <form
          onSubmit={handleSave}
          className="space-y-8 border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8 lg:col-span-7"
        >
          {/* ① 参考為替レート設定 */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--color-border)] pb-3">
              <Calculator size={17} className="text-[var(--color-hanko)]" />
              <h2 className="font-ja-serif text-lg font-normal text-[var(--color-sumi)]">
                参考為替レート（USD併記用）
              </h2>
            </div>

            <p className="text-xs leading-relaxed text-[var(--color-sumi-muted)]">
              作品は日本円（JPY）を基準価格とし、個別作品にUSD固定価格が設定されていない場合、ここで指定したレートをもとに参考米ドル価格を自動算出します。
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="setting-usd-jpy"
                  className="block text-xs text-[var(--color-sumi)]"
                >
                  1 USD あたりの日本円（JPY）{" "}
                  <span className="text-[var(--color-hanko)]">*</span>
                </label>
                <input
                  id="setting-usd-jpy"
                  type="number"
                  step="0.01"
                  min="1"
                  max="10000"
                  required
                  value={usdJpyRate}
                  onChange={(e) => setUsdJpyRate(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 font-mono text-sm text-[var(--color-sumi)] focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="setting-rate-date"
                    className="block text-xs text-[var(--color-sumi)]"
                  >
                    レート基準日{" "}
                    <span className="text-[var(--color-hanko)]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setRateUpdatedAt(todayIsoDate())}
                    className="cursor-pointer text-[11px] text-[var(--color-hanko)] underline underline-offset-2"
                  >
                    今日の日付をセット
                  </button>
                </div>
                <input
                  id="setting-rate-date"
                  type="date"
                  required
                  value={rateUpdatedAt}
                  onChange={(e) => setRateUpdatedAt(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 font-mono text-sm text-[var(--color-sumi)] focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
                />
              </div>
            </div>

            {/* 換算プレビュー */}
            <div className="border border-[var(--color-border)] bg-[var(--color-washi)] p-4 text-xs">
              <p className="text-[11px] text-[var(--color-sumi-muted)]">
                表示プレビュー（基準価格 ¥300,000 の作品の場合）：
              </p>
              <p className="mt-1 font-mono text-sm text-[var(--color-sumi)]">
                {samplePreview.combined}
              </p>
            </div>
          </section>

          {/* ② メンテナンスモード切替 */}
          <section className="space-y-4 border-t border-[var(--color-border)] pt-6">
            <div className="flex items-center gap-2 border-b border-[var(--color-border)] pb-3">
              <AlertTriangle size={17} className="text-[var(--color-hanko)]" />
              <h2 className="font-ja-serif text-lg font-normal text-[var(--color-sumi)]">
                公開サイトのメンテナンス表示
              </h2>
            </div>

            <label className="flex cursor-pointer items-start gap-3 border border-[var(--color-border)] bg-[var(--color-washi)]/60 p-4">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="mt-0.5 h-4 w-4 cursor-pointer accent-[var(--color-hanko)]"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-medium text-[var(--color-sumi)]">
                  メンテナンスモードを有効にする
                </span>
                <p className="mt-1 text-[var(--color-sumi-muted)]">
                  チェックを入れて保存すると、一般の訪問者には静かなメンテナンス案内画面が表示されます（管理画面{" "}
                  <code className="font-mono">/admin</code>{" "}
                  には引き続きアクセス・編集可能です）。
                </p>
              </div>
            </label>
          </section>

          <div className="border-t border-[var(--color-border)] pt-5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-6 py-3 text-xs tracking-[0.12em] text-[var(--color-washi)] transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)] disabled:opacity-55"
            >
              <Save size={14} />
              <span>{busy ? "保存中..." : "サイト設定を保存する"}</span>
            </button>
          </div>
        </form>

        {/* 右：セキュリティ・環境情報 */}
        <aside className="space-y-6 lg:col-span-5">
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck size={17} className="text-[var(--color-hanko)]" />
              <h2 className="font-ja-serif text-base font-normal text-[var(--color-sumi)]">
                管理者セキュリティ（MFA）
              </h2>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--color-sumi-muted)]">
              管理者アカウントへの不正アクセス防止のため、認証アプリ（TOTP）による二段階認証の設定状態を確認・登録できます。
            </p>
            <div className="mt-4">
              <Link
                href="/admin/login?step=enroll"
                className="inline-block border border-[var(--color-border-strong)] bg-[var(--color-washi)] px-4 py-2.5 text-xs tracking-[0.08em] text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]"
              >
                二段階認証（MFA）の設定画面を開く
              </Link>
            </div>
          </section>

          <section className="border border-[var(--color-border)] bg-[var(--color-washi)] p-6 text-xs">
            <h2 className="font-medium tracking-[0.08em] text-[var(--color-sumi)]">
              現在の基本環境情報（環境変数）
            </h2>
            <dl className="mt-4 space-y-3 divide-y divide-[var(--color-border)]">
              <div className="pt-2 first:pt-0">
                <dt className="text-[11px] text-[var(--color-sumi-muted)]">
                  ギャラリー名
                </dt>
                <dd className="mt-0.5 text-[var(--color-sumi)]">
                  {SITE_CONFIG.brandName}
                </dd>
              </div>
              <div className="pt-2">
                <dt className="text-[11px] text-[var(--color-sumi-muted)]">
                  公開ベースURL
                </dt>
                <dd className="mt-0.5 break-all font-mono text-[var(--color-sumi)]">
                  {SITE_CONFIG.siteUrl}
                </dd>
              </div>
              <div className="pt-2">
                <dt className="text-[11px] text-[var(--color-sumi-muted)]">
                  公開問い合わせ先メール
                </dt>
                <dd className="mt-0.5 break-all font-mono text-[var(--color-sumi)]">
                  {SITE_CONFIG.contactEmail}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-[11px] leading-relaxed text-[var(--color-sumi-muted)]">
              ※URLや連絡先メールアドレスの変更は、ホスティング先（Vercel等）の環境変数から更新できます。
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
