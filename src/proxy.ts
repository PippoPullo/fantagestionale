import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Rinnova in silenzio la sessione a ogni visita: chi è entrato una volta resta collegato.
export async function proxy(request: NextRequest) {
  let risposta = NextResponse.next({ request });
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return risposta;
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista, headers) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        risposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => risposta.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => risposta.headers.set(k, v));
      },
    },
  });
  await sb.auth.getUser();
  return risposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/ping).*)"],
};
