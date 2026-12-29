"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SITE_CONFIG } from "@/lib/constants";
import type { Locale, PreferredContact } from "@/types/database";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          language?: string;
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

interface InquiryFormProps {
  locale: Locale;
  artworkId?: string | null;
  artworkCode?: string | null;
  artworkTitle?: string | null;
}

export function InquiryForm({
  locale,
  artworkId = null,
  artworkCode = null,
  artworkTitle = null,
}: InquiryFormProps) {
  const isJa = locale === "ja";
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [countryRegion, setCountryRegion] = useState("");
  const [preferredContact, setPreferredContact] =
    useState<PreferredContact>("email");
  const [message, setMessage] = useState("");
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [website, setWebsite] = useState(""); // ハニーポット

  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedNumber, setCompletedNumber] = useState<string | null>(null);

  const idempotencyKeyRef = useRef<string>("");
  const formStartedRef = useRef(false);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  // マウント時に二重送信防止キー（UUID）を生成
  useEffect(() => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
  }, []);

  // Cloudflare Turnstile ウィジェットの読み込みと初期化
  useEffect(() => {
    if (!siteKey || !turnstileContainerRef.current) return;

    let cancelled = false;

    const renderWidget = () => {
      if (
        cancelled ||
        !turnstileContainerRef.current ||
        !window.turnstile ||
        turnstileWidgetIdRef.current
      ) {
        return;
      }

      turnstileWidgetIdRef.current = window.turnstile.render(
        turnstileContainerRef.current,
        {
          sitekey: siteKey,
          theme: "light",
          language: locale,
          callback: (token: string) => {
            setTurnstileToken(token);
            setErrorMessage(null);
          },
          "expired-callback": () => {
            setTurnstileToken("");
          },
          "error-callback": () => {
            setTurnstileToken("");
          },
        }
      );
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]'
      );

      if (existingScript) {
        existingScript.addEventListener("load", renderWidget);
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", renderWidget);
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (turnstileWidgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // 既に破棄されている場合は無視
        }
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [locale, siteKey]);

  // 入力開始イベント（start_inquiry_form）を初回フォーカス時に1回だけ匿名送信
  function handleFormStart() {
    if (formStartedRef.current) return;
    formStartedRef.current = true;

    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: "start_inquiry_form",
        artwork_id: artworkId,
        locale,
      }),
      keepalive: true,
    }).catch(() => {});
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (!privacyAgreed) {
      setErrorMessage(
        isJa
          ? "プライバシーポリシーへの同意チェックが必要です。"
          : "Please agree to the Privacy Policy before submitting."
      );
      return;
    }

    if (!turnstileToken) {
      setErrorMessage(
        isJa
          ? "送信前チェック（認証）の完了をお待ちください。"
          : "Please complete the verification check before submitting."
      );
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: idempotencyKeyRef.current || crypto.randomUUID(),
          artwork_id: artworkId,
          customer_name: customerName.trim(),
          customer_email: customerEmail.trim(),
          country_region: countryRegion.trim(),
          preferred_contact: preferredContact,
          message: message.trim() || null,
          locale,
          privacy_agreed: true,
          turnstile_token: turnstileToken,
          website,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        inquiry_number?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.inquiry_number) {
        if (window.turnstile && turnstileWidgetIdRef.current) {
          window.turnstile.reset(turnstileWidgetIdRef.current);
          setTurnstileToken("");
        }
        setErrorMessage(
          isJa
            ? "送信に失敗しました。入力内容をご確認のうえ、もう一度お試しください。"
            : "Submission failed. Please check your entries and try again."
        );
        return;
      }

      setCompletedNumber(data.inquiry_number);
    } catch {
      setErrorMessage(
        isJa
          ? "通信エラーが発生しました。時間をおいて再度お試しください。"
          : "A network error occurred. Please try again shortly."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (completedNumber) {
    return (
      <div className="border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 sm:p-8">
        <p className="text-xs tracking-[0.16em] text-[var(--color-hanko)] uppercase">
          {isJa ? "受付完了" : "Inquiry Received"}
        </p>
        <h3
          className={`mt-2 text-xl font-normal text-[var(--color-sumi)] ${
            isJa ? "font-ja-serif" : "font-en-serif text-2xl"
          }`}
        >
          {isJa
            ? "お問い合わせを承りました"
            : "Thank you for your inquiry"}
        </h3>
        <div className="mt-5 border border-[var(--color-border)] bg-[var(--color-washi)] px-4 py-3 text-sm">
          <span className="text-xs text-[var(--color-sumi-muted)]">
            {isJa ? "受付番号：" : "Reference Number: "}
          </span>
          <span className="font-mono font-medium text-[var(--color-sumi)]">
            {completedNumber}
          </span>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[var(--color-sumi-muted)]">
          {isJa
            ? `ご入力いただいたメールアドレス宛に確認メールをお送りしました。担当者より${SITE_CONFIG.responseLeadTimeJa}にご連絡いたします。`
            : `A confirmation email has been sent to your address. Our team will respond ${SITE_CONFIG.responseLeadTimeEn}.`}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      onFocusCapture={handleFormStart}
      className="space-y-5 border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8"
      noValidate
    >
      {artworkTitle && artworkCode && (
        <div className="border-b border-[var(--color-border)] pb-4 text-xs text-[var(--color-sumi-muted)]">
          <p className="tracking-[0.12em] uppercase">
            {isJa ? "ご相談対象の作品" : "Artwork of Interest"}
          </p>
          <p className="mt-1 text-sm text-[var(--color-sumi)]">
            {artworkTitle}{" "}
            <span className="font-mono text-xs text-[var(--color-sumi-muted)]">
              ({artworkCode})
            </span>
          </p>
        </div>
      )}

      {/* ハニーポット（人間には非表示） */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="myst-website-field">Website</label>
        <input
          id="myst-website-field"
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div>
        <label
          htmlFor="inquiry-name"
          className="block text-xs tracking-[0.08em] text-[var(--color-sumi)]"
        >
          {isJa ? "お名前" : "Full Name"}{" "}
          <span className="text-[var(--color-hanko)]">*</span>
        </label>
        <input
          id="inquiry-name"
          type="text"
          required
          maxLength={120}
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder={isJa ? "山田 太郎" : "Jane Doe"}
          className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-sm text-[var(--color-sumi)] transition-shoji focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
        />
      </div>

      <div>
        <label
          htmlFor="inquiry-email"
          className="block text-xs tracking-[0.08em] text-[var(--color-sumi)]"
        >
          {isJa ? "メールアドレス" : "Email Address"}{" "}
          <span className="text-[var(--color-hanko)]">*</span>
        </label>
        <input
          id="inquiry-email"
          type="email"
          required
          maxLength={254}
          value={customerEmail}
          onChange={(e) => setCustomerEmail(e.target.value)}
          placeholder="name@example.com"
          className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-sm text-[var(--color-sumi)] transition-shoji focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="inquiry-country"
            className="block text-xs tracking-[0.08em] text-[var(--color-sumi)]"
          >
            {isJa ? "お住まいの国・地域" : "Country / Region"}{" "}
            <span className="text-[var(--color-hanko)]">*</span>
          </label>
          <input
            id="inquiry-country"
            type="text"
            required
            maxLength={100}
            value={countryRegion}
            onChange={(e) => setCountryRegion(e.target.value)}
            placeholder={
              isJa ? "日本 / アメリカ / フランス など" : "United States, UK, Japan..."
            }
            className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-sm text-[var(--color-sumi)] transition-shoji focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
          />
        </div>

        <div>
          <label
            htmlFor="inquiry-contact-method"
            className="block text-xs tracking-[0.08em] text-[var(--color-sumi)]"
          >
            {isJa ? "ご希望の連絡手段" : "Preferred Contact Method"}
          </label>
          <select
            id="inquiry-contact-method"
            value={preferredContact}
            onChange={(e) =>
              setPreferredContact(e.target.value as PreferredContact)
            }
            className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-sm text-[var(--color-sumi)] transition-shoji focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
          >
            <option value="email">{isJa ? "メール" : "Email"}</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="online_meeting">
              {isJa ? "オンライン面談（Zoom等）" : "Online Viewing / Video Call"}
            </option>
            <option value="other">{isJa ? "その他" : "Other"}</option>
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="inquiry-message"
          className="block text-xs tracking-[0.08em] text-[var(--color-sumi)]"
        >
          {isJa ? "ご相談内容（任意）" : "Message (Optional)"}
        </label>
        <textarea
          id="inquiry-message"
          rows={4}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            isJa
              ? "配送先・ご質問・オンライン内覧のご希望などがあればご記入ください。"
              : "Share any questions regarding shipping, condition details, or private online viewing."
          }
          className="mt-1.5 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3.5 py-2.5 text-sm text-[var(--color-sumi)] transition-shoji focus:border-[var(--color-sumi)] focus:bg-[var(--color-surface)]"
        />
      </div>

      {/* プライバシーポリシー同意（必須） */}
      <div className="flex items-start gap-2.5 pt-1">
        <input
          id="inquiry-privacy"
          type="checkbox"
          required
          checked={privacyAgreed}
          onChange={(e) => setPrivacyAgreed(e.target.checked)}
          className="mt-1 h-4 w-4 cursor-pointer accent-[var(--color-hanko)]"
        />
        <label
          htmlFor="inquiry-privacy"
          className="text-xs leading-relaxed text-[var(--color-sumi-muted)]"
        >
          {isJa ? (
            <>
              <Link
                href="/ja/legal/privacy"
                target="_blank"
                className="underline decoration-[var(--color-border-strong)] underline-offset-4 hover:text-[var(--color-sumi)]"
              >
                プライバシーポリシー
              </Link>
              に同意のうえ送信します。
            </>
          ) : (
            <>
              I have read and agree to the{" "}
              <Link
                href="/en/legal/privacy"
                target="_blank"
                className="underline decoration-[var(--color-border-strong)] underline-offset-4 hover:text-[var(--color-sumi)]"
              >
                Privacy Policy
              </Link>
              .
            </>
          )}
        </label>
      </div>

      {/* Cloudflare Turnstile 表示枠 */}
      <div>
        {siteKey ? (
          <div ref={turnstileContainerRef} className="min-h-[65px]" />
        ) : (
          <p className="text-xs text-[var(--color-hanko)]">
            {isJa
              ? "※Turnstileサイトキーが未設定です（環境変数設定後に表示されます）。"
              : "Turnstile site key is not configured yet."}
          </p>
        )}
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="border border-[var(--color-hanko)]/40 bg-[var(--color-hanko)]/5 px-3.5 py-2.5 text-xs text-[var(--color-hanko)]"
        >
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full cursor-pointer border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-6 py-3.5 text-sm tracking-[0.12em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)] disabled:cursor-not-allowed disabled:opacity-55"
      >
        {submitting
          ? isJa
            ? "送信中..."
            : "Submitting..."
          : isJa
            ? "この内容で購入相談を送る"
            : "Send Consultation Request"}
      </button>

      <p className="text-[11px] leading-relaxed text-[var(--color-sumi-muted)]">
        {isJa
          ? `※本フォーム送信時点では売買契約は成立しません。担当者より${SITE_CONFIG.responseLeadTimeJa}にご案内いたします。`
          : `Submitting this form does not constitute a binding purchase. Our team will follow up ${SITE_CONFIG.responseLeadTimeEn}.`}
      </p>
    </form>
  );
}
