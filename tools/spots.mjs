/* 장식 자리 미리 뽑기: node tools/spots.mjs → public/layout.json 의 spots
 * 트리를 보이지 않는 칸으로 나누고, 칸마다 1~3개를 칸 안 아무 데나 겹치지 않게 뿌린다. 수없이 뿌려 보고 고르게 퍼진 것만 남긴다.
 * 적힌 차례대로 달린다: 이미 달린 것에서 먼 자리부터, 왼쪽과 오른쪽을 맞춰 가며. 그래서 새 편지가 달려도 먼저 달린 장식은 안 움직인다 */
import { readFileSync, writeFileSync } from "node:fs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
const FILE = new URL("../public/layout.json", import.meta.url), TREES = 4, STEP = .007, GAP = .008; // GAP: 장식끼리 적어도 이만큼(세로 길이의 비율)
export const COUNT = { wide: { tree: 27, ground: 8 }, tall: { tree: 29, ground: 6 } }; // 트리 하나에 거는 수, 바닥에 놓는 선물 수: 합쳐서 35
const layout = JSON.parse(readFileSync(FILE, "utf8")), KINDS = { tree: ["ball", "bulb", "star"], ground: ["gift"] };
export const sizeOf = (v, k) => { const [x0, y0, x1, y1] = layout.bbox[k], h = layout.size[v][k] / 100; return [h * (x1 - x0) / (y1 - y0), h]; };
export const boxOf = (v, z) => [0, 1].map(i => Math.max(...KINDS[z].map(k => sizeOf(v, k)[i])) + GAP);
// 쓸 수 있는 곳. edge = [높이, 반쪽 폭] 트리 테두리, rows = 칸 수(위에서부터)
const AREA = {
  wide: { edge: [[.17, .052], [.3, .118], [.4, .166], [.5, .2], [.6, .242], [.735, .3]], rows: [2, 3, 4, 4], ground: { half: .445, y: [.872, .945], bar: .225, barY: .884, rows: [6] } },
  tall: { edge: [[.185, .042], [.32, .108], [.41, .132], [.5, .156], [.6, .186], [.72, .205]], rows: [2, 3, 3, 4], ground: { half: .19, y: [.822, .928], bar: .176, barY: .848, rows: [4] } },
};
const rndOf = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const side = x => Math.abs(x) < .02 ? 0 : Math.sign(x);
function cellsOf(v, z, blocked) {
  const A = AREA[v], G = A.ground, tree = z === "tree", E = A.edge, rows = tree ? A.rows : G.rows, y0 = tree ? E[0][0] : G.y[0], y1 = tree ? E.at(-1)[0] : G.y[1];
  const half = y => { if (!tree) return G.half; const i = Math.max(1, E.findIndex(e => e[0] >= y)), [a, b] = [E[i - 1], E[i]]; return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]); };
  const ok = (x, y) => !blocked(x, y) && (tree || y <= G.barY || Math.abs(x) >= G.bar), cells = [];
  // 아래로 갈수록 넓으니 칸 넓이가 비슷하게 줄 높이를 고르게 나눈다
  rows.forEach((n, r) => { const a = y0 + (y1 - y0) * r / rows.length, b = y0 + (y1 - y0) * (r + 1) / rows.length; for (let c = 0; c < n; c++) cells.push({ pts: [], a, b, c, n }); });
  for (const q of cells) for (let y = q.a; y < q.b; y += STEP) { const h = half(y), x0 = -h + 2 * h * q.c / q.n; for (let x = x0; x < x0 + 2 * h / q.n; x += STEP) if (ok(x, y)) q.pts.push([x, y]); }
  return cells;
}
function search(v, z, seed, ms, blocked = () => false) {
  const rnd = rndOf(seed), pick = a => a[Math.floor(rnd() * a.length)], T = COUNT[v][z], [w, h] = boxOf(v, z), cells = cellsOf(v, z, blocked), all = cells.flatMap(c => c.pts);
  const look = all.filter((_, i) => i % Math.ceil(all.length / 90) === 0), hit = (p, q) => Math.abs(p[0] - q[0]) < w && Math.abs(p[1] - q[1]) < h;
  const hole = a => Math.max(...look.map(([x, y]) => Math.min(...a.map(q => Math.hypot(q[0] - x, q[1] - y))))); // 가장 크게 빈 곳의 반지름
  let best = { out: [], score: -Infinity }; const full = [];
  for (const end = Date.now() + ms; Date.now() < end;) {
    for (const c of cells) { c.quota = 1; c.k = 0; c.free = c.pts; }
    for (let i = cells.length; i < T;) { const c = pick(cells); if (c.quota < 3) { c.quota++; i++; } }
    const out = []; let lean = 0;
    while (out.length < T) {
      const open = cells.filter(c => c.k < c.quota && c.free.length); if (!open.length) break;
      const low = Math.min(...open.map(c => c.k / c.quota)), first = open.filter(c => c.k / c.quota === low);
      const even = a => a.map(c => ({ c, free: c.free.filter(([x]) => Math.abs(lean + side(x)) <= 1) })).filter(o => o.free.length);
      const { c, free } = pick([even(first), even(open), first.map(c => ({ c, free: c.free }))].find(a => a.length));
      // 처음에는 아무 데나, 자리가 줄면 남는 틈이 적게 버려지는 곳으로
      let at = pick(free), lost = Infinity; const tries = out.length < T * .3 ? 1 : 10;
      if (tries > 1) for (let i = 0; i < tries; i++) { const p = pick(free); let n = 0; for (const q of cells) if (q.k < q.quota) for (const f of q.free) if (hit(f, p)) n++; if (n < lost) { lost = n; at = p; } }
      out.push(at); c.k++; lean += side(at[0]); for (const q of cells) q.free = q.free.filter(p => !hit(p, at));
    }
    const score = out.length * 10 - 4 * hole(out.slice(0, Math.ceil(T * .3))) - 8 * hole(out.slice(0, Math.ceil(T * .5))) - 2 * hole(out);
    if (out.length === T) full.push({ out, score });
    if (score > best.score) best = { out, score };
  }
  return { ...best, full: full.sort((a, b) => b.score - a.score) };
}
// 달리는 차례: 편지가 적을 때도 고르게, 좌우 차이는 하나까지 지키면서 이미 달린 것에서 가장 먼 자리부터
export function order(P) {
  const left = [...P], mid = [0, P.reduce((n, p) => n + p[1], 0) / P.length], far = (p, a) => Math.min(...a.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])));
  const out = left.splice(left.indexOf(left.reduce((a, b) => far(b, [mid]) < far(a, [mid]) ? b : a)), 1);
  while (left.length) {
    const lean = out.reduce((n, p) => n + side(p[0]), 0), even = left.filter(p => Math.abs(lean + side(p[0])) <= 1), from = even.length ? even : left;
    out.push(left.splice(left.indexOf(from.reduce((a, b) => far(b, out) > far(a, out) ? b : a)), 1)[0]);
  }
  return out;
}
const run = data => new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: data }).on("message", ok).on("error", no));
if (!isMainThread && workerData?.spots) {
  const { v, no, ms } = workerData, [gw, gh] = sizeOf(v, "gift"), hang = Math.max(...KINDS.tree.map(k => sizeOf(v, k)[1])), tw = Math.max(...KINDS.tree.map(k => sizeOf(v, k)[0]));
  const found = search(v, "tree", 1000 * no + (v === "wide" ? 1 : 2), ms * .8), tries = found.full.length ? found.full.slice(0, 20) : [found];
  let tree, ground; // 고른 배치부터 차례로, 선물까지 다 들어가는 것을 쓴다
  for (tree of tries) if ((ground = search(v, "ground", 1000 * no + 7, ms * .2 / tries.length, (x, y) => tree.out.some(q => Math.abs(q[0] - x) < (gw + tw) / 2 + GAP && y - .88 * gh < q[1] + .92 * hang + GAP))).out.length === COUNT[v].ground) break; // 트리에 낮게 달린 장식과도 안 겹치게
  parentPort.postMessage({ v, no, full: found.full.length, tree: { out: tree.out, score: tree.score }, ground: { out: ground.out } });
} else if (isMainThread && process.argv[1]?.endsWith("spots.mjs")) {
  const ms = Number(process.argv[2] || 25) * 1000, res = await Promise.all(["wide", "tall"].flatMap(v => Array.from({ length: TREES }, (_, no) => run({ spots: true, v, no, ms }))));
  for (const r of res) console.log(r.v, r.no, "트리", r.tree.out.length, `(다 들어간 횟수 ${r.full})`, "선물", r.ground.out.length, r.tree.score.toFixed(2));
  if (res.some(r => r.tree.out.length < COUNT[r.v].tree || r.ground.out.length < COUNT[r.v].ground)) { console.error("자리가 모자란다: 저장하지 않음"); process.exit(1); }
  const round = a => a.map(p => p.map(n => +n.toFixed(4)));
  layout.spots = Object.fromEntries(["wide", "tall"].map(v => [v, res.filter(r => r.v === v).map(r => ({ tree: round(order(r.tree.out)), ground: round(order(r.ground.out)) }))]));
  writeFileSync(FILE, JSON.stringify(layout));
}
