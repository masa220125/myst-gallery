import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAdminAuthState } from "@/lib/admin-auth";
import { getSiteRuntimeSettings } from "@/lib/data";
import {
  checkOpenTimestampsUpgrade,
  computeSealPayloadSha256,
  generateSealCode,
  submitToOpenTimestamps,
} from "@/lib/ots";
import { createServiceRoleClient } from "@/lib/supabase/server";

const MEDIA_BUCKET = "artwork-media";

const artistSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name_ja: z.string().trim().min(1).max(120),
  name_en: z.string().trim().min(1).max(120),
  region_ja: z.string().trim().max(120).default(""),
  region_en: z.string().trim().max(120).default(""),
  bio_ja: z.string().trim().max(4000).default(""),
  bio_en: z.string().trim().max(4000).default(""),
});

const artworkSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  artwork_code: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Za-z0-9-_]+$/),
  artist_id: z.string().uuid().nullable().optional(),
  category: z.enum(["flat_light", "sculptural_functional"]),
  status: z.enum(["draft", "available", "on_hold", "sold"]),
  title_ja: z.string().trim().min(1).max(200),
  title_en: z.string().trim().min(1).max(200),
  story_ja: z.string().trim().max(8000).default(""),
  story_en: z.string().trim().max(8000).default(""),
  materials_ja: z.string().trim().max(500).default(""),
  materials_en: z.string().trim().max(500).default(""),
  dimensions_cm: z.string().trim().max(200).default(""),
  dimensions_inch: z.string().trim().max(200).nullable().optional(),
  weight_g: z.number().int().nonnegative().nullable().optional(),
  price_jpy: z.number().int().nonnegative(),
  price_usd_override: z.number().int().nonnegative().nullable().optional(),
  shipping_note_ja: z.string().trim().max(2000).default(""),
  shipping_note_en: z.string().trim().max(2000).default(""),
  is_featured: z.boolean().default(false),
  display_order: z.number().int().default(0),
});

const addMediaSchema = z.object({
  artwork_id: z.string().uuid(),
  media_type: z.enum(["image", "room_image", "video"]),
  url: z.string().trim().url(),
  poster_url: z.string().trim().url().nullable().optional(),
  subtitle_en_url: z.string().trim().url().nullable().optional(),
  subtitle_ja_url: z.string().trim().url().nullable().optional(),
  alt_ja: z.string().trim().max(300).default(""),
  alt_en: z.string().trim().max(300).default(""),
  sort_order: z.number().int().default(0),
});

const uploadUrlSchema = z.object({
  artwork_code: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[A-Za-z0-9-_]+$/),
  file_name: z.string().trim().min(1).max(180),
});

const issueSealSchema = z.object({
  artwork_id: z.string().uuid(),
  artist_approved_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
  summary_ja: z.string().trim().min(1).max(2000),
  summary_en: z.string().trim().min(1).max(2000),
});

const updateInquirySchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "in_progress", "closed"]),
  admin_note: z.string().trim().max(4000).optional(),
});

const updateSettingsSchema = z.object({
  usd_jpy_rate: z.number().positive().max(10000),
  rate_updated_at: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/),
  maintenance_mode: z.boolean(),
});

const idOnlySchema = z.object({
  id: z.string().uuid(),
});

