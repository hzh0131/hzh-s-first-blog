// Share the same visibility and reduced motion behavior between every illustration.
export function animate(
  el: HTMLElement,
  draw: (t: number, reduced: boolean, dt: number) => void,
  fps = 30,
) {
  let frame = 0,
    last = -1000,
    visible = false;
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  function step(now: number) {
    if (now - last >= 1000 / fps - 1) {
      const dt = last < 0 ? 1 / fps : (now - last) / 1000;
      last = now;
      if (!el.closest("main") || !document.querySelector("dialog[open]"))
        draw(now / 1000, media.matches, dt);
    }
    frame = requestAnimationFrame(step);
  }
  const sync = () => {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden) {
      last = -1000;
      frame = requestAnimationFrame(step);
    }
  };
  if (
    document.documentElement.dataset.morph &&
    el instanceof HTMLCanvasElement
  ) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.bottom >= 0 && r.top < innerHeight)
      draw(performance.now() / 1000, media.matches, 1 / fps);
  }
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  watcher.observe(el);
  document.addEventListener("visibilitychange", sync);
  return () => {
    watcher.disconnect();
    cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange", sync);
  };
}
export function surface(canvas: HTMLCanvasElement, scale = 2) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const k = Math.min(2, Math.max(scale, devicePixelRatio));
  if (
    canvas.width !== Math.round(w * k) ||
    canvas.height !== Math.round(h * k)
  ) {
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
  }
  const g = canvas.getContext("2d")!;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h, k };
}
export const limit = (v: number, max: number) =>
  Math.min(max, Math.max(-max, v));
