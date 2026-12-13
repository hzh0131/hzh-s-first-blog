import assert from "node:assert/strict";
import { methods, simulate } from "../src/lib/cache.ts";
for (const [m, n] of [
  [32, 32],
  [64, 64],
  [61, 67],
]) {
  const data = methods.map((method, i) => {
    const { events, misses } = simulate(m, n, i);
    let tags = Array(32).fill(-1),
      checks = 0;
    for (const ev of events) {
      const isA = ev.matrix === "A",
        cols = isA ? m : n;
      assert(
        ev.row >= 0 && ev.row < (isA ? n : m) && ev.col >= 0 && ev.col < cols,
      );
      const bytes = (isA ? 0 : 32768) + 4 * (ev.row * cols + ev.col);
      const set = Math.floor(bytes / 32) % 32,
        tag = Math.floor(bytes / 1024);
      assert.equal(ev.set, set);
      assert.equal(ev.tag, tag);
      const hit = tags[set] === tag;
      assert.equal(ev.hit, hit);
      tags[set] = tag;
      if (!hit) checks++;
    }
    assert.equal(misses, checks);
    return misses;
  });
  if (m === 64) assert(data[4] < data[2] && data[0] === data[2]);
  console.log(m, n, data);
}
console.log("15 cache traces verified.");