export async function GET(request: NextRequest) {
  const auth = await getAdminAuthState();
  if (!auth.authorized) {
    return NextResponse.json(
      { error: "Unauthorized", reason: auth.reason },
      { status: 401 }
    );
  }

  const resource = request.nextUrl.searchParams.get("resource") || "dashboard";
  const supabase = createServiceRoleClient();

  try {
    if (resource === "artworks") {
      const [{ data: artworks, error: artworksErr }, { data: artists, error: artistsErr }] =
        await Promise.all([
          supabase
            .from("artworks")
            .select("*, artists(*), artwork_media(*), digital_seals(*)")
            .order("display_order", { ascending: true })
            .order("created_at", { ascending: false }),
          supabase
            .from("artists")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

      if (artworksErr) throw new Error(artworksErr.message);
      if (artistsErr) throw new Error(artistsErr.message);

      return NextResponse.json({
        ok: true,
        artworks: artworks ?? [],
        artists: artists ?? [],
      });
    }

    if (resource === "inquiries") {
      const { data: inquiries, error } = await supabase
        .from("inquiries")
        .select("*, artworks(artwork_code, title_ja, title_en)")
        .order("created_at", { ascending: false })
        .limit(200);

      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, inquiries: inquiries ?? [] });
    }

    if (resource === "settings") {
      const settings = await getSiteRuntimeSettings();
      return NextResponse.json({ ok: true, settings });
    }

    // デフォルト: dashboard 集計
    const thirtyDaysAgoIso = new Date(
      Date.now() - 30 * 24 * 60 * 60 * 1000
    ).toISOString();

    const [
      { data: artworks },
      { count: newInquiriesCount },
      { count: pendingSealsCount },
      { data: recentEvents },
      settings,
    ] = await Promise.all([
      supabase.from("artworks").select("status"),
      supabase
        .from("inquiries")
        .select("id", { count: "exact", head: true })
        .eq("status", "new"),
      supabase
        .from("digital_seals")
        .select("id", { count: "exact", head: true })
        .eq("chain_status", "pending"),
      supabase
        .from("analytics_events")
        .select("event_name")
        .gte("created_at", thirtyDaysAgoIso)
        .limit(5000),
      getSiteRuntimeSettings(),
    ]);

    const statusCounts = {
      draft: 0,
      available: 0,
      on_hold: 0,
      sold: 0,
    };
    for (const row of artworks ?? []) {
      const s = (row as { status?: string }).status;
      if (s && s in statusCounts) {
        statusCounts[s as keyof typeof statusCounts] += 1;
      }
    }

    const eventCounts: Record<string, number> = {};
    for (const ev of recentEvents ?? []) {
      const name = (ev as { event_name?: string }).event_name;
      if (name) {
        eventCounts[name] = (eventCounts[name] ?? 0) + 1;
      }
    }

    return NextResponse.json({
      ok: true,
      dashboard: {
        statusCounts,
        newInquiriesCount: newInquiriesCount ?? 0,
        pendingSealsCount: pendingSealsCount ?? 0,
        eventCounts,
        settings,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch admin data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAdminAuthState();
  if (!auth.authorized) {
    return NextResponse.json(
      { error: "Unauthorized", reason: auth.reason },
      { status: 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const payload = body.payload;
  const supabase = createServiceRoleClient();

  try {
    switch (action) {
      case "save_artist": {
        const parsed = artistSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid artist input", details: parsed.error.flatten() },
            { status: 400 }
          );
        }
        const { id, ...fields } = parsed.data;
        if (id) {
          const { data, error } = await supabase
            .from("artists")
            .update(fields)
            .eq("id", id)
            .select("*")
            .single();
          if (error) throw new Error(error.message);
          revalidatePath("/", "layout");
          return NextResponse.json({ ok: true, artist: data });
        } else {
          const { data, error } = await supabase
            .from("artists")
            .insert(fields)
            .select("*")
            .single();
          if (error) throw new Error(error.message);
          revalidatePath("/", "layout");
          return NextResponse.json({ ok: true, artist: data });
        }
      }

      case "delete_artist": {
        const parsed = idOnlySchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        }
        const { error } = await supabase
          .from("artists")
          .delete()
          .eq("id", parsed.data.id);
        if (error) throw new Error(error.message);
        revalidatePath("/", "layout");
        return NextResponse.json({ ok: true });
      }

      case "save_artwork": {
        const parsed = artworkSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid artwork input", details: parsed.error.flatten() },
            { status: 400 }
          );
        }
        const { id, ...fields } = parsed.data;
        const normalized = {
          ...fields,
          artist_id: fields.artist_id || null,
          dimensions_inch: fields.dimensions_inch?.trim() || null,
          weight_g: fields.weight_g ?? null,
          price_usd_override: fields.price_usd_override ?? null,
        };

        if (id) {
          const { data, error } = await supabase
            .from("artworks")
            .update(normalized)
            .eq("id", id)
            .select("*")
            .single();
          if (error) throw new Error(error.message);
          revalidatePath("/", "layout");
          return NextResponse.json({ ok: true, artwork: data });
        } else {
          const { data, error } = await supabase
            .from("artworks")
            .insert(normalized)
            .select("*")
            .single();
          if (error) throw new Error(error.message);
          revalidatePath("/", "layout");
          return NextResponse.json({ ok: true, artwork: data });
        }
      }

      case "delete_artwork": {
        const parsed = idOnlySchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        }
        const { error } = await supabase
          .from("artworks")
          .delete()
          .eq("id", parsed.data.id);
        if (error) throw new Error(error.message);
        revalidatePath("/", "layout");
        return NextResponse.json({ ok: true });
      }

      case "create_upload_url": {
        const parsed = uploadUrlSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid upload request" },
            { status: 400 }
          );
        }

        const { data: existingBucket } =
          await supabase.storage.getBucket(MEDIA_BUCKET);
        if (!existingBucket) {
          await supabase.storage.createBucket(MEDIA_BUCKET, {
            public: true,
          });
        }

        const safeName = parsed.data.file_name
          .replace(/[^A-Za-z0-9._-]/g, "_")
          .slice(-100);
        const objectPath = `${parsed.data.artwork_code}/${Date.now()}-${safeName}`;

        const { data: signed, error: signError } = await supabase.storage
          .from(MEDIA_BUCKET)
          .createSignedUploadUrl(objectPath);

        if (signError || !signed) {
          throw new Error(signError?.message || "Failed to create upload URL");
        }

        const {
          data: { publicUrl },
        } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);

        return NextResponse.json({
          ok: true,
          bucket: MEDIA_BUCKET,
          path: signed.path,
          token: signed.token,
          signedUrl: signed.signedUrl,
          publicUrl,
        });
      }

      case "add_media": {
        const parsed = addMediaSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid media input", details: parsed.error.flatten() },
            { status: 400 }
          );
        }

        const { data, error } = await supabase
          .from("artwork_media")
          .insert({
            artwork_id: parsed.data.artwork_id,
            media_type: parsed.data.media_type,
            url: parsed.data.url,
            poster_url: parsed.data.poster_url || null,
            subtitle_en_url: parsed.data.subtitle_en_url || null,
            subtitle_ja_url: parsed.data.subtitle_ja_url || null,
            alt_ja: parsed.data.alt_ja,
            alt_en: parsed.data.alt_en,
            sort_order: parsed.data.sort_order,
          })
          .select("*")
          .single();

        if (error) throw new Error(error.message);
        revalidatePath("/", "layout");
        return NextResponse.json({ ok: true, media: data });
      }

      case "delete_media": {
        const parsed = idOnlySchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        }
        const { error } = await supabase
          .from("artwork_media")
          .delete()
          .eq("id", parsed.data.id);
        if (error) throw new Error(error.message);
        revalidatePath("/", "layout");
        return NextResponse.json({ ok: true });
      }

      case "issue_digital_seal": {
        const parsed = issueSealSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid seal input", details: parsed.error.flatten() },
            { status: 400 }
          );
        }

        const { data: artwork, error: artworkErr } = await supabase
          .from("artworks")
          .select("id, artwork_code, artists(name_ja, name_en)")
          .eq("id", parsed.data.artwork_id)
          .maybeSingle();

        if (artworkErr || !artwork) {
          return NextResponse.json(
            { error: "Artwork not found" },
            { status: 404 }
          );
        }

        const rawArtist = (artwork as Record<string, unknown>).artists;
        const artistObj = (
          Array.isArray(rawArtist) ? rawArtist[0] : rawArtist
        ) as { name_ja?: string; name_en?: string } | null;

        const sha256Hash = await computeSealPayloadSha256({
          artworkCode: artwork.artwork_code,
          artistNameJa: artistObj?.name_ja ?? "",
          artistNameEn: artistObj?.name_en ?? "",
          artistApprovedDate: parsed.data.artist_approved_date,
          summaryJa: parsed.data.summary_ja,
          summaryEn: parsed.data.summary_en,
        });

        const ots = await submitToOpenTimestamps(sha256Hash);
        const txRef = ots.calendarUrl
          ? `OpenTimestamps submitted (${ots.calendarUrl})`
          : null;

        const { data: existingSeal } = await supabase
          .from("digital_seals")
          .select("id, seal_code")
          .eq("artwork_id", artwork.id)
          .maybeSingle();

        if (existingSeal) {
          const { data: updated, error: updateErr } = await supabase
            .from("digital_seals")
            .update({
              artist_approved_date: parsed.data.artist_approved_date,
              summary_ja: parsed.data.summary_ja,
              summary_en: parsed.data.summary_en,
              sha256_hash: sha256Hash,
              chain_status: "pending",
              ots_proof_base64: ots.otsProofBase64,
              tx_reference: txRef,
              verification_url: ots.verificationUrl,
              anchored_at: null,
            })
            .eq("id", existingSeal.id)
            .select("*")
            .single();

          if (updateErr) throw new Error(updateErr.message);
          revalidatePath("/", "layout");
          return NextResponse.json({ ok: true, seal: updated });
        }

        const { data: inserted, error: insertErr } = await supabase
          .from("digital_seals")
          .insert({
            artwork_id: artwork.id,
            seal_code: generateSealCode(),
            artist_approved_date: parsed.data.artist_approved_date,
            summary_ja: parsed.data.summary_ja,
            summary_en: parsed.data.summary_en,
            sha256_hash: sha256Hash,
            chain_status: "pending",
            ots_proof_base64: ots.otsProofBase64,
            tx_reference: txRef,
            verification_url: ots.verificationUrl,
            anchored_at: null,
          })
          .select("*")
          .single();

        if (insertErr) throw new Error(insertErr.message);
        revalidatePath("/", "layout");
        return NextResponse.json({ ok: true, seal: inserted });
      }

      case "refresh_seal_ots": {
        const parsed = idOnlySchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid seal id" }, { status: 400 });
        }

        const { data: seal, error: sealErr } = await supabase
          .from("digital_seals")
          .select("*")
          .eq("id", parsed.data.id)
          .maybeSingle();

        if (sealErr || !seal) {
          return NextResponse.json({ error: "Seal not found" }, { status: 404 });
        }

        if (!seal.ots_proof_base64) {
          const ots = await submitToOpenTimestamps(seal.sha256_hash);
          const { data: resubmitted, error: reErr } = await supabase
            .from("digital_seals")
            .update({
              ots_proof_base64: ots.otsProofBase64,
              tx_reference: ots.calendarUrl
                ? `OpenTimestamps submitted (${ots.calendarUrl})`
                : seal.tx_reference,
              verification_url: ots.verificationUrl,
            })
            .eq("id", seal.id)
            .select("*")
            .single();

          if (reErr) throw new Error(reErr.message);
          revalidatePath("/", "layout");
          return NextResponse.json({ ok: true, seal: resubmitted });
        }

        const check = await checkOpenTimestampsUpgrade(seal.ots_proof_base64);
        if (!check.confirmed) {
          return NextResponse.json({
            ok: true,
            confirmed: false,
            seal,
          });
        }

        const { data: confirmedSeal, error: confErr } = await supabase
          .from("digital_seals")
          .update({
            chain_status: "confirmed",
            ots_proof_base64: check.upgradedBase64,
            tx_reference: check.txReference,
            anchored_at: new Date().toISOString(),
          })
          .eq("id", seal.id)
          .select("*")
          .single();

        if (confErr) throw new Error(confErr.message);
        revalidatePath("/", "layout");
        return NextResponse.json({
          ok: true,
          confirmed: true,
          seal: confirmedSeal,
        });
      }

      case "update_inquiry": {
        const parsed = updateInquirySchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid inquiry update" },
            { status: 400 }
          );
        }

        const { data: existingRow, error: fetchErr } = await supabase
          .from("inquiries")
          .select("*")
          .eq("id", parsed.data.id)
          .maybeSingle();

        if (fetchErr || !existingRow) {
          return NextResponse.json(
            { error: "Inquiry not found" },
            { status: 404 }
          );
        }

        const baseUpdate: Record<string, unknown> = {
          last_contacted_at: new Date().toISOString(),
        };

        if (parsed.data.admin_note !== undefined) {
          if ("admin_notes" in existingRow) {
            baseUpdate.admin_notes = parsed.data.admin_note || null;
          } else if ("admin_note" in existingRow) {
            baseUpdate.admin_note = parsed.data.admin_note || null;
          } else if ("internal_note" in existingRow) {
            baseUpdate.internal_note = parsed.data.admin_note || null;
          } else if ("notes" in existingRow) {
            baseUpdate.notes = parsed.data.admin_note || null;
          }
        }

        // DBのCHECK制約名ゆれ（in_progress/replied, closed/completed）に安全対応
        const candidates =
          parsed.data.status === "in_progress"
            ? ["in_progress", "replied", "contacted"]
            : parsed.data.status === "closed"
              ? ["closed", "completed", "resolved"]
              : ["new"];

        let updatedRow: unknown = null;
        let lastError: string | null = null;

        for (const candidate of candidates) {
          const { data, error } = await supabase
            .from("inquiries")
            .update({ ...baseUpdate, status: candidate })
            .eq("id", parsed.data.id)
            .select("*")
            .single();

          if (!error) {
            updatedRow = data;
            lastError = null;
            break;
          }
          lastError = error.message;
          if (error.code !== "23514") break;
        }

        if (lastError || !updatedRow) {
          throw new Error(lastError || "Failed to update inquiry");
        }

        return NextResponse.json({ ok: true, inquiry: updatedRow });
      }

      case "redact_inquiry_pii": {
        const parsed = idOnlySchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        }

        const { data, error } = await supabase
          .from("inquiries")
          .update({
            customer_name: "[REDACTED]",
            customer_email: "redacted@invalid.local",
            message: null,
          })
          .eq("id", parsed.data.id)
          .select("*")
          .single();

        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true, inquiry: data });
      }

      case "update_settings": {
        const parsed = updateSettingsSchema.safeParse(payload);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid settings input" },
            { status: 400 }
          );
        }

        const rows = [
          {
            key: "usd_jpy_rate",
            value: { rate: parsed.data.usd_jpy_rate },
          },
          {
            key: "rate_updated_at",
            value: { date: parsed.data.rate_updated_at },
          },
          {
            key: "maintenance_mode",
            value: { enabled: parsed.data.maintenance_mode },
          },
        ];

        const { error } = await supabase
          .from("site_settings")
          .upsert(rows, { onConflict: "key" });

        if (error) throw new Error(error.message);
        revalidatePath("/", "layout");
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 }
        );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Admin action failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
