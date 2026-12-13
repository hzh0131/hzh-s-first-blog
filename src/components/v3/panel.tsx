"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { reduced } from "./transitions";
export function Dialog({
  children,
  close,
  label,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const finish = useRef(() => {});
  useLayoutEffect(() => {
    const el = ref.current!;
    const graph = label === "知识图谱";
    const origin = document.querySelector<HTMLElement>(
      graph ? ".graph.box .network, .single .textbtn" : ".actions .search",
    );
    const from = origin?.getBoundingClientRect();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    el.querySelector("input")?.focus({ preventScroll: true });
    const body = el.querySelector<HTMLElement>(".network") ?? el;
    const r = body.getBoundingClientRect(),
      panel = el.getBoundingClientRect();
    el.style.transformOrigin =
      r.left +
      r.width / 2 -
      panel.left +
      "px " +
      (r.top + r.height / 2 - panel.top) +
      "px";
    const visible =
      from && from.width && from.bottom > 0 && from.top < innerHeight;
    const dx = visible
      ? from!.left + from!.width / 2 - r.left - r.width / 2
      : 0;
    const dy = visible
      ? from!.top + from!.height / 2 - r.top - r.height / 2
      : -24;
    const scale =
      visible && graph
        ? Math.max(0.32, Math.min(0.95, from!.width / r.width))
        : 0.92;
    const pose = graph
      ? "translate(" + dx + "px," + dy + "px) scale(" + scale + ")"
      : "translate(" + dx * 0.16 + "px," + dy * 0.14 + "px) scale(.93)";
    const options = {
      duration: graph ? 440 : 240,
      easing: "cubic-bezier(.22,.78,.18,1)",
    };
    let anim: Animation | undefined,
      alive = true,
      ending = false;
    if (!reduced())
      anim = el.animate(
        [
          { transform: pose, opacity: graph ? 0.52 : 0 },
          { transform: "none", opacity: 1 },
        ],
        options,
      );
    finish.current = () => {
      if (ending) return;
      if (reduced()) {
        close();
        return;
      }
      ending = true;
      const style = getComputedStyle(el);
      const start = { transform: style.transform, opacity: style.opacity };
      anim?.cancel();
      el.classList.add("exiting");
      el.dispatchEvent(new Event("collapse-graph"));
      anim = el.animate([start, { transform: pose, opacity: 0 }], {
        duration: graph ? 300 : 170,
        easing: "cubic-bezier(.42,0,.22,1)",
        fill: "forwards",
      });
      anim.onfinish = () => {
        if (alive) close();
      };
    };
    return () => {
      alive = false;
      anim?.cancel();
      el.close();
      document.body.style.overflow = overflow;
    };
  }, [label]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        finish.current();
      }}
      onClick={(e) => {
        if (e.target === ref.current) finish.current();
      }}
    >
      <div className="modal">
        <button
          className="icon close"
          aria-label="关闭"
          onClick={() => finish.current()}
        >
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
