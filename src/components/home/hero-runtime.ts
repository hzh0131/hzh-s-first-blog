/* 首页 hero 运行时：Canvas 星场 + 透视网格，文字解码 / 打字机。
 * 由 Layout 在检测到 #home-hero 时动态 import，首页之外不下载这段代码。
 * 约束：单 rAF、DPR≤2、离屏/隐藏标签页停止、prefers-reduced-motion 只画一帧。 */

type HeroFx = { destroy: () => void };

const GLYPHS = "01<>/\\[]{}=+*^?#$%&_";
const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

let activeFx: HeroFx | null = null;

function prefersReduced(): boolean {
	return reduceQuery.matches;
}

function themeHue(): number {
	const raw = getComputedStyle(document.documentElement)
		.getPropertyValue("--hue")
		.trim();
	const value = Number.parseFloat(raw);
	return Number.isFinite(value) ? value : 260;
}

function createCanvasFx(
	canvas: HTMLCanvasElement,
	host: HTMLElement,
): HeroFx | null {
	const ctx = canvas.getContext("2d");
	if (!ctx) {
		return null;
	}

	const reduced = prefersReduced();
	const stars: { x: number; y: number; r: number; z: number; phase: number }[] =
		[];

	let width = 0;
	let height = 0;
	let hue = themeHue();
	let dark = document.documentElement.classList.contains("dark");
	let raf = 0;
	let running = false;
	let alive = true;
	let inView = true;
	let lastFrame = 0;
	let hueStamp = 0;

	const seed = () => {
		stars.length = 0;
		const count = Math.round(
			Math.min(140, Math.max(32, (width * height) / 14000)),
		);
		for (let i = 0; i < count; i++) {
			stars.push({
				x: Math.random() * width,
				y: Math.random() * height * 0.86,
				r: 0.4 + Math.random() * 1.1,
				z: 0.25 + Math.random() * 0.75,
				phase: Math.random() * Math.PI * 2,
			});
		}
	};

	const resize = () => {
		const rect = canvas.getBoundingClientRect();
		width = Math.max(1, rect.width);
		height = Math.max(1, rect.height);
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(width * dpr);
		canvas.height = Math.round(height * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		seed();
	};

	const draw = (time: number) => {
		dark = document.documentElement.classList.contains("dark");
		if (time - hueStamp > 1000) {
			hueStamp = time;
			hue = themeHue();
		}

		ctx.clearRect(0, 0, width, height);

		const horizon = height * 0.66;
		const light = dark ? 74 : 46;
		const strength = dark ? 1 : 0.7;
		const stroke = (alpha: number) =>
			`hsl(${hue} 80% ${light}% / ${Math.max(0.02, Math.min(1, alpha * strength)).toFixed(3)})`;

		// 透视竖线：向消失点收敛
		const columns = 12;
		ctx.lineWidth = 1;
		for (let i = -columns; i <= columns; i++) {
			const bottomX = width / 2 + (i * width) / (columns * 2.2);
			const topX = width / 2 + (i * width) / (columns * 22);
			ctx.strokeStyle = stroke(0.34 * (1 - Math.abs(i) / (columns + 3)));
			ctx.beginPath();
			ctx.moveTo(topX, horizon);
			ctx.lineTo(bottomX, height + 1);
			ctx.stroke();
		}

		// 透视横线：向下流动
		const rows = 11;
		const offset = (time * 0.00007) % 1;
		for (let k = 0; k < rows; k++) {
			const p = (k / rows + offset) % 1;
			const y = horizon + (height - horizon) * p ** 2.6;
			ctx.strokeStyle = stroke(0.06 + p * 0.42);
			ctx.beginPath();
			ctx.moveTo(0, y);
			ctx.lineTo(width, y);
			ctx.stroke();
		}

		// 地平线光带
		const glow = ctx.createLinearGradient(0, horizon - 24, 0, horizon + 24);
		glow.addColorStop(0, `hsl(${hue} 90% 66% / 0)`);
		glow.addColorStop(
			0.5,
			`hsl(${hue} 90% 66% / ${(dark ? 0.32 : 0.2).toFixed(2)})`,
		);
		glow.addColorStop(1, `hsl(${hue} 90% 66% / 0)`);
		ctx.fillStyle = glow;
		ctx.fillRect(0, horizon - 24, width, 48);

		// 星点：缓慢下坠 + 闪烁
		const t = time * 0.001;
		for (const star of stars) {
			const twinkle =
				0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * (0.6 + star.z) + star.phase));
			const y = (star.y + t * 6 * star.z) % (height * 0.9);
			ctx.fillStyle = `hsl(${hue} 55% ${dark ? 92 : 30}% / ${(twinkle * 0.75 * star.z).toFixed(3)})`;
			ctx.beginPath();
			ctx.arc(star.x, y, star.r, 0, Math.PI * 2);
			ctx.fill();
		}
	};

	const shouldRun = () => alive && inView && !document.hidden && !reduced;

	const frame = (time: number) => {
		if (!shouldRun()) {
			running = false;
			return;
		}
		if (time - lastFrame > 15) {
			lastFrame = time;
			draw(time);
		}
		raf = requestAnimationFrame(frame);
	};

	const start = () => {
		if (running || !shouldRun()) {
			return;
		}
		running = true;
		raf = requestAnimationFrame(frame);
	};

	const stop = () => {
		running = false;
		cancelAnimationFrame(raf);
	};

	const onVisibility = () => {
		if (document.hidden) {
			stop();
		} else {
			start();
		}
	};

	resize();

	const resizeObserver = new ResizeObserver(() => {
		resize();
		if (!running) {
			draw(performance.now());
		}
	});
	resizeObserver.observe(host);

	const viewObserver = new IntersectionObserver(
		(entries) => {
			inView = entries.some((entry) => entry.isIntersecting);
			if (inView) {
				start();
			} else {
				stop();
			}
		},
		{ threshold: 0 },
	);
	viewObserver.observe(host);

	document.addEventListener("visibilitychange", onVisibility);

	canvas.classList.add("is-ready");

	if (reduced) {
		draw(0);
	} else {
		start();
	}

	return {
		destroy() {
			alive = false;
			stop();
			resizeObserver.disconnect();
			viewObserver.disconnect();
			document.removeEventListener("visibilitychange", onVisibility);
		},
	};
}

