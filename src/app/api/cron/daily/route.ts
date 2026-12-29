import { NextResponse, type NextRequest } from "next/server";
import { SITE_CONFIG } from "@/lib/constants";
import { sendDiscordAlertNotification } from "@/lib/notifications";
import { checkOpenTimestampsUpgrade } from "@/lib/ots";
import { createServiceRoleClient } from "@/lib/supabase/server";

const RESEND_MONTHLY_FREE_LIMIT = 3000;
const ANALYTICS_ROW_SOFT_LIMIT = 100000;

function isAuthorizedCron(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET_TOKEN;
  if (!expected) return false;
  const authHeader = request.headers.get("authorization") || "";
  return authHeader === `Bearer ${expected}`;
}

export async function GET(request: NextRequest) {
  return handleDailyCron(request);
}

export async function POST(request: NextRequest) {
  return handleDailyCron(request);
}

async function handleDailyCron(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = {
    supabaseHealth: false,
    sealsChecked: 0,
    sealsConfirmed: 0,
    overdueInquiries: 0,
    quotaAlertsSent: 0,
  };

  try {
    const supabase = createServiceRoleClient();

    // 1. Supabase 日次ヘルスチェック（無料プランの自動停止防止）
    const { error: healthError } = await supabase
      .from("site_settings")
      .select("key")
      .limit(1);

    if (healthError) {
      throw new Error(`Supabase health check failed: ${healthError.message}`);
    }
    summary.supabaseHealth = true;

    // 2. OpenTimestamps（デジタル落款）のBitcoinブロック承認確認
    const { data: pendingSeals } = await supabase
      .from("digital_seals")
      .select("id, ots_proof_base64")
      .eq("chain_status", "pending")
      .not("ots_proof_base64", "is", null)
      .limit(20);

    if (pendingSeals && pendingSeals.length > 0) {
      summary.sealsChecked = pendingSeals.length;

      for (const seal of pendingSeals) {
        if (!seal.ots_proof_base64) continue;
        const result = await checkOpenTimestampsUpgrade(seal.ots_proof_base64);
        if (result.confirmed) {
          const { error: updateError } = await supabase
            .from("digital_seals")
            .update({
              chain_status: "confirmed",
              ots_proof_base64: result.upgradedBase64,
              tx_reference: result.txReference,
              anchored_at: new Date().toISOString(),
            })
            .eq("id", seal.id);

          if (!updateError) {
            summary.sealsConfirmed += 1;
          }
        }
      }
    }

    // 3. 未対応リマインド（status='new' のまま36時間経過した相談を #myst-inquiries へ通知）
    const thresholdIso = new Date(
      Date.now() - 36 * 60 * 60 * 1000
    ).toISOString();

    const { data: overdue } = await supabase
      .from("inquiries")
      .select("inquiry_number, country_region, created_at")
      .eq("status", "new")
      .lt("created_at", thresholdIso)
      .order("created_at", { ascending: true })
      .limit(20);

    if (overdue && overdue.length > 0) {
      summary.overdueInquiries = overdue.length;
      const webhookUrl = process.env.DISCORD_WEBHOOK_INQUIRIES;

      if (webhookUrl) {
        const lines = overdue.map(
          (row) => `- \`${row.inquiry_number}\`（${row.country_region}）`
        );
        await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: [
              `⏰ **【未対応リマインド】36時間以上未対応の購入相談が ${overdue.length} 件あります**`,
              ...lines,
              `- **管理画面：** ${SITE_CONFIG.siteUrl}/admin/inquiries`,
              `※2営業日以内（JST）のご返信ルールをご確認ください。`,
            ].join("\n"),
          }),
        });
      }
    }

    // 4. 無料枠の上限アラートチェック（70%警告 / 90%緊急）
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const [{ count: monthlyInquiries }, { count: analyticsCount }] =
      await Promise.all([
        supabase
          .from("inquiries")
          .select("id", { count: "exact", head: true })
          .gte("created_at", monthStart.toISOString()),
        supabase
          .from("analytics_events")
          .select("id", { count: "exact", head: true }),
      ]);

    // 1問い合わせあたり2通（自動返信＋運営バックアップ）として概算
    const estimatedMonthlyEmails = (monthlyInquiries ?? 0) * 2;
    const emailRatio = estimatedMonthlyEmails / RESEND_MONTHLY_FREE_LIMIT;

    if (emailRatio >= 0.9) {
      await sendDiscordAlertNotification({
        title: "Resend月間送信数が無料枠の90%を超えました",
        severity: "critical",
        endpoint: "CRON /api/cron/daily",
        detail: `今月の推定メール送信数: ${estimatedMonthlyEmails} / ${RESEND_MONTHLY_FREE_LIMIT} 通（${Math.round(emailRatio * 100)}%）`,
      });
      summary.quotaAlertsSent += 1;
    } else if (emailRatio >= 0.7) {
      await sendDiscordAlertNotification({
        title: "Resend月間送信数が無料枠の70%に到達しました",
        severity: "warning",
        endpoint: "CRON /api/cron/daily",
        detail: `今月の推定メール送信数: ${estimatedMonthlyEmails} / ${RESEND_MONTHLY_FREE_LIMIT} 通（${Math.round(emailRatio * 100)}%）`,
      });
      summary.quotaAlertsSent += 1;
    }

    const analyticsRatio = (analyticsCount ?? 0) / ANALYTICS_ROW_SOFT_LIMIT;
    if (analyticsRatio >= 0.9) {
      await sendDiscordAlertNotification({
        title: "Supabase匿名計測ログ件数が目安上限の90%を超えました",
        severity: "critical",
        endpoint: "CRON /api/cron/daily",
        detail: `analytics_events 件数: ${analyticsCount} / ${ANALYTICS_ROW_SOFT_LIMIT} 件`,
      });
      summary.quotaAlertsSent += 1;
    } else if (analyticsRatio >= 0.7) {
      await sendDiscordAlertNotification({
        title: "Supabase匿名計測ログ件数が目安上限の70%に到達しました",
        severity: "warning",
        endpoint: "CRON /api/cron/daily",
        detail: `analytics_events 件数: ${analyticsCount} / ${ANALYTICS_ROW_SOFT_LIMIT} 件`,
      });
      summary.quotaAlertsSent += 1;
    }

    return NextResponse.json({ ok: true, summary }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown cron error";
    await sendDiscordAlertNotification({
      title: "日次Cronバッチでエラーが発生しました",
      severity: "critical",
      endpoint: "CRON /api/cron/daily",
      detail: message,
    });
    return NextResponse.json(
      { ok: false, error: "Cron execution failed" },
      { status: 500 }
    );
  }
}
