const SCRAPE_BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/137 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache",
};

const TEST_SITES = [
  { label: "mudi.store", url: "https://mudi.store" },
  { label: "aesop.com", url: "https://www.aesop.com" },
  { label: "cos.com", url: "https://www.cos.com" },
  {
    label: "shopify hydrogen demo",
    url: "https://hydrogen-preview.myshopify.com",
  },
  {
    label: "shopify allbirds product",
    url: "https://www.allbirds.com/products/mens-tree-runners",
  },
];

function headersToObject(headers) {
  const out = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

async function testFetch(label, url) {
  console.log(`\n=== ${label} ===`);
  try {
    const response = await fetch(url, {
      headers: SCRAPE_BROWSER_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });

    console.log("[scrape]", {
      url,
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

    if (response.ok) {
      const html = await response.text();
      console.log("[test] ok", {
        label,
        htmlLength: html.length,
        hasShopifyCdn: html.includes("cdn.shopify.com"),
      });
    } else {
      const body = await response.text();
      console.log("[test] failed", {
        label,
        bodyPreview: body.slice(0, 200),
      });
    }
  } catch (error) {
    console.log("[test] error", {
      label,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

for (const site of TEST_SITES) {
  await testFetch(site.label, site.url);
}
