export function ensureError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  if (typeof error === "string") {
    return new Error(error);
  }

  return new Error(JSON.stringify(error));
}

export function throwIfGenerationResponseNotOk(
  response: Response,
  data: { error?: string },
): void {
  if (response.ok) return;

  throw new Error(data.error || `Generation failed (${response.status})`);
}
