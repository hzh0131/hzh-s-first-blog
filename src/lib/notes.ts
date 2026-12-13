export const topics = [
  {
    id: "csapp",
    short: "CSAPP",
    label: "CSAPP 系统基础",
    desc: "从地址位到访存轨迹，理解缓存与局部性。",
    color: "teal",
  },
  {
    id: "xv6",
    short: "xv6",
    label: "xv6 内核实验",
    desc: "从用户态走进内核，跟踪进程、系统调用与页表。",
    color: "blue",
  },
  {
    id: "c",
    short: "C 语言",
    label: "C 语言实践",
    desc: "从表达式计算开始，设计能单独测试的数据结构。",
    color: "orange",
  },
  {
    id: "hot100",
    short: "算法",
    label: "Hot 100 题解",
    desc: "用循环不变量解释算法，拿边界条件检验推导。",
    color: "purple",
  },
  {
    id: "life",
    short: "随笔",
    label: "生活随笔",
    desc: "课堂和实验之外的学习记录。",
    color: "teal",
  },
];
export type Note = {
  slug: string;
  topic: string;
  title: string;
  date: string;
  tags: string[];
  intro: string;
  category: string;
  text: string;
  html: string;
  toc: { title: string; id: string }[];
  lab: boolean;
};
export const tagsOf = (notes: Note[]) => [
  ...new Set(notes.flatMap((n) => n.tags)),
];
export const urlFor = (n: Note) =>
  "/posts/" + n.slug.split("/").map(encodeURIComponent).join("/") + "/";
export const topicFor = (n: Note) => topics.find((t) => t.id === n.topic)!;
export const minutes = (n: Note) => Math.max(1, Math.ceil(n.text.length / 230));
export function search(notes: Note[], q: string) {
  const tokens = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return notes
    .map((n) => {
      const fields = [
        n.title,
        n.tags.join(" ") + " " + topicFor(n).label,
        n.intro,
        n.text,
      ].map((v) => v.toLowerCase());
      const matches = tokens.map((t) => fields.findIndex((v) => v.includes(t)));
      const score = matches.includes(-1)
        ? -1
        : matches.reduce((s, i) => s + [12, 6, 3, 1][i], 0);
      const body = n.text
        .split("\n")
        .find((line) => tokens.some((t) => line.toLowerCase().includes(t)));
      let excerpt = n.intro;
      if (matches.includes(3) && body) {
        const pos = Math.min(
          ...tokens
            .map((t) => body.toLowerCase().indexOf(t))
            .filter((p) => p >= 0),
        );
        excerpt =
          (pos > 24 ? "…" : "") +
          body.slice(Math.max(0, pos - 24), pos + 55).replace(/^!/, "") +
          "…";
      }
      return { n, score, excerpt };
    })
    .filter((row) => row.score >= 0)
    .sort((a, b) => b.score - a.score);
}
