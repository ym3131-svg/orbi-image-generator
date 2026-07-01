"use client";

import {
  buildCampaignGenerationPlan,
  campaignTypeLabel,
  type CampaignGenerationSettings,
  type CampaignType,
} from "@/lib/campaignGeneration";
import type { ProductGroup } from "@/lib/productGroups";
import type { CreativeReferenceImage } from "@/lib/creativeReferences";
import type { CampaignReferenceBrand } from "@/lib/referenceBrand";
import {
  formatReferenceDnaSummary,
  hasReferenceDna,
  productScaleMatchStatus,
  type ReferenceDna,
} from "@/lib/referenceDna";
import {
  hasReferenceLightingDna,
} from "@/lib/referenceLightingDna";
import {
  formatReferenceReflectionSummary,
  hasReferenceReflectionDna,
} from "@/lib/referenceReflectionDna";
import {
  lightingRealismStatus,
  type LightingRealismScore,
} from "@/lib/lightingRealismScore";
import {
  reflectionRealismStatus,
  type ReflectionRealismScore,
} from "@/lib/reflectionRealismScore";
import {
  formatReferenceProductScaleDisplay,
  hasReferenceCameraDna,
} from "@/lib/referenceCameraDna";
import {
  environmentalIntegrationStatus,
  type EnvironmentalIntegrationScore,
} from "@/lib/environmentalIntegrationScore";
import {
  aestheticQualityStatus,
  aestheticSubScoreStatus,
  expectedReferenceSimilarityLabel,
  type AestheticQualityScore,
} from "@/lib/aestheticQualityScore";
import {
  resolveCampaignPromptStrategy,
  influenceTierLabel,
  sceneBehaviorDisplayLabel,
} from "@/lib/campaignPromptStrategy";
import {
  formatReferencePaletteLabel,
  formatReferenceColorDnaSummary,
  hasReferenceColorDna,
} from "@/lib/referenceColorDna";
import {
  selectVariationPaletteForScene,
  validateVariationPalette,
} from "@/lib/variationColorPalette";
import { hasProductSurfaceDna } from "@/lib/productSurfaceDna";

export type ProductScaleMatchResult = {
  imageId: string;
  referenceOccupancy: number;
  generatedOccupancy: number;
  status: "pass" | "fail" | "unknown";
};

function DnaField({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null;
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </div>
  );
}

