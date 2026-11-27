import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
}

const STORAGE_KEY = "visa_crm_theme_mode";

const ThemeContext = createContext<ThemeContextValue | null>(null);

const RED_HAT_THEME_CSS = `
html, body {
  font-family: "Red Hat Text", "Red Hat Display", system-ui, -apple-system, sans-serif;
}

html[data-theme="dark"],
html[data-theme="dark"] body {
  background-color: #151515 !important;
  color: #f5f5f5 !important;
}

html[data-theme="dark"] section,
html[data-theme="dark"] form,
html[data-theme="dark"] header,
html[data-theme="dark"] main > section > div,
html[data-theme="dark"] [style*="background: #fff"],
html[data-theme="dark"] [style*="background: #ffffff"],
html[data-theme="dark"] [style*="background:#fff"],
html[data-theme="dark"] [style*="background:#ffffff"],
html[data-theme="dark"] [style*="background: rgb(255, 255, 255)"] {
  background-color: #1c1e22 !important;
  color: #f5f5f5 !important;
  border-color: #2c2f36 !important;
}

html[data-theme="dark"] [style*="background: #f8fafc"],
html[data-theme="dark"] [style*="background:#f8fafc"],
html[data-theme="dark"] [style*="background: rgb(248, 250, 252)"],
html[data-theme="dark"] thead tr,
html[data-theme="dark"] th {
  background-color: #151515 !important;
  color: #d2d2d2 !important;
  border-color: #2c2f36 !important;
}

html[data-theme="dark"] tr {
  border-color: #2c2f36 !important;
}

html[data-theme="dark"] input,
html[data-theme="dark"] select,
html[data-theme="dark"] textarea {
  background-color: #151515 !important;
  color: #f5f5f5 !important;
  border-color: #3a3f47 !important;
}

html[data-theme="dark"] h1,
html[data-theme="dark"] h2,
html[data-theme="dark"] h3,
html[data-theme="dark"] strong {
  color: #ffffff !important;
}

html[data-theme="dark"] p,
html[data-theme="dark"] span[style*="color: #64748b"],
html[data-theme="dark"] div[style*="color: #64748b"],
html[data-theme="dark"] td[style*="color: #475569"] {
  color: #b8bbbe !important;
}
`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      // ignore storage errors
    }
    return "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const styleId = "visa-crm-dynamic-theme-style";
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = RED_HAT_THEME_CSS;
  }, []);

  const setTheme = (mode: ThemeMode) => setThemeState(mode);
  const toggleTheme = () => setThemeState((prev) => (prev === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === "dark", toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme doit être utilisé dans un ThemeProvider");
  }
  return ctx;
}