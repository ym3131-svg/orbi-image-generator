import { NextResponse } from "next/server";

const ACCESS_TOKEN_ENV = "ORBI_API_ACCESS_TOKEN";
export const ACCESS_TOKEN_HEADER = "x-orbi-access-token";
export const ACCESS_TOKEN_COOKIE = "orbi-access-token";

function configuredAccessToken(): string | null {
  const token = process.env[ACCESS_TOKEN_ENV]?.trim();
  return token || null;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;

  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      return decodeURIComponent(rest.join("=")) || null;
    }
  }

  return null;
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  // Non-browser clients (curl, server-side scripts) send no Origin header.
  // Without a configured access token we cannot distinguish them from the
  // local operator, so they are allowed — matching previous behavior.
  if (!origin) return true;

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Guards API routes against cross-site and third-party use.
 *
 * - When ORBI_API_ACCESS_TOKEN is set (recommended for public deployments),
 *   every request must present the token via the x-orbi-access-token header
 *   or the orbi-access-token cookie (set once via /api/unlock?token=...).
 * - When no token is configured (local single-user use), browser requests
 *   must be same-origin; behavior is otherwise unchanged.
 *
 * Returns an error response to send back, or null when the request may
 * proceed.
 */
export function requireApiAuth(request: Request): NextResponse | null {
  const token = configuredAccessToken();

  if (token) {
    const provided =
      request.headers.get(ACCESS_TOKEN_HEADER)?.trim() ||
      readCookie(request, ACCESS_TOKEN_COOKIE)?.trim();

    if (provided !== token) {
      return NextResponse.json(
        {
          error:
            "This ORBI deployment requires an access token. Open /api/unlock?token=<token> once to unlock this browser.",
          code: "ACCESS_TOKEN_REQUIRED",
        },
        { status: 401 },
      );
    }

    return null;
  }

  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin API requests are not allowed.", code: "FORBIDDEN_ORIGIN" },
      { status: 403 },
    );
  }

  return null;
}
