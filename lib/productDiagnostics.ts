import {
  hasExactProductAsset,
  getPrimaryProductImage,
  validateExactProductRequirements,
  type ExactProductAsset,
} from "@/lib/exactProduct";
import type { GenerationJob } from "@/lib/generationJobs";
import { getSourceOfTruthImages } from "@/lib/productImageAssets";
import type { ProductAnalysisDiagnostics } from "@/lib/productAnalysisDiagnostics";
import { extractionDiagnosticsSummary } from "@/lib/productAnalysisDiagnostics";
import {
  hasProductMemory,
  type ProductImage,
  type ProductMemory,
} from "@/lib/productMemory";
import { buildProductPreservationStatus } from "@/lib/productPreservation";
import {
  hasProductVisualDna,
  type ProductVisualDna,
} from "@/lib/productVisualDna";

export type DiagnosticStatus = "pass" | "warning" | "failure";

export type DiagnosticCheck = {
  label: string;
  value: string;
  status: DiagnosticStatus;
  hint?: string;
};

export type DiagnosticSection = {
  id: string;
  title: string;
  checks: DiagnosticCheck[];
  status: DiagnosticStatus;
};

export type ProductDiagnosticsReport = {
  sections: DiagnosticSection[];
  overallStatus: DiagnosticStatus;
  exactProductBlockers: string[];
  summary: string;
};

export type ProductDiagnosticsInput = {
  id: string;
  name: string;
  productUrl: string;
  productImages: ProductImage[];
  productVisualDna: ProductVisualDna;
  productMemory: ProductMemory;
  exactProductAsset: ExactProductAsset;
  lastAnalyzed: string;
  analysisDiagnostics?: ProductAnalysisDiagnostics;
  workspaceImageCount: number;
  localStorageImageCount: number | null;
  generationJobs: GenerationJob[];
  workspaceName: string;
};

const CONFIDENCE_WARNING_THRESHOLD = 75;

function worstStatus(statuses: DiagnosticStatus[]): DiagnosticStatus {
  if (statuses.includes("failure")) return "failure";
  if (statuses.includes("warning")) return "warning";
  return "pass";
}

function sectionStatus(checks: DiagnosticCheck[]): DiagnosticStatus {
  return worstStatus(checks.map((check) => check.status));
}

function formatCount(value: number | null | undefined, fallback = "—"): string {
  if (typeof value === "number") return String(value);
  return fallback;
}

function getLatestProductJob(
  jobs: GenerationJob[],
  productName: string,
  workspaceName: string,
): GenerationJob | null {
  return (
    [...jobs]
      .filter(
        (job) => job.product === productName && job.workspace === workspaceName,
      )
      .sort((a, b) => b.timestamp - a.timestamp)[0] ?? null
  );
}

function summarizeGeneration(job: GenerationJob | null): {
  preservationStatus: string;
  retryCount: number;
  verification: string;
  status: DiagnosticStatus;
} {
  if (!job || job.images.length === 0) {
    return {
      preservationStatus: "No generations yet",
      retryCount: 0,
      verification: "—",
      status: "warning",
    };
  }

  const scoredImages = job.images.filter(
    (image) => image.productPreservation || image.productMatchScore,
  );

  if (scoredImages.length === 0) {
    return {
      preservationStatus: "Not in Exact Product mode",
      retryCount: 0,
      verification: "—",
      status: "warning",
    };
  }

  const latest = scoredImages.reduce((best, image) => {
    const bestScore =
      best.finalScore ??
      best.productPreservation?.safetyScore ??
      best.productMatchScore?.overallScore ??
      -1;
    const imageScore =
      image.finalScore ??
      image.productPreservation?.safetyScore ??
      image.productMatchScore?.overallScore ??
      -1;
    return imageScore > bestScore ? image : best;
  });
  const preservation = latest.productPreservation;
  const retryCount = Math.max(
    ...job.images.map((image) => image.productFidelity?.retryCount ?? 0),
  );

  if (preservation) {
    const label = buildProductPreservationStatus(
      preservation.safetyScore,
    ).label;

    return {
      preservationStatus: label,
      retryCount,
      verification: label,
      status: preservation.preserved ? "pass" : "failure",
    };
  }

  const score = latest.productMatchScore?.overallScore;
  return {
    preservationStatus: typeof score === "number" ? `Safety ${score}%` : "—",
    retryCount,
    verification:
      typeof score === "number" ? `Product Match ${score}%` : "—",
    status:
      typeof score === "number" && score >= CONFIDENCE_WARNING_THRESHOLD
        ? "pass"
        : typeof score === "number"
          ? "warning"
          : "warning",
  };
}

