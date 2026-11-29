export type Theme = "dark" | "light";

const STORAGE_KEY = "lt-theme";

export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // stockage indisponible : thème par défaut
  }
  return "dark";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", theme === "dark" ? "#0b0d1f" : "#f4f4f9");
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignoré
  }
}
