import { type CollectionEntry, getCollection } from "astro:content";
import { type SeriesMeta, seriesList } from "../data/series";

export type SeriesPost = {
	slug: string;
	title: string;
	published: Date;
	description: string;
};

export type Series = SeriesMeta & {
	posts: SeriesPost[];
	updated: Date;
};

async function getVisiblePosts(): Promise<CollectionEntry<"posts">[]> {
	return getCollection("posts", ({ data }) =>
		import.meta.env.PROD ? data.draft !== true : true,
	);
}

/**
 * 按 frontmatter 的 series 字段归组，只返回登记过元信息、且确实有文章的专题。
 * 组内按发布时间升序（学习顺序），专题之间按 series.ts 里的 order 排序。
 */
export async function getSeriesList(): Promise<Series[]> {
	const posts = await getVisiblePosts();
	const grouped = new Map<string, SeriesPost[]>();

	for (const post of posts) {
		const id = post.data.series?.trim();
		if (!id) {
			continue;
		}
		const bucket = grouped.get(id) ?? [];
		bucket.push({
			slug: post.slug,
			title: post.data.title,
			published: post.data.published,
			description: post.data.description,
		});
		grouped.set(id, bucket);
	}

	for (const [id, bucket] of grouped) {
		if (!seriesList.some((meta) => meta.id === id)) {
			console.warn(
				`[series] 未知的 series id: "${id}"（${bucket.length} 篇），请在 src/data/series.ts 中登记`,
			);
		}
	}

	return seriesList
		.map((meta) => {
			const bucket = (grouped.get(meta.id) ?? []).sort((a, b) => {
				const aIndex = meta.sequence?.indexOf(a.slug) ?? -1;
				const bIndex = meta.sequence?.indexOf(b.slug) ?? -1;
				const aRank = aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex;
				const bRank = bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex;
				if (aRank !== bRank) {
					return aRank - bRank;
				}
				return a.published.getTime() - b.published.getTime();
			});
			const updated = bucket.reduce<Date>(
				(latest, post) => (post.published > latest ? post.published : latest),
				bucket[0]?.published ?? new Date(),
			);
			return { ...meta, posts: bucket, updated };
		})
		.filter((series) => series.posts.length > 0)
		.sort((a, b) => a.order - b.order);
}

export async function getSeriesById(id: string): Promise<Series | undefined> {
	const list = await getSeriesList();
	return list.find((series) => series.id === id);
}
