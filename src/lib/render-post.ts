import MarkdownIt from "markdown-it";
import Slugger from "github-slugger";
import type { CollectionEntry } from "astro:content";
import { topics, type Note } from "./notes";

// Asset URLs are resolved by Vite so the existing relative links work at any post URL.
const images = import.meta.glob<string>(
  "/src/content/posts/**/*.{png,jpeg,jpg,webp,gif,svg}",
  { eager: true, query: "?url", import: "default" },
);
const extraTags: Record<string, string[]> = {
  sysinfo_lab题解: ["系统调用", "内存管理"],
  trace_lab题解: ["系统调用", "位运算", "进程"],
  prime_lab题解: ["进程", "管道", "并发"],
  "third-post": ["双指针", "数组"],
  "second-post": ["哈希表", "数组"],
};
export function renderPost(entry: CollectionEntry<"posts">): Note {
  const { slug, data, body } = entry;
  const toc: Note["toc"] = [];
  const slugs = new Slugger();
  const parser = new MarkdownIt({ html: false, linkify: true });
  parser.renderer.rules.heading_open = (tokens, i, options, _env, renderer) => {
    const token = tokens[i],
      title = tokens[i + 1].content.replaceAll("`", "");
    const id = slugs.slug(title);
    token.attrSet("id", id);
    if (token.tag === "h2") toc.push({ title, id });
    return renderer.renderToken(tokens, i, options);
  };
  const image = parser.renderer.rules.image!;
  parser.renderer.rules.image = (tokens, i, opts, env, renderer) => {
    const token = tokens[i],
      src = token.attrGet("src")!;
    const base = "https://hzhblog.cn/src/content/posts/" + entry.id;
    const key = decodeURIComponent(new URL(src, base).pathname);
    if (images[key]) token.attrSet("src", images[key]);
    token.attrSet("loading", "lazy");
    return image(tokens, i, opts, env, renderer);
  };
  const html = parser.render(body);
  return {
    slug,
    title: data.title,
    date: data.published.toISOString().slice(0, 10),
    topic: topics.find((t) => t.id === data.series)?.id ?? "life",
    category: data.category ?? "",
    intro: data.description,
    tags: [...new Set([...data.tags, ...(extraTags[slug] ?? [])])],
    text: body,
    html,
    toc,
    lab: slug === "cache-lab-transpose",
  };
}
