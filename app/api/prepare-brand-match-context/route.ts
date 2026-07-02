import { requireApiAuth } from "@/lib/apiAuth.server";
import { ensureError } from "@/lib/ensureError";
import { rankReferenceImages } from "@/lib/referenceImageRanking";
import { scrapeReferenceWebsite } from "@/lib/referenceWebsiteScraper";
import type { BrandMatchReferenceInput } from "@/lib/brandMatchScore";
import { NextResponse } from "next/server";

export type PrepareBrandMatchContextRequest = {
  visualDnaReferences: BrandMatchReferenceInput[];
};

export async function POST(request: Request) {
  const authError = requireApiAuth(request);
  if (authError) return authError;

  try {
    const body = (await request.json()) as PrepareBrandMatchContextRequest;
    const references = Array.isArray(body.visualDnaReferences)
      ? body.visualDnaReferences
      : [];

    if (references.length === 0) {
      return NextResponse.json(
        { error: "At least one Visual DNA reference is required." },
        { status: 400 },
      );
    }

    const sorted = [...references].sort((a, b) => b.weight - a.weight);
    const collected: string[] = [];

    for (const reference of sorted) {
      if (!reference.url?.trim()) continue;

      try {
        const scraped = await scrapeReferenceWebsite(reference.url.trim());
        const ranked = rankReferenceImages(scraped.images);
        for (const image of ranked) {
          if (!collected.includes(image.url)) {
            collected.push(image.url);
          }
        }
      } catch (error) {
        console.log("[prepare-brand-match-context] scrape failed", {
          url: reference.url,
          error: ensureError(error).message,
        });
      }

      if (collected.length >= 6) break;
    }

    if (collected.length === 0) {
      throw new Error(
        "No reference website images could be loaded for brand scoring.",
      );
    }

    return NextResponse.json({
      referenceImageUrls: collected.slice(0, 6),
    });
  } catch (error) {
    console.error("SERVER ERROR:", error);

    const err = ensureError(error);

    return Response.json(
      {
        error: err.message,
      },
      { status: 500 },
    );
  }
}
