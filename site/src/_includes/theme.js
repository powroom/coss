// Runs in the head, before anything is painted: applies the stored theme.
try {
  const theme = localStorage.getItem("theme") ?? "system";
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.style.colorScheme = isDark ? "dark" : "light";
} catch {
  // Storage can be unavailable (private mode, sandboxed iframe).
}
