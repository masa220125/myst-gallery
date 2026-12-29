"use client";

import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ArtworkMedia, Locale } from "@/types/database";

interface ArtworkMediaGalleryProps {
  artworkId: string;
  artworkCode: string;
  title: string;
  media: ArtworkMedia[];
  locale: Locale;
}

export function ArtworkMediaGallery({
  artworkId,
  artworkCode,
  title,
  media,
  locale,
}: ArtworkMediaGalleryProps) {
  const isJa = locale === "ja";
  const [selectedIndex, setSelectedIndex] = useState(0);
  const viewTrackedRef = useRef(false);
  const videoTrackedRef = useRef(false);

  // 作品詳細の閲覧イベント（view_artwork）をマウント時に1回だけ匿名送信
  useEffect(() => {
    if (viewTrackedRef.current) return;
    viewTrackedRef.current = true;

    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: "view_artwork",
        artwork_id: artworkId,
        locale,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [artworkId, locale]);

  function handleVideoPlay() {
    if (videoTrackedRef.current) return;
    videoTrackedRef.current = true;

    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: "play_craft_video",
        artwork_id: artworkId,
        locale,
      }),
      keepalive: true,
    }).catch(() => {});
  }

  function getMediaTypeLabel(type: ArtworkMedia["media_type"]) {
    if (type === "video") return isJa ? "工房動画" : "Studio Film";
    if (type === "room_image") return isJa ? "設置イメージ" : "In Situ";
    return isJa ? "作品写真" : "Artwork";
  }

  if (media.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center border border-[var(--color-border)] bg-[var(--color-skeleton)] text-xs tracking-[0.16em] text-[var(--color-sumi-muted)]">
        {artworkCode}
      </div>
    );
  }

  const active = media[selectedIndex] ?? media[0];
  const activeAlt = isJa ? active.alt_ja || title : active.alt_en || title;

  return (
    <div className="space-y-4">
      {/* メイン表示枠（比率固定でCLSゼロ） */}
      <div className="relative aspect-[4/3] w-full overflow-hidden border border-[var(--color-border)] bg-[var(--color-skeleton)]">
        {active.media_type === "video" ? (
          <video
            key={active.id}
            src={active.url}
            poster={active.poster_url || undefined}
            controls
            playsInline
            preload="metadata"
            onPlay={handleVideoPlay}
            className="h-full w-full bg-[var(--color-sumi)] object-contain"
          >
            {active.subtitle_en_url && (
              <track
                kind="subtitles"
                src={active.subtitle_en_url}
                srcLang="en"
                label="English"
                default={locale === "en"}
              />
            )}
            {active.subtitle_ja_url && (
              <track
                kind="subtitles"
                src={active.subtitle_ja_url}
                srcLang="ja"
                label="日本語"
                default={locale === "ja"}
              />
            )}
          </video>
        ) : (
          <img
            key={active.id}
            src={active.url}
            alt={activeAlt}
            decoding="async"
            className="h-full w-full object-cover"
          />
        )}

        <span className="pointer-events-none absolute top-3 left-3 border border-[var(--color-border)] bg-[var(--color-washi)]/92 px-2.5 py-1 text-[11px] tracking-[0.1em] text-[var(--color-sumi)]">
          {getMediaTypeLabel(active.media_type)}
        </span>
      </div>

      {/* サムネイル一覧（複数メディアがある場合のみ表示） */}
      {media.length > 1 && (
        <div
          className="grid grid-cols-4 gap-2.5 sm:grid-cols-5 sm:gap-3"
          role="tablist"
          aria-label={isJa ? "作品メディア切替" : "Artwork media selector"}
        >
          {media.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            const thumbSrc =
              item.media_type === "video" ? item.poster_url : item.url;
            const thumbAlt = isJa ? item.alt_ja || title : item.alt_en || title;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedIndex(idx)}
                className={`relative aspect-[4/3] cursor-pointer overflow-hidden border bg-[var(--color-skeleton)] transition-shoji ${
                  isSelected
                    ? "border-[var(--color-hanko)] opacity-100"
                    : "border-[var(--color-border)] opacity-75 hover:opacity-100"
                }`}
              >
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={thumbAlt}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-[10px] text-[var(--color-sumi-muted)]">
                    {getMediaTypeLabel(item.media_type)}
                  </span>
                )}

                {item.media_type === "video" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-[var(--color-sumi)]/35 text-[var(--color-washi)]">
                    <Play size={16} fill="currentColor" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
