export function angles(d: Date) {
  const s = d.getSeconds() + d.getMilliseconds() / 1000;
  const m = d.getMinutes() + s / 60;
  return [
    (((d.getHours() % 12) + m / 60) * Math.PI) / 6,
    (m * Math.PI) / 30,
    (s * Math.PI) / 30,
  ];
}
export function localTime(d: Date) {
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
