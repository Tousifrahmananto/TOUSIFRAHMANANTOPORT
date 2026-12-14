import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export type Theme = "light" | "dark";
const listeners = new Set<() => void>();
const read = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#121417" : "#ffffff");
  try {
    sessionStorage.setItem("theme", theme);
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
  listeners.forEach((listener) => listener());
}

export function useTheme() {
  return useSyncExternalStore(
    (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    read,
    () => "light" as Theme,
  );
}

/* The new theme wipes down the screen like a terminal clearing, from the top.
   Keyboard, typed commands and reduced motion switch instantly. */
export function toggleTheme(event?: React.MouseEvent) {
  const next: Theme = read() === "dark" ? "light" : "dark";
  const root = document.documentElement;
  if (
    !event ||
    !document.startViewTransition ||
    event.detail === 0 ||
    root.classList.contains("morphing") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    apply(next);
    return;
  }
  root.classList.add("theme-switching");
  const transition = document.startViewTransition(() =>
    flushSync(() => apply(next)),
  );
  transition.ready.then(() =>
    root.animate(
      { clipPath: ["inset(0 0 100% 0)", "inset(0 0 0 0)"] },
      {
        duration: 520,
        easing: "steps(18, end)",
        pseudoElement: "::view-transition-new(root)",
      },
    ),
  );
  const clean = () => root.classList.remove("theme-switching");
  transition.finished.then(clean, clean);
}

export function ThemeToggle() {
  const dark = useTheme() === "dark";
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={dark}
    >
      <span aria-hidden="true">:set bg=</span>
      <span aria-hidden="true" className="theme-value">{dark ? "dark" : "light"}</span>
    </button>
  );
}
