import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  loadWorkspaces,
  persistWorkspaces,
  stripWorkspaceForStorage,
  type StoredWorkspace,
} from "@/lib/workspaces";
import { createManualProductAnalysis } from "@/lib/productAnalysis";
import { EMPTY_PRODUCT_VISUAL_DNA } from "@/lib/productVisualDna";
import { EMPTY_PRODUCT_MEMORY } from "@/lib/productMemory";
import { EMPTY_EXACT_PRODUCT_ASSET } from "@/lib/exactProduct";
import {
  installLocalStorageStub,
  removeLocalStorageStub,
  type LocalStorageStub,
} from "./localStorageStub";

const STORAGE_KEY = "orbi-workspaces";

function buildWorkspace(overrides?: Partial<StoredWorkspace>): StoredWorkspace {
  return {
    id: "ws-1",
    name: "Test Brand",
    websiteUrl: "https://example.com",
    products: [],
    presets: [],
    visualDnaReferences: [],
    brandDescription: "",
    aestheticKeywords: "",
    avoidKeywords: "",
    materials: "",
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

describe("loadWorkspaces", () => {
  it("returns the fallback when storage is empty", () => {
    const fallback = [buildWorkspace()];
    expect(loadWorkspaces(fallback)).toBe(fallback);
  });

  it("returns the fallback on corrupt JSON", () => {
    stub.store.set(STORAGE_KEY, "{not json");
    const fallback = [buildWorkspace()];
    expect(loadWorkspaces(fallback)).toBe(fallback);
  });

  it("drops entries that are not valid workspaces", () => {
    stub.store.set(
      STORAGE_KEY,
      JSON.stringify([buildWorkspace(), { bogus: true }, null]),
    );
    const loaded = loadWorkspaces<StoredWorkspace>([]);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe("ws-1");
  });
});

describe("persistWorkspaces quota fallback", () => {
  it("persists normally when storage accepts the write", () => {
    persistWorkspaces([buildWorkspace()]);
    expect(stub.store.has(STORAGE_KEY)).toBe(true);
  });

  it("retries without analysis diagnostics when the full write fails", () => {
    const workspace = buildWorkspace({
      products: [
        {
          id: "p1",
          name: "Product",
          productUrl: "",
          analysis: createManualProductAnalysis(),
          productImages: [],
          productVisualDna: EMPTY_PRODUCT_VISUAL_DNA,
          productMemory: EMPTY_PRODUCT_MEMORY,
          exactProductAsset: EMPTY_EXACT_PRODUCT_ASSET,
          lastAnalyzed: "",
          analysisDiagnostics: undefined,
          productDescription: "",
          materials: "",
          visualDetails: "",
          themes: "",
          avoidKeywords: "",
        },
      ],
    });

    stub.failNextSetItem(1);
    persistWorkspaces([workspace]);

    const persisted = stub.store.get(STORAGE_KEY);
    expect(persisted).toBeDefined();
    expect(JSON.parse(persisted!)[0].id).toBe("ws-1");
  });

  it("does not throw when storage rejects every write", () => {
    stub.failNextSetItem(2);
    expect(() => persistWorkspaces([buildWorkspace()])).not.toThrow();
  });
});

describe("stripWorkspaceForStorage", () => {
  it("removes analysis diagnostics from products", () => {
    const workspace = buildWorkspace();
    const stripped = stripWorkspaceForStorage({
      ...workspace,
      products: workspace.products.map((product) => ({
        ...product,
        analysisDiagnostics: undefined,
      })),
    });
    for (const product of stripped.products) {
      expect(product.analysisDiagnostics).toBeUndefined();
    }
  });
});
