import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const providerError = request.nextUrl.searchParams.get("error");
  const requestedPath = request.nextUrl.searchParams.get("next");
  const nextPath =
    requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
      ? requestedPath
      : "/";

  if (providerError) {
    console.error(
      "Supabase OAuth provider returned an error:",
      providerError,
      request.nextUrl.searchParams.get("error_description"),
    );
    return NextResponse.redirect(
      new URL("/?auth_error=provider_failed", request.url),
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/?auth_error=callback_failed", request.url),
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Supabase OAuth callback failed:", error.message);
    return NextResponse.redirect(
      new URL("/?auth_error=callback_failed", request.url),
    );
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
