import { tagsOf, topics, urlFor, type Note } from "@/lib/notes";

export const width = 440,
  height = 384;
export const centers = [
  [108, 96],
  [330, 96],
  [110, 288],
  [330, 290],
];
export const bridges = [
  [0, 1],
  [0, 2],
  [1, 2],
  [1, 3],
  [2, 3],
];
// Bend the five inter-topic paths around the satellites and topic names.
const bends = [
  [0, -16],
  [44, 0],
  [-19, -32],
  [44, 0],
  [0, -14],
];
export function edge(k: number, [x, y]: number[], [u, v]: number[]) {
  const control = bends[k];
  const route = control
    ? `Q${(x + u) / 2 + control[0]} ${(y + v) / 2 + control[1]}`
    : "L";
  return `M${x} ${y}${route} ${u} ${v}`;
}
const tagNames = [
  ["矩阵转置", "LRU", "性能优化"],
  ["RISC-V", "系统调用", "进程", "内存管理", "Trap", "Backtrace", "Alarm"],
  ["表达式解析", "栈", "数据结构"],
  ["双指针", "数组"],
];
// Clockwise positions relative to a topic. Reserve the lower centre for its name.
const orbit = [
  [-61, -39],
  [0, -64],
  [61, -39],
  [75, 8],
  [48, 53],
  [-48, 53],
  [-75, 8],
];
const satellites = [
  [-18, -41],
  [49, -16],
  [-39, 8],
  [18, -41],
  [-49, -16],
  [39, 8],
  [8, 65],
];
// Short names also allow two entry points to a single lab.
const captions: Record<string, string[]> = {
  "cache-lab-transpose": ["矩阵转置"],
  "csapp-cache-lab": ["Cache"],
  "cache-simulator": ["模拟器"],
  "csapp-memory-hierarchy": ["存储层次"],
  "xv6-pgaccess": ["页表"],
  "xv6-trap-notes": ["Trap"],
  sysinfo_lab题解: ["内存"],
  trace_lab题解: ["Trace"],
  "xv6-traps-lab": ["Alarm", "Backtrace"],
  "xv6-cow-lab": ["COW"],
  prime_lab题解: ["管道"],
  "calculator-stack": ["泛型栈"],
  "third-post": ["双指针"],
  "second-post": ["哈希表"],
};
const order = Object.keys(captions);
function priority(slug: string) {
  const index = order.indexOf(slug);
  return index < 0 ? order.length : index;
}
function shortTitle(title: string) {
  let size = 0,
    result = "";
  const subject =
    title.replace(/^(?:xv6|csapp)[\s:：·-]+/i, "").trim() || title;
  // Reserve one full-width character for an ellipsis on crowded orbits.
  for (const ch of subject) {
    size += /[a-z0-9 .-]/.test(ch) && ch !== "m" && ch !== "w" ? 1 : 2;
    if (size > 4)
      return size <= 6 && result + ch === subject ? subject : result + "…";
    result += ch;
  }
  return result;
}
export type Dot = {
  x: number;
  y: number;
  i: number;
  dy: number;
  label: string;
  name: string;
  href: string;
};
export function constellation(notes: Note[]) {
  const tags = tagsOf(notes);
  const dots: Dot[] = centers.map(([x, y], i) => ({
    x,
    y,
    i,
    dy: 1,
    label: topics[i].short,
    name: topics[i].label,
    href: "",
  }));
  const links = bridges.slice();
  centers.forEach(([x, y], i) => {
    function add(
      dx: number,
      dy: number,
      label: string,
      name: string,
      href: string,
    ) {
      links.push([i, dots.length]);
      dots.push({
        x: x + dx,
        y: y + dy,
        i,
        dy: dy < 0 ? -1 : 1,
        label,
        name,
        href,
      });
    }
    const articles = notes
      .filter((n) => n.topic === topics[i].id)
      .sort(
        (a, b) =>
          priority(a.slug) - priority(b.slug) ||
          a.date.localeCompare(b.date) ||
          a.slug.localeCompare(b.slug, "zh"),
      )
      .flatMap((n) =>
        (order.includes(n.slug) ? captions[n.slug] : [shortTitle(n.title)]).map(
          (label) => ({
            n,
            label,
          }),
        ),
      );
    // Spread sparse branches. Extra articles grow away from the centre of the map.
    const slots =
      i === 1
        ? [0, 1, 2, 3, 4, 5, 6]
        : i === 0
          ? [0, 2, 4, 5, 1, 3, 6]
          : [0, 4, 2, 5, 1, 3, 6];
    articles.forEach(({ n, label }, k) => {
      const extra = k - orbit.length;
      const [dx, dy] =
        extra < 0
          ? orbit[slots[k]]
          : [
              ((extra % 3) - 1) * 72,
              (i < 2 ? -1 : 1) * (122 + Math.floor(extra / 3) * 60),
            ];
      add(dx, dy, label, n.title, urlFor(n));
    });
    const positions =
      articles.length === 1 && tagNames[i].length <= 3
        ? [
            [59, -38],
            [62, 44],
            [-63, 34],
          ]
        : articles.length === 2 && tagNames[i].length <= 3
          ? [
              [59, -38],
              [-65, 25],
              [12, -54],
            ]
          : satellites;
    tagNames[i].forEach((tag, k) => {
      if (tags.includes(tag))
        add(
          positions[k][0],
          positions[k][1],
          "",
          "标签 " + tag,
          "/?tag=" + encodeURIComponent(tag) + "#feed",
        );
    });
  });
  return {
    dots,
    links,
    top: Math.min(0, ...dots.map((d) => d.y - 31)),
    bottom: Math.max(height, ...dots.map((d) => d.y + 31)),
  };
}

// Limit perspective to the local orbit. Extra rows follow the same tilt
// without stretching the space between rows as the collection grows.
export function project(dot: Dot, k: number, a: number, b: number, w: number) {
  const { x, y, i } = dot;
  const [cx, cy] = centers[i],
    major = k < centers.length;
  const depth = Math.cos(k * 3.8) * 13;
  const spread = 1 + 0.08 * w;
  const u = (x - cx) * spread;
  const local = Math.min(70, Math.max(-70, y - cy));
  const v = local * spread;
  const z = depth * Math.cos(a) - u * Math.sin(a);
  const scale = 950 / (950 - z * Math.cos(b) - v * Math.sin(b));
  const radius = major ? 1 + 0.33 * w : scale;
  const drift = major ? 1 - w : 1;
  const px = cx + (u * Math.cos(a) + depth * Math.sin(a) * drift) * scale;
  const py = y - local + (v * Math.cos(b) - z * Math.sin(b) * drift) * scale;
  return [px, py, radius];
}
