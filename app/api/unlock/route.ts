import { NextResponse } from "next/server";
import { ACCESS_TOKEN_COOKIE } from "@/lib/apiAuth.server";

export const runtime = "nodejs";

/**
 * Sets the access-token cookie for deployments protected by
 * ORBI_API_ACCESS_TOKEN. Visit /api/unlock?token=<token> once per browser.
 */
export async function GET(request: Request) {
  const configured = process.env.ORBI_API_ACCESS_TOKEN?.trim();

  if (!configured) {
    return NextResponse.json({
      unlocked: true,
      message: "No access token is configured; the API is open to same-origin use.",
    });
  }

  const url = new URL(request.url);
  const provided = url.searchParams.get("token")?.trim();

  if (provided !== configured) {
    return NextResponse.json(
      { error: "Invalid access token.", code: "INVALID_ACCESS_TOKEN" },
      { status: 401 },
    );
  }

  const response = NextResponse.redirect(new URL("/", request.url));
  response.cookies.set(ACCESS_TOKEN_COOKIE, configured, {
    httpOnly: true,
    sameSite: "strict",
    secure: url.protocol === "https:",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });

  return response;
}
