export type LocalStorageStub = {
  store: Map<string, string>;
  failNextSetItem: (times?: number) => void;
};

/**
 * Installs a minimal window.localStorage on globalThis for modules that guard
 * with `typeof window === "undefined"`. Returns helpers to inspect and to
 * simulate QuotaExceededError.
 */
export function installLocalStorageStub(): LocalStorageStub {
  const store = new Map<string, string>();
  let failures = 0;

  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failures > 0) {
        failures -= 1;
        throw new DOMException("quota exceeded", "QuotaExceededError");
      }
      store.set(key, value);
    },
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
  };

  (globalThis as { window?: unknown }).window = { localStorage };

  return {
    store,
    failNextSetItem: (times = 1) => {
      failures = times;
    },
  };
}

export function removeLocalStorageStub(): void {
  delete (globalThis as { window?: unknown }).window;
}
