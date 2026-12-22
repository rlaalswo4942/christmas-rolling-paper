"use strict";
/* 장식 자리 고르기: 보이지 않는 3×3 칸으로 나눠 가장 빈 칸부터 채운다.
 * slots = [[x, y]…]. 돌려주는 값은 채우는 차례대로 세운 자리. 앞 차례는 뒤에 무엇이 와도 그대로라, 새 편지가 달려도 먼저 달린 장식은 안 움직인다 */
function evenOrder(slots, n = 3) {
  const cut = i => { const v = slots.map(s => s[i]), a = Math.min(...v), w = Math.max(...v) - a || 1; return s => Math.min(n - 1, Math.floor((s[i] - a) / w * n)); };
  const col = cut(0), row = cut(1), left = slots.map(at => ({ at, c: col(at), r: row(at) })), all = [...left], used = [];
  const fill = f => used.filter(f).length / all.filter(f).length;
  const side = p => Math.sign(Math.round(p.at[0] * 100)); // 왼쪽 -1, 가운데 0, 오른쪽 1
  while (left.length) {
    const lean = used.reduce((n, q) => n + side(q), 0);
    const score = p => [Math.max(1, Math.abs(lean + side(p))), fill(q => q.c === p.c && q.r === p.r), -Math.min(1, ...used.map(q => Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1])))];
    // 좌우 차이가 하나를 넘지 않는 곳 → 칸이 덜 찬 곳 → 이미 달린 장식에서 먼 곳
    const best = left.map(p => ({ p, s: score(p) })).reduce((a, b) => { const i = a.s.findIndex((v, k) => Math.abs(v - b.s[k]) > 1e-9); return i >= 0 && b.s[i] < a.s[i] ? b : a; }).p;
    used.push(best); left.splice(left.indexOf(best), 1);
  }
  return used.map(p => p.at);
}
