"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Note, topics } from "@/lib/notes";

type Page = { path: string; search: string; sort: string };
type Entry = { key: string; index: number; sort: string };
const labels: Record<string, string> = {
  series: "专题",
  archive: "归档",
  lab: "缓存实验室",
  about: "关于",
};
export function titleOf(notes: Note[], path: string) {
  if (!path) return "hzh.blog · 工程笔记";
  const title =
    notes.find((n) => path === "posts/" + n.slug)?.title ??
    topics.find((t) => path === "series/" + t.id)?.label ??
    (Object.hasOwn(labels, path) ? labels[path] : null);
  return title ? title + " · hzh.blog" : null;
}
function decode(url: URL) {
  try {
    return decodeURIComponent(url.pathname.replace(/^\/+|\/+$/g, ""));
  } catch {
    return null;
  }
}
export const reduced = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

let running: ViewTransition | undefined;
let latest = 0;
let release = () => {};

// Capture only the visible matching elements. No cloned DOM or detached canvas.
function mark(kind: string, slug: string) {
  const added: HTMLElement[] = [];
  function name(el: HTMLElement | null | undefined, key: string) {
    if (!el) return;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height || b.bottom < 0 || b.top > innerHeight) return;
    el.style.viewTransitionName = key;
    added.push(el);
  }
  const query = (s: string) => document.querySelector<HTMLElement>(s);
  name(query("header"), "masthead");
  name(query(".nav-cursor"), "selection");
  if (kind === "list") {
    name(query(".hero"), "hero");
    name(query("#feed aside"), "rail");
    name(query(".feed>.tabs button[aria-pressed=true]"), "filter");
    document.querySelectorAll<HTMLElement>(".note").forEach((el) => {
      name(el, "item-" + el.dataset.order);
    });
  } else if (slug) {
    const match = Array.from(
      document.querySelectorAll<HTMLElement>("[data-note]"),
    ).find((el) => el.dataset.note === slug);
    const root = document.querySelector("dialog[open]") ?? match;
    if (root) {
      const heading = Array.from(
        root.querySelectorAll<HTMLElement>("[data-head]"),
      ).find((el) => el.dataset.head === slug);
      name(heading, "headline");
      name(root.querySelector<HTMLElement>(".meta"), "byline");
      name(root.querySelector<HTMLElement>(".copy>p, .intro"), "abstract");
    }
  } else {
    name(query(".lab.box"), "experiment");
    name(query(".graph.box"), "map");
  }
  return () =>
    added.forEach((el) => el.style.removeProperty("view-transition-name"));
}
function morph(kind: string, slug: string, swap: () => void) {
  const id = ++latest;
  running?.skipTransition();
  release();
  running = undefined;
  release = () => {};
  delete document.documentElement.dataset.morph;
  const root = document.documentElement;
  let done = false;
  const commit = () => {
    if (id !== latest || done) return;
    done = true;
    swap();
  };
  if (reduced() || !document.startViewTransition) {
    commit();
    if (!reduced())
      document.querySelector("main")?.animate(
        [
          { opacity: 0.55, transform: "translateY(7px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 210, easing: "cubic-bezier(.22,.78,.18,1)" },
      );
    return;
  }
  root.dataset.morph = kind;
  const clearOld = mark(kind, slug);
  let clearNew = () => {};
  const clean = () => {
    clearOld();
    clearNew();
  };
  release = clean;
  const transition = document.startViewTransition(() => {
    if (id !== latest) return;
    clearOld();
    commit();
    clearNew = mark(kind, slug);
  });
  running = transition;
  transition.ready
    .catch(() => {})
    .finally(() => {
      if (id === latest) clean();
    });
  transition.finished.finally(() => {
    if (id !== latest) return;
    clean();
    delete root.dataset.morph;
    running = undefined;
    release = () => {};
  });
}
const savedPositions = new Map<string, number>();
function article(path: string) {
  return path.startsWith("posts/") ? path.slice(6) : "";
}
function feed(path: string) {
  return !path || path.startsWith("series/");
}
function fragmentId(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}
function scrollTarget(hash: string) {
  const target = document.getElementById(fragmentId(hash));
  return target
    ? Math.max(
        0,
        scrollY +
          target.getBoundingClientRect().top -
          parseFloat(getComputedStyle(target).scrollMarginTop || "0"),
      )
    : 0;
}

// All blog articles are already in the client index. Keep server URLs for direct
// visits, reloads and modified clicks. Only own history entries made by this blog.
export function usePages(notes: Note[], initial: string, close: () => void) {
  const [page, set] = useState<Page>({
    path: initial,
    search: "",
    sort: "最新发布",
  });
  const current = useRef(page);
  const dismiss = useRef(close);
  dismiss.current = close;
  const move = useRef<(url: URL, restore?: Entry, sort?: string) => void>(
    () => {},
  );
  useEffect(() => {
    const pageTitle = (path: string) => titleOf(notes, path);
    const originalScroll = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const positions = savedPositions;
    const first: Entry = history.state?.hzh ?? {
      key: crypto.randomUUID(),
      index: 0,
      sort: "最新发布",
    };
    let active = first;
    history.replaceState({ ...history.state, hzh: first }, "", location.href);
    const actual = decode(new URL(location.href));
    const path = actual !== null && pageTitle(actual) ? actual : initial;
    current.current = { path, search: location.search, sort: first.sort };
    set(current.current);
    document.title = pageTitle(path)!;
    const canonical = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (canonical) canonical.href = location.origin + location.pathname;
    function remember() {
      positions.set(active.key, scrollY);
      if (positions.size > 100)
        positions.delete(positions.keys().next().value!);
    }
    const change = (url: URL, restore?: Entry, sort?: string) => {
      const path = decode(url);
      if (path === null || !pageTitle(path)) return;
      const prev = current.current;
      const state = restore ?? {
        key: crypto.randomUUID(),
        index: active.index + 1,
        sort: sort ?? (prev.path === path ? prev.sort : "最新发布"),
      };
      const next = { path, search: url.search, sort: state.sort };
      const backwards = state.index < active.index;
      const fragment = !!url.hash && url.hash !== "#feed";
      const anchorOnly =
        prev.path === path &&
        prev.search === next.search &&
        prev.sort === next.sort;
      const y = scrollY;
      const saved = positions.get(state.key);
      remember();
      if (!restore) {
        if (
          !running &&
          anchorOnly &&
          !url.hash &&
          !document.querySelector("dialog[open]")
        ) {
          dismiss.current();
          window.scrollTo({
            top: 0,
            behavior: reduced() ? "instant" : "smooth",
          });
          return;
        }
        history.pushState({ hzh: state }, "", url);
      }
      active = state;
      if (
        !running &&
        anchorOnly &&
        fragment &&
        !document.querySelector("dialog[open]")
      ) {
        window.scrollTo({
          top: saved ?? scrollTarget(url.hash),
          behavior: reduced() ? "instant" : "smooth",
        });
        return;
      }
      const list = feed(path) && feed(prev.path);
      const kind = list
        ? "list"
        : article(path)
          ? "read"
          : article(prev.path) || backwards
            ? "back"
            : "page";
      const slug = fragment ? "" : article(path) || article(prev.path);
      morph(kind, slug, () => {
        current.current = next;
        flushSync(() => {
          dismiss.current();
          set(next);
        });
        document.title = pageTitle(path)!;
        const canonical = document.querySelector<HTMLLinkElement>(
          'link[rel="canonical"]',
        );
        if (canonical) canonical.href = location.origin + location.pathname;
        let top = 0;
        if (saved !== undefined) top = saved;
        else if (url.hash) top = scrollTarget(url.hash);
        if (!restore && list && path === prev.path)
          top = sort ? y : Math.min(y, scrollTarget("#feed"));
        window.scrollTo({ top, behavior: "instant" });
        if (!list) {
          const focus = fragment
            ? document.getElementById(fragmentId(url.hash))
            : document.querySelector("main");
          if (focus) {
            focus.tabIndex = -1;
            focus.focus({ preventScroll: true });
          }
        }
      });
    };
    move.current = change;
    // While Chromium is compositing snapshots, hit testing can return <html>.
    // Resolve a second tap against the live header in the same screen position.
    let pendingLink: Element | undefined;
    function headerLink(e: MouseEvent) {
      return Array.from(
        document.querySelectorAll("header a[href]:not([target])"),
      ).find((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width &&
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        );
      });
    }
    function interrupt(e: PointerEvent) {
      pendingLink = undefined;
      if (!running || e.button !== 0 || !e.isPrimary) return;
      if (e.target === document.documentElement) pendingLink = headerLink(e);
      running.skipTransition();
    }
    function click(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      let link =
        e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (
        !link &&
        pendingLink &&
        e.target === document.documentElement &&
        headerLink(e) === pendingLink
      )
        link = pendingLink;
      pendingLink = undefined;
      if (!link || link.hasAttribute("download") || link.hasAttribute("target"))
        return;
      const url = new URL(link.getAttribute("href")!, location.href);
      const path = decode(url);
      if (url.origin !== location.origin || path === null || !pageTitle(path))
        return;
      e.preventDefault();
      change(url);
    }
    function pop(event: PopStateEvent) {
      if (!event.state?.hzh) return;
      event.stopImmediatePropagation();
      change(new URL(location.href), event.state.hzh);
    }
    window.addEventListener("popstate", pop, true);
    document.addEventListener("pointerdown", interrupt, true);
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("popstate", pop, true);
      document.removeEventListener("pointerdown", interrupt, true);
      document.removeEventListener("click", click);
      history.scrollRestoration = originalScroll;
    };
  }, [initial, notes]);
  return {
    page,
    navigate: (to: string, sort?: string) =>
      move.current(new URL(to, location.href), undefined, sort),
  };
}
