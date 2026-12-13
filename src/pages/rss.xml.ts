import rss from "@astrojs/rss";
import { getSortedPosts } from "@utils/content-utils";
import { url } from "@utils/url-utils";
import type { APIContext } from "astro";
import { renderPost } from "@/lib/render-post";
import sanitizeHtml from "sanitize-html";
import { siteConfig } from "@/config";

function stripInvalidXmlChars(str: string): string {
  return str.replace(
    // biome-ignore lint/suspicious/noControlCharactersInRegex: https://www.w3.org/TR/xml/#charsets
    /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFDD0-\uFDEF\uFFFE\uFFFF]/g,
    "",
  );
}

export async function GET(context: APIContext) {
  const blog = await getSortedPosts();

  return rss({
    title: siteConfig.title,
    description: siteConfig.subtitle || "No description",
    site: context.site ?? "https://hzhblog.cn/",
    items: blog.map((post) => {
      const html = stripInvalidXmlChars(renderPost(post).html);
      return {
        title: post.data.title,
        pubDate: post.data.published,
        description: post.data.description || "",
        link: url(`/posts/${post.slug}/`),
        content: sanitizeHtml(html, {
          transformTags: {
            img: (tagName, attribs) => ({
              tagName,
              attribs: {
                ...attribs,
                src: new URL(attribs.src, context.site).href,
              },
            }),
          },
          allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img"]),
        }),
      };
    }),
    customData: `<language>${siteConfig.lang}</language>`,
  });
}
