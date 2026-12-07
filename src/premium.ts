/* Dark-theme interaction layer: a trailing cursor ring, a slow room light,
   tilting project cards and magnetic buttons. Mouse only; touch, keyboard and
   reduced motion keep the plain page. Tilt and pull are set on pointer move
   and smoothed by CSS transitions, so they spring back on their own. */

const MAGNETS = ".primary-link, .theme-toggle, .header-resume, .copy-email";

export function startPremium() {
  if (
    !matchMedia("(hover: hover) and (pointer: fine)").matches ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return () => {};

  const root = document.documentElement;
  const layer = (className: string) => {
    const element = document.createElement("div");
    element.className = className;
    element.setAttribute("aria-hidden", "true");
    document.body.append(element);
    return element;
  };
  const light = layer("room-light");
  const ring = layer("cursor-ring");
  const label = layer("cursor-label");
  label.textContent = "View";

  const target = { x: 0, y: 0 };
  const cursor = { x: 0, y: 0, scale: 1 };
  const glow = { x: 0, y: 0 };
  let mode = "idle";
  let pressed = false;
  let seen = false;
  let card: HTMLElement | null = null;
  let magnet: HTMLElement | null = null;
  let frame = 0;
  let last = 0;

  const release = () => {
    if (card) card.style.transform = "";
    if (magnet) magnet.style.translate = "";
    card = magnet = null;
  };

  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    target.x = event.clientX;
    target.y = event.clientY;
    if (!seen) {
      seen = true;
      Object.assign(cursor, target);
      Object.assign(glow, target);
    }
    root.classList.add("cursor-on");
    const element = event.target instanceof Element ? event.target : null;
    const nextCard = element?.closest<HTMLElement>(".project-visual") ?? null;
    const nextMagnet = element?.closest<HTMLElement>(MAGNETS) ?? null;
    mode = nextCard ? "view" : element?.closest("a, button, [role=tab]") ? "link" : "idle";

    if (card && card !== nextCard) card.style.transform = "";
    card = nextCard;
    if (card) {
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      card.style.transform = `perspective(1400px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
    }

    if (magnet && magnet !== nextMagnet) magnet.style.translate = "";
    magnet = nextMagnet;
    if (magnet) {
      const box = magnet.getBoundingClientRect();
      const pull = (offset: number, limit: number) =>
        Math.max(-limit, Math.min(limit, offset * 0.3));
      magnet.style.translate = `${pull(event.clientX - box.left - box.width / 2, 10)}px ${pull(event.clientY - box.top - box.height / 2, 7)}px`;
    }
    wake();
  };
  const leave = () => {
    root.classList.remove("cursor-on");
    release();
  };
  const down = (event: PointerEvent) => {
    pressed = event.pointerType === "mouse";
    // A click carries the card into its notes, so it straightens at once.
    if (card) {
      const settled = card;
      settled.style.transition = "none";
      settled.style.transform = "";
      requestAnimationFrame(() => (settled.style.transition = ""));
    }
    wake();
  };
  const up = () => {
    pressed = false;
    wake();
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const quick = 1 - Math.exp(-dt * 22);
    const slow = 1 - Math.exp(-dt * 3.5);
    cursor.x += (target.x - cursor.x) * quick;
    cursor.y += (target.y - cursor.y) * quick;
    const scale = (mode === "view" ? 2.5 : mode === "link" ? 1.5 : 1) * (pressed ? 0.82 : 1);
    cursor.scale += (scale - cursor.scale) * quick;
    glow.x += (target.x - glow.x) * slow;
    glow.y += (target.y - glow.y) * slow;

    ring.dataset.mode = label.dataset.mode = mode;
    ring.style.transform = `translate3d(${cursor.x}px, ${cursor.y}px, 0) translate(-50%, -50%) scale(${cursor.scale})`;
    label.style.transform = `translate3d(${cursor.x}px, ${cursor.y}px, 0) translate(-50%, -50%)`;
    light.style.transform = `translate3d(${glow.x}px, ${glow.y}px, 0) translate(-50%, -50%)`;

    const moving =
      Math.abs(target.x - cursor.x) + Math.abs(target.y - cursor.y) > 0.1 ||
      Math.abs(target.x - glow.x) + Math.abs(target.y - glow.y) > 0.5 ||
      Math.abs(scale - cursor.scale) > 0.002;
    if (moving) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  addEventListener("pointermove", move, { passive: true });
  addEventListener("pointerdown", down, { passive: true });
  addEventListener("pointerup", up, { passive: true });
  root.addEventListener("pointerleave", leave);

  return () => {
    cancelAnimationFrame(frame);
    removeEventListener("pointermove", move);
    removeEventListener("pointerdown", down);
    removeEventListener("pointerup", up);
    root.removeEventListener("pointerleave", leave);
    release();
    root.classList.remove("cursor-on");
    light.remove();
    ring.remove();
    label.remove();
  };
}
