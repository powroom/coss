import { onStoredChange } from "./stored";

type PackageManager = "pnpm" | "npm" | "yarn" | "bun";
type InstallationType = "cli" | "manual";
type CssVariant = "tailwind" | "css";

export type SiteConfig = {
  packageManager: PackageManager;
  installationType: InstallationType;
  cssVariant: CssVariant;
};

const CONFIG_KEY = "config";
const CONFIG_EVENT = "coss-config-change";

const DEFAULTS: SiteConfig = {
  cssVariant: "tailwind",
  installationType: "cli",
  packageManager: "pnpm",
};

const PACKAGE_MANAGERS = new Set<PackageManager>([
  "pnpm",
  "npm",
  "yarn",
  "bun",
]);

export function getConfig(): SiteConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<SiteConfig>;
    return {
      cssVariant: parsed.cssVariant === "css" ? "css" : DEFAULTS.cssVariant,
      installationType:
        parsed.installationType === "manual"
          ? "manual"
          : DEFAULTS.installationType,
      packageManager: PACKAGE_MANAGERS.has(
        parsed.packageManager as PackageManager,
      )
        ? (parsed.packageManager as PackageManager)
        : DEFAULTS.packageManager,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function setConfig(patch: Partial<SiteConfig>): SiteConfig {
  const next = { ...getConfig(), ...patch };
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode, sandboxed iframe).
  }
  window.dispatchEvent(
    new CustomEvent<SiteConfig>(CONFIG_EVENT, { detail: next }),
  );
  return next;
}

export function onConfigChange(callback: (config: SiteConfig) => void): void {
  window.addEventListener(CONFIG_EVENT, (event) => {
    callback((event as CustomEvent<SiteConfig>).detail);
  });
  onStoredChange(CONFIG_KEY, () => callback(getConfig()));
}
