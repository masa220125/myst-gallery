import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AdminAuthState {
  authorized: boolean;
  reason?: "unauthenticated" | "forbidden_email" | "mfa_required";
  userId?: string;
  email?: string;
  mfaEnrolled: boolean;
  mfaVerified: boolean;
}

function isAllowedAdminEmail(email: string | undefined): boolean {
  if (!email) return false;
  const allowlistRaw = process.env.ADMIN_ALLOWED_EMAILS || "";
  const allowlist = allowlistRaw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // 未設定の場合はSupabase Authに登録された管理者ユーザーを許可
  if (allowlist.length === 0) return true;
  return allowlist.includes(email.toLowerCase());
}

/**
 * 現在のセッションが管理者として有効か検証（API Route・Server Component共通）
 */
export async function getAdminAuthState(): Promise<AdminAuthState> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        authorized: false,
        reason: "unauthenticated",
        mfaEnrolled: false,
        mfaVerified: false,
      };
    }

    if (!isAllowedAdminEmail(user.email)) {
      return {
        authorized: false,
        reason: "forbidden_email",
        userId: user.id,
        email: user.email,
        mfaEnrolled: false,
        mfaVerified: false,
      };
    }

    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const currentLevel = aal?.currentLevel ?? "aal1";
    const nextLevel = aal?.nextLevel ?? "aal1";

    const mfaEnrolled = nextLevel === "aal2";
    const mfaVerified = currentLevel === "aal2";

    // MFA登録済みなのに未認証（aal1）の場合はMFA入力画面へ誘導
    if (mfaEnrolled && !mfaVerified) {
      return {
        authorized: false,
        reason: "mfa_required",
        userId: user.id,
        email: user.email,
        mfaEnrolled: true,
        mfaVerified: false,
      };
    }

    return {
      authorized: true,
      userId: user.id,
      email: user.email,
      mfaEnrolled,
      mfaVerified,
    };
  } catch {
    return {
      authorized: false,
      reason: "unauthenticated",
      mfaEnrolled: false,
      mfaVerified: false,
    };
  }
}

/**
 * 管理画面ページ用ガード：未認証ならログイン画面へリダイレクト
 */
export async function requireAdminPage(): Promise<AdminAuthState> {
  const state = await getAdminAuthState();
  if (!state.authorized) {
    const query =
      state.reason === "mfa_required"
        ? "?step=mfa"
        : state.reason === "forbidden_email"
          ? "?error=forbidden"
          : "";
    redirect(`/admin/login${query}`);
  }
  return state;
}
