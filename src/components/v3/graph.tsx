"use client";
import { useId, useRef, useState, useEffect } from "react";
import { topics, urlFor, tagsOf } from "@/lib/notes";
import { useNotes } from "./library";
import { Network, Maximize2, RotateCcw } from "lucide-react";
import { animate, limit } from "./motion";
const pos = [
  [90, 85, 30],
  [251, 87, -13],
  [98, 199, -16],
  [247, 204, 23],
];
const articleIds = [
  "cache-lab-transpose",
  "xv6-pgaccess",
  "calculator-stack",
  "csapp-cache-lab",
  "sysinfo_lab题解",
  "trace_lab题解",
  "prime_lab题解",
  "third-post",
  "second-post",
  "xv6-trap-notes",
  "xv6-traps-lab",
  "xv6-traps-lab",
  "third-post",
  "second-post",
];
const tagPts: [number, number, number, string][] = [
  [33, 111, 0, "矩阵转置"],
  [86, 29, 0, "LRU"],
  [134, 99, 0, "性能优化"],
  [267, 30, 1, "RISC-V"],
  [222, 144, 1, "系统调用"],
  [306, 96, 1, "进程"],
  [166, 68, 1, "内存管理"],
  [294, 25, 1, "Trap"],
  [322, 211, 1, "Backtrace"],
  [265, 274, 1, "Alarm"],
  [44, 223, 2, "表达式解析"],
  [132, 249, 2, "栈"],
  [93, 153, 2, "数据结构"],
  [304, 177, 3, "双指针"],
  [225, 259, 3, "数组"],
];
const leaves: [number, number, string, number][] = [
  [52, 45, "矩阵转置", -1],
  [213, 42, "页表", -1],
  [44, 167, "泛型栈", 1],
  [139, 53, "Cache", -1],
  [300, 57, "内存", -1],
  [299, 130, "Trace", 1],
  [184, 91, "管道", 1],
  [291, 237, "双指针", 1],
  [183, 216, "哈希表", 1],
  [272, 193, "Trap", 1],
  [226, 246, "Backtrace", 1],
  [305, 246, "Alarm", 1],
];
const colors = ["#00af91", "#4981eb", "#ef993b", "#9560e9"];
const dark = ["#04655b", "#1439a0", "#a44408", "#56249a"];
type Vec = [number, number, number];
function project([x, y, z]: number[], a: number, b: number): Vec {
  const u = x - 170,
    v = y - 141;
  const dx = Math.cos(a) * u + z * Math.sin(a),
    depth = Math.cos(a) * z - u * Math.sin(a);
  const dy = Math.cos(b) * v - depth * Math.sin(b),
    dz = depth * Math.cos(b) + v * Math.sin(b);
  const size = 780 / (780 - dz);
  return [170 + dx * size, 141 + dy * size, size];
}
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
  const tags = tagsOf(notes);
  const id = "ball" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [focus, F] = useState(initial);
  const root = useRef<HTMLDivElement>(null),
    aim = useRef([0, 0]),
    node = useRef<(SVGGElement | null)[]>([]),
    lines = useRef<(SVGLineElement | null)[]>([]);
  const target = useRef(initial);
  const links = [
    [0, 1],
    [0, 2],
    [1, 2],
    [1, 3],
    [2, 3],
  ];
  const dots = [
    ...pos.map(([x, y, z], i) => ({
      pt: [x, y, z],
      i,
      label: topics[i].short,
      dy: 1,
      href: "",
      name: topics[i].label,
    })),
    ...leaves.flatMap(([x, y, label, dy], idx) => {
      const n = notes.find((n) => n.slug === articleIds[idx]);
      if (!n) return [];
      return {
        pt: [x, y, Math.cos(idx * 3.8) * 38],
        i: topics.findIndex((t) => t.id === n.topic),
        label,
        dy,
        href: urlFor(n),
        name: n.title,
      };
    }),
    ...tagPts
      .filter(([, , , tag]) => tags.includes(tag))
      .map(([x, y, i, tag], idx) => ({
        pt: [x, y, Math.sin(idx * 2.7) * 50],
        i,
        label: "",
        dy: 0,
        href: "/?tag=" + encodeURIComponent(tag) + "#feed",
        name: "标签 " + tag,
      })),
  ];
  dots.slice(4).forEach((d, k) => links.push([d.i, k + 4]));
  useEffect(() => {
    const el = root.current!,
      amount = pos.map(() => 0);
    const dialog = el.closest("dialog");
    const collapse = () => {
      target.current = -1;
      F(-1);
    };
    dialog?.addEventListener("collapse-graph", collapse);
    let a = 0,
      b = 0,
      prev = "";
    const stop = animate(
      el,
      (t, reduced, dt) => {
        const chosen = target.current;
        if (reduced && prev === String(chosen)) return;
        prev = String(chosen);
        a +=
          ((reduced ? 0 : aim.current[0] + 0.075 * Math.sin(0.61 * t)) - a) *
          0.16;
        b +=
          ((reduced ? 0 : aim.current[1] + 0.057 * Math.cos(0.53 * t)) - b) *
          0.16;
        const blend = reduced ? 1 : 1 - Math.exp(-9 * dt);
        for (let j = 0; j < 4; j++) {
          const dest = Number(chosen === j);
          amount[j] += (dest - amount[j]) * blend;
          if (Math.abs(amount[j] - dest) < 0.005) amount[j] = dest;
        }
        const projected = dots.map(({ pt }, k) => {
          const focused = amount.reduce((sum, x) => sum + x, 0);
          const adjusted = pt.slice();
          if (k === 10) {
            adjusted[0] += 18 * focused;
            adjusted[1] -= 7 * focused;
          }
          if (k === 12) {
            adjusted[0] -= 5 * focused;
            adjusted[1] += 15 * focused;
          }
          if (k === 9) {
            adjusted[0] += 4 * focused;
          }
          const [x, y, z] = project(adjusted, a, b),
            w = amount[k] || 0;
          const xyz = [
            x * (1 - w) + 170 * w,
            y * (1 - w) + 141 * w,
            z * (1 - w) + 1.45 * w,
          ];
          node.current[k]?.setAttribute(
            "transform",
            "translate(" + xyz[0] + " " + xyz[1] + ") scale(" + xyz[2] + ")",
          );
          return xyz;
        });
        links.forEach(([from, to], k) => {
          const line = lines.current[k];
          if (!line) return;
          [from, to].forEach((idx, j) => {
            line.setAttribute("x" + (j + 1), String(projected[idx][0]));
            line.setAttribute("y" + (j + 1), String(projected[idx][1]));
          });
        });
      },
      50,
    );
    return () => {
      stop();
      dialog?.removeEventListener("collapse-graph", collapse);
    };
  }, []);
  function select(k: number) {
    if (!large) {
      expand?.(k);
      return;
    }
    target.current = focus === k ? -1 : k;
    F(target.current);
  }
  return (
    <section className={"graph " + (large ? "big" : "box")}>
      <div className="row">
        <h2>
          <Network />
          知识图谱
        </h2>
        {expand && (
          <button
            onClick={() => expand()}
            aria-label="展开知识图谱"
            className="icon"
          >
            <Maximize2 />
          </button>
        )}
      </div>
      <div
        className="network"
        ref={root}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          aim.current = [
            limit((e.clientX - r.left) / r.width - 0.5, 0.5) * 0.34,
            limit((e.clientY - r.top) / r.height - 0.5, 0.5) * 0.3,
          ];
        }}
        onPointerLeave={() => (aim.current = [0, 0])}
      >
        <svg
          viewBox="0 0 340 282"
          width="100%"
          aria-label="按专题和笔记浏览知识图谱"
        >
          <defs>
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
          {links.map(([from, to], k) => (
            <line
              key={k}
              ref={(e) => {
                lines.current[k] = e;
              }}
              x1={dots[from].pt[0]}
              y1={dots[from].pt[1]}
              x2={dots[to].pt[0]}
              y2={dots[to].pt[1]}
              stroke={k < 5 ? "var(--edge)" : colors[from]}
              strokeWidth={to < 13 ? 1.4 : 1}
              opacity={
                focus < 0
                  ? to < 13
                    ? 0.6
                    : 0.34
                  : from === focus && to >= 4
                    ? 0.44
                    : 0.12
              }
              strokeDasharray={k < 5 ? "4 3" : undefined}
            />
          ))}
          {dots.map(({ pt, i, dy, label, name, href }, k) => {
            const major = k < 4,
              chosen = k === focus,
              r = major ? 16 : label ? 7 : 3.7,
              c = colors[i];
            const inside = (
              <>
                <title>{name}</title>
                <circle r={r + 7} fill="transparent" />
                {major && (
                  <>
                    <circle fill={c} opacity=".13" r={22} />
                    <ellipse
                      rx="21"
                      ry="6"
                      cy="15"
                      fill={dark[i]}
                      opacity=".12"
                    />
                  </>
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
                transform={"translate(" + pt[0] + " " + pt[1] + ")"}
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
                  <a href={href} aria-label={name}>
                    {inside}
                  </a>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {large && (
        <div className="graphActions">
          {focus === -1 ? (
            <span>点击大节点聚焦专题，点击文字小节点阅读笔记</span>
          ) : (
            <>
              <button onClick={() => select(-1)}>
                <RotateCcw />
                重置
              </button>
              <a href={"/series/" + topics[focus].id + "/"}>
                进入 {topics[focus].label} ·{" "}
                {notes.filter((n) => n.topic === topics[focus].id).length} 篇
              </a>
            </>
          )}
        </div>
      )}
    </section>
  );
}
