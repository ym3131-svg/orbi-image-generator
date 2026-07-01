/**
 * One-off acquisition diagnostic — scrape → rank → download (no vision).
 * Usage: npx tsx scripts/acquisition-diagnostic.ts [productUrl]
 */
import { finalizeProductImages } from "../lib/productImageAssets";
import { downloadProductImages } from "../lib/productImageStorage";
import { rankProductImages } from "../lib/productImageRanking";
import { productSlugFromUrl } from "../lib/productMemory";
import { scrapeProduct } from "../lib/productScraper";

const productUrl =
  process.argv[2]?.trim() || "https://yoru.studio/products/nagare-pendant";

async function main() {
  console.log("[diagnostic] productUrl", productUrl);

  const scraped = await scrapeProduct(productUrl);
  const ranked = rankProductImages(scraped.images);
  const slug = productSlugFromUrl(productUrl, "diagnostic");
  const downloaded = finalizeProductImages(
    await downloadProductImages(slug, ranked),
  );

  const ext = scraped.extractionDiagnostics;
  const rejections = ext.candidates.filter((c) => !c.accepted);
  const byReason: Record<string, number> = {};
  for (const r of rejections) {
    const key = r.rejectionReason ?? "unknown";
    byReason[key] = (byReason[key] ?? 0) + 1;
  }

  console.log("\n=== ACQUISITION REPORT ===");
  console.log(
    JSON.stringify(
      {
        html: {
          shopifyJson: ext.rawSources.shopifyJson,
          jsonLd: ext.rawSources.jsonLd,
          productMedia: ext.rawSources.productMedia,
          gallery: ext.rawSources.gallery,
          htmlImages: ext.rawSources.htmlImages,
        },
        shopifyJs: {
          images: ext.shopifyJsProbe?.imagesFound ?? 0,
          media: ext.shopifyJsProbe?.mediaFound ?? 0,
          featured_image: ext.shopifyJsProbe?.hasFeaturedImage ?? false,
          ok: ext.shopifyJsProbe?.ok ?? false,
        },
        extraction: {
          preDedupeCandidates: ext.preDedupeCandidateCount,
          afterDedupeCandidates: ext.candidateCount,
          accepted: ext.acceptedCount,
          rejected: ext.rejectedCount,
        },
        rejectionsByReason: byReason,
        ranked: ranked.length,
        downloaded: downloaded.length,
        developerMode: {
          candidatesFound: ext.preDedupeCandidateCount,
          acceptedImages: ext.acceptedCount,
          downloadedImages: downloaded.length,
          shopifyJsCount: ext.shopifyJsProbe?.imagesFound ?? 0,
          rejectionBreakdown: ext.rejectionReasons,
          sourceCounts: ext.sourceCounts,
        },
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
