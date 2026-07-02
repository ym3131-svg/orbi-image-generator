import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createGenerationJob,
  createPendingGenerationJob,
  isJobGenerating,
  loadGenerationJobs,
  recoverStrandedGenerationJobs,
  saveGenerationHistory,
  type GenerationJobInput,
} from "@/lib/generationJobs";
import {
  installLocalStorageStub,
  removeLocalStorageStub,
  type LocalStorageStub,
} from "./localStorageStub";

function jobInput(overrides?: Partial<GenerationJobInput>): GenerationJobInput {
  return {
    workspace: "WS",
    product: "Product",
    creativeType: "product-photography",
    preset: null,
    notes: "",
    quality: "2k",
    aspectRatio: "1:1",
    outputCount: 6,
    generationMode: "production",
    prompts: ["prompt"],
    images: [],
    ...overrides,
  };
}

let stub: LocalStorageStub;

beforeEach(() => {
  stub = installLocalStorageStub();
});

afterEach(() => {
  removeLocalStorageStub();
});

describe("saveGenerationHistory", () => {
  it("persists and returns the job list, newest first", () => {
    const first = createGenerationJob(jobInput({ product: "A" }));
    saveGenerationHistory(first);
    const second = createGenerationJob(jobInput({ product: "B" }));
    second.timestamp = first.timestamp + 1000;
    const jobs = saveGenerationHistory(second);

    expect(jobs).toHaveLength(2);
    expect(jobs[0].product).toBe("B");
    expect(loadGenerationJobs()).toHaveLength(2);
  });

  it("upserts by job id instead of duplicating", () => {
    const job = createGenerationJob(jobInput());
    saveGenerationHistory(job);
    const jobs = saveGenerationHistory({ ...job, status: "complete" });
    expect(jobs).toHaveLength(1);
    expect(jobs[0].status).toBe("complete");
  });
});

describe("recoverStrandedGenerationJobs", () => {
  it("marks jobs stuck in 'generating' as failed", () => {
    const stranded = createPendingGenerationJob(jobInput());
    saveGenerationHistory(stranded);
    expect(isJobGenerating(loadGenerationJobs()[0])).toBe(true);

    const recovered = recoverStrandedGenerationJobs();
    expect(recovered[0].status).toBe("failed");
    expect(loadGenerationJobs()[0].status).toBe("failed");
  });

  it("leaves completed and failed jobs untouched", () => {
    const complete = createGenerationJob(jobInput());
    saveGenerationHistory(complete);

    const recovered = recoverStrandedGenerationJobs();
    expect(recovered[0].status).toBe("complete");
  });

  it("is a no-op on empty storage", () => {
    expect(recoverStrandedGenerationJobs()).toEqual([]);
    expect(stub.store.size).toBe(0);
  });
});
