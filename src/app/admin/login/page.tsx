"use client";

import { createBrowserClient } from "@supabase/ssr";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SITE_CONFIG } from "@/lib/constants";

type AuthStep = "login" | "mfa" | "enroll";

function getBrowserSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createBrowserClient(url, anonKey);
}

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const stepParam = searchParams.get("step");
  const logoutParam = searchParams.get("logout");
  const errorParam = searchParams.get("error");

  const [step, setStep] = useState<AuthStep>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // MFA検証・登録用ステート
  const [factorId, setFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [alreadyEnrolled, setAlreadyEnrolled] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const supabase = getBrowserSupabase();
      if (!supabase) return;

      // ログアウト要求時
      if (logoutParam === "1") {
        await supabase.auth.signOut();
        if (!cancelled) {
          setStep("login");
          setInfoMessage("ログアウトしました。");
          router.replace("/admin/login");
          router.refresh();
        }
        return;
      }

      // 許可リスト外メールアドレスだった場合
      if (errorParam === "forbidden") {
        await supabase.auth.signOut();
        if (!cancelled) {
          setStep("login");
          setErrorMessage(
            "このメールアドレスには管理者権限がありません（ADMIN_ALLOWED_EMAILS の設定をご確認ください）。"
          );
        }
        return;
      }

      // MFA 6桁コード確認ステップ
      if (stepParam === "mfa") {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verifiedFactor =
          factors?.totp?.find((f) => f.status === "verified") ??
          factors?.totp?.[0] ??
          null;

        if (!cancelled) {
          if (verifiedFactor) {
            setFactorId(verifiedFactor.id);
            setStep("mfa");
          } else {
            setStep("login");
          }
        }
        return;
      }

      // MFA 初回登録ステップ
      if (stepParam === "enroll") {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          if (!cancelled) setStep("login");
          return;
        }

        const { data: factors } = await supabase.auth.mfa.listFactors();
        const hasVerified = Boolean(
          factors?.totp?.some((f) => f.status === "verified")
        );

        if (!cancelled) {
          setAlreadyEnrolled(hasVerified);
          setStep("enroll");
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [stepParam, logoutParam, errorParam, router]);

  async function handlePasswordLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const supabase = getBrowserSupabase();
    if (!supabase) {
      setErrorMessage("Supabaseの環境変数が設定されていません。");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(
          "ログインに失敗しました。メールアドレスまたはパスワードをご確認ください。"
        );
        return;
      }

      const { data: aal } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2") {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verifiedFactor =
          factors?.totp?.find((f) => f.status === "verified") ??
          factors?.totp?.[0] ??
          null;

        if (verifiedFactor) {
          setFactorId(verifiedFactor.id);
          setMfaCode("");
          setStep("mfa");
          return;
        }
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMessage("通信エラーが発生しました。もう一度お試しください。");
    } finally {
      setLoading(false);
    }
  }

  async function handleStartEnroll() {
    setErrorMessage(null);
    setInfoMessage(null);

    const supabase = getBrowserSupabase();
    if (!supabase) {
      setErrorMessage("Supabaseの環境変数が設定されていません。");
      return;
    }

    setLoading(true);
    try {
      // 未完了の古いTOTP登録があれば整理してから新規発行
      const { data: existing } = await supabase.auth.mfa.listFactors();
      for (const factor of existing?.all ?? []) {
        if (factor.status === "unverified") {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        }
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `MYST Admin (${new Date().toISOString().slice(0, 10)})`,
      });

      if (error || !data) {
        setErrorMessage(
          error?.message || "QRコードの発行に失敗しました。再度お試しください。"
        );
        return;
      }

      setFactorId(data.id);
      setQrCodeUrl(data.totp.qr_code);
      setTotpSecret(data.totp.secret);
    } catch {
      setErrorMessage("MFA登録の初期化中にエラーが発生しました。");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyTotp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (!factorId) {
      setErrorMessage("認証要素が見つかりません。最初からやり直してください。");
      return;
    }

    const supabase = getBrowserSupabase();
    if (!supabase) return;

    const cleanCode = mfaCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage("6桁の半角数字コードを入力してください。");
      return;
    }

    setLoading(true);
    try {
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId });

      if (challengeError || !challenge) {
        setErrorMessage("認証チャレンジの作成に失敗しました。");
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: cleanCode,
      });

      if (verifyError) {
        setErrorMessage(
          "認証コードが一致しないか有効期限切れです。最新の6桁コードを入力してください。"
        );
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMessage("二段階認証の確認中に通信エラーが発生しました。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8 sm:py-14">
      <div className="border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 sm:p-8">
        <p className="font-en-serif text-xs tracking-[0.22em] text-[var(--color-sumi-muted)] uppercase">
          {SITE_CONFIG.brandName} — ADMIN
        </p>

        {step === "login" && (
          <>
            <h1 className="mt-2 font-ja-serif text-xl font-normal text-[var(--color-sumi)]">
              管理者ログイン
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[var(--color-sumi-muted)]">
              Supabase Auth に登録した管理者メールアドレスとパスワードを入力してください。
            </p>

            {infoMessage && (
              <p className="mt-4 border border-[var(--color-border)] bg-[var(--color-washi)] px-3.5 py-2.5 text-xs text-[var(--color-sumi)]">
                {infoMessage}
              </p>
            )}

            {errorMessage && (
              <p
                role="alert"
                className="mt-4 border border-[var(--color-hanko)]/40 bg-[var(--color-hanko)]/5 px-3.5 py-2.5 text-xs text-[var(--color-hanko)]"
              >
                {errorMessage}
              </p>
            )}

            <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs text-[var(--color-sumi)]"
                >
                  メールアドレス
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-sm text-[var(--color-sumi)] focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs text-[var(--color-sumi)]"
                >
                  パスワード
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-sm text-[var(--color-sumi)] focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-5 py-3 text-xs tracking-[0.14em] text-[var(--color-washi)] transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)] disabled:opacity-55"
              >
                <Lock size={14} />
                <span>{loading ? "確認中..." : "ログイン"}</span>
              </button>
            </form>
          </>
        )}

        {step === "mfa" && (
          <>
            <div className="mt-2 flex items-center gap-2 text-[var(--color-hanko)]">
              <KeyRound size={18} />
              <h1 className="font-ja-serif text-xl font-normal text-[var(--color-sumi)]">
                二段階認証（MFA）
              </h1>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--color-sumi-muted)]">
              認証アプリ（Google Authenticator 等）に表示されている6桁のコードを入力してください。
            </p>

            {errorMessage && (
              <p
                role="alert"
                className="mt-4 border border-[var(--color-hanko)]/40 bg-[var(--color-hanko)]/5 px-3.5 py-2.5 text-xs text-[var(--color-hanko)]"
              >
                {errorMessage}
              </p>
            )}

            <form onSubmit={handleVerifyTotp} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-mfa-code"
                  className="block text-xs text-[var(--color-sumi)]"
                >
                  6桁の確認コード
                </label>
                <input
                  id="admin-mfa-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="123456"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-[var(--color-sumi)] focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-5 py-3 text-xs tracking-[0.14em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)] disabled:opacity-55"
              >
                <ShieldCheck size={15} />
                <span>{loading ? "認証中..." : "認証して管理画面へ進む"}</span>
              </button>
            </form>
          </>
        )}

        {step === "enroll" && (
          <>
            <div className="mt-2 flex items-center gap-2 text-[var(--color-hanko)]">
              <ShieldCheck size={18} />
              <h1 className="font-ja-serif text-xl font-normal text-[var(--color-sumi)]">
                二段階認証（MFA）の設定
              </h1>
            </div>

            {alreadyEnrolled ? (
              <div className="mt-4 space-y-4">
                <p className="border border-[var(--color-border)] bg-[var(--color-washi)] p-4 text-xs leading-relaxed text-[var(--color-sumi)]">
                  二段階認証（MFA）はすでに有効化されています。次回ログイン時より6桁コードの入力が必須になります。
                </p>
                <Link
                  href="/admin"
                  className="block w-full border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-5 py-3 text-center text-xs tracking-[0.12em] text-[var(--color-washi)]"
                >
                  ダッシュボードへ戻る
                </Link>
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                <p className="text-xs leading-relaxed text-[var(--color-sumi-muted)]">
                  スマートフォンの認証アプリ（Google Authenticator、1Password、iOS標準パスワードアプリ等）でQRコードを読み取り、表示された6桁コードを入力すると設定が完了します。
                </p>

                {errorMessage && (
                  <p
                    role="alert"
                    className="border border-[var(--color-hanko)]/40 bg-[var(--color-hanko)]/5 px-3.5 py-2.5 text-xs text-[var(--color-hanko)]"
                  >
                    {errorMessage}
                  </p>
                )}

                {!qrCodeUrl ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleStartEnroll}
                      className="w-full cursor-pointer border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-5 py-3 text-xs tracking-[0.12em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)] disabled:opacity-55"
                    >
                      {loading ? "準備中..." : "QRコードを発行して設定を始める"}
                    </button>
                    <Link
                      href="/admin"
                      className="block text-center text-xs text-[var(--color-sumi-muted)] underline underline-offset-4 hover:text-[var(--color-sumi)]"
                    >
                      あとで設定する（ダッシュボードへ戻る）
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleVerifyTotp} className="space-y-4">
                    <div className="flex flex-col items-center border border-[var(--color-border)] bg-white p-4">
                      <img
                        src={qrCodeUrl}
                        alt="MFA登録用QRコード"
                        className="h-44 w-44"
                      />
                    </div>

                    {totpSecret && (
                      <div className="border border-[var(--color-border)] bg-[var(--color-washi)] p-3 text-xs">
                        <p className="text-[11px] text-[var(--color-sumi-muted)]">
                          カメラで読み取れない場合の手動入力キー：
                        </p>
                        <p className="mt-1 break-all font-mono text-xs text-[var(--color-sumi)]">
                          {totpSecret}
                        </p>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="enroll-mfa-code"
                        className="block text-xs text-[var(--color-sumi)]"
                      >
                        アプリに表示された6桁コード
                      </label>
                      <input
                        id="enroll-mfa-code"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        required
                        placeholder="123456"
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                        className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-[var(--color-sumi)]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full cursor-pointer border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-5 py-3 text-xs tracking-[0.12em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)] disabled:opacity-55"
                    >
                      {loading ? "有効化中..." : "二段階認証を有効化する"}
                    </button>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md py-14 text-center text-xs text-[var(--color-sumi-muted)]">
          読み込み中...
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
