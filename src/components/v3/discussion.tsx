import { useState, useEffect } from "react";
import { MessageSquare, Heart } from "lucide-react";
import { urlFor, type Note } from "@/lib/notes";
export const repo = "hzh0131/hzh-s-first-blog";
const issues = "https://github.com/" + repo + "/issues";
const api = "https://api.github.com/repos/" + repo + "/issues";
type Issue = {
  title: string;
  number: number;
  comments: number;
  pull_request?: unknown;
  reactions?: { heart: number; "+1": number };
};
export type Stats = { likes: number; comments: number; issue: number };
export type Activity = { stats: Record<string, Stats> };
export function useActivity() {
  const [activity, set] = useState<Activity>({ stats: {} });
  useEffect(() => {
    let last = 0;
    const controller = new AbortController();
    async function load() {
      if (document.hidden || Date.now() - last < 120000) return;
      last = Date.now();
      try {
        const r = await fetch(api + "?state=all&per_page=100&sort=updated", {
          signal: controller.signal,
        });
        if (!r.ok) return;
        const data: Issue[] = await r.json();
        const stats: Record<string, Stats> = Object.create(null);
        for (const row of data) {
          const slug = /^\[blog:([^\]]+)\]/.exec(row.title)?.[1];
          if (
            !slug ||
            row.pull_request ||
            stats[slug] ||
            !Number.isSafeInteger(row.number)
          )
            continue;
          stats[slug] = {
            issue: row.number,
            comments: row.comments,
            likes: (row.reactions?.heart ?? 0) + (row.reactions?.["+1"] ?? 0),
          };
        }
        set({ stats });
      } catch {
        /* Keep the direct GitHub links available offline or when rate-limited. */
      }
    }
    load();
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  return activity;
}
export function Discussion({ n, stat }: { n: Note; stat?: Stats }) {
  const key = "[blog:" + n.slug + "]";
  const query =
    issues + "?q=" + encodeURIComponent('is:issue in:title "' + key + '"');
  const create =
    issues +
    "/new?" +
    new URLSearchParams({
      title: key + " " + n.title,
      body: "https://hzhblog.cn" + urlFor(n) + "\n\n",
    }).toString();
  return (
    <section id="discussion">
      <h2>
        <MessageSquare />
        文章讨论
      </h2>
      <p>在 GitHub Issues 公开交流。登录 GitHub 后可回复或为讨论点赞。</p>
      <div className="cloud">
        {stat ? (
          <a href={issues + "/" + stat.issue} target="_blank" rel="noreferrer">
            <Heart /> {stat.likes} · {stat.comments} 条回复 · 参与讨论
          </a>
        ) : (
          <>
            <a href={query} target="_blank" rel="noreferrer">
              查找已有讨论
            </a>
            <a href={create} target="_blank" rel="noreferrer">
              发起讨论
            </a>
          </>
        )}
      </div>
    </section>
  );
}
