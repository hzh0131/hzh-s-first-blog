import { angles, localTime } from "../src/lib/horology.ts";
import assert from "node:assert/strict";
for (const [h, m, s, ms] of [
  [0, 0, 0, 0],
  [12, 0, 0, 0],
  [13, 15, 30, 500],
  [23, 59, 59, 999],
  [6, 30, 0, 0],
]) {
  const date = new Date(2026, 11, 13, h, m, s, ms);
  const a = angles(date);
  const sec = ((h % 12) * 60 + m) * 60 + s + ms / 1000;
  [43200, 3600, 60].forEach((period, i) =>
    assert(Math.abs(a[i] - ((sec % period) * 2 * Math.PI) / period) < 1e-9),
  );
  assert.equal(localTime(date), date.toTimeString().slice(0, 8));
}
console.log("Local hand angles & readout verified");
