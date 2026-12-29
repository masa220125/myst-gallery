"use client";

import { ArrowDown, MessageCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { AnalyticsEventName, Locale } from "@/types/database";

interface ArtworkActionLinksProps {
  artworkId: string;
  locale: Locale;
  sealCode: string | null;
  whatsappUrl: string | null;
  isSold: boolean;
}

export function ArtworkActionLinks({
  artworkId,
  locale,
  sealCode,
  whatsappUrl,
  isSold,
}: ArtworkActionLinksProps) {
  const isJa = locale === "ja";

  function trackEvent(eventName: AnalyticsEventName) {
    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: eventName,
        artwork_id: artworkId,
        locale,
      }),
      keepalive: true,
    }).catch(() => {});
  }

  return (
    <div className="space-y-3">
      {/* 相談フォームへの主導線（売約済み時はアーカイブ案内へ） */}
      <a
        href="#inquiry-section"
        className="flex w-full items-center justify-center gap-2 border border-[var(--color-hanko)] bg-[var(--color-hanko)] px-6 py-3.5 text-xs tracking-[0.14em] text-[var(--color-washi)] uppercase transition-shoji hover:bg-[var(--color-hanko-hover)]"
      >
        <span>
          {isSold
            ? isJa
              ? "類似作品・制作相談を問い合わせる"
              : "Inquire About Similar Works"
            : isJa
              ? "この作品について購入相談する"
              : "Inquire About This Work"}
        </span>
        <ArrowDown size={14} />
      </a>

      {/* WhatsApp補助CTA（環境変数設定時のみ表示） */}
      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent("click_whatsapp_cta")}
          className="flex w-full items-center justify-center gap-2 border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-6 py-3 text-xs tracking-[0.12em] text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]"
        >
          <MessageCircle size={15} />
          <span>
            {isJa
              ? "WhatsAppで直接相談する（補助窓口）"
              : "Message via WhatsApp"}
          </span>
        </a>
      )}

      {/* デジタル落款（作家承認履歴）への導線 */}
      {sealCode && (
        <Link
          href={`/${locale}/seals/${sealCode}`}
          onClick={() => trackEvent("click_digital_seal")}
          className="flex w-full items-center justify-between border border-[var(--color-border)] bg-[var(--color-washi)] px-4 py-3 text-xs text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-hanko)] hover:text-[var(--color-hanko)]"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck size={15} className="text-[var(--color-hanko)]" />
            <span>
              {isJa
                ? "デジタル落款（承認履歴・改ざん防止証明）を見る"
                : "View Digital Seal (Provenance Record)"}
            </span>
          </span>
          <span className="font-mono text-[11px] text-[var(--color-sumi-muted)]">
            {sealCode}
          </span>
        </Link>
      )}
    </div>
  );
}
