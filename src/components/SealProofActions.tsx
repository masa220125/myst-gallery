"use client";

import { Check, Copy, Download, ExternalLink, Printer } from "lucide-react";
import { useState } from "react";
import type { Locale } from "@/types/database";

interface SealProofActionsProps {
  locale: Locale;
  sealCode: string;
  sha256Hash: string;
  otsProofBase64: string | null;
  verificationUrl: string | null;
}

export function SealProofActions({
  locale,
  sealCode,
  sha256Hash,
  otsProofBase64,
  verificationUrl,
}: SealProofActionsProps) {
  const isJa = locale === "ja";
  const [copied, setCopied] = useState(false);

  async function handleCopyHash() {
    try {
      await navigator.clipboard.writeText(sha256Hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // クリップボード非対応環境では何もしない
    }
  }

  function handleDownloadOts() {
    if (!otsProofBase64) return;
    try {
      const binary = atob(otsProofBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${sealCode}.ots`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // 変換失敗時は無視
    }
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-sumi)] bg-[var(--color-sumi)] px-4 py-2.5 text-xs tracking-[0.12em] text-[var(--color-washi)] transition-shoji hover:border-[var(--color-hanko)] hover:bg-[var(--color-hanko)]"
      >
        <Printer size={14} />
        <span>{isJa ? "A4証明書として印刷" : "Print A4 Certificate"}</span>
      </button>

      <button
        type="button"
        onClick={handleCopyHash}
        className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-2.5 text-xs tracking-[0.08em] text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]"
      >
        {copied ? <Check size={14} className="text-[var(--color-hanko)]" /> : <Copy size={14} />}
        <span>
          {copied
            ? isJa
              ? "ハッシュ値をコピーしました"
              : "Hash Copied"
            : isJa
              ? "SHA-256をコピー"
              : "Copy SHA-256"}
        </span>
      </button>

      {otsProofBase64 && (
        <button
          type="button"
          onClick={handleDownloadOts}
          className="inline-flex cursor-pointer items-center gap-2 border border-[var(--color-border-strong)] bg-[var(--color-surface)] px-4 py-2.5 text-xs tracking-[0.08em] text-[var(--color-sumi)] transition-shoji hover:border-[var(--color-sumi)]"
        >
          <Download size={14} />
          <span>{isJa ? ".ots証明ファイルを保存" : "Download .ots Proof"}</span>
        </button>
      )}

      {verificationUrl && (
        <a
          href={verificationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 border border-[var(--color-border)] bg-[var(--color-washi)] px-4 py-2.5 text-xs tracking-[0.08em] text-[var(--color-sumi-muted)] transition-shoji hover:border-[var(--color-sumi)] hover:text-[var(--color-sumi)]"
        >
          <span>{isJa ? "外部検証ツールを開く" : "Verify Externally"}</span>
          <ExternalLink size={13} />
        </a>
      )}
    </div>
  );
}
