import { afterEach, describe, expect, it } from "vitest";
import { requireApiAuth } from "@/lib/apiAuth.server";

function request(headers: Record<string, string> = {}): Request {
  return new Request("https://app.example.com/api/generate-images", {
    method: "POST",
    headers,
  });
}

afterEach(() => {
  delete process.env.ORBI_API_ACCESS_TOKEN;
});

describe("requireApiAuth without a configured token", () => {
  it("allows requests with no Origin header (non-browser clients)", () => {
    expect(requireApiAuth(request({ host: "app.example.com" }))).toBeNull();
  });

  it("allows same-origin browser requests", () => {
    expect(
      requireApiAuth(
        request({
          host: "app.example.com",
          origin: "https://app.example.com",
        }),
      ),
    ).toBeNull();
  });

  it("rejects cross-origin browser requests", () => {
    const response = requireApiAuth(
      request({ host: "app.example.com", origin: "https://evil.example.net" }),
    );
    expect(response?.status).toBe(403);
  });

  it("respects x-forwarded-host behind a proxy", () => {
    expect(
      requireApiAuth(
        request({
          host: "internal:3000",
          "x-forwarded-host": "app.example.com",
          origin: "https://app.example.com",
        }),
      ),
    ).toBeNull();
  });
});

describe("requireApiAuth with ORBI_API_ACCESS_TOKEN", () => {
  it("rejects requests without the token", () => {
    process.env.ORBI_API_ACCESS_TOKEN = "secret-token";
    const response = requireApiAuth(request({ host: "app.example.com" }));
    expect(response?.status).toBe(401);
  });

  it("accepts the token via header", () => {
    process.env.ORBI_API_ACCESS_TOKEN = "secret-token";
    expect(
      requireApiAuth(
        request({
          host: "app.example.com",
          "x-orbi-access-token": "secret-token",
        }),
      ),
    ).toBeNull();
  });

  it("accepts the token via cookie", () => {
    process.env.ORBI_API_ACCESS_TOKEN = "secret-token";
    expect(
      requireApiAuth(
        request({
          host: "app.example.com",
          cookie: "orbi-access-token=secret-token; other=1",
        }),
      ),
    ).toBeNull();
  });

  it("rejects a wrong token", () => {
    process.env.ORBI_API_ACCESS_TOKEN = "secret-token";
    const response = requireApiAuth(
      request({
        host: "app.example.com",
        "x-orbi-access-token": "wrong",
      }),
    );
    expect(response?.status).toBe(401);
  });
});
