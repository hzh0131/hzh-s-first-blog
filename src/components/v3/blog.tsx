"use client";
import { installEdges } from "./edges";
import "katex/dist/katex.min.css";
import { useEffect, useRef, useState } from "react";
import {
  Archive,
  CalendarDays,
  Clock3,
  BookOpen,
  Layers,
  FlaskConical,
  Search,
  Moon,
  Sun,
  Heart,
  MessageSquare,
  Check,
  X,
  Menu,
  CodeXml,
  Terminal,
  Braces,
  Cpu,
  Hash,
  ArrowDownWideNarrow,
  ChevronDown,
  FileText,
  Network,
} from "lucide-react";
import {
  tagsOf,
  topics,
  topicFor,
  urlFor,
  minutes,
  search,
  type Note,
} from "@/lib/notes";
import { Miniature } from "./miniature";
import { Clock } from "./clock";
import { Graph, type OpenGraph } from "./graph";
import { Dialog } from "./panel";
import { usePages } from "./transitions";
import { Lab } from "./lab";

import { Library, useNotes } from "./library";
import {
  type Stats,
  type Activity,
  Discussion,
  useActivity,
  repo,
} from "./discussion";
const nav = [
  ["", "首页"],
  ["series", "专题"],
  ["archive", "归档"],
  ["lab", "实验室"],
  ["about", "关于"],
];
const icons = [Cpu, Terminal, CodeXml, Braces, BookOpen];
const github = "https://github.com/hzh0131";
const stamp = (date: string) => date.replaceAll("-", ".");
function Github() {
  return (
    <a
      className="icon"
      aria-label="GitHub 主页"
      href={github}
      target="_blank"
      rel="noreferrer"
    >
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.1.79-.25.79-.56v-2.17c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.3-1.7-1.3-1.7-1.05-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.77 2.72 1.26 3.39.96.1-.75.4-1.26.74-1.55-2.57-.29-5.27-1.29-5.27-5.73 0-1.27.45-2.3 1.2-3.12-.12-.29-.52-1.47.12-3.08 0 0 .97-.32 3.19 1.19a11 11 0 0 1 5.8 0c2.21-1.51 3.18-1.19 3.18-1.19.64 1.61.24 2.79.12 3.08.75.82 1.19 1.85 1.19 3.12 0 4.45-2.71 5.43-5.29 5.72.41.36.79 1.07.79 2.15v3.19c0 .31.21.67.8.55A11.6 11.6 0 0 0 12 .7Z" />
      </svg>
    </a>
  );
}
function Brand() {
  return (
    <a className="brand" href="/" aria-label="hzh.blog 首页">
      <img src="/favicon.svg" alt="" width="34" height="34" />
      hzh<span>.</span>blog
    </a>
  );
}
function Hero() {
  const notes = useNotes();
  return (
    <section className="hero">
      <Clock />
      <div className="pitch">
        <div className="prompt">
          <span>hzh</span>@blog<span>:~$</span> <b>cat README.md</b>
        </div>
        <h1>
          hzh 的技术笔记
        </h1>
        <p>把底层知识，写成可复现的工程笔记。</p>
        <div className="facts">
          <a href="/archive/">
            <BookOpen />
            {notes.length} 篇笔记
          </a>
          <i />
          <a href="/series/">
            <Layers />
            {topics.length} 个专题
          </a>
          <i />
          <span>
            <CalendarDays />
            更新于 {notes.length ? stamp(notes[0].date) : "暂无文章"}
          </span>
        </div>
      </div>
    </section>
  );
}
function Find() {
  const [q, Q] = useState(""),
    [sel, I] = useState(0);
  const rows = search(useNotes(), q);
  return (
    <>
      <div className="find">
        <Search />
        <input
          aria-label="全文搜索"
          autoFocus
          placeholder="搜索标题、正文、代码或标签…"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            I(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && rows[sel])
              document.getElementById("match-" + sel)?.click();
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const to = Math.max(
                0,
                Math.min(
                  rows.length - 1,
                  sel + (e.key === "ArrowDown" ? 1 : -1),
                ),
              );
              I(to);
              document
                .getElementById("match-" + to)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      </div>
      <div className="results">
        <p aria-live="polite">
          {q.trim() ? "匹配到 " + rows.length + " 篇笔记" : "全部笔记"}
        </p>
        {rows.map(({ n, excerpt }, i) => (
          <a
            key={n.slug}
            href={urlFor(n)}
            id={"match-" + i}
            className={sel === i ? "selected" : ""}
            onMouseMove={() => I(i)}
          >
            <strong data-head={n.slug}>{n.title}</strong>
            <span>{excerpt}</span>
          </a>
        ))}
        {!rows.length && (
          <div className="empty">
            没有找到相关笔记。试试「页表」或「Cache」。
          </div>
        )}
      </div>
    </>
  );
}
function Meta({ n }: { n: Note }) {
  const t = topicFor(n);
  return (
    <div className="meta">
      <a className={"badge " + t.color} href={"/series/" + t.id + "/"}>
        {t.short}
      </a>
      <span>
        <CalendarDays />
        {stamp(n.date)}
      </span>
      <span>
        <Clock3 />
        {minutes(n)} 分钟
      </span>
    </div>
  );
}
function NoteRow({
  n,
  stat,
  order,
  tag,
}: {
  n: Note;
  stat?: Stats;
  order: number;
  tag: (s: string) => void;
}) {
  return (
    <article className="note" data-order={order} data-note={n.slug}>
      <div className="copy">
        <Meta n={n} />
        <h3>
          <a data-head={n.slug} href={urlFor(n)}>
            {n.title}
          </a>
        </h3>
        <p>{n.intro}</p>
        <div className="row under">
          <div className="labels">
            {n.tags.slice(0, 2).map((k) => (
              <button key={k} onClick={() => tag(k)}>
                <span>#</span>
                {k}
              </button>
            ))}
          </div>
          <div className="react">
            {stat && (
              <span>
                <Heart /> {stat.likes}
              </span>
            )}
            <a href={urlFor(n) + "#discussion"} aria-label={"评论 " + n.title}>
              <MessageSquare />
              {stat?.comments ?? "讨论"}
            </a>
          </div>
        </div>
      </div>
      <Miniature note={n} />
    </article>
  );
}
function Sidebar({
  expand,
  tag,
}: {
  expand: OpenGraph;
  tag: (s: string) => void;
}) {
  const notes = useNotes(),
    allTags = tagsOf(notes);
  return (
    <aside>
      <Graph expand={expand} />
      <section className="box tags">
        <h2>
          <Hash />
          热门标签
        </h2>
        <div className="cloud">
          {[...allTags]
            .sort(
              (a, b) =>
                notes.filter((n) => n.tags.includes(b)).length -
                notes.filter((n) => n.tags.includes(a)).length,
            )
            .slice(0, 12)
            .map((k) => (
              <button key={k} onClick={() => tag(k)}>
                {k}
              </button>
            ))}
        </div>
      </section>
      <a className="box launch" href="/lab/">
        <h2>
          <FlaskConical />
          缓存实验室
        </h2>
        <p>逐步回放矩阵转置，追踪 32 个缓存组的命中与替换。</p>
      </a>
    </aside>
  );
}
function Feed({
  activity,
  expand,
  topic,
  page,
  navigate,
}: { activity: Activity; expand: OpenGraph; topic?: string } & ReturnType<
  typeof usePages
>) {
  const notes = useNotes(),
    allTags = tagsOf(notes);
  const [drop, O] = useState(false);
  const q = new URLSearchParams(page.search);
  const filter = topic || topics.find((t) => t.id === q.get("topic"))?.id || "";
  const tag = allTags.find((t) => t === q.get("tag")) || "";
  const sort = page.sort;
  function change(f: string, g = "") {
    navigate(
      g
        ? "/?tag=" + encodeURIComponent(g) + "#feed"
        : f
          ? "/?topic=" + f + "#feed"
          : "/#feed",
    );
  }
  const tagPick = (g: string) => change("", g);
  const items = notes.filter(
    (n) => (!filter || n.topic === filter) && (!tag || n.tags.includes(tag)),
  );
  if (sort !== "最新发布")
    items.sort((a, b) => {
      const key = sort === "最多点赞" ? "likes" : "comments";
      return (
        (activity.stats[b.slug]?.[key] || 0) -
        (activity.stats[a.slug]?.[key] || 0)
      );
    });
  const t = topics.find((t) => t.id === topic);
  return (
    <div className="layout" id="feed">
      <section className="feed">
        <div className="row feedtitle">
          <h2>
            <span className="slashes">//</span>
            {t ? t.label : tag ? "标签 · " + tag : "最新笔记"}
          </h2>
          <div
            className="sort"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) O(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") O(false);
            }}
          >
            <button onClick={() => O(!drop)} aria-expanded={drop}>
              <ArrowDownWideNarrow />
              {sort}
              <ChevronDown />
            </button>
            {drop && (
              <div className="options">
                {["最新发布", "最多点赞", "最多评论"].map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      O(false);
                      navigate(location.href, k);
                    }}
                  >
                    {k}
                    {k === sort && <Check />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {t ? (
          <p className="soft">{t.desc}</p>
        ) : (
          <div className="tabs">
            {[{ id: "", short: "全部" }, ...topics].map((t) => (
              <button
                key={t.id}
                aria-pressed={!tag && t.id === filter}
                onClick={() => change(t.id)}
              >
                {!tag && t.id === filter && <i className="tab-bg" />}
                {t.short}
              </button>
            ))}
            {tag && (
              <button aria-pressed onClick={() => change("")}>
                <i className="tab-bg" />
                {tag}
                <X />
              </button>
            )}
          </div>
        )}
        {items.map((n) => (
          <NoteRow
            order={notes.indexOf(n)}
            n={n}
            key={n.slug}
            stat={activity.stats[n.slug]}
            tag={tagPick}
          />
        ))}
      </section>
      <Sidebar expand={expand} tag={tagPick} />
    </div>
  );
}
function Markdown({ html }: { html: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const buttons = Array.from(root.current!.querySelectorAll("pre")).map(
      (pre) => {
        const button = document.createElement("button");
        button.textContent = "复制";
        button.onclick = async () => {
          try {
            await navigator.clipboard.writeText(
              pre.querySelector("code")?.textContent ?? "",
            );
            button.textContent = "已复制";
          } catch {
            button.textContent = "请手动复制";
          }
          setTimeout(() => (button.textContent = "复制"), 1800);
        };
        pre.append(button);
        return button;
      },
    );
    return () => buttons.forEach((b) => b.remove());
  }, [html]);
  return (
    <div
      ref={root}
      className="markdown"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
function Article({ n, activity }: { n: Note; activity: Activity }) {
  return (
    <div className="reader layout">
      <article className="prose" data-note={n.slug}>
        <Meta n={n} />
        <h1 data-head={n.slug}>{n.title}</h1>
        <p className="intro">{n.intro}</p>
        <Markdown html={n.html} />
        {n.lab && <Lab />}
        <div className="cloud">
          {n.tags.map((tag) => (
            <a key={tag} href={"/?tag=" + encodeURIComponent(tag) + "#feed"}>
              # {tag}
            </a>
          ))}
        </div>
        <Discussion n={n} stat={activity.stats[n.slug]} />
      </article>
      <aside>
        <div className="box toc">
          <h2>
            <FileText />
            文章目录
          </h2>
          {n.toc.map(({ title, id }) => (
            <a key={id} href={"#" + id}>
              {title}
            </a>
          ))}
          {n.lab && <a href="#lab">矩阵转置实验</a>}
          <a href="#discussion">文章讨论</a>
        </div>
      </aside>
    </div>
  );
}
function Extra({
  path,
  expand,
  search,
}: {
  path: string;
  expand: OpenGraph;
  search: string;
}) {
  const all = useNotes(),
    q = new URLSearchParams(search);
  const tags = q.getAll("tag"),
    cats = q.getAll("category");
  const notes =
    path !== "archive"
      ? all
      : all.filter(
          (n) =>
            (!tags.length || tags.some((t) => n.tags.includes(t))) &&
            (!cats.length || cats.includes(n.category)) &&
            (!q.has("uncategorized") || !n.category),
        );
  if (path === "archive")
    return (
      <div className="single">
        <h1>
          <Archive />
          笔记归档
        </h1>
        {search && (
          <p className="soft">
            {[...tags, ...cats].join(" · ")} · {notes.length} 篇　
            <a className="accent" href="/archive/">
              查看全部
            </a>
          </p>
        )}
        {Array.from(new Set(notes.map((n) => n.date.slice(0, 7)))).map((m) => (
          <section className="archive" key={m}>
            <h2>{m.replace("-", " 年 ")} 月</h2>
            {notes
              .filter((n) => n.date.startsWith(m))
              .map((n) => (
                <a data-note={n.slug} href={urlFor(n)} key={n.slug}>
                  <time>{n.date.slice(5)}</time>
                  <span data-head={n.slug}>{n.title}</span>
                  <span className={"badge " + topicFor(n).color}>
                    {topicFor(n).short}
                  </span>
                </a>
              ))}
          </section>
        ))}
      </div>
    );
  if (path === "series")
    return (
      <div className="single">
        <div className="row">
          <h1>
            <Layers />
            专题
          </h1>
          <button className="textbtn" onClick={() => expand()}>
            <Network />
            知识图谱
          </button>
        </div>
        <div className="series">
          {topics.map((t, i) => {
            const Icon = icons[i];
            return (
              <section className="box" key={t.id}>
                <h2>
                  <a href={"/series/" + t.id + "/"}>
                    <Icon />
                    {t.label}
                  </a>
                </h2>
                <p className="soft">{t.desc}</p>
                {notes
                  .filter((n) => n.topic === t.id)
                  .map((n) => (
                    <a key={n.slug} data-note={n.slug} href={urlFor(n)}>
                      <span data-head={n.slug}>{n.title}</span>
                    </a>
                  ))}
              </section>
            );
          })}
        </div>
      </div>
    );
  if (path === "lab")
    return (
      <div className="single">
        <h1>
          <FlaskConical />
          缓存实验室
        </h1>
        <Lab />
        <p className="soft">相关笔记</p>
        {notes
          .filter((n) => n.lab)
          .map((n) => (
            <p key={n.slug}>
              <a className="accent" data-note={n.slug} href={urlFor(n)}>
                <span data-head={n.slug}>{n.title}</span>
              </a>
            </p>
          ))}
      </div>
    );
  return (
    <div className="single about">
      <h1>
        你好，我是 hzh<span className="accent">_</span>
      </h1>
      <p>
        软件工程专业在读，关注操作系统、计算机体系结构和底层开发。这里记录我写过的代码、没想明白的问题，还有把它们想明白的过程。
      </p>
      <h2>从哪里开始读</h2>
      <p>
        想看系统调用怎样进入内核，可以从 <a href="/series/xv6/">xv6 内核实验</a>{" "}
        开始。想知道同一份转置代码为什么在不同尺寸下表现悬殊，试试{" "}
        <a href="/lab/">缓存实验室</a>。也可以按 <a href="/series/">专题</a>{" "}
        查找 C 语言和算法题解。
      </p>
      <h2>关于本站</h2>
      <p>
        基于 Astro 与 Fuwari 改造，交互组件使用 React，部署在 GitHub
        Pages。实验模拟值与实际测量分开标记。
      </p>
      <div className="cloud">
        <a href={"https://github.com/" + repo}>博客源码</a>
        <a href={github}>GitHub · hzh0131</a>
        <a href="/rss.xml">RSS</a>
      </div>
    </div>
  );
}
export default function Blog({
  path: initial,
  notes,
}: {
  path: string;
  notes: Note[];
}) {
  const [mac, Apple] = useState(false);
  const [modal, M] = useState(""),
    [menu, U] = useState(false),
    [dark, D] = useState(false);
  const { page, navigate } = usePages(notes, initial, () => {
    M("");
    U(false);
  });
  const path = page.path;
  useEffect(installEdges, [path, page.search, modal]);
  const activity = useActivity();
  const n = notes.find((v) => path === "posts/" + v.slug);
  useEffect(() => {
    Apple(/Mac|iPhone|iPad/.test(navigator.userAgent));
    let d = false;
    try {
      d = localStorage.getItem("hzh-theme") === "dark";
    } catch {}
    D(d);
    document.documentElement.classList.toggle("dark", d);
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        M("find");
        U(false);
      }
      if (e.key === "Escape") U(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const [graph, G] = useState(-1);
  const expand: OpenGraph = (initial = -1) => {
    G(initial);
    M("graph");
  };
  return (
    <Library.Provider value={notes}>
      <div className="scroll-veil" aria-hidden="true" />
      <header>
        <div className="wrap top">
          <Brand />
          <nav className={menu ? "open" : ""}>
            {nav.map(([k, v]) => (
              <a
                className={path.split("/")[0] === k ? "active" : ""}
                key={k}
                href={k ? "/" + k + "/" : "/"}
              >
                {v}
                {path.split("/")[0] === k && <i className="nav-cursor" />}
              </a>
            ))}
          </nav>
          <div className="actions">
            <button
              className="search"
              aria-label="搜索笔记"
              onClick={() => {
                M("find");
                U(false);
              }}
            >
              <Search />
              <span>搜索笔记...</span>
              <kbd>{mac ? "⌘ K" : "Ctrl K"}</kbd>
            </button>
            <button
              className="icon"
              aria-label={dark ? "切换亮色" : "切换暗色"}
              onClick={() => {
                D(!dark);
                document.documentElement.classList.toggle("dark", !dark);
                try {
                  localStorage.setItem("hzh-theme", dark ? "light" : "dark");
                } catch {}
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <Github />
            <button
              className="icon hamburger"
              aria-label="切换导航"
              aria-expanded={menu}
              onClick={() => U(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {!path && <Hero />}
        {!path || path.startsWith("series/") ? (
          <Feed
            page={page}
            navigate={navigate}
            activity={activity}
            expand={expand}
            topic={path.split("/")[1]}
          />
        ) : n ? (
          <Article key={n.slug} n={n} activity={activity} />
        ) : (
          <Extra search={page.search} path={path} expand={expand} />
        )}
      </main>
      <footer className="wrap row">
        <span>© 2026 hzh.blog</span>
        <div>
          <a href="/rss.xml">RSS</a>
          <a href="/archive/">归档</a>
          <a href="/about/">关于</a>
          <a href={github} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </footer>
      {modal && (
        <Dialog
          label={modal === "find" ? "搜索笔记" : "知识图谱"}
          close={() => M("")}
        >
          {modal === "find" ? <Find /> : <Graph large initial={graph} />}
        </Dialog>
      )}
    </Library.Provider>
  );
}
