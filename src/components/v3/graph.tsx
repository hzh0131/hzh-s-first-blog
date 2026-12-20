"use client";
import { useId, useMemo, useRef, useState, useEffect } from "react";
import { topics } from "@/lib/notes";
import { useNotes } from "./library";
import { Network, Maximize2, RotateCcw, Plus, Minus } from "lucide-react";
import { animate, limit } from "./motion";
import {
  edge,
  centers,
  constellation,
  project,
  width,
  height,
} from "./constellation";
const stars = Array.from({ length: 180 }, (_, i) => [
  ((Math.sin(i * 513.9) + 1) * 781) % width,
  ((Math.sin(i * 124.7) + 1) * 917) % height,
  0.35 + (i % 9) * 0.088,
]);
type View = { x: number; y: number; zoom: number };
function destination(k: number): View {
  const [x, y] = centers[k] ?? [width / 2, height / 2];
  return { x, y, zoom: k < 0 ? 1 : 1.64 };
}
const colors = ["#00af91", "#4981eb", "#ef993b", "#9560e9"];
const dark = ["#04655b", "#1439a0", "#a44408", "#56249a"];
export type OpenGraph = (topic?: number) => void;
export function Graph({
  large = false,
  expand,
  initial = -1,
}: {
  large?: boolean;
  expand?: OpenGraph;
  initial?: number;
}) {
  const notes = useNotes();
  const { dots, links, top, bottom } = useMemo(
    () => constellation(notes),
    [notes],
  );
  const id = "ball" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [focus, setFocus] = useState(initial);
  const root = useRef<HTMLDivElement>(null);
  const sky = useRef<SVGGElement>(null);
  const world = useRef<SVGGElement>(null);
  const aim = useRef([0, 0]);
  const node = useRef<(SVGGElement | null)[]>([]);
  const lines = useRef<(SVGPathElement | null)[]>([]);
  const camera = useRef({ x: width / 2, y: height / 2, zoom: 1 });
  const goal = useRef(destination(initial));
  const selected = useRef(initial);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    origin: View;
    active: boolean;
  } | null>(null);
  const moved = useRef(false);

  function lookAt(k: number) {
    goal.current = destination(k);
    selected.current = k;
    setFocus(k);
  }
  function select(k: number) {
    if (!large) expand?.(k);
    else lookAt(focus === k ? -1 : k);
  }
  function move({ x, y, zoom }: View) {
    goal.current = {
      x: Math.max(0, Math.min(width, x)),
      y: Math.max(top, Math.min(bottom, y)),
      zoom: Math.max(0.8, Math.min(2.5, zoom)),
    };
  }
  function zoomBy(factor: number) {
    move({ ...goal.current, zoom: goal.current.zoom * factor });
  }
  function finish() {
    drag.current = null;
    root.current?.classList.remove("panning");
  }
  useEffect(() => {
    const el = root.current!;
    const dialog = el.closest("dialog");
    const collapse = () => lookAt(-1);
    dialog?.addEventListener("collapse-graph", collapse);
    return () => dialog?.removeEventListener("collapse-graph", collapse);
  }, []);

  useEffect(() => {
    const el = root.current!;
    const amount = centers.map(() => 0);
    let a = 0,
      b = 0,
      prev = "";
    return animate(
      el,
      (t, reduced, dt) => {
        const chosen = selected.current;
        const v = camera.current,
          dest = goal.current;
        if (reduced) {
          const key = [dest.x, dest.y, dest.zoom, chosen].join();
          if (key === prev) return;
          prev = key;
        } else prev = "";
        const blend = reduced ? 1 : 1 - Math.exp(-10 * dt);
        for (const key of ["x", "y", "zoom"] as const) {
          v[key] += (dest[key] - v[key]) * (drag.current?.active ? 1 : blend);
          if (Math.abs(v[key] - dest[key]) < 0.001) v[key] = dest[key];
        }
        const dx = width / 2 - v.x * v.zoom,
          dy = height / 2 - v.y * v.zoom;
        world.current?.setAttribute(
          "transform",
          `translate(${dx} ${dy}) scale(${v.zoom})`,
        );
        a = reduced
          ? 0
          : a + (aim.current[0] + 0.075 * Math.sin(0.61 * t) - a) * 0.16;
        b = reduced
          ? 0
          : b + (aim.current[1] + 0.057 * Math.cos(0.53 * t) - b) * 0.16;
        sky.current?.setAttribute(
          "transform",
          `translate(${((width / 2 - v.x) * 0.22 + a * 16) % width} ${((height / 2 - v.y) * 0.22 + b * 16) % height})`,
        );
        amount.forEach((value, i) => {
          amount[i] += (Number(chosen === i) - value) * blend;
        });
        const projected = dots.map((dot, k) => {
          const [px, py, radius] = project(dot, k, a, b, amount[dot.i]);
          node.current[k]?.setAttribute(
            "transform",
            `translate(${px} ${py}) scale(${radius})`,
          );
          return [px, py];
        });
        links.forEach(([from, to], k) => {
          lines.current[k]?.setAttribute(
            "d",
            edge(k, projected[from], projected[to]),
          );
        });
      },
      50,
    );
  }, [dots, links]);

  return (
    <section className={"graph " + (large ? "big" : "box")}>
      <div className="row">
        <h2>
          <Network />
          知识图谱
        </h2>
        {expand && (
          <div className="mapZoom">
            <button
              aria-label="重置星图"
              title="重置星图"
              onClick={() => lookAt(-1)}
            >
              <RotateCcw />
            </button>
            <button
              onClick={() => expand()}
              aria-label="展开知识图谱"
              className="icon"
            >
              <Maximize2 />
            </button>
          </div>
        )}
      </div>
      <div
        className="network"
        ref={root}
        tabIndex={0}
        role="group"
        aria-label="拖动或用方向键平移，按加减键缩放，Home 复位"
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          moved.current = false;
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            origin: { ...camera.current },
            active: false,
          };
        }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const d = drag.current;
          if (d && d.id === e.pointerId && (e.buttons & 1) !== 0) {
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            if (!d.active && Math.hypot(dx, dy) < 5) return;
            if (!d.active) {
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.classList.add("panning");
              d.active = moved.current = true;
              aim.current = [0, 0];
            }
            const unit = width / r.width / d.origin.zoom;
            move({
              x: d.origin.x - dx * unit,
              y: d.origin.y - dy * unit,
              zoom: d.origin.zoom,
            });
          } else if (e.pointerType !== "touch") {
            aim.current = [
              limit((e.clientX - r.left) / r.width - 0.5, 0.5) * 0.34,
              limit((e.clientY - r.top) / r.height - 0.5, 0.5) * 0.3,
            ];
          }
        }}
        onPointerUp={(e) => {
          if (drag.current?.id === e.pointerId) finish();
        }}
        onPointerCancel={finish}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) finish();
        }}
        onPointerLeave={() => {
          aim.current = [0, 0];
          if (!drag.current?.active) finish();
        }}
        onClickCapture={(e) => {
          if (e.detail && moved.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onKeyDown={(e) => {
          if (e.altKey || e.metaKey || e.ctrlKey) return;
          const v = goal.current,
            step = 56 / v.zoom;
          switch (e.key) {
            case "Home":
              lookAt(-1);
              break;
            case "+":
            case "=":
              zoomBy(1.25);
              break;
            case "-":
              zoomBy(0.8);
              break;
            case "ArrowUp":
              move({ ...v, y: v.y - step });
              break;
            case "ArrowDown":
              move({ ...v, y: v.y + step });
              break;
            case "ArrowLeft":
              move({ ...v, x: v.x - step });
              break;
            case "ArrowRight":
              move({ ...v, x: v.x + step });
              break;
            default:
              return;
          }
          e.preventDefault();
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          aria-label="按专题和笔记浏览知识图谱"
        >
          <defs>
            {colors.map((c, i) => (
              <radialGradient key={i} id={id + "glow" + i}>
                <stop offset=".4" stopColor={c} stopOpacity=".44" />
                <stop offset="1" stopColor={c} stopOpacity="0" />
              </radialGradient>
            ))}
            <pattern
              id={id + "sky"}
              width={width}
              height={height}
              patternUnits="userSpaceOnUse"
            >
              {stars.map(([x, y, r], k) => (
                <circle
                  key={k}
                  cx={x}
                  cy={y}
                  r={r}
                  fill="currentColor"
                  opacity={0.22 + r * 0.35}
                />
              ))}
            </pattern>
            {colors.map((c, i) => (
              <radialGradient key={i} id={id + i} cx="29%" cy="23%" r="82%">
                <stop offset="0" stopColor="#fff" />
                <stop offset=".26" stopColor={c} stopOpacity=".72" />
                <stop offset=".55" stopColor={c} />
                <stop offset=".9" stopColor={dark[i]} />
                <stop offset="1" stopColor={c} />
              </radialGradient>
            ))}
          </defs>
          <g ref={sky} className="sky" aria-hidden="true">
            <rect
              x={-width}
              y={-height}
              width={width * 3}
              height={height * 3}
              fill={"url(#" + id + "sky)"}
            />
          </g>
          <g ref={world}>
            {links.map(([from, to], k) => (
              <path
                key={k}
                ref={(e) => {
                  lines.current[k] = e;
                }}
                d={edge(
                  k,
                  [dots[from].x, dots[from].y],
                  [dots[to].x, dots[to].y],
                )}
                fill="none"
                pointerEvents="none"
                stroke={to < centers.length ? "var(--edge)" : colors[from]}
                strokeWidth={dots[to].label ? 1.4 : 1}
                opacity={
                  focus < 0
                    ? dots[to].label
                      ? 0.6
                      : 0.34
                    : from === focus && to >= centers.length
                      ? 0.44
                      : 0.12
                }
                strokeDasharray={to < centers.length ? "4 3" : undefined}
              />
            ))}
            {dots.map(({ x, y, i, dy, label, name, href }, k) => {
              const major = k < centers.length,
                chosen = k === focus,
                r = major ? 16 : label ? 7 : 3.7,
                c = colors[i];
              const inside = (
                <>
                  <title>{name}</title>
                  <circle r={r + (label ? 6 : 4)} fill="transparent" />
                  {major && (
                    <>
                      <circle r={30} fill={"url(#" + id + "glow" + i + ")"} />
                      <circle fill={c} opacity=".14" r={22} />
                      <ellipse
                        rx="21"
                        ry="6"
                        cy="15"
                        fill={dark[i]}
                        opacity=".12"
                      />
                    </>
                  )}
                  {!major && label && (
                    <circle r={r + 4} fill={c} opacity=".13" />
                  )}
                  <circle r={r} fill={"url(#" + id + i + ")"} />
                  {major && (
                    <g transform="rotate(-22)">
                      <ellipse
                        rx="24"
                        ry="7"
                        stroke={c}
                        fill="none"
                        strokeWidth=".7"
                        opacity=".45"
                      />
                      <path
                        d="M-24 0A24 7 0 0 0 24 0"
                        fill="none"
                        stroke="#ddfffc"
                        strokeWidth="1.1"
                      />
                      <circle cx="21" cy="3.4" r="2.2" fill={c} />
                    </g>
                  )}
                  {label && (
                    <text
                      y={major ? 37 : dy * 18 + 4}
                      textAnchor="middle"
                      className={major ? "strong" : ""}
                    >
                      {label}
                    </text>
                  )}
                </>
              );
              return (
                <g
                  key={k}
                  ref={(e) => {
                    node.current[k] = e;
                  }}
                  transform={"translate(" + x + " " + y + ")"}
                  className={
                    chosen
                      ? "lit"
                      : focus >= 0
                        ? i === focus
                          ? "related"
                          : "faded"
                        : ""
                  }
                  style={{ color: c }}
                  onFocus={(e) => {
                    if (!e.target.matches(":focus-visible") || drag.current)
                      return;
                    const v = camera.current;
                    if (
                      Math.abs(x - v.x) * v.zoom > width / 2 - 44 ||
                      Math.abs(y - v.y) * v.zoom > height / 2 - 45
                    )
                      move({ ...v, x, y });
                  }}
                >
                  {major ? (
                    <g
                      className="topicBall"
                      role="button"
                      aria-label={"聚焦 " + label}
                      aria-pressed={chosen}
                      tabIndex={0}
                      onClick={() => select(k)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          select(k);
                        }
                      }}
                    >
                      {inside}
                    </g>
                  ) : (
                    <a
                      href={href}
                      aria-label={label ? label + " · " + name : name}
                    >
                      {inside}
                    </a>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      {large && (
        <>
          <div className="mapTools">
            <div className="mapTopics" aria-label="切换专题">
              {centers.map((_, i) => (
                <button
                  key={i}
                  aria-pressed={focus === i}
                  onClick={() => select(i)}
                >
                  <i style={{ background: colors[i] }} />
                  {topics[i].short}
                </button>
              ))}
            </div>
            <div className="mapZoom">
              <button aria-label="缩小" onClick={() => zoomBy(0.8)}>
                <Minus />
              </button>
              <button aria-label="放大" onClick={() => zoomBy(1.25)}>
                <Plus />
              </button>
              <button aria-label="重置" title="重置" onClick={() => lookAt(-1)}>
                <RotateCcw />
              </button>
            </div>
          </div>
          <div className="graphActions">
            {focus === -1 ? (
              <span>
                {top < 0 || bottom > height
                  ? "上下拖动探索更多笔记"
                  : "拖动探索星图"}{" "}
                · 点大节点聚焦，点小节点读笔记
              </span>
            ) : (
              <a href={"/series/" + topics[focus].id + "/"}>
                进入 {topics[focus].label} ·{" "}
                {notes.filter((n) => n.topic === topics[focus].id).length} 篇
              </a>
            )}
          </div>
        </>
      )}
    </section>
  );
}
