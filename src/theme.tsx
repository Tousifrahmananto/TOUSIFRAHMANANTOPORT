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
    ?.setAttribute("content", theme === "dark" ? "#0b0d12" : "#f8f9fc");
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

/* The new theme spreads from the pointer as a circle. Keyboard and reduced
   motion switch instantly. */
function switchTheme(event: React.MouseEvent) {
  const next: Theme = read() === "dark" ? "light" : "dark";
  const root = document.documentElement;
  if (
    !document.startViewTransition ||
    event.detail === 0 ||
    root.classList.contains("morphing") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    apply(next);
    return;
  }
  const { clientX: x, clientY: y } = event;
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  root.classList.add("theme-switching");
  const transition = document.startViewTransition(() =>
    flushSync(() => apply(next)),
  );
  transition.ready.then(() =>
    root.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${radius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 760,
        easing: "cubic-bezier(0.77, 0, 0.175, 1)",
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
      onClick={switchTheme}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={dark}
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <mask id="theme-moon">
          <rect width="24" height="24" fill="white" />
          <circle className="theme-bite" cx="17" cy="7" r="6" fill="black" />
        </mask>
        <circle className="theme-core" cx="12" cy="12" r="5" fill="currentColor" stroke="none" mask="url(#theme-moon)" />
        <g className="theme-rays">
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </g>
      </svg>
    </button>
  );
}
