export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "harn-tang-theme";
const THEME_EVENT = "harn-tang:theme-change";

function systemTheme(): Theme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

/** Current theme is the source of truth on <html data-theme="...">. */
export function getTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Stable snapshot for SSR + the first hydration render. */
export function getServerTheme(): Theme {
  return "light";
}

function updateThemeColor(theme: Theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? "#0a1120" : "#f8f9ff");
  }
}

export function applyTheme(theme: Theme, persist = true) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private browsing / storage disabled — the theme still applies for this tab.
    }
  }

  updateThemeColor(theme);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function toggleTheme() {
  applyTheme(getTheme() === "dark" ? "light" : "dark");
}

export function subscribeTheme(onChange: () => void) {
  if (typeof window === "undefined") return () => {};

  const onLocalChange = () => onChange();
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyTheme(
      event.newValue === "dark" || event.newValue === "light"
        ? event.newValue
        : systemTheme(),
      false,
    );
  };

  window.addEventListener(THEME_EVENT, onLocalChange);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(THEME_EVENT, onLocalChange);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Runs before paint so a stored dark theme never flashes a white screen.
 * Mirrored by `applyTheme` above, kept dependency-free and ES5-safe.
 */
export const themeInitScript = `
(function () {
  try {
    var root = document.documentElement;
    var stored = localStorage.getItem("${THEME_STORAGE_KEY}");
    var theme = stored === "dark" || stored === "light"
      ? stored
      : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

    root.dataset.theme = theme;
    root.style.colorScheme = theme;

    var paint = function () {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute("content", theme === "dark" ? "#0a1120" : "#f8f9ff");
      }
    };

    paint();
    window.addEventListener("DOMContentLoaded", paint);
  } catch (error) {
    /* No stored preference or storage blocked: fall back to the light theme. */
  }
})();
`;
