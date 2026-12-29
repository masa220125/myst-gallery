import { Resend } from "resend";
import { SITE_CONFIG } from "@/lib/constants";
import type { Locale } from "@/types/database";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

/**
 * Cloudflare Turnstile トークンのサーバー側検証
 */
export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string | null
): Promise<{ success: boolean; errorCodes?: string[] }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  if (!secretKey) {
    // テスト環境等で未設定の場合でも本番では必ず環境変数を設定すること
    return { success: false, errorCodes: ["missing-secret-key"] };
  }

  if (!token || token.length > 2048) {
    return { success: false, errorCodes: ["missing-input-response"] };
  }

  try {
    const formData = new URLSearchParams();
    formData.append("secret", secretKey);
    formData.append("response", token);
    if (remoteIp) {
      formData.append("remoteip", remoteIp);
    }

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      }
    );

    if (!res.ok) {
      return { success: false, errorCodes: [`http-${res.status}`] };
    }

    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    return {
      success: Boolean(data.success),
      errorCodes: data["error-codes"],
    };
  } catch {
    return { success: false, errorCodes: ["network-error"] };
  }
}

/**
 * お客さま向け：購入相談の自動返信メール（日英対応）
 */
export async function sendInquiryAutoReplyEmail(params: {
  to: string;
  customerName: string;
  inquiryNumber: string;
  locale: Locale;
  artworkTitle?: string | null;
  artworkCode?: string | null;
}): Promise<boolean> {
  const resend = getResendClient();
  const fromAddress =
    process.env.EMAIL_FROM_ADDRESS ||
    `${SITE_CONFIG.brandName} <${SITE_CONFIG.contactEmail}>`;

  if (!resend) return false;

  const isJa = params.locale === "ja";
  const subject = isJa
    ? `【${SITE_CONFIG.brandName}】お問い合わせを受け付けました（受付番号：${params.inquiryNumber}）`
    : `[${SITE_CONFIG.brandName}] We have received your inquiry (Ref: ${params.inquiryNumber})`;

  const artworkLineJa =
    params.artworkTitle && params.artworkCode
      ? `<p style="margin:0 0 12px;"><strong>対象作品：</strong>${escapeHtml(
          params.artworkTitle
        )}（${escapeHtml(params.artworkCode)}）</p>`
      : "";

  const artworkLineEn =
    params.artworkTitle && params.artworkCode
      ? `<p style="margin:0 0 12px;"><strong>Artwork:</strong> ${escapeHtml(
          params.artworkTitle
        )} (${escapeHtml(params.artworkCode)})</p>`
      : "";

  const html = isJa
    ? `
      <div style="font-family:'Shippori Mincho','Yu Mincho',serif;color:#1C1B19;background:#F8F6F1;padding:32px 20px;line-height:1.9;">
        <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E2DDD4;padding:32px;">
          <p style="font-size:13px;letter-spacing:0.15em;color:#5C5852;margin:0 0 24px;">${escapeHtml(
            SITE_CONFIG.brandName
          )}</p>
          <p style="margin:0 0 16px;">${escapeHtml(params.customerName)} 様</p>
          <p style="margin:0 0 16px;">このたびは ${escapeHtml(
            SITE_CONFIG.brandName
          )} へお問い合わせいただき、誠にありがとうございます。</p>
          <p style="margin:0 0 20px;">以下の受付番号にて承りました。担当者より<strong>${
            SITE_CONFIG.responseLeadTimeJa
          }</strong>にご連絡いたします。</p>
          <div style="background:#F8F6F1;border:1px solid #E2DDD4;padding:16px 20px;margin:0 0 24px;">
            <p style="margin:0 0 8px;"><strong>受付番号：</strong>${escapeHtml(
              params.inquiryNumber
            )}</p>
            ${artworkLineJa}
          </div>
          <p style="font-size:13px;color:#5C5852;margin:0 0 8px;">※本メールは自動送信です。お急ぎの場合や追記がある場合は、このままご返信いただくか ${escapeHtml(
            SITE_CONFIG.contactEmail
          )} までご連絡ください。</p>
          <hr style="border:none;border-top:1px solid #E2DDD4;margin:24px 0;" />
          <p style="font-size:12px;color:#5C5852;margin:0;">${escapeHtml(
            SITE_CONFIG.brandName
          )} / ${escapeHtml(SITE_CONFIG.companyNameJa)}<br />${escapeHtml(
        SITE_CONFIG.siteUrl
      )}</p>
        </div>
      </div>
    `
    : `
      <div style="font-family:Georgia,serif;color:#1C1B19;background:#F8F6F1;padding:32px 20px;line-height:1.75;">
        <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E2DDD4;padding:32px;">
          <p style="font-size:13px;letter-spacing:0.15em;color:#5C5852;margin:0 0 24px;">${escapeHtml(
            SITE_CONFIG.brandName
          )}</p>
          <p style="margin:0 0 16px;">Dear ${escapeHtml(
            params.customerName
          )},</p>
          <p style="margin:0 0 16px;">Thank you very much for your inquiry with ${escapeHtml(
            SITE_CONFIG.brandName
          )}.</p>
          <p style="margin:0 0 20px;">We have received your message under the reference number below. Our team will respond <strong>${
            SITE_CONFIG.responseLeadTimeEn
          }</strong>.</p>
          <div style="background:#F8F6F1;border:1px solid #E2DDD4;padding:16px 20px;margin:0 0 24px;">
            <p style="margin:0 0 8px;"><strong>Reference Number:</strong> ${escapeHtml(
              params.inquiryNumber
            )}</p>
            ${artworkLineEn}
          </div>
          <p style="font-size:13px;color:#5C5852;margin:0 0 8px;">This is an automated confirmation. If you have any additional details to share, please reply to this email or contact ${escapeHtml(
            SITE_CONFIG.contactEmail
          )}.</p>
          <hr style="border:none;border-top:1px solid #E2DDD4;margin:24px 0;" />
          <p style="font-size:12px;color:#5C5852;margin:0;">${escapeHtml(
            SITE_CONFIG.brandName
          )} / ${escapeHtml(SITE_CONFIG.companyNameEn)}<br />${escapeHtml(
        SITE_CONFIG.siteUrl
      )}</p>
        </div>
      </div>
    `;

  try {
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: [params.to],
      replyTo: SITE_CONFIG.contactEmail,
      subject,
      html,
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * 運営バックアップ通知メール（仕様書6-1：個人情報は含めず受付番号・作品・国・管理画面URLのみ）
 */
export async function sendAdminInquiryBackupEmail(params: {
  inquiryNumber: string;
  countryRegion: string;
  artworkTitle?: string | null;
  artworkCode?: string | null;
  locale: Locale;
}): Promise<boolean> {
  const resend = getResendClient();
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL;
  const fromAddress =
    process.env.EMAIL_FROM_ADDRESS ||
    `${SITE_CONFIG.brandName} <${SITE_CONFIG.contactEmail}>`;

  if (!resend || !adminEmail) return false;

  const adminUrl = `${SITE_CONFIG.siteUrl}/admin/inquiries`;
  const artworkLabel =
    params.artworkTitle && params.artworkCode
      ? `${params.artworkTitle} (${params.artworkCode})`
      : "一般お問い合わせ";

  try {
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: [adminEmail],
      subject: `【${SITE_CONFIG.shortName} 新規相談】${params.inquiryNumber} / ${params.countryRegion}`,
      text: [
        `新規の購入相談を受信しました。`,
        `受付番号: ${params.inquiryNumber}`,
        `対象作品: ${artworkLabel}`,
        `国／地域: ${params.countryRegion}`,
        `閲覧言語: ${params.locale.toUpperCase()}`,
        `管理画面URL: ${adminUrl}`,
        ``,
        `※個人情報保護のため、お客さま氏名・メールアドレス・本文は管理画面にてご確認ください。`,
      ].join("\n"),
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Discord #myst-inquiries への新規相談通知（個人情報非掲載を厳守）
 */
export async function sendDiscordInquiryNotification(params: {
  inquiryNumber: string;
  countryRegion: string;
  artworkTitle?: string | null;
  artworkCode?: string | null;
  locale: Locale;
}): Promise<boolean> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_INQUIRIES;
  if (!webhookUrl) return false;

  const adminUrl = `${SITE_CONFIG.siteUrl}/admin/inquiries`;
  const artworkLabel =
    params.artworkTitle && params.artworkCode
      ? `${params.artworkTitle} (${params.artworkCode})`
      : "一般お問い合わせ";

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: [
          `📩 **新規購入相談を受信しました**`,
          `- **受付番号：** \`${params.inquiryNumber}\``,
          `- **対象作品：** ${artworkLabel}`,
          `- **国／地域：** ${params.countryRegion}`,
          `- **閲覧言語：** ${params.locale.toUpperCase()}`,
          `- **管理画面：** ${adminUrl}`,
        ].join("\n"),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Discord #myst-alerts へのエラー・上限・バックアップアラート通知（個人情報マスク済み）
 */
export async function sendDiscordAlertNotification(params: {
  title: string;
  severity: "warning" | "critical" | "info";
  endpoint?: string;
  detail: string;
}): Promise<boolean> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_ALERTS;
  if (!webhookUrl) return false;

  const prefix =
    params.severity === "critical"
      ? "[CRITICAL]"
      : params.severity === "warning"
        ? "[WARNING]"
        : "[INFO]";

  const timestamp = new Date().toISOString();

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: [
          `${prefix} **${params.title}**`,
          params.endpoint ? `- **URL / Endpoint：** \`${params.endpoint}\`` : null,
          `- **発生時刻 (UTC)：** ${timestamp}`,
          `- **概要：** ${params.detail.slice(0, 500)}`,
        ]
          .filter(Boolean)
          .join("\n"),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