export function buildExactProductBlockers(
  input: ProductDiagnosticsInput,
): string[] {
  const blockers: string[] = [];

  if (!input.productUrl.trim()) {
    blockers.push("Product URL is missing.");
  }

  if (input.productImages.length === 0) {
    blockers.push("No product images — scrape or upload images first.");
  }

  if (!hasProductMemory(input.productMemory)) {
    blockers.push("Product Memory was not created — run image analysis.");
  }

  if (!hasProductVisualDna(input.productVisualDna)) {
    blockers.push("Product Visual DNA is missing — run vision analysis.");
  }

  const sourceImages = getSourceOfTruthImages(input.productImages);
  if (sourceImages.length === 0) {
    blockers.push("No enabled source-of-truth images.");
  }

  const validationError = validateExactProductRequirements({
    productUrl: input.productUrl,
    productImages: input.productImages,
    productMemory: input.productMemory,
    productVisualDna: input.productVisualDna,
  });

  if (validationError) {
    blockers.push(validationError);
  }

  if (
    input.localStorageImageCount !== null &&
    input.workspaceImageCount !== input.localStorageImageCount
  ) {
    blockers.push(
      `Persistence mismatch — workspace has ${input.workspaceImageCount} images but localStorage has ${input.localStorageImageCount}.`,
    );
  }

  if (!hasExactProductAsset(input.exactProductAsset) && blockers.length === 0) {
    blockers.push(
      "Exact Product cutout not prepared — generate once in Exact Product mode.",
    );
  }

  return blockers;
}

