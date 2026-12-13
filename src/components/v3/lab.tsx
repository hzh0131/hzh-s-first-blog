"use client";
import { useMemo, useState, useEffect } from "react";
import { methods, simulate } from "@/lib/cache";
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  FlaskConical,
} from "lucide-react";
const dims = [
  [32, 32],
  [64, 64],
  [61, 67],
];
export function Lab() {
  const [dim, D] = useState(1),
    [method, S] = useState(2),
    [step, T] = useState(10),
    [play, P] = useState(false);
  const [M, N] = dims[dim];
  const runs = useMemo(() => methods.map((_, m) => simulate(M, N, m)), [M, N]);
  const { events, misses } = runs[method],
    cur = events[step - 1],
    peak = Math.max(...runs.map((r) => r.misses));
  useEffect(() => {
    if (!play) return;
    if (step === events.length) {
      P(false);
      return;
    }
    const t = setInterval(() => T((s) => Math.min(events.length, s + 1)), 390);
    return () => clearInterval(t);
  }, [play, events, step]);
  const used = Array(32).fill(null);
  for (let i = 0; i < step; i++) used[events[i].set] = events[i];
  const jump = (x: number) => {
    P(false);
    T(x);
  };
  return (
    <section className="lab box" id="lab">
      <h2>
        <FlaskConical />
        矩阵转置实验
      </h2>
      <p className="soft">
        切换矩阵尺寸，点击策略对比未命中次数。下方可以逐次回放访存。
      </p>
      <div className="tabs">
        {dims.map(([m, n], i) => (
          <button
            key={m}
            aria-pressed={dim === i}
            onClick={() => {
              D(i);
              jump(1);
            }}
          >
            {m}×{n}
          </button>
        ))}
      </div>
      <div className="bars">
        {runs.map((run, i) => (
          <button
            aria-pressed={method === i}
            key={i}
            onClick={() => {
              S(i);
              jump(1);
            }}
          >
            <span>{methods[i]}</span>
            <span className="track">
              <span style={{ width: (100 * run.misses) / peak + "%" }} />
            </span>
            <b>{run.misses}</b>
          </button>
        ))}
      </div>
      <p className="readout">
        {methods[method]} · 共 {events.length} 次访问，{misses} 次未命中，命中率{" "}
        {(100 - (100 * misses) / events.length).toFixed(1)}%
      </p>
      <div className="setgrid">
        {used.map((e, i) => (
          <span
            className={(e?.matrix || "") + (cur.set === i ? " current" : "")}
            key={i}
            title={
              e
                ? "组 " + i + " · " + e.matrix + " · Tag " + e.tag
                : "组 " + i + " · 空"
            }
          >
            {i}
          </span>
        ))}
      </div>
      <div className="keyline">
        <span>缓存组</span>
        <i />
        矩阵 A<i />
        矩阵 B<i />
        空闲
      </div>
      <p className="event">
        {cur.write ? "写入" : "读取"} {cur.matrix}[{cur.row}][{cur.col}] · 组{" "}
        {cur.set} · Tag {cur.tag} ·{" "}
        <b>
          {cur.hit
            ? "命中"
            : cur.old === -1
              ? "未命中，填入空行"
              : "未命中，替换 Tag " + cur.old}
        </b>
      </p>
      <div className="transport">
        <button onClick={() => jump(1)} aria-label="重置">
          <RotateCcw />
        </button>
        <button
          aria-label={play ? "暂停" : "播放"}
          onClick={() => {
            if (step === events.length) T(1);
            P(!play);
          }}
        >
          {play ? <Pause /> : <Play />}
        </button>
        <button
          disabled={step === events.length}
          onClick={() => jump(step + 1)}
          aria-label="下一次访问"
        >
          <StepForward />
        </button>
        <input
          type="range"
          aria-label="访问序号"
          min={1}
          max={events.length}
          value={step}
          onChange={(e) => jump(+e.target.value)}
        />
        <span>
          {step} / {events.length}
        </span>
      </div>
      <details>
        <summary>模拟条件与结果说明</summary>
        <p>
          1 KiB 直接映射缓存，32 组，每组 1 行，行长 32 B，写未命中分配。int 为
          4 B，A 起址 0，B 起址 0x8000。每次从空缓存开始，矩阵尺寸为 M 列 × N
          行。图中数字是组号。
        </p>
        <p>
          普通分块逐元素读 A 写 B。象限交换在 B 中暂存右上块，边缘不足 8×8
          时逐元素转置。模型校验转置结果，只计 A、B
          的访问，未计栈或测试框架，数字与 test-trans 的实测值可能不同。
        </p>
      </details>
    </section>
  );
}
