function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function safeDiv(a: number, b: number) {
  return b !== 0 ? a / b : Infinity;
}

function round(v: number, d: number = 0) {
  const m = Math.pow(10, d);
  return Math.round(v * m) / m;
}