export function CampaignDeveloperPanel({
  developerModeEnabled = false,
  productGroups,
  creativeReferences,
  referenceDna,
  referenceBrand = null,
  styleMergePrompt = "",
  productScaleMatches = [],
  latestLightingRealismScore = null,
  latestReflectionRealismScore = null,
  latestEnvironmentalIntegrationScore = null,
  latestAestheticQualityScore = null,
  settings,
  effectiveCampaignType,
}: {
  developerModeEnabled?: boolean;
  productGroups: ProductGroup[];
  creativeReferences: CreativeReferenceImage[];
  referenceDna?: ReferenceDna | null;
  referenceBrand?: CampaignReferenceBrand | null;
  styleMergePrompt?: string;
  productScaleMatches?: ProductScaleMatchResult[];
  latestLightingRealismScore?: LightingRealismScore | null;
  latestReflectionRealismScore?: ReflectionRealismScore | null;
  latestEnvironmentalIntegrationScore?: EnvironmentalIntegrationScore | null;
  latestAestheticQualityScore?: AestheticQualityScore | null;
  settings: CampaignGenerationSettings;
  effectiveCampaignType: CampaignType;
}) {
  if (!developerModeEnabled) return null;

  const plan = buildCampaignGenerationPlan({
    productGroups,
    creativeReferences,
    referenceDna,
    settings,
  });
  const resolvedType = effectiveCampaignType;
  const dna = referenceDna ?? plan.referenceDna;
  const latestScaleMatch = productScaleMatches[0];
  const promptStrategy = resolveCampaignPromptStrategy(settings);
  const referencePaletteLabel = dna
    ? formatReferencePaletteLabel(dna.colorDna, dna.colorPalette)
    : "";
  const primaryVariationPalette =
    settings.sceneBehavior === "variations" && dna?.variationColorPalettes?.length
      ? selectVariationPaletteForScene(0, dna.variationColorPalettes)
      : null;
  const variationPaletteStatus =
    primaryVariationPalette && dna
      ? validateVariationPalette(primaryVariationPalette, dna.colorDna)
      : null;

  return (
    <div className="overflow-hidden rounded-xl border border-violet-500/25 bg-violet-500/5">
      <div className="border-b border-violet-500/15 px-5 py-4">
        <p className="text-[13px] font-semibold text-violet-200">
          Campaign Generation
        </p>
        <p className="mt-1 text-[12px] text-muted">
          Developer view — Reference DNA, product scale, and output plan
        </p>
      </div>
      <dl className="space-y-3 px-5 py-4 text-[13px]">
        <div>
          <dt className="text-muted">Detected product groups</dt>
          <dd className="font-medium text-foreground">{productGroups.length}</dd>
        </div>
        <div>
          <dt className="text-muted">Reference images</dt>
          <dd className="font-medium text-foreground">
            {creativeReferences.length}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Reference brand</dt>
          <dd className="font-medium text-foreground">
            {referenceBrand?.brandName ?? "None"}
            {referenceBrand &&
              ` · ${settings.styleMergeInfluence}% influence`}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Generation type</dt>
          <dd className="font-medium text-foreground">
            {campaignTypeLabel(resolvedType)}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Outputs</dt>
          <dd className="font-medium text-foreground">
            {productGroups.length} product{productGroups.length !== 1 ? "s" : ""}
            {" · "}
            {settings.outputsPerProduct} image
            {settings.outputsPerProduct !== 1 ? "s" : ""} each ·{" "}
            {plan.totalOutputs} total
          </dd>
        </div>
      </dl>

      <div className="border-t border-violet-500/15 px-5 py-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
          Prompt Strategy
        </p>
        <dl className="mt-3 space-y-2.5 text-[13px]">
          <DnaField
            label="Scene behavior"
            value={sceneBehaviorDisplayLabel(promptStrategy.sceneBehavior)}
          />
          <DnaField
            label="Reference strength"
            value={`${promptStrategy.referenceStrengthPercent}%`}
          />
          <DnaField
            label="Composition influence"
            value={influenceTierLabel(promptStrategy.compositionInfluence)}
          />
          <DnaField
            label="Lighting influence"
            value={influenceTierLabel(promptStrategy.lightingInfluence)}
          />
          <DnaField
            label="Styling influence"
            value={influenceTierLabel(promptStrategy.stylingInfluence)}
          />
          <DnaField
            label="Variation freedom"
            value={influenceTierLabel(promptStrategy.variationFreedom)}
          />
          {settings.sceneBehavior === "variations" && (
            <>
              <DnaField
                label="Product preservation weight"
                value={`${promptStrategy.productPreservationWeight}%`}
              />
              <DnaField
                label="Composition freedom"
                value={`${promptStrategy.compositionFreedomWeight}%`}
              />
              <DnaField
                label="Object modification"
                value={`${promptStrategy.objectModificationWeight}%`}
              />
            </>
          )}
        </dl>
      </div>

      {settings.sceneBehavior === "variations" && latestAestheticQualityScore && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Variation Quality
          </p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <DnaField
              label="Reference similarity"
              value={
                latestAestheticQualityScore.referenceSimilarity ||
                expectedReferenceSimilarityLabel(promptStrategy)
              }
            />
            <DnaField
              label="Aesthetic quality"
              value={`${latestAestheticQualityScore.overallScore}%`}
            />
            <div>
              <dt className="text-muted">Composition</dt>
              <dd
                className={`font-semibold ${
                  aestheticSubScoreStatus(
                    latestAestheticQualityScore.compositionQuality,
                  ) === "pass"
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {aestheticSubScoreStatus(
                  latestAestheticQualityScore.compositionQuality,
                ) === "pass"
                  ? "Pass"
                  : "Fail"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Lighting consistency</dt>
              <dd
                className={`font-semibold ${
                  aestheticSubScoreStatus(
                    latestAestheticQualityScore.lightingConsistency,
                  ) === "pass"
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {aestheticSubScoreStatus(
                  latestAestheticQualityScore.lightingConsistency,
                ) === "pass"
                  ? "Pass"
                  : "Fail"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Commercial usability</dt>
              <dd
                className={`font-semibold ${
                  aestheticSubScoreStatus(
                    latestAestheticQualityScore.commercialUsability,
                  ) === "pass"
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {aestheticSubScoreStatus(
                  latestAestheticQualityScore.commercialUsability,
                ) === "pass"
                  ? "Pass"
                  : "Fail"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Overall status</dt>
              <dd
                className={`font-semibold ${
                  aestheticQualityStatus(
                    latestAestheticQualityScore.overallScore,
                  ) === "pass"
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {aestheticQualityStatus(
                  latestAestheticQualityScore.overallScore,
                ) === "pass"
                  ? "PASS"
                  : "FAIL"}
              </dd>
            </div>
          </dl>
          {latestAestheticQualityScore.issues.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-200/80">
                Issues
              </p>
              <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-secondary">
                {latestAestheticQualityScore.issues.map((issue) => (
                  <li key={issue}>• {issue}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {settings.sceneBehavior === "variations" &&
        dna &&
        (hasReferenceColorDna(dna.colorDna) ||
          dna.variationColorPalettes.length > 0) && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Variation Color
          </p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <DnaField
              label="Reference palette"
              value={referencePaletteLabel || "—"}
            />
            <DnaField
              label="Variation palette"
              value={primaryVariationPalette?.label || "—"}
            />
            <div>
              <dt className="text-muted">Status</dt>
              <dd
                className={`font-semibold ${
                  variationPaletteStatus === "valid"
                    ? "text-emerald-400"
                    : variationPaletteStatus === "invalid"
                      ? "text-red-400"
                      : "text-muted"
                }`}
              >
                {variationPaletteStatus === "valid"
                  ? "Valid"
                  : variationPaletteStatus === "invalid"
                    ? "Invalid"
                    : "—"}
              </dd>
            </div>
          </dl>
          {dna.variationColorPalettes.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-200/80">
                Generated palettes
              </p>
              <ul className="mt-2 space-y-2 text-[12px] leading-relaxed text-secondary">
                {dna.variationColorPalettes.map((palette) => (
                  <li key={palette.label}>
                    • {palette.label}
                    {palette.isReferenceMatch ? " (reference)" : ""}
                    {palette.description ? ` — ${palette.description}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {dna && hasReferenceColorDna(dna.colorDna) && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Reference Color DNA
          </p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <DnaField label="Mood" value={dna.colorDna.moodLabel} />
            <DnaField
              label="Dominant colors"
              value={dna.colorDna.dominantColors}
            />
            <DnaField
              label="Secondary colors"
              value={dna.colorDna.secondaryColors}
            />
            <DnaField label="Temperature" value={dna.colorDna.temperature} />
            <DnaField label="Saturation" value={dna.colorDna.saturation} />
            <DnaField
              label="Material palette"
              value={dna.colorDna.materialPalette}
            />
          </dl>
          {formatReferenceColorDnaSummary(dna.colorDna).length > 0 && (
            <p className="mt-3 text-[11px] text-muted">
              {formatReferenceColorDnaSummary(dna.colorDna).join(" · ")}
            </p>
          )}
        </div>
      )}

      {styleMergePrompt.trim() && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Style Merge
          </p>
          <p className="mt-3 whitespace-pre-wrap text-[12px] leading-relaxed text-muted">
            {styleMergePrompt}
          </p>
        </div>
      )}

      {hasReferenceDna(dna) && dna && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Reference DNA
          </p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <DnaField label="Lighting" value={dna.lighting} />
            <DnaField label="Composition" value={dna.composition} />
            <DnaField label="Camera" value={dna.cameraDistance} />
            <DnaField
              label="Product scale"
              value={
                dna.referenceProductOccupancy > 0
                  ? `${dna.referenceProductOccupancy}% of frame`
                  : dna.productScale
              }
            />
            <DnaField label="Environment" value={dna.environment} />
            <DnaField label="Depth" value={dna.depthOfField} />
            <DnaField label="Styling" value={dna.styling} />
            <DnaField label="Color palette" value={dna.colorPalette} />
            <DnaField label="Props" value={dna.propUsage} />
          </dl>
          {formatReferenceDnaSummary(dna).length > 0 && (
            <p className="mt-3 text-[11px] text-muted">
              Confidence {dna.confidence}% · {dna.sourceImageCount} reference
              {dna.sourceImageCount !== 1 ? "s" : ""} analyzed
            </p>
          )}
        </div>
      )}

      {dna && hasReferenceLightingDna(dna.lightingDna) && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Reference Lighting
          </p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <DnaField
              label="Direction"
              value={dna.lightingDna.lightDirection}
            />
            <DnaField
              label="Temperature"
              value={dna.lightingDna.colorTemperature}
            />
            <DnaField label="Shadows" value={dna.lightingDna.shadowStrength} />
            <DnaField label="DOF" value={dna.lightingDna.depthOfField} />
            <DnaField label="Contrast" value={dna.lightingDna.contrast} />
            <DnaField label="Exposure" value={dna.lightingDna.exposure} />
            <DnaField
              label="Reflections"
              value={dna.lightingDna.reflectionStyle}
            />
          </dl>

          {latestLightingRealismScore && (
            <>
              <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
                Generated
              </p>
              <dl className="mt-3 space-y-2.5 text-[13px]">
                <DnaField
                  label="Direction"
                  value={
                    latestLightingRealismScore.detectedLighting.lightDirection
                  }
                />
                <DnaField
                  label="Temperature"
                  value={
                    latestLightingRealismScore.detectedLighting.colorTemperature
                  }
                />
                <DnaField
                  label="Shadows"
                  value={
                    latestLightingRealismScore.detectedLighting.shadowStrength
                  }
                />
                <DnaField
                  label="DOF"
                  value={
                    latestLightingRealismScore.detectedLighting.depthOfField
                  }
                />
                <DnaField
                  label="Score"
                  value={`${latestLightingRealismScore.overallScore}%`}
                />
                <div>
                  <dt className="text-muted">Status</dt>
                  <dd
                    className={`font-semibold ${
                      lightingRealismStatus(
                        latestLightingRealismScore.overallScore,
                      ) === "pass"
                        ? "text-emerald-400"
                        : "text-red-400"
                    }`}
                  >
                    {lightingRealismStatus(
                      latestLightingRealismScore.overallScore,
                    ) === "pass"
                      ? "PASS"
                      : "FAIL"}
                  </dd>
                </div>
              </dl>
            </>
          )}
        </div>
      )}

      {dna && hasReferenceReflectionDna(dna.reflectionDna) && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Reference Reflections
          </p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <DnaField
              label="Reflection"
              value={formatReferenceReflectionSummary(dna.reflectionDna)}
            />
            <DnaField
              label="Highlights"
              value={dna.reflectionDna.highlightShape}
            />
            <DnaField
              label="Specular"
              value={dna.reflectionDna.specularStrength}
            />
            <DnaField label="Ambient" value={dna.reflectionDna.ambientBounce} />
            <DnaField
              label="Surface gloss"
              value={dna.reflectionDna.surfaceGloss}
            />
          </dl>

          {latestReflectionRealismScore && (
            <>
              <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
                Generated
              </p>
              <dl className="mt-3 space-y-2.5 text-[13px]">
                <DnaField
                  label="Reflection"
                  value={
                    latestReflectionRealismScore.detectedReflection
                      .reflectionStyle
                  }
                />
                <DnaField
                  label="Highlights"
                  value={
                    latestReflectionRealismScore.detectedReflection
                      .highlightShape
                  }
                />
                <DnaField
                  label="Specular"
                  value={
                    latestReflectionRealismScore.detectedReflection
                      .specularStrength
                  }
                />
                <DnaField
                  label="Ambient"
                  value={
                    latestReflectionRealismScore.detectedReflection.ambientBounce
                  }
                />
                <DnaField
                  label="Score"
                  value={`${latestReflectionRealismScore.overallScore}%`}
                />
                <div>
                  <dt className="text-muted">Status</dt>
                  <dd
                    className={`font-semibold ${
                      reflectionRealismStatus(
                        latestReflectionRealismScore.overallScore,
                      ) === "pass"
                        ? "text-emerald-400"
                        : "text-red-400"
                    }`}
                  >
                    {reflectionRealismStatus(
                      latestReflectionRealismScore.overallScore,
                    ) === "pass"
                      ? "PASS"
                      : "FAIL"}
                  </dd>
                </div>
              </dl>
            </>
          )}
        </div>
      )}

      {dna && hasReferenceCameraDna(dna.cameraDna) && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Reference Camera
          </p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <DnaField
              label="Distance"
              value={dna.cameraDna.cameraDistance}
            />
            <DnaField label="Lens" value={dna.cameraDna.lensType} />
            <DnaField label="Angle" value={dna.cameraDna.angle} />
            <DnaField label="Crop" value={dna.cameraDna.cropStyle} />
            <DnaField
              label="Product scale"
              value={formatReferenceProductScaleDisplay({
                cameraDna: dna.cameraDna,
                referenceProductOccupancy: dna.referenceProductOccupancy,
              })}
            />
            <DnaField label="DOF" value={dna.cameraDna.focusDepth} />
            <DnaField
              label="Perspective"
              value={dna.cameraDna.perspective}
            />
          </dl>
        </div>
      )}

      {latestEnvironmentalIntegrationScore && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Environmental Integration
          </p>
          {dna && hasReferenceCameraDna(dna.cameraDna) && (
            <>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-200/80">
                Reference
              </p>
              <dl className="mt-2 space-y-2.5 text-[13px]">
                <DnaField
                  label="Camera distance"
                  value={dna.cameraDna.cameraDistance}
                />
                <DnaField
                  label="Product scale"
                  value={formatReferenceProductScaleDisplay({
                    cameraDna: dna.cameraDna,
                    referenceProductOccupancy: dna.referenceProductOccupancy,
                  })}
                />
                <DnaField
                  label="Perspective"
                  value={dna.cameraDna.perspective}
                />
                <DnaField label="Crop" value={dna.cameraDna.cropStyle} />
              </dl>
            </>
          )}
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-200/80">
            Generated
          </p>
          <dl className="mt-2 space-y-2.5 text-[13px]">
            <DnaField
              label="Camera distance"
              value={
                latestEnvironmentalIntegrationScore.detectedIntegration
                  .cameraDistance
              }
            />
            <DnaField
              label="Product scale"
              value={
                latestEnvironmentalIntegrationScore.detectedIntegration
                  .productScale
              }
            />
            <DnaField
              label="Perspective"
              value={
                latestEnvironmentalIntegrationScore.detectedIntegration
                  .perspective
              }
            />
            <DnaField
              label="Grounding"
              value={
                latestEnvironmentalIntegrationScore.detectedIntegration.grounding
              }
            />
            <DnaField
              label="Contact shadow"
              value={
                latestEnvironmentalIntegrationScore.detectedIntegration
                  .contactShadow
              }
            />
            <DnaField
              label="Score"
              value={`${latestEnvironmentalIntegrationScore.overallScore}%`}
            />
            <div>
              <dt className="text-muted">Status</dt>
              <dd
                className={`font-semibold ${
                  environmentalIntegrationStatus(
                    latestEnvironmentalIntegrationScore.overallScore,
                  ) === "pass"
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {environmentalIntegrationStatus(
                  latestEnvironmentalIntegrationScore.overallScore,
                ) === "pass"
                  ? "PASS"
                  : "FAIL"}
              </dd>
            </div>
          </dl>
          {latestEnvironmentalIntegrationScore.issues.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-violet-200/80">
                Issues
              </p>
              <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-secondary">
                {latestEnvironmentalIntegrationScore.issues.map((issue) => (
                  <li key={issue}>• {issue}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {productGroups.some((group) =>
        hasProductSurfaceDna(group.productVisualDna?.surfaceDna),
      ) && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Product Surface DNA
          </p>
          {productGroups.map((group) => {
            const surface = group.productVisualDna?.surfaceDna;
            if (!surface || !hasProductSurfaceDna(surface)) return null;
            return (
              <dl
                key={group.id}
                className="mt-3 space-y-2.5 border-t border-violet-500/10 pt-3 text-[13px] first:mt-0 first:border-t-0 first:pt-0"
              >
                <div>
                  <dt className="text-muted">Product</dt>
                  <dd className="font-medium text-foreground">{group.label}</dd>
                </div>
                <DnaField label="Metal" value={surface.metalType} />
                <DnaField label="Gloss" value={surface.glossLevel} />
                <DnaField label="Material" value={surface.reflectiveMaterial} />
                <DnaField label="Pearl luster" value={surface.pearlLuster} />
                <DnaField
                  label="Gemstone specularity"
                  value={surface.gemstoneSpecularity}
                />
              </dl>
            );
          })}
        </div>
      )}

      {latestScaleMatch && (
        <div className="border-t border-violet-500/15 px-5 py-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-violet-200">
            Product Scale Match
          </p>
          <dl className="mt-3 space-y-2 text-[13px]">
            <div>
              <dt className="text-muted">Reference</dt>
              <dd className="font-medium text-foreground">
                {latestScaleMatch.referenceOccupancy > 0
                  ? `${latestScaleMatch.referenceOccupancy}%`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Generated</dt>
              <dd className="font-medium text-foreground">
                {latestScaleMatch.generatedOccupancy > 0
                  ? `${latestScaleMatch.generatedOccupancy}%`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Status</dt>
              <dd
                className={`font-semibold ${
                  latestScaleMatch.status === "pass"
                    ? "text-emerald-400"
                    : latestScaleMatch.status === "fail"
                      ? "text-red-400"
                      : "text-muted"
                }`}
              >
                {latestScaleMatch.status === "pass"
                  ? "PASS"
                  : latestScaleMatch.status === "fail"
                    ? "FAIL"
                    : "UNKNOWN"}
              </dd>
            </div>
          </dl>
          {productScaleMatches.length > 1 && (
            <p className="mt-2 text-[11px] text-muted">
              Showing first of {productScaleMatches.length} measured outputs
            </p>
          )}
        </div>
      )}

      {!hasReferenceDna(dna) && creativeReferences.length > 0 && (
        <div className="border-t border-violet-500/15 px-5 py-4 text-[12px] text-muted">
          Reference DNA will appear after creative reference analysis runs before
          generation.
        </div>
      )}
    </div>
  );
}

export function buildProductScaleMatchResult(input: {
  imageId: string;
  referenceOccupancy: number;
  generatedOccupancy: number;
}): ProductScaleMatchResult {
  return {
    imageId: input.imageId,
    referenceOccupancy: input.referenceOccupancy,
    generatedOccupancy: input.generatedOccupancy,
    status: productScaleMatchStatus({
      referenceOccupancy: input.referenceOccupancy,
      generatedOccupancy: input.generatedOccupancy,
    }),
  };
}
