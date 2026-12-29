import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { SITE_CONFIG } from "@/lib/constants";
import {
  sendAdminInquiryBackupEmail,
  sendDiscordAlertNotification,
  sendDiscordInquiryNotification,
  sendInquiryAutoReplyEmail,
  verifyTurnstileToken,
} from "@/lib/notifications";
import { createServiceRoleClient } from "@/lib/supabase/server";

const MAX_PAYLOAD_BYTES = 50 * 1024; // 仕様書3-2：最大50KB

const inquirySchema = z.object({
  idempotency_key: z.string().uuid(),
  artwork_id: z.string().uuid().nullable().optional(),
  customer_name: z.string().trim().min(1).max(120),
  customer_email: z.string().trim().email().max(254),
  country_region: z.string().trim().min(1).max(100),
  preferred_contact: z
    .enum(["email", "whatsapp", "online_meeting", "other"])
    .nullable()
    .optional(),
  message: z.string().trim().max(2000).nullable().optional(),
  locale: z.enum(["en", "ja"]),
  privacy_agreed: z.literal(true),
  turnstile_token: z.string().min(1),
  website: z.string().optional(), // ハニーポット（人間は未入力）
});

function generateInquiryNumber(): string {
  const now = new Date();
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(jst.getUTCDate()).padStart(2, "0");
  const rand = new Uint8Array(2);
  crypto.getRandomValues(rand);
  const suffix = String(((rand[0] << 8) | rand[1]) % 1000).padStart(3, "0");
  return `INQ-${y}${m}${d}-${suffix}`;
}

export async function POST(request: NextRequest) {
  try {
    // 1. ペイロードサイズ上限チェック（50KB）
    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Payload too large" },
        { status: 413 }
      );
    }

    const rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Payload too large" },
        { status: 413 }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    // 2. ハニーポット検知：値があればDB保存・通知を行わず静かに成功返却
    if (
      parsedJson &&
      typeof parsedJson === "object" &&
      "website" in parsedJson &&
      typeof (parsedJson as { website?: unknown }).website === "string" &&
      (parsedJson as { website: string }).website.trim().length > 0
    ) {
      return NextResponse.json(
        {
          ok: true,
          inquiry_number: generateInquiryNumber(),
        },
        { status: 200 }
      );
    }

    // 3. 入力バリデーション
    const validation = inquirySchema.safeParse(parsedJson);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const input = validation.data;

    // 4. Cloudflare Turnstile サーバー側検証
    const remoteIp =
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      null;

    const turnstile = await verifyTurnstileToken(
      input.turnstile_token,
      remoteIp
    );
    if (!turnstile.success) {
      return NextResponse.json(
        { error: "Bot verification failed" },
        { status: 400 }
      );
    }

    const supabase = createServiceRoleClient();

    // 5. 冪等性チェック（同一idempotency_keyは既存受付番号を返して二重処理を防止）
    const { data: existing } = await supabase
      .from("inquiries")
      .select("inquiry_number")
      .eq("idempotency_key", input.idempotency_key)
      .maybeSingle();

    if (existing?.inquiry_number) {
      return NextResponse.json(
        {
          ok: true,
          inquiry_number: existing.inquiry_number,
          deduplicated: true,
        },
        { status: 200 }
      );
    }

    // 6. 対象作品情報の取得（作品指定がある場合のみ）
    let artworkTitle: string | null = null;
    let artworkCode: string | null = null;
    let validArtworkId: string | null = null;

    if (input.artwork_id) {
      const { data: artwork } = await supabase
        .from("artworks")
        .select("id, artwork_code, title_ja, title_en")
        .eq("id", input.artwork_id)
        .in("status", ["available", "on_hold", "sold"])
        .maybeSingle();

      if (artwork) {
        validArtworkId = artwork.id;
        artworkCode = artwork.artwork_code;
        artworkTitle =
          input.locale === "ja" ? artwork.title_ja : artwork.title_en;
      }
    }

    // 7. DB登録（受付番号衝突時は最大5回まで自動リトライ）
    const nowIso = new Date().toISOString();
    let savedInquiryNumber: string | null = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      const candidateNumber = generateInquiryNumber();
      const { data: inserted, error: insertError } = await supabase
        .from("inquiries")
        .insert({
          inquiry_number: candidateNumber,
          idempotency_key: input.idempotency_key,
          artwork_id: validArtworkId,
          customer_name: input.customer_name,
          customer_email: input.customer_email,
          country_region: input.country_region,
          preferred_contact: input.preferred_contact ?? null,
          message: input.message || null,
          locale: input.locale,
          privacy_agreed_at: nowIso,
          privacy_policy_version: SITE_CONFIG.privacyPolicyVersion,
          status: "new",
          last_contacted_at: nowIso,
        })
        .select("inquiry_number")
        .single();

      if (!insertError && inserted?.inquiry_number) {
        savedInquiryNumber = inserted.inquiry_number;
        break;
      }

      // 同時リクエストで同一idempotency_keyが先に入った場合は既存を返却
      if (insertError?.code === "23505") {
        const { data: raceExisting } = await supabase
          .from("inquiries")
          .select("inquiry_number")
          .eq("idempotency_key", input.idempotency_key)
          .maybeSingle();
        if (raceExisting?.inquiry_number) {
          return NextResponse.json(
            {
              ok: true,
              inquiry_number: raceExisting.inquiry_number,
              deduplicated: true,
            },
            { status: 200 }
          );
        }
        // inquiry_numberの衝突なら次ループで再採番
        continue;
      }

      throw new Error(insertError?.message || "Failed to insert inquiry");
    }

    if (!savedInquiryNumber) {
      throw new Error("Failed to generate unique inquiry number");
    }

    // 8. 匿名KPI記録・自動返信メール・運営通知を並列実行（通知失敗で登録自体は壊さない）
    await Promise.allSettled([
      supabase.from("analytics_events").insert({
        event_name: "submit_inquiry_form",
        artwork_id: validArtworkId,
        locale: input.locale,
      }),
      sendInquiryAutoReplyEmail({
        to: input.customer_email,
        customerName: input.customer_name,
        inquiryNumber: savedInquiryNumber,
        locale: input.locale,
        artworkTitle,
        artworkCode,
      }),
      sendDiscordInquiryNotification({
        inquiryNumber: savedInquiryNumber,
        countryRegion: input.country_region,
        artworkTitle,
        artworkCode,
        locale: input.locale,
      }),
      sendAdminInquiryBackupEmail({
        inquiryNumber: savedInquiryNumber,
        countryRegion: input.country_region,
        artworkTitle,
        artworkCode,
        locale: input.locale,
      }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        inquiry_number: savedInquiryNumber,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown server error";
    await sendDiscordAlertNotification({
      title: "問い合わせAPIでエラーが発生しました",
      severity: "critical",
      endpoint: "POST /api/inquiries",
      detail: message,
    });

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
