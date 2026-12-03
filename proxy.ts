import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./src/lib/supabase/env";

export async function proxy(request: NextRequest) {
  const { url, anonKey } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.getUser();
  if (error?.code === "refresh_token_already_used") {
    const authCookieNames = request.cookies
      .getAll()
      .map(({ name }) => name)
      .filter((name) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name));

    for (const name of authCookieNames) {
      request.cookies.delete(name);
    }

    response = NextResponse.next({ request });
    for (const name of authCookieNames) {
      response.cookies.delete(name);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
