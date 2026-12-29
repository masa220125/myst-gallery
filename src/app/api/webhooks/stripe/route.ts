import { NextResponse, type NextRequest } from "next/server";
import { sendDiscordAlertNotification } from "@/lib/notifications";
import { createServiceRoleClient } from "@/lib/supabase/server";

const SIGNATURE_TOLERANCE_SECONDS = 300; // 5分

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Stripe Webhook 署名検証（HMAC-SHA256 / 外部SDK不要・Edge/Node両対応）
 */
async function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = signatureHeader.split(",").map((part) => part.trim());
  let timestamp: string | null = null;
  const v1Signatures: string[] = [];

  for (const part of parts) {
    const [key, value] = part.split("=");
    if (key === "t" && value) timestamp = value;
    if (key === "v1" && value) v1Signatures.push(value);
  }

  if (!timestamp || v1Signatures.length === 0) return false;

  const timestampNum = Number(timestamp);
  if (!Number.isFinite(timestampNum)) return false;

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestampNum) > SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(signedPayload)
  );
  const expectedHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return v1Signatures.some((sig) => timingSafeEqualHex(sig, expectedHex));
}

interface StripeEventPayload {
  id?: string;
  type?: string;
  data?: {
    object?: {
      id?: string;
      metadata?: {
        artwork_id?: string;
        order_id?: string;
      };
    };
  };
}

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  // フェーズ1（MVP）ではSTRIPE_WEBHOOK_SECRET未設定のため安全に停止
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook is not enabled in Phase 1 MVP" },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signatureHeader = request.headers.get("stripe-signature");

  // 1. 署名検証（不一致はHTTP 400で即拒否）
  const isValid = await verifyStripeSignature(
    rawBody,
    signatureHeader,
    webhookSecret
  );
  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: StripeEventPayload;
  try {
    event = JSON.parse(rawBody) as StripeEventPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!event.id || !event.type) {
    return NextResponse.json(
      { error: "Missing event id or type" },
      { status: 400 }
    );
  }

  const supabase = createServiceRoleClient();

  // 2. 冪等性ロック：複合主キー (provider, event_id) への登録で二重処理を物理的に防止
  const { error: lockError } = await supabase.from("webhook_events").insert({
    provider: "stripe",
    event_id: event.id,
    event_type: event.type,
    status: "processing",
  });

  if (lockError) {
    // すでに同一event_idが登録済みならビジネスロジックを実行せず即座に200 OK
    if (lockError.code === "23505") {
      return NextResponse.json(
        { received: true, deduplicated: true },
        { status: 200 }
      );
    }
    return NextResponse.json(
      { error: "Failed to record webhook event" },
      { status: 500 }
    );
  }

  try {
    const artworkId = event.data?.object?.metadata?.artwork_id;

    // 3. 決済ライフサイクルに応じた状態更新（仕様書8-1）
    if (event.type === "checkout.session.completed") {
      if (artworkId) {
        const { error: soldError } = await supabase
          .from("artworks")
          .update({ status: "sold", hold_expires_at: null })
          .eq("id", artworkId);
        if (soldError) throw new Error(soldError.message);
      }

      await sendDiscordAlertNotification({
        title: "Stripe決済が完了しました（フェーズ2）",
        severity: "info",
        endpoint: "POST /api/webhooks/stripe",
        detail: `event_id=${event.id} / artwork_id=${artworkId ?? "N/A"}`,
      });
    } else if (
      event.type === "checkout.session.expired" ||
      event.type === "payment_intent.payment_failed"
    ) {
      if (artworkId) {
        // 仮押さえ（on_hold）を解除して販売可能（available）へ戻す
        const { error: releaseError } = await supabase
          .from("artworks")
          .update({ status: "available", hold_expires_at: null })
          .eq("id", artworkId)
          .eq("status", "on_hold");
        if (releaseError) throw new Error(releaseError.message);
      }
    } else if (event.type === "charge.refunded") {
      // 返金時は作品を自動公開せず、管理者が実物状態を確認後に手動変更する仕様
      await sendDiscordAlertNotification({
        title: "Stripe返金イベントを受信しました（手動確認要）",
        severity: "warning",
        endpoint: "POST /api/webhooks/stripe",
        detail: `event_id=${event.id} / artwork_id=${artworkId ?? "N/A"}（作品ステータスは自動公開していません）`,
      });
    }

    // 4. 処理完了マーク
    await supabase
      .from("webhook_events")
      .update({
        status: "processed",
        processed_at: new Date().toISOString(),
      })
      .eq("provider", "stripe")
      .eq("event_id", event.id);

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (err) {
    // 途中失敗時はStripeの再送でリトライできるようロックを削除してHTTP 500を返す
    await supabase
      .from("webhook_events")
      .delete()
      .eq("provider", "stripe")
      .eq("event_id", event.id);

    const message = err instanceof Error ? err.message : "Unknown error";
    await sendDiscordAlertNotification({
      title: "Stripe Webhook処理でエラーが発生しました",
      severity: "critical",
      endpoint: "POST /api/webhooks/stripe",
      detail: message,
    });

    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
