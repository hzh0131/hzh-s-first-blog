"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { Rotate3D } from "lucide-react";
import { animate, limit, surface } from "./motion";
import type { Note } from "@/lib/notes";
type Vec = [number, number, number];
type Block = {
  x: number;
  y: number;
  z: number;
  w: number;
  l: number;
  h: number;
  ink: number;
};
const palettes = [
  ["#e9faf4", "#b9ecdd", "#10775f", "#2db89a", "#7aded0", "#ecfffa", "#16947b"],
  ["#eef4ff", "#d4e1ff", "#325999", "#558cf2", "#93bdff", "#f4fbff", "#517fd5"],
  ["#fff7e6", "#ffe2b8", "#a65a20", "#f49a4e", "#f9c47f", "#fff9e9", "#d38036"],
  ["#f6f2ff", "#ded7fa", "#65489f", "#9573de", "#c0adf0", "#fcfaff", "#7759bb"],
];
function model(slug: string) {
  const list: Block[] = [];
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    l: number,
    h: number,
    ink = 5,
  ) => list.push({ x, y, z, w, l, h, ink });
  const chip = () => {
    for (let j = -3; j <= 3; j++)
      for (const s of [-1, 1]) {
        box(s * 32, j * 8, -4, 13, 4, 4, 4);
        box(j * 8, s * 32, -4, 4, 13, 4, 4);
      }
    box(0, 0, -1, 58, 58, 10, 3);
    box(0, 0, 7, 43, 43, 5);
    box(0, 0, 12, 32, 32, 5, 4);
    for (let i = 0; i < 4; i++)
      box(
        ((i % 2) - 0.5) * 14,
        (Math.floor(i / 2) - 0.5) * 14,
        15,
        12,
        12,
        1.5,
        3,
      );
  };
  switch (slug) {
    case "cache-lab-transpose":
      for (let z = -1; z < 2; z++)
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++)
            box(
              13 * i,
              13 * j,
              z * 12,
              12,
              12,
              11.6,
              i === 0 || j === 0 ? 3 : 5,
            );
      break;
    case "xv6-trap-notes":
      // Two privilege levels joined by the illuminated trap vector.
      for (const z of [-21, 12]) {
        box(0, 0, z, 61, 52, 5, z < 0 ? 3 : 4);
        box(0, 0, z + 3, 54, 45, 2, 5);
        for (const side of [-1, 1]) {
          for (let k = -1; k <= 1; k++) {
            box(side * 22, k * 12, z + 5, 5, 7, 2, 3);
            box(side * 16, k * 12, z + 4.4, 7, 1.6, 0.8, 4);
          }
        }
        box(0, 0, z + 5, 24, 26, 3, 3);
        box(0, 0, z + 7, 16, 18, 1.5, 4);
      }
      break;
    case "xv6-traps-lab":
      // An offset stack of saved frames. Its timer is drawn above the stack.
      for (let j = 0; j < 4; j++) {
        const x = -16 + j * 4,
          y = 5 - j * 4,
          z = j * 13 - 21;
        box(x, y, z, 47, 39, 7, j % 2 ? 5 : 4);
        box(x - 16, y, z + 4, 8, 31, 1.5, 3);
        for (let k = -1; k <= 1; k++)
          box(
            x + 5,
            y + k * 9,
            z + 4,
            k === 1 ? 16 : 24,
            4,
            1.5,
            k === -1 ? 3 : 4,
          );
      }
      break;
    case "xv6-pgaccess":
      for (let i = -1; i <= 1; i++) {
        box(0, 0, i * 21, 61, 61, 4, 4);
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++)
            box(
              x * 18,
              y * 18,
              i * 21 + 2.5,
              16,
              16,
              1.5,
              x === i && y === 0 ? 3 : 5,
            );
      }
      break;
    case "calculator-stack":
      for (let i = 0; i < 4; i++)
        box(
          i === 3 ? 7 : 0,
          i === 3 ? -4 : 0,
          i * 16 - 24,
          49,
          49,
          9,
          i % 2 === 0 ? 4 : 5,
        );
      for (let i = -1; i <= 1; i += 2) {
        box(7 + i * 10, -4, 29, 3, 19, 2, 3);
        for (let j = -1; j <= 1; j += 2)
          box(7 + i * 7, -4 + j * 10, 29, 7, 3, 2, 3);
      }
      break;
    case "cache-simulator":
      chip();
      break;
    case "sysinfo_lab题解":
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++) {
          const h = 12 + ((7 * x + 3 * y + 11) % 5) * 8;
          box(x * 21, y * 21, h / 2 - 22, 19, 19, h, h > 27 ? 3 : 5);
        }
      break;
    case "trace_lab题解":
      for (let i = -1; i <= 1; i++) {
        box(i * 31, 0, i * 14, 22, 22, 10, i === 0 ? 3 : 5);
        box(i * 31, 0, i * 14 + 6, 11, 11, 2, i ? 4 : 5);
        if (i < 1) {
          box(i * 31 + 15, 0, i * 14, 9, 5, 4, 3);
          box(i * 31 + 15, 0, i * 14 + 7, 4, 5, 15, 3);
          box(i * 31 + 17, 0, i * 14 + 14, 6, 5, 4, 3);
        }
      }
      break;
    case "prime_lab题解":
      for (let i = -1; i <= 1; i++) {
        box(i * 26, 0, 0, 20, 52, 6, 4);
        for (let j = -1; j <= 1; j++)
          box(i * 26, j * 16, 9, 11, 11, 12, (i + j) % 2 === 0 ? 3 : 5);
      }
      break;
    case "third-post":
      for (let i = -2; i <= 2; i++)
        for (const j of [-1, 1])
          box(
            i * 16,
            j * 14,
            0,
            15,
            15,
            14,
            (j === 1 ? i > 0 : i === -2 || i === 0) ? 5 : 3,
          );
      for (const j of [-1, 1]) box(j * 16, j * 14, 15, 10, 10, 10, 4);
      break;
    default:
      for (let i = -1; i <= 1; i++) {
        box(0, 22 * i, -6, 70, 18, 7, 4);
        for (let j = 0; j < i + 2; j++)
          box(-22 + 22 * j, 22 * i, 5, 16, 14, 15, j ? 5 : 3);
      }
  }
  return list;
}
function project(
  g: CanvasRenderingContext2D,
  blocks: Block[],
  a: number,
  e: number,
  p: string[],
) {
  const ca = Math.cos(a),
    sa = Math.sin(a),
    ce = Math.cos(e),
    se = Math.sin(e);
  const convert = (x: number, y: number, z: number): Vec => [
    x * ca - y * sa,
    (x * sa + y * ca) * se - z * ce,
    (x * sa + y * ca) * ce + z * se,
  ];
  const parts = blocks
    .map((b) => ({ ...b, depth: convert(b.x, b.y, b.z)[2] + b.z * 1.8 }))
    .sort((a, b) => {
      // A tile on a deck always occludes the deck, even on the far side.
      const overlap =
        Math.abs(a.x - b.x) < (a.w + b.w) / 2 &&
        Math.abs(a.y - b.y) < (a.l + b.l) / 2;
      if (overlap) return a.z - b.z;
      return a.depth - b.depth;
    });
  g.lineJoin = "round";
  g.lineWidth = 0.78;
  g.strokeStyle = p[2];
  for (const b of parts) {
    const { x, y, z, w, l, h, ink } = b;
    const points: Vec[] = [];
    for (const c of [-1, 1])
      for (const [i, j] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        points.push(convert(x + i * w * 0.5, y + j * l * 0.5, z + c * h * 0.5));
    for (const [indices, c] of [
      [[1, 2, 6, 5], ink === 3 ? 2 : 6],
      [[2, 3, 7, 6], ink === 3 ? 6 : 4],
      [[4, 5, 6, 7], ink],
    ] as [number[], number][]) {
      if (e > 1.568 && indices[0] !== 4) continue;
      g.beginPath();
      for (const i of indices) g.lineTo(points[i][0], points[i][1]);
      g.closePath();
      g.fillStyle = p[c];
      g.fill();
      g.stroke();
    }
  }
}
// Keep the signal and the timer in the same moving coordinate system as the blocks.
function trapDetail(
  g: CanvasRenderingContext2D,
  slug: string,
  a: number,
  e: number,
  t: number,
  mix: number,
) {
  g.save();
  g.lineJoin = g.lineCap = "round";
  if (slug === "xv6-trap-notes") {
    const h = Math.cos(e);
    // Show the path through both decks, then its entry point in the plan view.
    g.translate(0, -19 * h);
    g.fillStyle = "#24d9bd";
    g.strokeStyle = "#15496c";
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(0, -23 * h - 4);
    g.lineTo(10, -9 * h + 1);
    g.lineTo(4, -9 * h + 1);
    g.lineTo(4, 34 * h + 10);
    g.lineTo(-4, 34 * h + 10);
    g.lineTo(-4, -9 * h + 1);
    g.lineTo(-10, -9 * h + 1);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = "#e7fffa";
    g.lineWidth = 2;
    const offset = (Math.sin(t * 2) + 1) * 0.5;
    g.beginPath();
    g.moveTo(0, 6 + (25 - 37 * offset) * h);
    g.lineTo(0, -1 + (25 - 37 * offset) * h);
    g.stroke();
  } else {
    g.translate(
      30 * Math.cos(a) + 9 * Math.sin(a),
      (30 * Math.sin(a) - 9 * Math.cos(a)) * Math.sin(e) - 6 * Math.cos(e),
    );
    g.rotate((a - 0.74) * 0.2 * (1 - mix));
    const disk = (r: number, y: number, fill: string) => {
      g.fillStyle = fill;
      g.strokeStyle = "#254e83";
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(0, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    };
    disk(19, 3 * (1 - mix), "#cf7831");
    disk(19, 0, "#ffc061");
    disk(15, 0, "#fffced");
    for (let i = 0; i < 12; i++) {
      g.rotate(Math.PI / 6);
      g.fillStyle = "#46638e";
      g.fillRect(-0.7, -13, 1.4, i % 3 === 2 ? 3.4 : 1.7);
    }
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-6, -4);
    g.lineTo(0, 0);
    g.lineTo(5, -8);
    g.stroke();
    g.rotate(t * 0.94);
    g.lineWidth = 1.2;
    g.strokeStyle = "#d7652c";
    g.beginPath();
    g.moveTo(0, 3);
    g.lineTo(0, -12);
    g.stroke();
    disk(1.8, 0, "#ffac49");
  }
  g.restore();
}
export function Miniature({ note }: { note: Note }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [above, toggle] = useState(false);
  const pose = useRef({
    x: 0,
    y: 0,
    top: false,
    dragged: false,
    downX: 0,
    downY: 0,
  });
  useLayoutEffect(() => {
    const el = ref.current!,
      blocks = model(note.slug),
      p =
        palettes[
          note.topic === "hot100"
            ? 3
            : note.topic === "c"
              ? 2
              : note.topic === "xv6"
                ? 1
                : 0
        ];
    let mix = 0,
      x = 0,
      y = 0,
      prev = "";
    return animate(
      el,
      (t, reduced, dt) => {
        const v = pose.current;
        mix += (Number(v.top) - mix) * (reduced ? 1 : 1 - Math.exp(-8 * dt));
        x += (v.x - x) * (1 - Math.exp(-12 * dt));
        y += (v.y - y) * (1 - Math.exp(-12 * dt));
        const key = [
          mix.toFixed(3),
          x.toFixed(2),
          y.toFixed(2),
          el.clientWidth,
        ].join();
        if (reduced && prev === key) return;
        prev = key;
        const { g, w, h } = surface(el);
        const shade = g.createLinearGradient(0, 0, w, h);
        shade.addColorStop(0, p[0]);
        shade.addColorStop(1, p[1]);
        g.fillStyle = shade;
        g.fillRect(0, 0, w, h);
        g.scale(w / 200, h / 130);
        g.strokeStyle = p[2] + "20";
        g.lineWidth = 0.55;
        g.beginPath();
        for (let i = 0; i < 200; i += 14) {
          g.moveTo(i, 0);
          g.lineTo(i, 130);
          g.moveTo(0, i);
          g.lineTo(200, i);
        }
        g.stroke();
        t = reduced ? 0 : t + note.slug.length;
        const dx = reduced ? 0 : Math.sin(t * 0.8) * 3,
          dy = reduced ? 0 : Math.cos(t * 1.14) * 2.6;
        g.translate(100 + x * 11 + dx, 66 + y * 9 + dy);
        const a = (0.74 + x * 0.2 + dx * 0.017) * (1 - mix);
        const e =
          (0.52 - y * 0.13 + dy * 0.012) * (1 - mix) + (Math.PI / 2) * mix;
        const scale = (note.slug === "trace_lab题解" ? 1.1 : 1.19) + mix * 0.14;
        g.scale(scale, scale);
        project(g, blocks, a, e, p);
        if (note.slug === "xv6-trap-notes" || note.slug === "xv6-traps-lab")
          trapDetail(g, note.slug, a, e, t, mix);
      },
      30,
    );
  }, [note]);
  const action = above ? "切回侧视图" : "翻转至俯视图";
  return (
    <button
      type="button"
      className="thumb model"
      title={action + " · 移动指针或拖动平移"}
      aria-label={action + " · " + note.title}
      aria-pressed={above}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        const d = pose.current;
        d.dragged = false;
        d.downX = e.clientX;
        d.downY = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = pose.current,
          r = e.currentTarget.getBoundingClientRect();
        if (
          e.currentTarget.hasPointerCapture(e.pointerId) &&
          Math.hypot(e.clientX - d.downX, e.clientY - d.downY) > 5
        )
          d.dragged = true;
        d.x = limit((2 * (e.clientX - r.left)) / r.width - 1, 1);
        d.y = limit((2 * (e.clientY - r.top)) / r.height - 1, 1);
      }}
      onBlur={() => {
        pose.current.x = pose.current.y = 0;
      }}
      onPointerLeave={() => {
        pose.current.x = pose.current.y = 0;
      }}
      onKeyDown={(e) => {
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          const d = pose.current;
          d.x = limit(
            d.x +
              (e.key === "ArrowRight" ? 0.5 : e.key === "ArrowLeft" ? -0.5 : 0),
            1,
          );
          d.y = limit(
            d.y +
              (e.key === "ArrowDown" ? 0.5 : e.key === "ArrowUp" ? -0.5 : 0),
            1,
          );
        }
      }}
      onClick={(e) => {
        const d = pose.current;
        if (e.detail && d.dragged) return;
        d.top = !above;
        toggle(d.top);
      }}
    >
      <canvas ref={ref} aria-hidden="true" />
      <Rotate3D aria-hidden="true" />
    </button>
  );
}
