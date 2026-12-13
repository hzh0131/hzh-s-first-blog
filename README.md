# hzh.blog · 工程笔记

[个人博客](https://hzhblog.cn/) · [归档](https://hzhblog.cn/archive/) · [缓存实验室](https://hzhblog.cn/lab/)

基于 Astro 与 [Fuwari](https://github.com/saicaca/fuwari) 的原仓库改造。Astro 输出可直接阅读的静态 HTML，React 负责搜索、知识图谱、机械钟、三维插图和矩阵转置实验。

## 本地开发

使用 Node.js 22 和 pnpm 9.14.4，与 GitHub Actions 保持一致。

~~~bash
pnpm install --frozen-lockfile
pnpm dev
~~~

文章放在 `src/content/posts/`。使用已有文章的 frontmatter，保留文件名以保持链接稳定。可选的 `series` 包括 `csapp`、`xv6`、`c`、`hot100` 和 `life`。生产构建排除草稿及未来日期的文章。公开仓库中的草稿源码仍然可见。

## 验证与发布

~~~bash
pnpm check
node --experimental-strip-types tests/cache.mjs
node --experimental-strip-types tests/clock.mjs
pnpm build
pnpm preview
~~~

合入 `main` 会触发 [GitHub Pages 发布](https://github.com/hzh0131/hzh-s-first-blog/actions/workflows/deploy.yml)，使用已有的 hzhblog.cn 域名配置。需要回滚时，在最新的 main 上用 git revert 撤销对应提交，再推送到 main。保留之后添加的文章和其他独立修改。

## 文章讨论

讨论及表态使用公开 GitHub Issues。文章末尾可以查询已有讨论或带标题发起讨论。标题开头保留 `[blog:文章slug]`，例如 `[blog:hello]`。前端从最近更新的 100 个议题及合并请求中查找每篇文章的最新匹配议题，显示回复数及 ❤️ 和 👍 的总数。接口限流或议题不在返回范围时仍可直达 GitHub 查询。无须在前端保存访问令牌。
