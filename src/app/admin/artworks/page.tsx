"use client";

import { createBrowserClient } from "@supabase/ssr";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  ImagePlus,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type ArtworkCategory = "flat_light" | "sculptural_functional";
type ArtworkStatus = "draft" | "available" | "on_hold" | "sold" | "archived";
type MediaType = "image" | "room_image" | "video";

interface AdminArtist {
  id: string;
  slug?: string;
  name_ja: string;
  name_en: string;
  region_ja: string;
  region_en: string;
  bio_ja: string;
  bio_en: string;
  is_public?: boolean;
}

interface AdminMedia {
  id: string;
  artwork_id: string;
  media_type: MediaType;
  url: string;
  poster_url: string | null;
  subtitle_en_url: string | null;
  subtitle_ja_url: string | null;
  alt_ja: string;
  alt_en: string;
  sort_order: number;
}

interface AdminSeal {
  id: string;
  artwork_id: string;
  seal_code: string;
  artist_approved_date: string;
  summary_ja: string;
  summary_en: string;
  payload_sha256: string;
  chain_status: "pending" | "confirmed";
  tx_reference: string | null;
  anchored_at: string | null;
}

interface AdminArtwork {
  id: string;
  artwork_code: string;
  artist_id: string | null;
  category: ArtworkCategory;
  status: ArtworkStatus;
  title_ja: string;
  title_en: string;
  story_ja: string;
  story_en: string;
  materials_ja: string;
  materials_en: string;
  dimensions_cm: string;
  dimensions_inch: string | null;
  weight_g: number | null;
  price_jpy: number;
  price_usd_override: number | null;
  shipping_note_ja: string;
  shipping_note_en: string;
  is_featured: boolean;
  display_order: number;
  artwork_media?: AdminMedia[] | null;
  digital_seals?: AdminSeal[] | AdminSeal | null;
}

const STATUS_BADGE: Record<
  ArtworkStatus,
  { label: string; className: string }
> = {
  available: {
    label: "販売中",
    className:
      "border-[var(--color-hanko)]/40 bg-[var(--color-hanko)]/10 text-[var(--color-hanko)]",
  },
  on_hold: {
    label: "商談中",
    className:
      "border-[var(--color-border-strong)] bg-[var(--color-washi)] text-[var(--color-sumi)]",
  },
  sold: {
    label: "成約済",
    className:
      "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]",
  },
  draft: {
    label: "下書き（非公開）",
    className:
      "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)]",
  },
  archived: {
    label: "アーカイブ（非公開）",
    className:
      "border-[var(--color-border)] bg-[var(--color-washi)] text-[var(--color-sumi-muted)]",
  },
};

function getBrowserSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createBrowserClient(url, anonKey);
}

