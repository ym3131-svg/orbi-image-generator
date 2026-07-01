const STORAGE_KEY = "orbi-developer-mode";

export function isDeveloperModeEnabled(): boolean {
  if (typeof window === "undefined") return false;

  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setDeveloperModeEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
  window.dispatchEvent(new CustomEvent("orbi-developer-mode-change"));
}

export function loadDeveloperModeEnabled(): boolean {
  return isDeveloperModeEnabled();
}
