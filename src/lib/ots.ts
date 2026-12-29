/**
 * MYST GALLERY デジタル落款：
 * SHA-256ハッシュ生成 ＆ OpenTimestamps（Bitcoinアンカリング）連携ユーティリティ
 * ※証明対象ペイロードには買主の個人情報を絶対に含めない仕様
 */

const OTS_CALENDAR_SERVERS = [
  "https://a.pool.opentimestamps.org",
  "https://b.pool.opentimestamps.org",
  "https://alice.btc.calendar.opentimestamps.org",
  "https://bob.btc.calendar.opentimestamps.org",
] as const;

// OpenTimestamps ファイル形式の公式ヘッダー（\x00OpenTimestamps\x00\x00Proof\x00\xbf\x89\xe2\xe8\x84\xe8\x92\x94）+ バージョン1 + SHA256タグ(0x08)
const OTS_FILE_HEADER = new Uint8Array([
  0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61, 0x6d,
  0x70, 0x73, 0x00, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf, 0x89, 0xe2,
  0xe8, 0x84, 0xe8, 0x92, 0x94, 0x01, 0x08,
]);

// Bitcoinブロックアテステーションタグ（8バイト）
const BITCOIN_ATTESTATION_TAG = new Uint8Array([
  0x05, 0x88, 0x96, 0x0d, 0x73, 0xd7, 0x19, 0x01,
]);

export interface SealHashPayload {
  artworkCode: string;
  artistNameJa: string;
  artistNameEn: string;
  artistApprovedDate: string; // YYYY-MM-DD
  summaryJa: string;
  summaryEn: string;
}

/**
 * 推測困難な公開落款コード（例: SEAL-8F3K9A2M）を生成
 */
export function generateSealCode(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < bytes.length; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return `SEAL-${code}`;
}

/**
 * 証明対象の固定フィールドを正規化JSON化してSHA-256ハッシュ（hex）を算出
 */
export async function computeSealPayloadSha256(
  payload: SealHashPayload
): Promise<string> {
  const canonical = JSON.stringify({
    v: 1,
    artwork_code: payload.artworkCode.trim(),
    artist_name_ja: payload.artistNameJa.trim(),
    artist_name_en: payload.artistNameEn.trim(),
    artist_approved_date: payload.artistApprovedDate.trim(),
    summary_ja: payload.summaryJa.trim(),
    summary_en: payload.summaryEn.trim(),
  });

  const encoded = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return bytesToHex(new Uint8Array(digest));
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, arr) => sum + arr.length, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    merged.set(arr, offset);
    offset += arr.length;
  }
  return merged;
}

function containsSequence(haystack: Uint8Array, needle: Uint8Array): boolean {
  if (needle.length === 0 || haystack.length < needle.length) return false;
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

export interface OtsStampResult {
  success: boolean;
  otsProofBase64: string | null;
  calendarUrl: string | null;
  verificationUrl: string;
}

/**
 * OpenTimestamps カレンダーサーバーへSHA-256ダイジェストを提出（ガス代0円）
 */
export async function submitToOpenTimestamps(
  sha256Hex: string
): Promise<OtsStampResult> {
  const digestBytes = hexToBytes(sha256Hex);
  const verificationUrl = "https://opentimestamps.org/";

  for (const server of OTS_CALENDAR_SERVERS) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const res = await fetch(`${server}/digest`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/vnd.opentimestamps.v1",
        },
        body: digestBytes as unknown as BodyInit,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) continue;

      const timestampFragment = new Uint8Array(await res.arrayBuffer());
      if (timestampFragment.length === 0) continue;

      // 完全な .ots ファイルバイナリを組み立ててBase64保存
      const fullOtsBytes = concatBytes(
        OTS_FILE_HEADER,
        digestBytes,
        timestampFragment
      );

      return {
        success: true,
        otsProofBase64: bytesToBase64(fullOtsBytes),
        calendarUrl: server,
        verificationUrl,
      };
    } catch {
      // 次の公開カレンダーサーバーへフォールバック
      continue;
    }
  }

  return {
    success: false,
    otsProofBase64: null,
    calendarUrl: null,
    verificationUrl,
  };
}

/**
 * Pending状態の .ots 証明データからBitcoinブロック承認完了を確認・アップグレードする
 * （日次Cronバッチから呼び出し）
 */
export async function checkOpenTimestampsUpgrade(
  otsProofBase64: string
): Promise<{
  confirmed: boolean;
  upgradedBase64: string;
  txReference: string | null;
}> {
  const currentBytes = base64ToBytes(otsProofBase64);

  // すでにBitcoinアテステーションが含まれていれば確定済み
  if (containsSequence(currentBytes, BITCOIN_ATTESTATION_TAG)) {
    return {
      confirmed: true,
      upgradedBase64: otsProofBase64,
      txReference: "Bitcoin Block Anchored (OpenTimestamps Verified)",
    };
  }

  // .ots内のコミットメント（末尾32バイト付近）とカレンダーURLを抽出して照会
  const textDecoded = new TextDecoder("utf-8", { fatal: false }).decode(
    currentBytes
  );
  const urlMatch = textDecoded.match(/https:\/\/[a-zA-Z0-9.-]+/);
  if (!urlMatch) {
    return {
      confirmed: false,
      upgradedBase64: otsProofBase64,
      txReference: null,
    };
  }

  const calendarBase = urlMatch[0];
  // PendingAttestationの直前にあるコミットメントハッシュを直接照会できない場合はそのままpending維持
  const commitmentBytes = currentBytes.slice(
    OTS_FILE_HEADER.length,
    OTS_FILE_HEADER.length + 32
  );
  const commitmentHex = bytesToHex(commitmentBytes);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(`${calendarBase}/timestamp/${commitmentHex}`, {
      method: "GET",
      headers: {
        Accept: "application/vnd.opentimestamps.v1",
      },
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return {
        confirmed: false,
        upgradedBase64: otsProofBase64,
        txReference: null,
      };
    }

    const upgradedFragment = new Uint8Array(await res.arrayBuffer());
    if (containsSequence(upgradedFragment, BITCOIN_ATTESTATION_TAG)) {
      const upgradedFull = concatBytes(
        OTS_FILE_HEADER,
        commitmentBytes,
        upgradedFragment
      );
      return {
        confirmed: true,
        upgradedBase64: bytesToBase64(upgradedFull),
        txReference: `Bitcoin Block Anchored via ${calendarBase}`,
      };
    }
  } catch {
    // ネットワーク一時エラー時は次回Cronで再確認
  }

  return {
    confirmed: false,
    upgradedBase64: otsProofBase64,
    txReference: null,
  };
}
