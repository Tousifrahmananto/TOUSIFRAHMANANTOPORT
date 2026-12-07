import { useEffect } from "react";

const headings =
  ".section-heading h2, .contact h2, .research h3, .additional-work h3, .experience-heading h3";

export default function useScrollMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const main = document.querySelector("main");
    if (!main) return;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () =>
      root.classList.toggle("motion-ready", !preference.matches);
    syncPreference();
    preference.addEventListener("change", syncPreference);
    const keyboardInput = () => root.classList.add("keyboard-navigation");
    const pointerInput = () => root.classList.remove("keyboard-navigation");
    addEventListener("keydown", keyboardInput);
    addEventListener("pointerdown", pointerInput, { passive: true });

    const registered = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const heading = entry.target.classList.contains("reveal-wait");
          entry.target.classList.remove(heading ? "reveal-wait" : "is-waiting");
          if (!root.classList.contains("keyboard-navigation"))
            entry.target.classList.add(heading ? "reveal-in" : "is-entering");
          if (!heading) entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12 },
    );
    // Only previews still below the fold wait to open. Anything already painted stays put.
    const register = () => {
      main.querySelectorAll(".project-visual").forEach((element) => {
        if (registered.has(element)) return;
        registered.add(element);
        if (element.getBoundingClientRect().top < innerHeight) {
          element.classList.add("is-revealed");
          return;
        }
        element.classList.add("is-waiting");
        observer.observe(element);
      });
      // Headings rise out of their own baseline. Only the dark theme styles this.
      main.querySelectorAll(headings).forEach((element) => {
        if (registered.has(element)) return;
        registered.add(element);
        if (element.getBoundingClientRect().top < innerHeight * 0.9) return;
        element.classList.add("reveal-wait");
        observer.observe(element);
      });
    };
    register();
    const introDone = setTimeout(() => root.classList.add("intro-done"), 1600);

    // A soft light follows the pointer across a preview. Only the dark theme draws it.
    let light = 0;
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || light) return;
      light = requestAnimationFrame(() => {
        light = 0;
        const target = event.target instanceof Element ? event.target.closest<HTMLElement>(".project-visual") : null;
        if (!target) return;
        const box = target.getBoundingClientRect();
        target.style.setProperty("--light-x", `${event.clientX - box.left}px`);
        target.style.setProperty("--light-y", `${event.clientY - box.top}px`);
      });
    };
    main.addEventListener("pointermove", follow, { passive: true });

    let frame = 0;
    const updateProgress = () => {
      frame = 0;
      const distance = root.scrollHeight - innerHeight;
      const progress =
        distance > 0 ? Math.min(1, Math.max(0, scrollY / distance)) : 0;
      root.style.setProperty("--scroll-progress", String(progress));
    };
    const scheduleProgress = () => {
      if (!frame) frame = requestAnimationFrame(updateProgress);
    };
    const changes = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.removedNodes) {
          if (!(node instanceof Element)) continue;
          node
            .querySelectorAll(`.project-visual, ${headings}`)
            .forEach((element) => observer.unobserve(element));
        }
      }
      register();
      scheduleProgress();
    });
    changes.observe(main, { childList: true, subtree: true });
    addEventListener("scroll", scheduleProgress, { passive: true });
    addEventListener("resize", scheduleProgress);
    main.addEventListener("load", scheduleProgress, true);
    scheduleProgress();
    return () => {
      clearTimeout(introDone);
      cancelAnimationFrame(light);
      main.removeEventListener("pointermove", follow);
      observer.disconnect();
      changes.disconnect();
      cancelAnimationFrame(frame);
      removeEventListener("scroll", scheduleProgress);
      removeEventListener("resize", scheduleProgress);
      main.removeEventListener("load", scheduleProgress, true);
      preference.removeEventListener("change", syncPreference);
      removeEventListener("keydown", keyboardInput);
      removeEventListener("pointerdown", pointerInput);
      root.classList.remove("keyboard-navigation");
      root.classList.remove("motion-ready");
      root.style.removeProperty("--scroll-progress");
    };
  }, []);
}