/* 眉标：解码出现（ASCII 乱码逐步收敛） */
function decodeText(el: HTMLElement) {
	const finalText = (el.textContent ?? "").trim();
	if (!finalText) {
		return;
	}

	const duration = 820;
	let startedAt = 0;

	const step = (time: number) => {
		if (!el.isConnected) {
			return;
		}
		if (!startedAt) {
			startedAt = time;
		}
		const progress = Math.min(1, (time - startedAt) / duration);
		const revealed = Math.floor(finalText.length * progress);
		let out = "";
		for (let i = 0; i < finalText.length; i++) {
			const ch = finalText[i];
			if (ch === " ") {
				out += " ";
				continue;
			}
			out +=
				i < revealed ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
		}
		el.textContent = out;
		if (progress < 1) {
			requestAnimationFrame(step);
		} else {
			el.textContent = finalText;
		}
	};

	requestAnimationFrame(step);
}

/* 副标题：打字机逐字出现，带光标 */
function typeText(el: HTMLElement) {
	const finalText = (el.textContent ?? "").trim();
	if (!finalText) {
		return;
	}

	const node = document.createTextNode("");
	const caret = document.createElement("span");
	caret.className = "hero-caret";
	caret.setAttribute("aria-hidden", "true");
	el.replaceChildren(node, caret);

	let index = 0;
	const timer = window.setInterval(() => {
		if (!el.isConnected) {
			window.clearInterval(timer);
			return;
		}
		index = Math.min(finalText.length, index + 2);
		node.data = finalText.slice(0, index);
		if (index >= finalText.length) {
			window.clearInterval(timer);
			caret.remove();
		}
	}, 24);
}

export function initHero(): void {
	const host = document.getElementById("home-hero");

	if (!host) {
		activeFx?.destroy();
		activeFx = null;
		return;
	}

	if (host.dataset.heroReady === "1") {
		return;
	}
	host.dataset.heroReady = "1";

	activeFx?.destroy();
	activeFx = null;

	if (!prefersReduced()) {
		const eyebrow = host.querySelector<HTMLElement>(".hero-eyebrow");
		if (eyebrow) {
			decodeText(eyebrow);
		}
		const sub = host.querySelector<HTMLElement>(".hero-sub");
		if (sub) {
			typeText(sub);
		}
	}

	const canvas = host.querySelector<HTMLCanvasElement>("#hero-canvas");
	if (!canvas) {
		return;
	}

	/* 首帧之后再挂 Canvas，避免和 LCP 抢主线程 */
	const mount = () => {
		if (!canvas.isConnected) {
			return;
		}
		activeFx = createCanvasFx(canvas, host);
	};

	if (typeof window.requestIdleCallback === "function") {
		window.requestIdleCallback(mount, { timeout: 900 });
	} else {
		window.setTimeout(mount, 120);
	}
}
