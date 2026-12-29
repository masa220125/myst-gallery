import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  Artist,
  Artwork,
  ArtworkCategory,
  ArtworkMedia,
  ArtworkWithRelations,
  DigitalSeal,
  SiteRuntimeSettings,
} from "@/types/database";

const PUBLIC_STATUSES = ["available", "on_hold", "sold"] as const;

const DEFAULT_RUNTIME_SETTINGS: SiteRuntimeSettings = {
  usdJpyRate: 150,
  rateUpdatedAt: "2026-12-29",
  maintenanceMode: false,
};

function sortMedia(media: ArtworkMedia[] | null | undefined): ArtworkMedia[] {
  if (!Array.isArray(media)) return [];
  return [...media].sort((a, b) => a.sort_order - b.sort_order);
}

export function normalizeSeal(
  seals: DigitalSeal | DigitalSeal[] | null | undefined
): DigitalSeal | null {
  if (!seals) return null;
  if (Array.isArray(seals)) return seals[0] ?? null;
  return seals;
}

function normalizeArtworkRow(row: Record<string, unknown>): ArtworkWithRelations {
  const rawArtist = row.artists ?? row.artist ?? null;
  const artist = Array.isArray(rawArtist)
    ? ((rawArtist[0] as Artist | undefined) ?? null)
    : ((rawArtist as Artist | null) ?? null);

  const media = sortMedia(row.artwork_media as ArtworkMedia[] | undefined);
  const seal = normalizeSeal(
    row.digital_seals as DigitalSeal | DigitalSeal[] | null | undefined
  );

  return {
    ...(row as unknown as Artwork),
    artist,
    artwork_media: media,
    digital_seals: seal,
  };
}

/**
 * サイト運用設定（参考為替レート・更新日・メンテナンスモード）を取得
 */
export async function getSiteRuntimeSettings(): Promise<SiteRuntimeSettings> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("site_settings")
      .select("key, value")
      .in("key", ["usd_jpy_rate", "rate_updated_at", "maintenance_mode"]);

    if (error || !data) {
      return DEFAULT_RUNTIME_SETTINGS;
    }

    const result: SiteRuntimeSettings = { ...DEFAULT_RUNTIME_SETTINGS };

    for (const row of data) {
      const val = row.value as Record<string, unknown> | null;
      if (!val) continue;

      if (row.key === "usd_jpy_rate" && typeof val.rate === "number" && val.rate > 0) {
        result.usdJpyRate = val.rate;
      } else if (row.key === "rate_updated_at" && typeof val.date === "string") {
        result.rateUpdatedAt = val.date;
      } else if (row.key === "maintenance_mode" && typeof val.enabled === "boolean") {
        result.maintenanceMode = val.enabled;
      }
    }

    return result;
  } catch {
    return DEFAULT_RUNTIME_SETTINGS;
  }
}

/**
 * トップページ用の厳選作品（最大6点）を取得
 */
export async function getFeaturedArtworks(): Promise<ArtworkWithRelations[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("artworks")
      .select(
        `
        *,
        artists (*),
        artwork_media (*),
        digital_seals (*)
      `
      )
      .in("status", [...PUBLIC_STATUSES])
      .eq("is_featured", true)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(6);

    if (error || !data) return [];
    return data.map((row) => normalizeArtworkRow(row as Record<string, unknown>));
  } catch {
    return [];
  }
}

/**
 * 公開作品一覧を取得（ジャンル絞り込み対応）
 */
export async function getPublicArtworks(
  category?: ArtworkCategory
): Promise<ArtworkWithRelations[]> {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from("artworks")
      .select(
        `
        *,
        artists (*),
        artwork_media (*),
        digital_seals (*)
      `
      )
      .in("status", [...PUBLIC_STATUSES])
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (category) {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data.map((row) => normalizeArtworkRow(row as Record<string, unknown>));
  } catch {
    return [];
  }
}

/**
 * 作品番号（artwork_code）で公開作品詳細を1件取得
 */
export async function getPublicArtworkByCode(
  artworkCode: string
): Promise<ArtworkWithRelations | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("artworks")
      .select(
        `
        *,
        artists (*),
        artwork_media (*),
        digital_seals (*)
      `
      )
      .eq("artwork_code", artworkCode)
      .in("status", [...PUBLIC_STATUSES])
      .maybeSingle();

    if (error || !data) return null;
    return normalizeArtworkRow(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

export interface PublicDigitalSealDetail {
  seal: DigitalSeal;
  artwork: ArtworkWithRelations;
}

/**
 * 公開用デジタル落款コード（seal_code）で証明データを1件取得
 */
export async function getPublicDigitalSealByCode(
  sealCode: string
): Promise<PublicDigitalSealDetail | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("digital_seals")
      .select(
        `
        *,
        artworks!inner (
          *,
          artists (*),
          artwork_media (*)
        )
      `
      )
      .eq("seal_code", sealCode)
      .in("artworks.status", [...PUBLIC_STATUSES])
      .maybeSingle();

    if (error || !data) return null;

    const rawArtwork = (data as Record<string, unknown>).artworks;
    const artworkObj = Array.isArray(rawArtwork) ? rawArtwork[0] : rawArtwork;
    if (!artworkObj) return null;

    const { artworks: _ignored, ...sealFields } = data as Record<string, unknown>;
    void _ignored;

    const seal = sealFields as unknown as DigitalSeal;
    const artwork = normalizeArtworkRow({
      ...(artworkObj as Record<string, unknown>),
      digital_seals: seal,
    });

    return { seal, artwork };
  } catch {
    return null;
  }
}

/**
 * sitemap.xml 用に公開中作品・落款のコード一覧を取得
 */
export async function getPublicSitemapEntries(): Promise<{
  artworks: { artwork_code: string; updated_at: string }[];
  seals: { seal_code: string; updated_at: string }[];
}> {
  try {
    const supabase = await createServerSupabaseClient();

    const [{ data: artworksData }, { data: sealsData }] = await Promise.all([
      supabase
        .from("artworks")
        .select("artwork_code, updated_at")
        .in("status", [...PUBLIC_STATUSES]),
      supabase
        .from("digital_seals")
        .select("seal_code, updated_at, artworks!inner(status)")
        .in("artworks.status", [...PUBLIC_STATUSES]),
    ]);

    return {
      artworks: (artworksData ?? []) as { artwork_code: string; updated_at: string }[],
      seals: ((sealsData ?? []) as { seal_code: string; updated_at: string }[]).map(
        (s) => ({
          seal_code: s.seal_code,
          updated_at: s.updated_at,
        })
      ),
    };
  } catch {
    return { artworks: [], seals: [] };
  }
}
