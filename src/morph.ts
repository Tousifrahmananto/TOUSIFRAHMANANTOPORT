import { flushSync } from "react-dom";

const NAME = "project-preview";

export function inView(element: Element) {
  const box = element.getBoundingClientRect();
  return box.top < innerHeight * 0.8 && box.bottom > innerHeight * 0.2;
}

/* Carries one preview between the list and its notes. Keyboard, reduced motion
   and unsupported browsers just apply the update. */
export function morph(
  from: HTMLElement | null,
  to: () => HTMLElement | null,
  update: () => void,
  closing = false,
) {
  const root = document.documentElement;
  if (
    !from ||
    !document.startViewTransition ||
    root.classList.contains("keyboard-navigation") ||
    root.classList.contains("morphing") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    update();
    return;
  }
  let target: HTMLElement | null = null;
  // A hovered preview is slightly scaled. The destination starts at the same
  // scale, so the two snapshots match, then eases back to rest.
  const source = from.querySelector("img");
  const scale = source ? getComputedStyle(source).transform : "none";
  let landed: HTMLImageElement | null = null;
  root.classList.add("morphing");
  root.classList.toggle("morph-closing", closing);
  from.style.viewTransitionName = NAME;
  const transition = document.startViewTransition(() => {
    from.style.viewTransitionName = "";
    flushSync(update);
    target = to();
    if (!target) return;
    target.style.viewTransitionName = NAME;
    landed = target.querySelector("img");
    if (landed && scale !== "none") {
      landed.style.transition = "none";
      landed.style.transform = scale;
    }
  });
  const clean = () => {
    if (target) target.style.viewTransitionName = "";
    root.classList.remove("morphing", "morph-closing");
    if (landed?.style.transform) {
      landed.style.transition = "transform 200ms var(--ease-out)";
      landed.style.transform = "";
      const image = landed;
      setTimeout(() => (image.style.transition = ""), 220);
    }
  };
  transition.finished.then(clean, clean);
}
