import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_LOCALE,
  isValidLocale,
  LOCALE_COOKIE_NAME,
} from "@/lib/constants";
import type { Locale } from "@/types/database";

function detectLocaleFromHeader(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const primary =
    acceptLanguage.split(",")[0]?.split(";")[0]?.trim().toLowerCase() || "";
  if (primary.startsWith("ja")) {
    return "ja";
  }
  return "en";
}

function applyStagingNoIndex(request: NextRequest, response: NextResponse) {
  const host = request.headers.get("host") || "";
  if (host.endsWith(".pages.dev") || host.includes("staging.")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. ルート（/）アクセス時の言語自動判定（HTTP 307リダイレクト）
  if (pathname === "/") {
    const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
    const targetLocale: Locale =
      cookieLocale && isValidLocale(cookieLocale)
        ? cookieLocale
        : detectLocaleFromHeader(request.headers.get("accept-language"));

    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = `/${targetLocale}`;
    const response = NextResponse.redirect(redirectUrl, 307);
    return applyStagingNoIndex(request, response);
  }

  // 2. 管理画面（/admin/*）の認証・MFA入口ガード
  if (pathname.startsWith("/admin")) {
    let response = NextResponse.next({
      request: {
        headers: request.headers,
      },
    });
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return response;
    }

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options?: CookieOptions;
          }[]
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const isLoginPage = pathname === "/admin/login";

    if (!user && !isLoginPage) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }

    if (user && !isLoginPage) {
      const { data: aalData } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      // MFA登録済みなのに未通過（aal1）のときのみMFA認証ステップへ誘導
      if (aalData?.nextLevel === "aal2" && aalData?.currentLevel !== "aal2") {
        const mfaUrl = request.nextUrl.clone();
        mfaUrl.pathname = "/admin/login";
        mfaUrl.search = "?step=mfa";
        return NextResponse.redirect(mfaUrl);
      }
    }

    return response;
  }

  // 3. その他の公開ページ（検証環境のみnoindexを付与）
  const response = NextResponse.next();
  return applyStagingNoIndex(request, response);
}

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|vtt|mp4)$).*)",
  ],
};
