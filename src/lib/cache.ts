// Synthetic row-major int matrices. Separate 1 KiB-aligned arrays, write allocate.
export const methods = [
  "逐行转置",
  "4×4 分块",
  "8×8 分块",
  "16×16 分块",
  "8×8 象限交换",
];
export function simulate(M: number, N: number, method: number) {
  const sets = Array(32).fill(-1) as number[],
    result = Array(N * M).fill(-1);
  const events: {
    matrix: string;
    row: number;
    col: number;
    set: number;
    tag: number;
    old: number;
    hit: boolean;
    write: boolean;
  }[] = [];
  let misses = 0;
  function access(matrix: string, row: number, col: number, write = false) {
    const offset = matrix === "A" ? row * M + col : 8192 + row * N + col;
    const set = (offset >> 3) & 31,
      tag = offset >> 8,
      old = sets[set],
      hit = old === tag;
    if (!hit) misses++;
    sets[set] = tag;
    events.push({ matrix, row, col, set, tag, old, hit, write });
  }
  function a(i: number, j: number) {
    access("A", i, j);
    return i * M + j;
  }
  function b(i: number, j: number) {
    access("B", i, j);
    return result[i * N + j];
  }
  function put(i: number, j: number, val: number) {
    access("B", i, j, true);
    result[i * N + j] = val;
  }
  const size = [Math.max(M, N), 4, 8, 16, 8][method];
  for (let r = 0; r < N; r += size)
    for (let c = 0; c < M; c += size) {
      if (method !== 4 || r + 8 > N || c + 8 > M) {
        for (let i = r; i < Math.min(r + size, N); i++)
          for (let j = c; j < Math.min(c + size, M); j++) put(j, i, a(i, j));
        continue;
      }
      for (let i = 0; i < 4; i++) {
        const line = Array.from({ length: 8 }, (_, j) => a(r + i, c + j));
        for (let j = 0; j < 4; j++) {
          put(c + j, r + i, line[j]);
          put(c + j, r + i + 4, line[j + 4]);
        }
      }
      for (let j = 0; j < 4; j++) {
        const lower = Array.from({ length: 4 }, (_, i) => a(r + i + 4, c + j));
        const tmp = Array.from({ length: 4 }, (_, i) => b(c + j, r + i + 4));
        for (let i = 0; i < 4; i++) put(c + j, r + i + 4, lower[i]);
        for (let i = 0; i < 4; i++) put(c + j + 4, r + i, tmp[i]);
      }
      for (let i = 4; i < 8; i++) {
        const line = Array.from({ length: 4 }, (_, j) => a(r + i, c + j + 4));
        for (let j = 0; j < 4; j++) put(c + j + 4, r + i, line[j]);
      }
    }
  if (!result.every((v, k) => v === (k % N) * M + Math.floor(k / N)))
    throw new Error("Invalid transpose");
  return { misses, events };
}
