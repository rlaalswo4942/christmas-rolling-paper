"use strict";
/* 장식 자리: 보이지 않는 칸으로 나누고, 칸마다 1~3개를 칸 안 아무 데나 겹치지 않게 뿌린다.
 * 무작위지만 씨앗(seed)이 같으면 늘 같은 자리라 모두에게 똑같이 보이고, 새 편지가 달려도 먼저 달린 장식은 안 움직인다.
 * area = { rows: [[칸 위쪽 y, 아래쪽 y, 칸 수]…], half: y → 그 높이에서 쓸 수 있는 반쪽 폭, ok: (x, y) → 써도 되는 곳인지, max: 한 칸에 많아야 몇 개 }
 * box = [장식 폭, 높이] (틈 포함). 돌려주는 값은 달리는 차례대로 [x, y] */
function randomSpots(area, box, seed) {
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)], STEP = .006, side = x => Math.abs(x) < .02 ? 0 : Math.sign(x);
  const cells = area.rows.flatMap(([y0, y1, n]) => Array.from({ length: n }, (_, c) => {
    const pts = [];
    for (let y = y0; y < y1; y += STEP) for (let h = area.half(y), x = -h + 2 * h * c / n, end = x + 2 * h / n; x < end; x += STEP) if (area.ok(x, y)) pts.push([x, y]);
    return { pts, n: 0 };
  }));
  const quota = cells.map((_, i) => i % area.max + 1).sort((a, b) => a - b); // 1, 2, 3개가 고루 섞이게 나눠 준다
  for (const c of cells) c.quota = quota.splice(Math.floor(rnd() * quota.length), 1)[0];
  const all = cells.flatMap(c => c.pts), look = all.filter((_, i) => i % Math.ceil(all.length / 60) === 0);
  const hole = a => Math.max(...look.map(([x, y]) => Math.min(...a.map(q => Math.hypot(q[0] - x, q[1] - y))))); // 가장 크게 빈 곳의 반지름
  let best = [], top = -Infinity;
  for (let round = 0; round < 40; round++) { // 여러 번 뿌려 보고, 많이 들어가면서 크게 빈 곳이 없는 것을 쓴다
    const out = []; let lean = 0;
    for (const c of cells) { c.n = 0; c.free = c.pts; }
    for (;;) {
      const open = cells.filter(c => c.n < c.quota && c.free.length); if (!open.length) break;
      const low = Math.min(...open.map(c => c.n / c.quota)), first = open.filter(c => c.n / c.quota === low); // 빈 칸부터
      const even = a => a.map(c => ({ c, free: c.free.filter(([x]) => Math.abs(lean + side(x)) <= 1) })).filter(o => o.free.length); // 좌우 차이는 하나까지
      const { c, free } = pick([even(first), even(open), first.map(c => ({ c, free: c.free }))].find(a => a.length)), at = pick(free);
      out.push(at); c.n++; lean += side(at[0]);
      for (const q of cells) q.free = q.free.filter(([x, y]) => Math.abs(x - at[0]) >= box[0] || Math.abs(y - at[1]) >= box[1]);
    }
    const score = out.length - 40 * (hole(out.slice(0, 7)) + hole(out.slice(0, 12)));
    if (score > top) { top = score; best = out; }
  }
  return best;
}
// layout.json의 자리(slots)에서 트리 테두리를 읽어 쓸 수 있는 곳을 정한다. tree = 트리에 거는 것, ground = 선물
function areaOf(slots, view, z) {
  const wide = view === "wide";
  if (z === "ground") { // 아래 단추 줄이 있는 가운데 앞쪽은 비운다
    const [half, back, front, bar] = wide ? [.44, .872, .94, .225] : [.182, .836, .923, .178];
    return { rows: [[back - .012, front, wide ? 6 : 4]], half: () => half, ok: (x, y) => Math.abs(x) >= bar || y <= back + .004, max: 3 };
  }
  const P = [...slots.light, ...slots.ornament], y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1])), edge = P.filter(([x, y]) => x > 0 && !P.some(q => q[0] > x && Math.abs(q[1] - y) < .04)).sort((a, b) => a[1] - b[1]);
  const half = y => { const i = edge.findIndex(p => p[1] > y); if (i === 0) return edge[0][0]; if (i < 0) return edge.at(-1)[0]; const [a, b] = [edge[i - 1], edge[i]]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); };
  const h = (y1 - y0) / 4;
  return { rows: Array.from({ length: 4 }, (_, i) => [y0 + h * i, y0 + h * (i + 1), Math.max(1, Math.round(half(y0 + h * (i + .5)) * 2 / .13))]), half, ok: () => true, max: 3 };
}
