import { parseProductPage, scrapeProduct } from "@/lib/productScraper";

export async function scrapeProductImages(productUrl: string): Promise<string[]> {
  const scraped = await scrapeProduct(productUrl);
  if (scraped.images.length === 0) {
    throw new Error(
      "No product gallery images were found on this page. Try a direct product URL with visible images.",
    );
  }
  return scraped.images;
}

export function extractProductImageUrls(
  html: string,
  pageUrl: string,
): string[] {
  return parseProductPage(html, pageUrl).images;
}