function extractSeal(
  raw: AdminSeal[] | AdminSeal | null | undefined
): AdminSeal | null {
  if (!raw) return null;
  return Array.isArray(raw) ? (raw[0] ?? null) : raw;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AdminArtworksPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"artworks" | "artists">(
    "artworks"
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [artworks, setArtworks] = useState<AdminArtwork[]>([]);
  const [artists, setArtists] = useState<AdminArtist[]>([]);

  // 作品フォームステート
  const [selectedArtworkId, setSelectedArtworkId] = useState<string | null>(
    null
  );
  const [artworkCode, setArtworkCode] = useState("");
  const [artistId, setArtistId] = useState("");
  const [category, setCategory] = useState<ArtworkCategory>("flat_light");
  const [status, setStatus] = useState<ArtworkStatus>("draft");
  const [titleJa, setTitleJa] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [storyJa, setStoryJa] = useState("");
  const [storyEn, setStoryEn] = useState("");
  const [materialsJa, setMaterialsJa] = useState("");
  const [materialsEn, setMaterialsEn] = useState("");
  const [dimensionsCm, setDimensionsCm] = useState("");
  const [dimensionsInch, setDimensionsInch] = useState("");
  const [weightG, setWeightG] = useState("");
  const [priceJpy, setPriceJpy] = useState("0");
  const [priceUsdOverride, setPriceUsdOverride] = useState("");
  const [shippingNoteJa, setShippingNoteJa] = useState("");
  const [shippingNoteEn, setShippingNoteEn] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [displayOrder, setDisplayOrder] = useState("0");

  // メディア追加フォームステート
  const [mediaType, setMediaType] = useState<MediaType>("image");
  const [mediaUrl, setMediaUrl] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [subtitleEnUrl, setSubtitleEnUrl] = useState("");
  const [subtitleJaUrl, setSubtitleJaUrl] = useState("");
  const [mediaAltJa, setMediaAltJa] = useState("");
  const [mediaAltEn, setMediaAltEn] = useState("");
  const [mediaSortOrder, setMediaSortOrder] = useState("0");

  // デジタル落款フォームステート
  const [sealApprovedDate, setSealApprovedDate] = useState(todayIsoDate());
  const [sealSummaryJa, setSealSummaryJa] = useState("");
  const [sealSummaryEn, setSealSummaryEn] = useState("");

  // 作家フォームステート
  const [selectedArtistId, setSelectedArtistId] = useState<string | null>(null);
  const [artistNameJa, setArtistNameJa] = useState("");
  const [artistNameEn, setArtistNameEn] = useState("");
  const [artistRegionJa, setArtistRegionJa] = useState("");
  const [artistRegionEn, setArtistRegionEn] = useState("");
  const [artistBioJa, setArtistBioJa] = useState("");
  const [artistBioEn, setArtistBioEn] = useState("");

  const populateArtworkForm = useCallback((aw: AdminArtwork | null) => {
    if (!aw) {
      setSelectedArtworkId(null);
      setArtworkCode("");
      setArtistId("");
      setCategory("flat_light");
      setStatus("draft");
      setTitleJa("");
      setTitleEn("");
      setStoryJa("");
      setStoryEn("");
      setMaterialsJa("");
      setMaterialsEn("");
      setDimensionsCm("");
      setDimensionsInch("");
      setWeightG("");
      setPriceJpy("0");
      setPriceUsdOverride("");
      setShippingNoteJa("");
      setShippingNoteEn("");
      setIsFeatured(false);
      setDisplayOrder("0");
      setSealApprovedDate(todayIsoDate());
      setSealSummaryJa("");
      setSealSummaryEn("");
      return;
    }

    setSelectedArtworkId(aw.id);
    setArtworkCode(aw.artwork_code);
    setArtistId(aw.artist_id || "");
    setCategory(aw.category);
    setStatus(aw.status);
    setTitleJa(aw.title_ja);
    setTitleEn(aw.title_en);
    setStoryJa(aw.story_ja || "");
    setStoryEn(aw.story_en || "");
    setMaterialsJa(aw.materials_ja || "");
    setMaterialsEn(aw.materials_en || "");
    setDimensionsCm(aw.dimensions_cm || "");
    setDimensionsInch(aw.dimensions_inch || "");
    setWeightG(aw.weight_g !== null ? String(aw.weight_g) : "");
    setPriceJpy(String(aw.price_jpy));
    setPriceUsdOverride(
      aw.price_usd_override !== null ? String(aw.price_usd_override) : ""
    );
    setShippingNoteJa(aw.shipping_note_ja || "");
    setShippingNoteEn(aw.shipping_note_en || "");
    setIsFeatured(Boolean(aw.is_featured));
    setDisplayOrder(String(aw.display_order ?? 0));

    const seal = extractSeal(aw.digital_seals);
    setSealApprovedDate(seal?.artist_approved_date || todayIsoDate());
    setSealSummaryJa(seal?.summary_ja || "");
    setSealSummaryEn(seal?.summary_en || "");
  }, []);

  const populateArtistForm = useCallback((ar: AdminArtist | null) => {
    if (!ar) {
      setSelectedArtistId(null);
      setArtistNameJa("");
      setArtistNameEn("");
      setArtistRegionJa("");
      setArtistRegionEn("");
      setArtistBioJa("");
      setArtistBioEn("");
      return;
    }
    setSelectedArtistId(ar.id);
    setArtistNameJa(ar.name_ja);
    setArtistNameEn(ar.name_en);
    setArtistRegionJa(ar.region_ja || "");
    setArtistRegionEn(ar.region_en || "");
    setArtistBioJa(ar.bio_ja || "");
    setArtistBioEn(ar.bio_en || "");
  }, []);

  const loadData = useCallback(
    async (focusArtworkId?: string | null) => {
      try {
        const res = await fetch("/api/admin?resource=artworks", {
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
          artworks?: AdminArtwork[];
          artists?: AdminArtist[];
          error?: string;
        };

        if (!res.ok || !data.ok) {
          throw new Error(data.error || "データの取得に失敗しました。");
        }

        const nextArtworks = data.artworks ?? [];
        const nextArtists = data.artists ?? [];
        setArtworks(nextArtworks);
        setArtists(nextArtists);

        const targetId =
          focusArtworkId !== undefined ? focusArtworkId : selectedArtworkId;
        if (targetId) {
          const found = nextArtworks.find((a) => a.id === targetId) ?? null;
          populateArtworkForm(found);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "読み込みエラーが発生しました。"
        );
      } finally {
        setLoading(false);
      }
    },
    [populateArtworkForm, router, selectedArtworkId]
  );

  useEffect(() => {
    void loadData();
    // 初回マウント時のみ実行
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function postAdminAction<T = Record<string, unknown>>(
    action: string,
    payload: unknown
  ): Promise<T> {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, payload }),
    });

    const data = (await res.json().catch(() => ({}))) as T & {
      ok?: boolean;
      error?: string;
    };

    if (!res.ok || !data.ok) {
      throw new Error(data.error || "操作に失敗しました。");
    }
    return data;
  }

  async function handleSaveArtwork(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);

    if (!/^[A-Za-z0-9-_]{2,60}$/.test(artworkCode.trim())) {
      setErrorMsg(
        "作品番号は半角英数字・ハイフン・アンダースコア（2〜60文字）で入力してください（例: MYST-2026-001）。"
      );
      return;
    }

    setBusy(true);
    try {
      const result = await postAdminAction<{ artwork: AdminArtwork }>(
        "save_artwork",
        {
          id: selectedArtworkId,
          artwork_code: artworkCode.trim(),
          artist_id: artistId || null,
          category,
          status,
          title_ja: titleJa.trim(),
          title_en: titleEn.trim(),
          story_ja: storyJa.trim(),
          story_en: storyEn.trim(),
          materials_ja: materialsJa.trim(),
          materials_en: materialsEn.trim(),
          dimensions_cm: dimensionsCm.trim(),
          dimensions_inch: dimensionsInch.trim(),
          weight_g: weightG.trim()
            ? Math.max(0, Math.trunc(Number(weightG)))
            : null,
          price_jpy: Math.max(0, Math.trunc(Number(priceJpy) || 0)),
          price_usd_override: priceUsdOverride.trim()
            ? Math.max(0, Math.trunc(Number(priceUsdOverride)))
            : null,
          shipping_note_ja: shippingNoteJa.trim(),
          shipping_note_en: shippingNoteEn.trim(),
          is_featured: isFeatured,
          display_order: Math.trunc(Number(displayOrder) || 0),
        }
      );

      setNotice("作品情報を保存しました。");
      await loadData(result.artwork.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "保存に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteArtwork() {
    if (!selectedArtworkId) return;
    const confirmed = window.confirm(
      `作品「${titleJa || artworkCode}」を削除しますか？（紐づくメディア・デジタル落款も削除されます）`
    );
    if (!confirmed) return;

    setNotice(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      await postAdminAction("delete_artwork", { id: selectedArtworkId });
      populateArtworkForm(null);
      setNotice("作品を削除しました。");
      await loadData(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "削除に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(
    file: File,
    targetField: "url" | "poster" | "sub_en" | "sub_ja"
  ) {
    if (!artworkCode.trim()) {
      setErrorMsg("先に作品番号を入力して作品を保存してください。");
      return;
    }

    setNotice(null);
    setErrorMsg(null);
    setUploadingField(targetField);

    try {
      const signed = await postAdminAction<{
        bucket: string;
        path: string;
        token: string;
        signedUrl: string;
        publicUrl: string;
      }>("create_upload_url", {
        artwork_code: artworkCode.trim(),
        file_name: file.name,
      });

      const supabase = getBrowserSupabase();
      if (supabase) {
        const { error: upErr } = await supabase.storage
          .from(signed.bucket)
          .uploadToSignedUrl(signed.path, signed.token, file, {
            contentType: file.type || "application/octet-stream",
            upsert: true,
          });
        if (upErr) throw new Error(upErr.message);
      } else {
        const putRes = await fetch(signed.signedUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error("ストレージへのアップロードに失敗しました。");
        }
      }

      if (targetField === "url") setMediaUrl(signed.publicUrl);
      if (targetField === "poster") setPosterUrl(signed.publicUrl);
      if (targetField === "sub_en") setSubtitleEnUrl(signed.publicUrl);
      if (targetField === "sub_ja") setSubtitleJaUrl(signed.publicUrl);

      setNotice(
        `ファイル「${file.name}」をアップロードしました。続けて「メディアを追加登録」を押してください。`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "アップロードに失敗しました。"
      );
    } finally {
      setUploadingField(null);
    }
  }

  async function handleAddMedia(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedArtworkId) return;

    setNotice(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      await postAdminAction("add_media", {
        artwork_id: selectedArtworkId,
        media_type: mediaType,
        url: mediaUrl.trim(),
        poster_url: posterUrl.trim() || null,
        subtitle_en_url: subtitleEnUrl.trim() || null,
        subtitle_ja_url: subtitleJaUrl.trim() || null,
        alt_ja: mediaAltJa.trim(),
        alt_en: mediaAltEn.trim(),
        sort_order: Math.trunc(Number(mediaSortOrder) || 0),
      });

      setMediaUrl("");
      setPosterUrl("");
      setSubtitleEnUrl("");
      setSubtitleJaUrl("");
      setMediaAltJa("");
      setMediaAltEn("");
      setNotice("メディアを作品に追加しました。");
      await loadData(selectedArtworkId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "メディア追加に失敗しました。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMedia(mediaId: string) {
    if (!selectedArtworkId) return;
    setNotice(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      await postAdminAction("delete_media", { id: mediaId });
      setNotice("メディアを削除しました。");
      await loadData(selectedArtworkId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "メディア削除に失敗しました。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleIssueSeal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedArtworkId) return;

    setNotice(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      await postAdminAction("issue_digital_seal", {
        artwork_id: selectedArtworkId,
        artist_approved_date: sealApprovedDate,
        summary_ja: sealSummaryJa.trim(),
        summary_en: sealSummaryEn.trim(),
      });
      setNotice(
        "デジタル落款を発行し、OpenTimestampsへハッシュを送信しました。"
      );
      await loadData(selectedArtworkId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "デジタル落款の発行に失敗しました。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshSealOts(sealId: string) {
    if (!selectedArtworkId) return;
    setNotice(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await postAdminAction<{ confirmed?: boolean }>(
        "refresh_seal_ots",
        { id: sealId }
      );
      setNotice(
        res.confirmed
          ? "Bitcoinブロックチェーンへの記録確定（Confirmed）を確認・更新しました。"
          : "まだブロックチェーン確定待ち（Pending）です。数時間〜1日後に自動または手動で再確認できます。"
      );
      await loadData(selectedArtworkId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "確定状態の確認に失敗しました。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveArtist(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await postAdminAction<{ artist: AdminArtist }>(
        "save_artist",
        {
          id: selectedArtistId,
          name_ja: artistNameJa.trim(),
          name_en: artistNameEn.trim(),
          region_ja: artistRegionJa.trim(),
          region_en: artistRegionEn.trim(),
          bio_ja: artistBioJa.trim(),
          bio_en: artistBioEn.trim(),
          is_public: true,
        }
      );
      setNotice("作家情報を保存しました。");
      await loadData();
      populateArtistForm(res.artist);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "作家の保存に失敗しました。"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteArtist(id: string, name: string) {
    if (!window.confirm(`作家「${name}」を削除しますか？`)) return;
    setNotice(null);
    setErrorMsg(null);
    setBusy(true);
    try {
      await postAdminAction("delete_artist", { id });
      if (selectedArtistId === id) populateArtistForm(null);
      setNotice("作家を削除しました。");
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "作家の削除に失敗しました。"
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-[var(--color-sumi-muted)]">
        データを読み込んでいます...
      </div>
    );
  }

  const currentArtwork =
    artworks.find((a) => a.id === selectedArtworkId) ?? null;
  const currentMedia = [...(currentArtwork?.artwork_media ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );
  const currentSeal = extractSeal(currentArtwork?.digital_seals);

  const isPublicStatus =
    status === "available" || status === "on_hold" || status === "sold";

  return (
    <div className="space-y-8">
      {/* ヘッダー＆タブ切替 */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--color-sumi-muted)] uppercase">
            CATALOG &amp; PROVENANCE
          </p>
          <h1 className="mt-1.5 font-ja-serif text-2xl font-normal text-[var(--color-sumi)] sm:text-3xl">
            作品・作家・デジタル落款の管理
          </h1>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("artworks")}
            className={`cursor-pointer border px-4 py-2 text-xs tracking-[0.08em] transition-shoji ${
              activeTab === "artworks"
                ? "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]"
                : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)] hover:text-[var(--color-sumi)]"
            }`}
          >
            作品・メディア・落款（{artworks.length}）
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("artists")}
            className={`inline-flex cursor-pointer items-center gap-1.5 border px-4 py-2 text-xs tracking-[0.08em] transition-shoji ${
              activeTab === "artists"
                ? "border-[var(--color-sumi)] bg-[var(--color-sumi)] text-[var(--color-washi)]"
                : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-sumi-muted)] hover:text-[var(--color-sumi)]"
            }`}
          >
            <Users size={13} />
            <span>作家管理（{artists.length}）</span>
          </button>
        </div>
      </div>

      {/* 通知・エラー表示 */}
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

      {/* タブ1：作品・メディア・デジタル落款 */}
      {activeTab === "artworks" && (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* 左：登録作品一覧 */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium tracking-[0.1em] text-[var(--color-sumi)]">
                登録作品一覧
              </h2>
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  setErrorMsg(null);
                  populateArtworkForm(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-3 py-1.5 text-[11px] tracking-[0.08em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)]"
              >
                <Plus size={13} />
                <span>新規作品</span>
              </button>
            </div>

            {artworks.length === 0 ? (
              <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-xs text-[var(--color-sumi-muted)]">
                まだ作品が登録されていません。右側のフォームから最初の作品を作成できます。
              </div>
            ) : (
              <ul className="max-h-[720px] divide-y divide-[var(--color-border)] overflow-y-auto border border-[var(--color-border)] bg-[var(--color-surface)]">
                {artworks.map((aw) => {
                  const selected = aw.id === selectedArtworkId;
                  const badge = STATUS_BADGE[aw.status] ?? STATUS_BADGE.draft;
                  const seal = extractSeal(aw.digital_seals);

                  return (
                    <li key={aw.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setNotice(null);
                          setErrorMsg(null);
                          populateArtworkForm(aw);
                        }}
                        className={`w-full cursor-pointer p-4 text-left transition-shoji ${
                          selected
                            ? "bg-[var(--color-washi)]"
                            : "hover:bg-[var(--color-washi)]/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-mono text-[11px] text-[var(--color-sumi-muted)]">
                            {aw.artwork_code}
                          </span>
                          <span
                            className={`border px-2 py-0.5 text-[10px] ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-medium text-[var(--color-sumi)]">
                          {aw.title_ja}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--color-sumi-muted)]">
                          {aw.title_en}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-sumi-muted)]">
                          <span className="font-mono">
                            ¥{aw.price_jpy.toLocaleString("en-US")}
                          </span>
                          {aw.is_featured && (
                            <span className="border border-[var(--color-border-strong)] px-1.5 py-0.2 text-[10px]">
                              厳選表示
                            </span>
                          )}
                          {seal && (
                            <span className="text-[10px] text-[var(--color-hanko)]">
                              落款:
                              {seal.chain_status === "confirmed"
                                ? "確定"
                                : "処理中"}
                            </span>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* 右：作品編集・メディア・デジタル落款 */}
          <div className="space-y-8 lg:col-span-8">
            {/* ① 基本情報フォーム */}
            <form
              onSubmit={handleSaveArtwork}
              className="space-y-5 border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                <h2 className="font-ja-serif text-lg font-normal text-[var(--color-sumi)]">
                  {selectedArtworkId
                    ? `作品の編集：${artworkCode}`
                    : "新規作品の作成"}
                </h2>

                {selectedArtworkId && isPublicStatus && (
                  <Link
                    href={`/ja/artworks/${artworkCode}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs text-[var(--color-sumi-muted)] hover:text-[var(--color-hanko)]"
                  >
                    <span>公開ページを確認</span>
                    <ExternalLink size={13} />
                  </Link>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    作品番号（半角英数）{" "}
                    <span className="text-[var(--color-hanko)]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="MYST-2026-001"
                    value={artworkCode}
                    onChange={(e) => setArtworkCode(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    公開・販売ステータス
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ArtworkStatus)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  >
                    <option value="draft">下書き（非公開）</option>
                    <option value="available">販売中（Available）</option>
                    <option value="on_hold">商談中（On Hold）</option>
                    <option value="sold">ご成約済み（Sold）</option>
                    <option value="archived">アーカイブ（非公開）</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    ジャンル区分
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ArtworkCategory)
                    }
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  >
                    <option value="flat_light">平面・軽量工芸</option>
                    <option value="sculptural_functional">立体・実用工芸</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[var(--color-sumi)]">
                    作家（アーティスト）
                  </label>
                  <select
                    value={artistId}
                    onChange={(e) => setArtistId(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  >
                    <option value="">（未選択 — 作家管理タブで追加可能）</option>
                    {artists.map((ar) => (
                      <option key={ar.id} value={ar.id}>
                        {ar.name_ja} / {ar.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    表示順（小さい順）
                  </label>
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-sumi)]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-hanko)]"
                />
                <span>トップページの「厳選作品（最大6点）」に掲載する</span>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    作品名（日本語）{" "}
                    <span className="text-[var(--color-hanko)]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={titleJa}
                    onChange={(e) => setTitleJa(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    作品名（英語）{" "}
                    <span className="text-[var(--color-hanko)]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    基準価格（日本円 JPY）{" "}
                    <span className="text-[var(--color-hanko)]">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={priceJpy}
                    onChange={(e) => setPriceJpy(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    USD固定価格（任意・空欄でレート自動換算）
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="自動換算"
                    value={priceUsdOverride}
                    onChange={(e) => setPriceUsdOverride(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    素材・技法（日本語）
                  </label>
                  <input
                    type="text"
                    value={materialsJa}
                    onChange={(e) => setMaterialsJa(e.target.value)}
                    placeholder="天然漆、欅、金粉"
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    素材・技法（英語）
                  </label>
                  <input
                    type="text"
                    value={materialsEn}
                    onChange={(e) => setMaterialsEn(e.target.value)}
                    placeholder="Natural urushi lacquer, keyaki wood, gold powder"
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    寸法（cm）
                  </label>
                  <input
                    type="text"
                    value={dimensionsCm}
                    onChange={(e) => setDimensionsCm(e.target.value)}
                    placeholder="H 24.0 × W 18.5 × D 18.5 cm"
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    寸法（inch・任意）
                  </label>
                  <input
                    type="text"
                    value={dimensionsInch}
                    onChange={(e) => setDimensionsInch(e.target.value)}
                    placeholder="9.4 × 7.3 × 7.3 in"
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    重量（g・任意）
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={weightG}
                    onChange={(e) => setWeightG(e.target.value)}
                    placeholder="850"
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    作品ストーリー・背景（日本語）
                  </label>
                  <textarea
                    rows={5}
                    value={storyJa}
                    onChange={(e) => setStoryJa(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs leading-relaxed"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    作品ストーリー・背景（英語）
                  </label>
                  <textarea
                    rows={5}
                    value={storyEn}
                    onChange={(e) => setStoryEn(e.target.value)}
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs leading-relaxed"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    梱包・配送メモ（日本語）
                  </label>
                  <textarea
                    rows={2}
                    value={shippingNoteJa}
                    onChange={(e) => setShippingNoteJa(e.target.value)}
                    placeholder="共箱（桐箱）・輸送保険付きにて発送"
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--color-sumi)]">
                    梱包・配送メモ（英語）
                  </label>
                  <textarea
                    rows={2}
                    value={shippingNoteEn}
                    onChange={(e) => setShippingNoteEn(e.target.value)}
                    placeholder="Ships in signed paulownia tomobako box with transit insurance."
                    className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-6 py-2.5 text-xs tracking-[0.12em] text-[var(--color-washi)] transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)] disabled:opacity-55"
                >
                  <Save size={14} />
                  <span>
                    {busy
                      ? "保存中..."
                      : selectedArtworkId
                        ? "作品情報を更新する"
                        : "作品を新規保存する"}
                  </span>
                </button>

                {selectedArtworkId && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteArtwork}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--color-border)] px-3.5 py-2 text-xs text-[var(--color-sumi-muted)] transition-shoji hover:border-[var(--color-hanko)] hover:text-[var(--color-hanko)]"
                  >
                    <Trash2 size={13} />
                    <span>この作品を削除</span>
                  </button>
                )}
              </div>
            </form>

            {/* ② メディア管理（作品保存後に利用可能） */}
            {selectedArtworkId ? (
              <section className="space-y-5 border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <div className="flex items-center gap-2 border-b border-[var(--color-border)] pb-4">
                  <ImagePlus size={17} className="text-[var(--color-hanko)]" />
                  <h2 className="font-ja-serif text-lg font-normal text-[var(--color-sumi)]">
                    写真・設置イメージ・工房動画（{currentMedia.length}件）
                  </h2>
                </div>

                {currentMedia.length > 0 && (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {currentMedia.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-3 border border-[var(--color-border)] bg-[var(--color-washi)] p-3 text-xs"
                      >
                        <div className="flex items-center gap-3 overflow-hidden">
                          {m.media_type === "video" ? (
                            <div className="flex h-12 w-16 shrink-0 items-center justify-center bg-[var(--color-sumi)] text-[var(--color-washi)]">
                              <Film size={16} />
                            </div>
                          ) : (
                            <img
                              src={m.url}
                              alt={m.alt_ja || artworkCode}
                              className="h-12 w-16 shrink-0 object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--color-sumi)]">
                              {m.media_type === "video"
                                ? "工房動画"
                                : m.media_type === "room_image"
                                  ? "設置イメージ"
                                  : "作品写真"}{" "}
                              <span className="font-mono text-[10px] text-[var(--color-sumi-muted)]">
                                (#{m.sort_order})
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-[var(--color-sumi-muted)]">
                              {m.alt_ja || m.url}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteMedia(m.id)}
                          className="shrink-0 cursor-pointer p-1.5 text-[var(--color-sumi-muted)] hover:text-[var(--color-hanko)]"
                          aria-label="メディアを削除"
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <form
                  onSubmit={handleAddMedia}
                  className="space-y-4 border-t border-[var(--color-border)] pt-4"
                >
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs text-[var(--color-sumi)]">
                        メディア種別
                      </label>
                      <select
                        value={mediaType}
                        onChange={(e) =>
                          setMediaType(e.target.value as MediaType)
                        }
                        className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                      >
                        <option value="image">作品写真</option>
                        <option value="room_image">設置イメージ写真</option>
                        <option value="video">工房動画（字幕対応）</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-[var(--color-sumi)]">
                        並び順（小さい順）
                      </label>
                      <input
                        type="number"
                        value={mediaSortOrder}
                        onChange={(e) => setMediaSortOrder(e.target.value)}
                        className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-xs"
                      />
                    </div>

                    <div className="flex items-end">
                      <label className="flex w-full cursor-pointer items-center justify-center gap-1.5 border border-[var(--color-border-strong)] bg-[var(--color-washi)] px-3 py-2 text-xs text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]">
                        <Upload size={13} />
                        <span>
                          {uploadingField === "url"
                            ? "アップロード中..."
                            : "端末からファイル選択"}
                        </span>
                        <input
                          type="file"
                          accept={
                            mediaType === "video" ? "video/*" : "image/*"
                          }
                          disabled={uploadingField !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleFileUpload(f, "url");
                            e.currentTarget.value = "";
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--color-sumi)]">
                      ファイルURL（アップロード時に自動入力）{" "}
                      <span className="text-[var(--color-hanko)]">*</span>
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://..."
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-xs"
                    />
                  </div>

                  {mediaType === "video" && (
                    <div className="space-y-3 border border-[var(--color-border)] bg-[var(--color-washi)]/60 p-4">
                      <p className="text-xs font-medium text-[var(--color-sumi)]">
                        動画用オプション（サムネイル画像・日英WebVTT字幕ファイル）
                      </p>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label className="block text-[11px] text-[var(--color-sumi-muted)]">
                            サムネイル画像（poster）
                          </label>
                          <input
                            type="url"
                            placeholder="https://..."
                            value={posterUrl}
                            onChange={(e) => setPosterUrl(e.target.value)}
                            className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 font-mono text-[11px]"
                          />
                          <label className="mt-1 inline-block cursor-pointer text-[11px] text-[var(--color-hanko)] underline">
                            {uploadingField === "poster"
                              ? "送信中..."
                              : "画像をアップロード"}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleFileUpload(f, "poster");
                                e.currentTarget.value = "";
                              }}
                            />
                          </label>
                        </div>

                        <div>
                          <label className="block text-[11px] text-[var(--color-sumi-muted)]">
                            英語字幕（.vtt）
                          </label>
                          <input
                            type="url"
                            placeholder="https://.../en.vtt"
                            value={subtitleEnUrl}
                            onChange={(e) => setSubtitleEnUrl(e.target.value)}
                            className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 font-mono text-[11px]"
                          />
                          <label className="mt-1 inline-block cursor-pointer text-[11px] text-[var(--color-hanko)] underline">
                            {uploadingField === "sub_en"
                              ? "送信中..."
                              : ".vttをアップロード"}
                            <input
                              type="file"
                              accept=".vtt,text/vtt"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleFileUpload(f, "sub_en");
                                e.currentTarget.value = "";
                              }}
                            />
                          </label>
                        </div>

                        <div>
                          <label className="block text-[11px] text-[var(--color-sumi-muted)]">
                            日本語字幕（.vtt）
                          </label>
                          <input
                            type="url"
                            placeholder="https://.../ja.vtt"
                            value={subtitleJaUrl}
                            onChange={(e) => setSubtitleJaUrl(e.target.value)}
                            className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 font-mono text-[11px]"
                          />
                          <label className="mt-1 inline-block cursor-pointer text-[11px] text-[var(--color-hanko)] underline">
                            {uploadingField === "sub_ja"
                              ? "送信中..."
                              : ".vttをアップロード"}
                            <input
                              type="file"
                              accept=".vtt,text/vtt"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleFileUpload(f, "sub_ja");
                                e.currentTarget.value = "";
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs text-[var(--color-sumi)]">
                        代替テキスト（日本語 alt）
                      </label>
                      <input
                        type="text"
                        value={mediaAltJa}
                        onChange={(e) => setMediaAltJa(e.target.value)}
                        placeholder="正面からの作品外観"
                        className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[var(--color-sumi)]">
                        代替テキスト（英語 alt）
                      </label>
                      <input
                        type="text"
                        value={mediaAltEn}
                        onChange={(e) => setMediaAltEn(e.target.value)}
                        placeholder="Front view of the lacquer vessel"
                        className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy || !mediaUrl}
                    className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-5 py-2.5 text-xs tracking-[0.1em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)] disabled:opacity-50"
                  >
                    <Plus size={14} />
                    <span>メディアを追加登録</span>
                  </button>
                </form>
              </section>
            ) : (
              <div className="border border-[var(--color-border)] bg-[var(--color-washi)] p-5 text-xs text-[var(--color-sumi-muted)]">
                ※作品を一度保存すると、続けて「写真・工房動画のアップロード」および「デジタル落款の発行」が表示され、登録できるようになります。
              </div>
            )}

            {/* ③ デジタル落款（作品保存後に利用可能） */}
            {selectedArtworkId && (
              <section className="space-y-5 border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck
                      size={18}
                      className="text-[var(--color-hanko)]"
                    />
                    <h2 className="font-ja-serif text-lg font-normal text-[var(--color-sumi)]">
                      デジタル落款（SHA-256・OpenTimestamps）
                    </h2>
                  </div>

                  {currentSeal && (
                    <Link
                      href={`/ja/seals/${currentSeal.seal_code}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 font-mono text-xs text-[var(--color-hanko)] hover:underline"
                    >
                      <span>{currentSeal.seal_code}</span>
                      <ExternalLink size={12} />
                    </Link>
                  )}
                </div>

                {currentSeal && (
                  <div className="space-y-3 border border-[var(--color-border)] bg-[var(--color-washi)] p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-medium text-[var(--color-sumi)]">
                        {currentSeal.chain_status === "confirmed" ? (
                          <>
                            <CheckCircle2
                              size={15}
                              className="text-[var(--color-hanko)]"
                            />
                            <span>Bitcoinブロックチェーン確定済み</span>
                          </>
                        ) : (
                          <>
                            <Clock
                              size={15}
                              className="text-[var(--color-sumi-muted)]"
                            />
                            <span>ブロックチェーン確定処理中（Pending）</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRefreshSealOts(currentSeal.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-3 py-1.5 text-[11px] text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]"
                      >
                        <RefreshCw size={12} />
                        <span>OTS確定状態を確認</span>
                      </button>
                    </div>

                    <p className="break-all font-mono text-[11px] text-[var(--color-sumi-muted)]">
                      SHA-256: {currentSeal.payload_sha256}
                    </p>
                  </div>
                )}

                <form onSubmit={handleIssueSeal} className="space-y-4">
                  <div className="max-w-xs">
                    <label className="block text-xs text-[var(--color-sumi)]">
                      作家承認日（YYYY-MM-DD）{" "}
                      <span className="text-[var(--color-hanko)]">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={sealApprovedDate}
                      onChange={(e) => setSealApprovedDate(e.target.value)}
                      className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 font-mono text-xs"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs text-[var(--color-sumi)]">
                        承認記録の概要（日本語）{" "}
                        <span className="text-[var(--color-hanko)]">*</span>
                      </label>
                      <textarea
                        rows={3}
                        required
                        placeholder="作家本人により制作年・素材・一点もの作品であることが確認・承認された記録。"
                        value={sealSummaryJa}
                        onChange={(e) => setSealSummaryJa(e.target.value)}
                        className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[var(--color-sumi)]">
                        承認記録の概要（英語）{" "}
                        <span className="text-[var(--color-hanko)]">*</span>
                      </label>
                      <textarea
                        rows={3}
                        required
                        placeholder="Record approved directly by the artisan confirming materials, studio origin, and singular status."
                        value={sealSummaryEn}
                        onChange={(e) => setSealSummaryEn(e.target.value)}
                        className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs leading-relaxed"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-5 py-2.5 text-xs tracking-[0.1em] text-[var(--color-washi)] transition-shoji hover:bg-[var(--color-hanko-hover)] disabled:opacity-50"
                  >
                    <ShieldCheck size={14} />
                    <span>
                      {currentSeal
                        ? "デジタル落款を再計算・更新する"
                        : "デジタル落款を発行する"}
                    </span>
                  </button>
                </form>
              </section>
            )}
          </div>
        </div>
      )}

      {/* タブ2：作家（アーティスト）管理 */}
      {activeTab === "artists" && (
        <div className="grid gap-8 lg:grid-cols-12">
          <aside className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium tracking-[0.1em] text-[var(--color-sumi)]">
                登録作家一覧
              </h2>
              <button
                type="button"
                onClick={() => populateArtistForm(null)}
                className="inline-flex cursor-pointer items-center gap-1 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-3 py-1.5 text-[11px] text-[var(--color-washi)]"
              >
                <Plus size={13} />
                <span>新規作家</span>
              </button>
            </div>

            {artists.length === 0 ? (
              <div className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-xs text-[var(--color-sumi-muted)]">
                まだ作家が登録されていません。
              </div>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] border border-[var(--color-border)] bg-[var(--color-surface)]">
                {artists.map((ar) => (
                  <li
                    key={ar.id}
                    className={`flex items-center justify-between gap-2 p-4 ${
                      selectedArtistId === ar.id ? "bg-[var(--color-washi)]" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => populateArtistForm(ar)}
                      className="flex-1 cursor-pointer text-left"
                    >
                      <p className="text-sm font-medium text-[var(--color-sumi)]">
                        {ar.name_ja}
                      </p>
                      <p className="text-xs text-[var(--color-sumi-muted)]">
                        {ar.name_en}
                        {ar.region_ja ? ` — ${ar.region_ja}` : ""}
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteArtist(ar.id, ar.name_ja)}
                      className="cursor-pointer p-1.5 text-[var(--color-sumi-muted)] hover:text-[var(--color-hanko)]"
                      aria-label="作家を削除"
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <form
            onSubmit={handleSaveArtist}
            className="space-y-4 border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:col-span-7"
          >
            <h2 className="border-b border-[var(--color-border)] pb-3 font-ja-serif text-lg font-normal text-[var(--color-sumi)]">
              {selectedArtistId ? "作家情報の編集" : "新規作家の登録"}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[var(--color-sumi)]">
                  作家名（日本語）{" "}
                  <span className="text-[var(--color-hanko)]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={artistNameJa}
                  onChange={(e) => setArtistNameJa(e.target.value)}
                  className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-sumi)]">
                  作家名（英語）{" "}
                  <span className="text-[var(--color-hanko)]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={artistNameEn}
                  onChange={(e) => setArtistNameEn(e.target.value)}
                  className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[var(--color-sumi)]">
                  産地・拠点（日本語）
                </label>
                <input
                  type="text"
                  placeholder="石川県輪島市"
                  value={artistRegionJa}
                  onChange={(e) => setArtistRegionJa(e.target.value)}
                  className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-sumi)]">
                  産地・拠点（英語）
                </label>
                <input
                  type="text"
                  placeholder="Wajima, Ishikawa"
                  value={artistRegionEn}
                  onChange={(e) => setArtistRegionEn(e.target.value)}
                  className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[var(--color-sumi)]">
                  略歴・紹介文（日本語）
                </label>
                <textarea
                  rows={5}
                  value={artistBioJa}
                  onChange={(e) => setArtistBioJa(e.target.value)}
                  className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs leading-relaxed"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-sumi)]">
                  略歴・紹介文（英語）
                </label>
                <textarea
                  rows={5}
                  value={artistBioEn}
                  onChange={(e) => setArtistBioEn(e.target.value)}
                  className="mt-1 w-full border border-[var(--color-border)] bg-[var(--color-washi)]/40 px-3 py-2 text-xs leading-relaxed"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-6 py-2.5 text-xs tracking-[0.12em] text-[var(--color-washi)] transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)] disabled:opacity-55"
              >
                <Save size={14} />
                <span>
                  {selectedArtistId ? "作家情報を更新する" : "作家を登録する"}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
