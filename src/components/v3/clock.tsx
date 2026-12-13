"use client";
import { useLayoutEffect, useRef } from "react";
import { angles, localTime } from "@/lib/horology";
import { animate, limit, surface } from "./motion";
type C = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
const tau = Math.PI * 2;
const steel = [
  "#13212b",
  "#aac3c8",
  "#f4ffff",
  "#5e7983",
  "#1b3442",
  "#84a6ae",
  "#e9ffff",
  "#5f7781",
  "#0e2934",
  "#a5bec4",
  "#f8ffff",
  "#314953",
  "#13212b",
];
const gold = [
  "#63421e",
  "#ffedb7",
  "#bd853a",
  "#86552e",
  "#ffe2a0",
  "#fff3bb",
  "#b27339",
  "#63421e",
];
function metal(g: C, colors: string[], a = 0) {
  const p = g.createConicGradient(a, 0, 0);
  colors.forEach((c, i) => p.addColorStop(i / (colors.length - 1), c));
  return p;
}
function disc(g: C, r: number, c: Ink, x = 0, y = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  g.fillStyle = c;
  g.fill();
}
function circle(g: C, r: number, c: Ink, w = 1) {
  g.beginPath();
  g.arc(0, 0, r, 0, tau);
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke();
}
function flare(g: C, x: number, y: number, r: number, color: string) {
  const p = g.createRadialGradient(x, y, 0, x, y, r);
  p.addColorStop(0, "#ffffff");
  p.addColorStop(0.09, color + "ea");
  p.addColorStop(0.38, color + "45");
  p.addColorStop(1, color + "00");
  disc(g, r, p, x, y);
}
function glint(g: C, x: number, y: number, r: number, col: string) {
  g.save();
  g.translate(x, y);
  g.globalCompositeOperation = "lighter";
  flare(g, 0, 0, r, col);
  g.scale(4, 0.055);
  flare(g, 0, 0, r, col);
  g.restore();
}
// A cached distant field of refracting facets, dust and etched orbits.
function sky(canvas: HTMLCanvasElement) {
  const { g, w, h } = surface(canvas, 1);
  let seed = 7432;
  const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const x = w * (w < 560 ? 0.775 : 0.74),
    y = h * 0.51;
  g.save();
  g.translate(x, y);
  g.scale(h / 300, h / 300);
  const path = (points: number[][], color: Ink) => {
    g.beginPath();
    points.forEach(([a, b]) => g.lineTo(a, b));
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  for (let i = 0; i < 20; i++) {
    g.save();
    g.rotate(-0.45 + rnd() * 0.9);
    g.translate(rnd() * 600 - 320, 0);
    g.globalAlpha = 0.07 + rnd() * 0.12;
    const grad = g.createLinearGradient(-30, 0, 30, 0);
    grad.addColorStop(0, "#a1f6ff00");
    grad.addColorStop(1, "#d7f7ff");
    path(
      [
        [-65, -280],
        [0, -285],
        [29, 205],
      ],
      grad,
    );
    g.restore();
  }
  for (let i = 0; i < 13; i++) {
    g.save();
    g.rotate(rnd() * tau);
    g.scale(0.56 + rnd() * 0.63, 1);
    const r = 151 + i * 26;
    circle(g, r, "#d2ffff55", 0.65);
    circle(g, r + 3, "#07192255", 1.1);
    if (i % 3 === 0) circle(g, r + 9, "#152c3599", 5);
    g.restore();
  }
  for (let i = 0; i < 600; i++) {
    const a = rnd() * tau,
      r = 112 + Math.pow(rnd(), 1.7) * 510;
    const dx = Math.cos(a) * r,
      dy = Math.sin(a) * r;
    if (Math.abs(dy) > 180) continue;
    g.save();
    g.translate(dx, dy);
    g.rotate(rnd() * tau);
    if (i < 160) {
      const size = (2 + rnd() ** 4 * 22) * (r > 240 ? 1.7 : 1);
      g.scale(size, size);
      if (size > 20) g.filter = "blur(3px)";
      g.globalAlpha = 0.24 + rnd() * 0.69;
      const p = [-1, -0.83],
        q = [0.12, -0.45],
        v = [0.67, 0.9],
        u = [0.35, 0.07];
      path([p, q, v], i % 3 ? "#071d27" : "#436572");
      path([p, u, v], "#132e37");
      path([p, q, u], "#d3ffff");
      path([q, u, [0.88, -0.84], v], "#06232d");
    } else {
      g.globalAlpha = 0.25 + rnd() * 0.71;
      if (i % 23 === 0) flare(g, 0, 0, 3 + rnd() * 9, "#aefff4");
      else disc(g, 0.24 + rnd() * 1.15, i % 4 ? "#e2ffff" : "#0a151d");
    }
    g.restore();
  }
  g.restore();
}
function gear(
  g: C,
  x: number,
  y: number,
  r: number,
  n: number,
  angle: number,
  brass: boolean,
) {
  g.save();
  g.translate(x, y);
  const mat = metal(g, brass ? gold : steel, angle * 0.12 + 0.14);
  g.rotate(angle);
  const path = new Path2D();
  for (let i = 0; i < n; i++) {
    for (const [offset, f] of [
      [0, 0.9],
      [0.18, 1],
      [0.55, 1],
      [0.73, 0.9],
    ]) {
      const a = ((i + offset) / n) * tau;
      path.lineTo(Math.cos(a) * r * f, Math.sin(a) * r * f);
    }
  }
  path.closePath();
  path.moveTo(0.69 * r, 0);
  path.arc(0, 0, 0.69 * r, 0, tau, true);
  g.lineWidth = 0.5;
  g.strokeStyle = "#101a1f";
  g.fillStyle = brass ? "#6d411f" : "#32414b";
  g.save();
  g.translate(-1.8, 1.7);
  g.fill(path);
  g.restore();
  g.fillStyle = mat;
  g.fill(path);
  g.stroke(path);
  for (let i = 0; i < 6; i++) {
    g.fillRect(-1.45, -r * 0.75, 2.9, r * 0.75);
    g.rotate(tau / 6);
  }
  circle(g, r * 0.79, brass ? "#795228" : "#394554", 0.8);
  circle(g, r * 0.68, brass ? "#ffedb3" : "#d4ffff", 0.6);
  disc(g, r * 0.31, mat);
  disc(g, r * 0.21, "#19222c");
  disc(g, r * 0.126, metal(g, steel));
  disc(g, 1.1, "#271c16");
  g.restore();
}
function hand(
  g: C,
  a: number,
  length: number,
  width: number,
  ink: string,
  second = false,
) {
  g.save();
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -length);
  g.lineTo(width * 0.72, -length * 0.86);
  g.lineTo(width, 2);
  g.lineTo(width * 0.4, second ? 24 : 13);
  g.lineTo(-width * 0.4, second ? 24 : 13);
  g.lineTo(-width, 2);
  g.lineTo(-width * 0.72, -length * 0.86);
  g.closePath();
  g.shadowColor = "#000";
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  g.lineWidth = second ? 0.65 : 1.65;
  g.strokeStyle = "#03131b";
  g.stroke();
  g.fillStyle = ink;
  g.fill();
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  if (!second) {
    g.fillStyle = "#2e6672";
    g.fillRect(-width * 0.42, -length * 0.84, width * 0.84, length * 0.57);
    g.fillStyle = "#dafff9";
    g.fillRect(-width * 0.23, -length * 0.85, width * 0.46, length * 0.53);
  } else {
    disc(g, 3.5, ink, 0, 20);
    disc(g, 2, "#20323b", 0, 20);
  }
  g.restore();
}
// Tilted armillary rings are split at the viewing plane for front/back occlusion.
function hoops(g: C, t: number, front: boolean, yaw: number) {
  for (let i = 0; i < 2; i++) {
    g.save();
    const r = i ? 164 : 202;
    g.rotate(
      i
        ? 1.08 + 0.13 * Math.cos(t * 0.29) + yaw * 0.18
        : -0.37 + 0.13 * Math.sin(t * 0.26) + yaw * 0.16,
    );
    const ry = i ? 121 + 6 * Math.sin(t * 0.45) : 108 + 5 * Math.cos(t * 0.56);
    const ink = g.createLinearGradient(-r, 0, r, 10);
    (i ? gold : steel).forEach((c, k, arr) =>
      ink.addColorStop(k / (arr.length - 1), c),
    );
    function rim(y: number, c: Ink, width: number) {
      g.beginPath();
      g.ellipse(0, y, r, ry, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
      g.strokeStyle = c;
      g.lineWidth = width;
      g.stroke();
    }
    rim(2, "#061e2a", i ? 2 : 7);
    rim(0, ink, i ? 2 : 6.4);
    rim(-2.7, i ? "#ffecbd" : "#e1ffff", i ? 0.62 : 1.15);
    if (!i) {
      rim(-4.5, "#92f4ff", 0.75);
      const a = (t * 0.45) % tau;
      if (a < Math.PI === front) {
        const x = Math.cos(a) * r,
          y = Math.sin(a) * ry;
        disc(g, 5, ink, x, y);
        flare(g, x, y, 13, "#67f9ff");
      }
    }
    g.restore();
  }
}
function movement(g: C, yaw: number, tilt: number, t: number, d: Date) {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    u = Math.cos(tilt),
    v = Math.sin(tilt);
  // Orthographic projection of each depth slice after rotation about Y then X.
  const plane = (z: number) => {
    g.save();
    g.transform(a, b * v, 0, u, b * z, -v * a * z);
  };
  const end = () => g.restore();
  hoops(g, t, false, yaw);
  const sweep = t * 0.18;
  const steelInk = metal(g, steel, 0.38 + yaw * 0.6),
    bronze = metal(g, gold, yaw * 0.6);
  // Machined case with recessed flutes and stepped edges.
  for (let z = -26; z <= 7; z++) {
    plane(z);
    const ridge = z < -19 || z >= 1;
    circle(
      g,
      ridge ? 116 : 113,
      z === 0 || z === -20 || z === -16 || z === 3
        ? "#06141f"
        : ridge
          ? steelInk
          : z === -15 || z === -3
            ? bronze
            : "#25414c",
      6,
    );
    if (z === -19) {
      for (let i = 0; i < 120; i++) {
        const q = (i * tau) / 120;
        g.beginPath();
        g.moveTo(116 * Math.cos(q), 116 * Math.sin(q));
        g.lineTo(
          116 * Math.cos(q) + (b / a) * 16,
          116 * Math.sin(q) - (v / a / u) * 16,
        );
        g.strokeStyle = steelInk;
        g.lineWidth = 1.45;
        g.stroke();
      }
    }
    end();
  }
  plane(7);
  disc(g, 118, steelInk);
  circle(g, 118, "#d5f9ff", 0.8);
  circle(g, 115, "#22313c", 1);
  circle(g, 112, "#e6ffff", 0.8);
  disc(g, 110, "#06141c");
  circle(g, 108, bronze, 2);
  circle(g, 87, steelInk, 2.7);
  const well = g.createRadialGradient(-26, -44, 3, 0, 0, 86);
  well.addColorStop(0, "#35606c");
  well.addColorStop(0.65, "#132a35");
  well.addColorStop(1, "#030c16");
  disc(g, 85, well);
  for (let i = 0; i < 60; i++) {
    g.save();
    g.rotate((i * tau) / 60);
    const big = i % 5 === 0;
    g.fillStyle = big ? "#ffeecc" : "#bed6dd";
    g.fillRect(big ? -1.65 : -0.55, -105, big ? 3.3 : 1.1, big ? 8 : 4);
    if (big && i % 15 !== 0) {
      g.fillStyle = "#90dddc";
      g.fillRect(-1.4, -95, 2.8, 5);
    }
    g.restore();
  }
  g.fillStyle = "#f5ffff";
  g.font = "bold 11px Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < 4; i++)
    g.fillText(
      ["12", "3", "6", "9"][i],
      Math.sin((i * Math.PI) / 2) * 93,
      -Math.cos((i * Math.PI) / 2) * 93,
    );
  g.save();
  g.beginPath();
  g.arc(0, 0, 84, 0, tau);
  g.clip();
  for (let i = 0; i < 12; i++) {
    g.rotate(tau / 12);
    g.fillStyle = steelInk;
    g.fillRect(-2, -86, 4, 27);
  }
  gear(g, -36, -28, 34, 34, sweep, true);
  gear(g, 19, -32, 23, 23, (-sweep * 34) / 23, false);
  gear(g, 49, 6, 27, 27, (sweep * 34) / 27, true);
  gear(g, -51, 21, 19, 19, (-sweep * 34) / 19, false);
  gear(g, -13, 49, 30, 30, (sweep * 34) / 30, true);
  gear(g, 28, 48, 13, 13, (-sweep * 34) / 13, false);
  gear(g, -6, -68, 18, 18, (-sweep * 34) / 18, true);
  gear(g, 6, 4, 15, 15, (sweep * 34) / 15, true);
  for (const [x, y] of [
    [-36, -28],
    [19, -32],
    [49, 6],
    [-13, 49],
    [-51, 21],
  ]) {
    const q = Math.atan2(y, x);
    g.save();
    g.translate(x, y);
    g.rotate(q);
    g.fillStyle = steelInk;
    g.fillRect(0, -3.8, 52, 7.6);
    g.fillStyle = "#254050";
    g.fillRect(0, -1.2, 53, 2.4);
    disc(g, 7.5, steelInk);
    disc(g, 4, "#0d1c22");
    disc(g, 2.7, bronze);
    g.fillRect(-2, -0.6, 4, 1.2);
    g.restore();
  }
  g.restore();
  circle(g, 84, "#82baca", 0.9);
  end();
  angles(d).forEach((angle, i) => {
    plane(10 + i * 2.4);
    hand(
      g,
      angle,
      [54, 77, 98][i],
      [5.3, 3.75, 1.32][i],
      ["#fff0bf", "#f4ffff", "#ff593d"][i],
      i === 2,
    );
    end();
  });
  plane(16);
  disc(g, 8, "#03111c");
  disc(g, 6.7, bronze);
  disc(g, 4, steelInk);
  disc(g, 2, "#ea5b38");
  const glass = g.createLinearGradient(-60, -90, 74, 115);
  glass.addColorStop(0, "#e0ffff45");
  glass.addColorStop(0.27, "#dfffff08");
  glass.addColorStop(0.28, "#e0ffff1a");
  glass.addColorStop(0.57, "#9afffc00");
  glass.addColorStop(1, "#009dbe1f");
  disc(g, 108, glass);
  end();
  hoops(g, t, true, yaw);
  plane(8);
  glint(g, -77, -89, 13 + 5 * Math.sin(t * 0.83), "#88f4ff");
  glint(g, 86, 80, 10, "#ffcf89");
  end();
}
export function Clock() {
  const canvas = useRef<HTMLCanvasElement>(null),
    bg = useRef<HTMLCanvasElement>(null),
    time = useRef<HTMLTimeElement>(null);
  const input = useRef({ yaw: -0.39, tilt: 0.16, still: false });
  useLayoutEffect(() => {
    const el = canvas.current!,
      back = bg.current!,
      clock = time.current!;
    let size = "";
    const paintSky = () => {
      const key = [
        back.clientWidth,
        back.clientHeight,
        devicePixelRatio,
      ].join();
      if (size !== key && back.clientHeight) {
        sky(back);
        size = key;
      }
    };
    const resize = new ResizeObserver(paintSky);
    resize.observe(back);
    if (document.documentElement.dataset.morph) paintSky();
    let x = -0.39,
      y = 0.16,
      last = "",
      prev = "";
    const stop = animate(el, (t, reduced, dt) => {
      const now = new Date(),
        label = localTime(now);
      if (label !== last) {
        last = label;
        clock.textContent = label;
        clock.dateTime = label;
      }
      const s = input.current,
        moving = !reduced && !s.still;
      const tx = s.yaw + (moving ? 0.17 * Math.sin(t * 0.57) : 0),
        ty = s.tilt + (moving ? 0.08 * Math.sin(t * 0.71) : 0);
      const blend = reduced ? 1 : 1 - Math.exp(-11 * dt);
      x += (tx - x) * blend;
      y += (ty - y) * blend;
      if (reduced) {
        const key = [label, x, y, el.clientWidth, el.clientHeight].join();
        if (key === prev) return;
        prev = key;
      }
      const { g, w, h } = surface(el);
      const k = Math.min(h / 282, w / 299);
      g.translate(w * 0.5, h * 0.5);
      g.scale(k, k);
      movement(g, x, y, reduced ? 0 : t, now);
    });
    return () => {
      resize.disconnect();
      stop();
    };
  }, []);
  const drag = useRef({ x: 0, y: 0, yaw: 0, tilt: 0, did: false });
  const rotate = (x: number, y: number) => {
    input.current = { yaw: limit(x, 1.13), tilt: limit(y, 0.74), still: true };
  };
  return (
    <>
      <canvas ref={bg} className="sky" aria-hidden="true" />
      <button
        type="button"
        className="chronometer"
        title="拖动旋转，点击切换正视与自动转动"
        aria-label="机械钟，拖动或用方向键旋转，点击切换正视和自动转动"
        onPointerDown={(e) => {
          if (!e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            ...input.current,
            x: e.clientX,
            y: e.clientY,
            did: false,
          };
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const d = drag.current,
            dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 4) d.did = true;
          if (d.did) rotate(d.yaw + dx * 0.012, d.tilt - dy * 0.012);
        }}
        onKeyDown={(e) => {
          const s = input.current;
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            rotate(
              s.yaw +
                (e.key === "ArrowRight"
                  ? 0.15
                  : e.key === "ArrowLeft"
                    ? -0.15
                    : 0),
              s.tilt +
                (e.key === "ArrowUp"
                  ? 0.12
                  : e.key === "ArrowDown"
                    ? -0.12
                    : 0),
            );
          }
        }}
        onClick={(e) => {
          if (e.detail && drag.current.did) return;
          const s = input.current;
          if (s.still && s.yaw === 0 && s.tilt === 0)
            input.current = { yaw: -0.39, tilt: 0.16, still: false };
          else rotate(0, 0);
        }}
      >
        <canvas ref={canvas} />
      </button>
      <time ref={time} className="digital" title="设备本地时间" />
    </>
  );
}