export function buildProductDiagnosticsReport(
  input: ProductDiagnosticsInput,
): ProductDiagnosticsReport {
  const diagnostics = input.analysisDiagnostics;
  const enabledImages = input.productImages.filter(
    (image) => image.enabled !== false,
  );
  const downloadedImages = input.productImages.filter(
    (image) => image.localPath?.trim(),
  );
  const primary = getPrimaryProductImage(input.productImages);
  const sourceImages = getSourceOfTruthImages(input.productImages);
  const validationError = validateExactProductRequirements({
    productUrl: input.productUrl,
    productImages: input.productImages,
    productMemory: input.productMemory,
    productVisualDna: input.productVisualDna,
  });
  const memoryConfidence = hasProductMemory(input.productMemory)
    ? input.productMemory.confidence
    : 0;
  const visualDnaExists = hasProductVisualDna(input.productVisualDna);
  const latestJob = getLatestProductJob(
    input.generationJobs,
    input.name,
    input.workspaceName,
  );
  const generation = summarizeGeneration(latestJob);
  const exactProductBlockers = buildExactProductBlockers(input);

  const extractionSummary = extractionDiagnosticsSummary(
    diagnostics?.extraction,
    diagnostics?.downloadedImageCount,
  );
  const scrapedCount =
    diagnostics?.extraction?.acceptedCount ??
    diagnostics?.scrapedImageCount ??
    downloadedImages.length;
  const rankedCount =
    diagnostics?.rankedImageCount ?? input.productImages.length;
  const downloadedCount =
    diagnostics?.downloadedImageCount ?? downloadedImages.length;

  const scrapeChecks: DiagnosticCheck[] = [
    {
      label: "Accepted images",
      value: formatCount(extractionSummary.acceptedCount || scrapedCount),
      status:
        (extractionSummary.acceptedCount || scrapedCount) >= 4
          ? "pass"
          : (extractionSummary.acceptedCount || scrapedCount) > 0
            ? "warning"
            : "failure",
      hint:
        (extractionSummary.acceptedCount || scrapedCount) < 4
          ? "Target 4–8 accepted gallery images."
          : undefined,
    },
    {
      label: "Rejected images",
      value: formatCount(extractionSummary.rejectedCount),
      status:
        extractionSummary.rejectedCount > 0 ? "warning" : "pass",
    },
    {
      label: "HTML images",
      value: formatCount(diagnostics?.extraction?.rawSources?.htmlImages),
      status: "pass",
    },
    {
      label: "Shopify JSON (HTML)",
      value: formatCount(diagnostics?.extraction?.rawSources?.shopifyJson),
      status: "pass",
    },
    {
      label: "Shopify .js images",
      value: formatCount(diagnostics?.extraction?.shopifyJsProbe?.imagesFound),
      status: diagnostics?.extraction?.shopifyJsProbe?.ok ? "pass" : "warning",
    },
    {
      label: "Images ranked",
      value: formatCount(rankedCount),
      status:
        rankedCount === 0
          ? "failure"
          : rankedCount < scrapedCount
            ? "warning"
            : "pass",
    },
    {
      label: "Images downloaded",
      value: formatCount(downloadedCount),
      status:
        downloadedCount === 0
          ? "failure"
          : downloadedCount < rankedCount
            ? "warning"
            : "pass",
    },
  ];

  const memoryChecks: DiagnosticCheck[] = [
    {
      label: "Confidence",
      value: hasProductMemory(input.productMemory)
        ? `${memoryConfidence}%`
        : "—",
      status: !hasProductMemory(input.productMemory)
        ? "failure"
        : memoryConfidence < CONFIDENCE_WARNING_THRESHOLD
          ? "warning"
          : "pass",
    },
    {
      label: "Analyzed date",
      value: input.lastAnalyzed.trim() || "—",
      status: input.lastAnalyzed.trim() ? "pass" : "warning",
    },
  ];

  const visualDnaChecks: DiagnosticCheck[] = [
    {
      label: "Exists",
      value: visualDnaExists ? "Yes" : "No",
      status: visualDnaExists ? "pass" : "failure",
    },
    {
      label: "Confidence",
      value: hasProductMemory(input.productMemory)
        ? `${memoryConfidence}%`
        : "—",
      status: !visualDnaExists
        ? "failure"
        : memoryConfidence < CONFIDENCE_WARNING_THRESHOLD
          ? "warning"
          : "pass",
    },
  ];

  const assetChecks: DiagnosticCheck[] = [
    {
      label: "Total images",
      value: String(input.productImages.length),
      status: input.productImages.length > 0 ? "pass" : "failure",
    },
    {
      label: "Enabled images",
      value: String(enabledImages.length),
      status:
        enabledImages.length === 0
          ? "failure"
          : enabledImages.length < sourceImages.length
            ? "warning"
            : "pass",
    },
    {
      label: "Primary image",
      value: primary
        ? `${primary.role}${primary.isPrimary ? " (primary)" : ""}`
        : "None",
      status: primary ? "pass" : "failure",
    },
  ];

  const exactChecks: DiagnosticCheck[] = [
    {
      label: "Validation status",
      value: validationError ?? "Ready",
      status: validationError ? "failure" : "pass",
    },
    {
      label: "Source image count",
      value: String(sourceImages.length),
      status: sourceImages.length > 0 ? "pass" : "failure",
    },
    {
      label: "Cutout prepared",
      value: hasExactProductAsset(input.exactProductAsset) ? "Yes" : "No",
      status: hasExactProductAsset(input.exactProductAsset)
        ? "pass"
        : validationError
          ? "failure"
          : "warning",
    },
  ];

  const persistenceChecks: DiagnosticCheck[] = [
    {
      label: "Workspace image count",
      value: String(input.workspaceImageCount),
      status: input.workspaceImageCount > 0 ? "pass" : "failure",
    },
    {
      label: "localStorage image count",
      value:
        input.localStorageImageCount === null
          ? "Unavailable"
          : String(input.localStorageImageCount),
      status:
        input.localStorageImageCount === null
          ? "warning"
          : input.localStorageImageCount === input.workspaceImageCount
            ? "pass"
            : "failure",
      hint:
        input.localStorageImageCount !== null &&
        input.localStorageImageCount !== input.workspaceImageCount
          ? "Counts differ — refresh or re-save the workspace."
          : undefined,
    },
  ];

  const generationChecks: DiagnosticCheck[] = [
    {
      label: "Preservation status",
      value: generation.preservationStatus,
      status: generation.status,
    },
    {
      label: "Retry count",
      value: String(generation.retryCount),
      status: generation.retryCount > 0 ? "warning" : "pass",
    },
    {
      label: "Product verification",
      value: generation.verification,
      status: generation.status,
    },
  ];

  const sections: DiagnosticSection[] = [
    {
      id: "product",
      title: "Product",
      checks: [
        {
          label: "Name",
          value: input.name.trim() || "—",
          status: input.name.trim() ? "pass" : "failure",
        },
        {
          label: "ID",
          value: input.id,
          status: "pass",
        },
        {
          label: "URL",
          value: input.productUrl.trim() || "—",
          status: input.productUrl.trim() ? "pass" : "warning",
        },
      ],
      status: "pass",
    },
    {
      id: "scrape",
      title: "Scrape",
      checks: scrapeChecks,
      status: sectionStatus(scrapeChecks),
    },
    {
      id: "memory",
      title: "Memory",
      checks: memoryChecks,
      status: sectionStatus(memoryChecks),
    },
    {
      id: "visual-dna",
      title: "Visual DNA",
      checks: visualDnaChecks,
      status: sectionStatus(visualDnaChecks),
    },
    {
      id: "assets",
      title: "Assets",
      checks: assetChecks,
      status: sectionStatus(assetChecks),
    },
    {
      id: "exact-product",
      title: "Exact Product",
      checks: exactChecks,
      status: sectionStatus(exactChecks),
    },
    {
      id: "persistence",
      title: "Persistence",
      checks: persistenceChecks,
      status: sectionStatus(persistenceChecks),
    },
    {
      id: "generation",
      title: "Generation",
      checks: generationChecks,
      status: sectionStatus(generationChecks),
    },
  ];

  sections[0].status = sectionStatus(sections[0].checks);
  const overallStatus = worstStatus(sections.map((section) => section.status));

  const summary =
    exactProductBlockers.length > 0
      ? exactProductBlockers[0]
      : overallStatus === "pass"
        ? "Exact Product prerequisites look healthy."
        : "Review warnings before using Exact Product mode.";

  return {
    sections,
    overallStatus,
    exactProductBlockers,
    summary,
  };
}

export function diagnosticStatusEmoji(status: DiagnosticStatus): string {
  switch (status) {
    case "pass":
      return "🟢";
    case "warning":
      return "🟡";
    case "failure":
      return "🔴";
  }
}

export function diagnosticStatusLabel(status: DiagnosticStatus): string {
  switch (status) {
    case "pass":
      return "Pass";
    case "warning":
      return "Warning";
    case "failure":
      return "Failure";
  }
}
