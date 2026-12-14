// Keep the original border intact. Only nearby edges receive a highlight.
const blocks = "header, .note, .box, .archive a, .series section > a, footer.wrap, .toc .react, #discussion, details, .comment, .find, .search, .options";

export function installEdges() {
  const veil = document.querySelector<HTMLElement>(".scroll-veil")!;
  const mouse = matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)");
  let x = 0, y = 0, active = false, frame = 0;
  let lit = new Set<HTMLElement>();
  function clear(el: HTMLElement) {
    el.removeAttribute("data-lit");
    el.style.removeProperty("--edge-x");
    el.style.removeProperty("--edge-y");
  }
  function paint() {
    frame = 0;
    veil.style.opacity = String(Math.min(1, Math.max(0, scrollY / 56)));
    const near = new Map<HTMLElement, DOMRect>();
    if (active && mouse.matches) {
      document.querySelectorAll<HTMLElement>(blocks).forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width && x >= r.left - 160 && x <= r.right + 160 &&
            y >= r.top - 160 && y <= r.bottom + 160 &&
            Math.min(Math.abs(y-r.top), Math.abs(y-r.bottom),
                     Math.abs(x-r.left), Math.abs(x-r.right)) < 160) near.set(el, r);
      });
    }
    lit.forEach(el => { if (!near.has(el)) clear(el); });
    near.forEach((r, el) => {
      el.style.setProperty("--edge-x", x - r.left + "px");
      el.style.setProperty("--edge-y", y - r.top + "px");
      if (!lit.has(el)) el.setAttribute("data-lit", "");
    });
    lit = new Set(near.keys());
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  function reset() { active = false; schedule(); }
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  window.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || !mouse.matches) return reset();
    x = e.clientX;
    y = e.clientY;
    active = true;
    schedule();
  }, options);
  document.documentElement.addEventListener("pointerleave", reset, options);
  window.addEventListener("blur", reset, options);
  window.addEventListener("scroll", schedule, options);
  window.addEventListener("resize", schedule, options);
  mouse.addEventListener("change", reset, options);
  paint();
  return () => {
    events.abort();
    cancelAnimationFrame(frame);
    lit.forEach(clear);
  };
}
