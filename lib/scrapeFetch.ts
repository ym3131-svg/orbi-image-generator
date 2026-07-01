export const SCRAPE_BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/137 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache",
};

export const SCRAPE_JSON_HEADERS: Record<string, string> = {
  ...SCRAPE_BROWSER_HEADERS,
  Accept: "application/json,text/javascript,*/*",
};

function headersToObject(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

export function normalizeScrapeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export type ScrapeFetchOptions = {
  headers?: Record<string, string>;
  timeoutMs?: number;
};

export async function fetchScrape(
  url: string,
  options: ScrapeFetchOptions = {},
): Promise<Response> {
  const normalizedUrl = normalizeScrapeUrl(url);
  const requestHeaders = options.headers ?? SCRAPE_BROWSER_HEADERS;

  const response = await fetch(normalizedUrl, {
    headers: requestHeaders,
    signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
    redirect: "follow",
  });

  console.log("[scrape]", {
    url: normalizedUrl,
    status: response.status,
    statusText: response.statusText,
    redirected: response.redirected,
    finalUrl: response.url,
    headers: headersToObject(response.headers),
  });

  console.log("[scrape] response meta", {
    status: response.status,
    server: response.headers.get("server"),
    cfRay: response.headers.get("cf-ray"),
    responseUrl: response.url,
  });

  return response;
}

export async function fetchScrapeHtml(
  url: string,
  options: ScrapeFetchOptions = {},
): Promise<{ html: string; finalUrl: string }> {
  const response = await fetchScrape(url, options);

  if (!response.ok) {
    const cfMitigated = response.headers.get("cf-mitigated");
    if (response.status === 403 && cfMitigated === "challenge") {
      throw new Error(
        "This website blocked automated access (Cloudflare challenge). Try a Shopify store or upload reference images manually.",
      );
    }

    throw new Error(
      `Failed to fetch page (${response.status} ${response.statusText}).`,
    );
  }

  return {
    html: await response.text(),
    finalUrl: response.url,
  };
}
