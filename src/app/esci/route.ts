import { NextResponse, type NextRequest } from "next/server";
import { clientServer } from "@/lib/sessione";

export async function POST(request: NextRequest) {
  const sb = await clientServer();
  await sb.auth.signOut();
  return NextResponse.redirect(new URL("/", request.nextUrl.origin), 303);
}
