import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {data,error}=await supabase.auth.getClaims();
  if((error||!data?.claims?.sub)&&/^\/record\/[0-9a-f-]{36}$/i.test(request.nextUrl.pathname)) {
    const login=new URL("/login",request.url);login.searchParams.set("next",request.nextUrl.pathname);
    const response=NextResponse.redirect(login);
    supabaseResponse.cookies.getAll().forEach(cookie=>response.cookies.set(cookie));
    return response;
  }
  return supabaseResponse;
}
