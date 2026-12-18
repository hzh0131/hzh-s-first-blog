export type SeriesMeta = {
	id: string;
	title: string;
	subtitle: string;
	description: string;
	order: number;
	/* 可选：显式指定阅读顺序（按 slug）；未列出的文章排在后面，按发布时间排序 */
	sequence?: string[];
};

/**
 * 专题元信息。
 * 成员由文章 frontmatter 的 `series` 字段决定，这里只登记 id、标题、简介与展示顺序，
 * 发新文章时不用回来改本文件；id 写错会在构建时打印告警。
 */
export const seriesList: SeriesMeta[] = [
	{
		id: "xv6",
		title: "xv6 内核实验",
		subtitle: "MIT 6.S081 · 系统调用 / 进程 / 内存",
		description:
			"从 trace 到 primes，逐步拆解 xv6 的系统调用链路、进程结构与并发原语，每个实验都留了可复现的修改清单。",
		order: 1,
		sequence: [
			"trace_lab题解",
			"sysinfo_lab题解",
			"prime_lab题解",
			"xv6-pgaccess",
			"xv6-trap-notes",
			"xv6-traps-lab",
		],
	},
	{
		id: "hot100",
		title: "Hot 100 题解",
		subtitle: "LeetCode · 算法与复杂度",
		description:
			"按题型整理的力扣 Hot 100 题解，重点写清思路推导、复杂度分析，以及容易踩到的边界条件。",
		order: 2,
		sequence: ["second-post", "third-post"],
	},
];
