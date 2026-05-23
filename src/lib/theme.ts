export type ThemePreference = "light" | "dark" | "system";

export const themeStorageKey = "fitness-tracker:theme";

export function themeInitScript() {
  return `
    (() => {
      try {
        const key = "${themeStorageKey}";
        const saved = localStorage.getItem(key);
        const preference = saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        const resolved = preference === "system" ? (systemDark ? "dark" : "light") : preference;
        document.documentElement.dataset.themePreference = preference;
        document.documentElement.dataset.theme = resolved;
      } catch {
        document.documentElement.dataset.themePreference = "system";
        document.documentElement.dataset.theme = "light";
      }
    })();
  `;
}
