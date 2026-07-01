export type ReferenceCameraDna = {
  cameraDistance: string;
  lensType: string;
  focalLengthStyle: string;
  cropStyle: string;
  angle: string;
  perspective: string;
  productScale: string;
  focusDepth: string;
  framingStyle: string;
};

export const EMPTY_REFERENCE_CAMERA_DNA: ReferenceCameraDna = {
  cameraDistance: "",
  lensType: "",
  focalLengthStyle: "",
  cropStyle: "",
  angle: "",
  perspective: "",
  productScale: "",
  focusDepth: "",
  framingStyle: "",
};

export const REFERENCE_CAMERA_DNA_FIELDS: {
  key: keyof ReferenceCameraDna;
  label: string;
  promptLabel: string;
}[] = [
  { key: "cameraDistance", label: "Distance", promptLabel: "Camera distance" },
  { key: "lensType", label: "Lens", promptLabel: "Lens type" },
  {
    key: "focalLengthStyle",
    label: "Focal length",
    promptLabel: "Focal length style",
  },
  { key: "cropStyle", label: "Crop", promptLabel: "Crop style" },
  { key: "angle", label: "Angle", promptLabel: "Viewing angle" },
  { key: "perspective", label: "Perspective", promptLabel: "Perspective" },
  { key: "productScale", label: "Product scale", promptLabel: "Product scale" },
  { key: "focusDepth", label: "DOF", promptLabel: "Focus depth" },
  {
    key: "framingStyle",
    label: "Framing",
    promptLabel: "Framing style",
  },
];

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeReferenceCameraDna(value: unknown): ReferenceCameraDna {
  const payload =
    value && typeof value === "object"
      ? (value as Partial<ReferenceCameraDna>)
      : {};

  return {
    cameraDistance: readString(payload.cameraDistance),
    lensType: readString(payload.lensType),
    focalLengthStyle: readString(payload.focalLengthStyle),
    cropStyle: readString(payload.cropStyle),
    angle: readString(payload.angle),
    perspective: readString(payload.perspective),
    productScale: readString(payload.productScale),
    focusDepth: readString(payload.focusDepth),
    framingStyle: readString(payload.framingStyle),
  };
}

export function hasReferenceCameraDna(
  dna: ReferenceCameraDna | null | undefined,
): boolean {
  if (!dna) return false;
  return REFERENCE_CAMERA_DNA_FIELDS.some((field) => dna[field.key].trim());
}

export function formatReferenceCameraDnaLines(
  dna: ReferenceCameraDna,
): string[] {
  return REFERENCE_CAMERA_DNA_FIELDS.filter((field) =>
    dna[field.key].trim(),
  ).map((field) => `${field.promptLabel}: ${dna[field.key].trim()}`);
}

export function formatReferenceProductScaleDisplay(input: {
  cameraDna: ReferenceCameraDna;
  referenceProductOccupancy?: number;
}): string {
  if (
    typeof input.referenceProductOccupancy === "number" &&
    input.referenceProductOccupancy > 0
  ) {
    return `${input.referenceProductOccupancy}% of frame`;
  }
  return input.cameraDna.productScale.trim() || "—";
}

export function buildReferenceCameraTransferPrompt(
  dna: ReferenceCameraDna,
): string {
  const specifics = formatReferenceCameraDnaLines(dna);
  const lines = [
    "CAMERA TRANSFER",
    "",
    "The product must be photographed with the same camera language as the references.",
    "",
    "Match:",
    "- camera distance",
    "- crop",
    "- framing",
    "- perspective",
    "- product scale in frame",
    "- depth of field",
    "- viewing angle",
    "",
    "Do not:",
    "- default to centered catalog shot",
    "- make the product much larger than in the reference",
    "- change to top-down view unless reference uses top-down",
    "- ignore negative space",
    "",
    "The product must appear grounded in the scene with contact shadow and physical presence.",
  ];

  if (specifics.length > 0) {
    lines.push(
      "",
      "REFERENCE CAMERA DNA:",
      ...specifics.map((line) => `- ${line}`),
    );
  }

  return lines.join("\n");
}

export function buildReferenceCameraTransferPromptFallback(): string {
  return buildReferenceCameraTransferPrompt(EMPTY_REFERENCE_CAMERA_DNA);
}
