"use strict";
const $ = s => document.querySelector(s);
const LABEL = { gift: "선물상자", ball: "유리구슬", bulb: "전구", star: "별" };
// 트리 두 가지: 세로 화면은 tall, 가로 화면은 wide. index.html의 <source>와 같은 조건이어야 한다
const TALL = matchMedia("(max-aspect-ratio: 1/1)"), VIEW = () => TALL.matches ? "tall" : "wide";
const HEIGHT = { wide: { gift: 9, ball: 6.7, bulb: 7.2, star: 6.5 }, tall: { gift: 7.6, ball: 6.3, bulb: 6.7, star: 6.1 } }; // 배경 세로 길이의 몇 %
const GLOW = { bulb: ["#ffb02e", "#ff4038", "#3fe07a"], star: ["#ffc23d", "#a9ccff", "#ff6a86"], gift: ["#ffb84d", "#ffb84d", "#ffb84d"], ball: ["#ffb84d", "#ffb84d", "#ffb84d"] };
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tint = l => l.id % 3;
const adminKey = () => new URLSearchParams(location.hash.slice(1)).get("admin"); // 관리자: 주소 끝에 #admin=암호

const TEST = new URLSearchParams(location.search).has("test"), ME = TEST ? "rolling-paper-test" : "rolling-paper-me"; // 시험용: 주소 끝에 ?test
let layout, letters = [], tree = 0, me = JSON.parse(localStorage.getItem(ME) || "null");

/* ---------- 눈·반짝이·불꽃을 그리는 판 ---------- */
function makeFx(canvas, flakes) {
  const g = canvas.getContext("2d"), bits = [], snow = [];
  let W = 0, H = 0, last = 0, on = false;
  const size = () => { const d = Math.min(2, devicePixelRatio); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  new ResizeObserver(size).observe(canvas);
  for (let i = 0; i < flakes; i++) snow.push({ x: Math.random(), y: Math.random(), r: .8 + Math.random() ** 3 * 3, s: .5 + Math.random(), p: Math.random() * 6 });
  function frame(t) {
    const k = Math.min(3, (t - last) / 16.7 || 1); last = t;
    g.clearRect(0, 0, W, H);
    g.fillStyle = "#fff"; g.globalAlpha = .8; g.beginPath();
    for (const f of snow) {
      f.y += f.s * (.6 + f.r * .28) * k / H; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
      const x = f.x * W + Math.sin(t / 1400 + f.p) * 14; g.moveTo(x + f.r, f.y * H); g.arc(x, f.y * H, f.r, 0, 7);
    }
    g.fill(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    for (let i = bits.length; i--;) {
      const b = bits[i]; b.life -= k;
      if (b.life <= 0) { bits.splice(i, 1); b.end?.(b); continue; }
      b.vx *= b.drag ** k; b.vy = b.vy * b.drag ** k + b.g * k; b.x += b.vx * k; b.y += b.vy * k;
      const a = Math.min(1, b.life / b.max * 1.6) * (b.twinkle && b.life < b.max * .5 ? .35 + Math.random() * .65 : 1);
      g.globalAlpha = a; g.strokeStyle = b.color; g.lineWidth = b.size; g.beginPath(); g.moveTo(b.x - b.vx * b.tail, b.y - b.vy * b.tail); g.lineTo(b.x + .01, b.y); g.stroke();
    }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    if (flakes || bits.length) requestAnimationFrame(frame); else on = false;
  }
  const wake = () => { if (!on) { on = true; requestAnimationFrame(t => { last = t; frame(t); }); } };
  const add = b => { if (bits.length < 1400) bits.push({ drag: .97, g: .05, tail: 2, size: 2, vx: 0, vy: 0, ...b, max: b.life }); wake(); };
  const burst = (x, y, colors, n, speed, opt) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (.25 + .75 * Math.sqrt(Math.random())); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opt?.up || 0) * (.6 + Math.random()), color: colors[i % colors.length], life: 40 + Math.random() * 45, size: 1.5 + Math.random() * 2, ...opt }); } };
  if (flakes && !CALM) wake();
  return { add, burst, size, clear: () => { bits.length = 0; }, w: () => W, h: () => H };
}
const fx = makeFx($("#fx"), 90), fxOpen = makeFx($("#open canvas"), 0);

/* ---------- 서버 ---------- */
const API = location.hostname.endsWith(".github.io") ? "https://christmas-rolling-paper-api.vercel.app/api/" : "/api/";
async function api(path, method = "GET", body, headers) {
  if (TEST) return (await import("./demo.js")).default(path, method, body, me?.id);
  let r;
  try { r = await fetch(API + path, { method, headers: { "Content-Type": "application/json", ...(me && { "x-member": me.id }), ...headers }, body: body && JSON.stringify(body) }); }
  catch { throw new Error("인터넷 연결을 확인해 주세요."); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { me = null; localStorage.removeItem(ME); askName(); }
  if (!r.ok) throw Object.assign(new Error(data.error || "잠시 문제가 생겼어요. 다시 눌러 주세요."), data);
  return data;
}
async function load() {
  if (!me) return;
  const sent = Date.now(), who = me.id;
  try {
    const d = await api("letters");
    if (me?.id !== who || sent < changed) return; // 그사이 내가 쓰거나 고쳤으면 옛 목록은 버린다
    skew = d.now - (sent + Date.now()) / 2;
    const first = !loaded; loaded = true; letters = d.letters; render(!first); offline = false;
    if (first && !editing && !$("#name").value) $("#name").value = letters.findLast(l => l.mine)?.name || "";
  } catch (e) { offline = true; status(); }
}
let loaded = false, offline = false, skew = 0, changed = 0;

/* ---------- 트리 ---------- */
const ready = new Map(); // 여는 그림을 미리 받아 둔다: 눌렀을 때 기다리지 않게
const sheetOf = l => { const src = `img/${l.kind}${tint(l)}-open.webp`; if (!ready.has(src)) ready.set(src, Object.assign(new Image(), { src })); return ready.get(src); };
const shown = new Map(); // 편지 id → 트리에 걸린 버튼
const spotsOf = new Map(); // "화면·구역·몇 번째 트리" → 자리들
function spots(z, no) {
  const v = VIEW(), key = v + z + no;
  if (!spotsOf.has(key)) {
    const kinds = z === "ground" ? ["gift"] : ["ball", "bulb", "star"], h = k => HEIGHT[v][k] / 100, w = k => { const [x0, y0, x1, y1] = layout.bbox[k]; return h(k) * (x1 - x0) / (y1 - y0); };
    const GAP = .013; // 장식끼리 적어도 이만큼 띄운다(세로 길이의 비율). 아래 씨앗 25은 첫 트리가 가장 고르게 나와서 골랐다. 바꾸면 모든 장식의 자리가 바뀐다
    spotsOf.set(key, randomSpots(areaOf(layout.slots[v], v, z), [Math.max(...kinds.map(w)) + GAP, Math.max(...kinds.map(h)) + GAP], 25 + no * 97 + (z === "ground" ? 7 : 0)));
  }
  return spotsOf.get(key);
}
function place() {
  const n = {}, out = new Map();
  for (const l of letters) {
    const z = l.kind === "gift" ? "ground" : "tree", q = n[z] ??= { no: 0, i: 0 }; // 선물은 바닥, 나머지는 트리 전체를 같이 쓴다
    if (q.i >= spots(z, q.no).length) { q.no++; q.i = 0; } // 다 차면 다음 트리로
    const [x, y] = spots(z, q.no)[q.i++];
    out.set(l.id, { tree: q.no, x, y });
  }
  return out;
}
function render(animate) {
  const pos = place(), trees = Math.max(1, ...[...pos.values()].map(p => p.tree + 1));
  tree = Math.min(tree, trees - 1);
  for (const [id, el] of shown) { const l = letters.find(q => q.id === id); if (!l || pos.get(id).tree !== tree || el.dataset.kind !== l.kind) { el.remove(); shown.delete(id); } }
  for (const l of letters) {
    const p = pos.get(l.id); if (p.tree !== tree) continue;
    let el = shown.get(l.id);
    if (!el) {
      el = document.createElement("button"); el.className = "item " + l.kind; el.dataset.kind = l.kind;
      const img = new Image(); img.src = `img/${l.kind}${tint(l)}.webp`; img.alt = ""; el.append(img);
      el.style.setProperty("--glow", GLOW[l.kind][tint(l)]); el.style.setProperty("--d", -(l.id * 1.37 % 3.4) + "s");
      el.onclick = () => openLetter(letters.find(q => q.id === l.id), el);
      const [x0, y0, x1, y1] = layout.bbox[l.kind]; el.style.aspectRatio = (x1 - x0) / (y1 - y0);
      sheetOf(l); if (animate) appear(el);
      shown.set(l.id, el); $("#items").append(el);
    }
    el.setAttribute("aria-label", `${l.name}의 편지, ${LABEL[l.kind]}`);
    Object.assign(el.style, { left: 50 + p.x * 3 / 8 * 100 + "%", top: p.y * 100 + "%", height: HEIGHT[VIEW()][l.kind] + "%", zIndex: Math.round(p.y * 1000) });
  }
  $("#prev").hidden = tree === 0; $("#next").hidden = tree >= trees - 1;
  status();
}
function appear(el) { el.classList.remove("new"); void el.offsetWidth; el.classList.add("new"); setTimeout(() => el.classList.remove("new"), 1600); }
function status() {
  $("#status").textContent = TEST ? `시험용(저장 안 됨) · 편지 ${letters.length}통` : offline ? "연결이 끊겼어요. 곧 다시 이어 볼게요." : !loaded ? "" : letters.length ? `편지 ${letters.length}통` : "아직 편지가 없어요. 첫 편지를 달아 주세요.";
  const mine = letters.filter(l => l.mine).length; $("#mine").hidden = !mine; $("#mine").textContent = `내 편지 (${mine})`;
  $("#me").hidden = !me; $("#me").textContent = me ? `${me.name} 님` : "";
}
const turn = d => { tree += d; render(); };
$("#prev").onclick = () => turn(-1); $("#next").onclick = () => turn(1);
TALL.addEventListener("change", () => layout && render());
// 사이드바: 내가 쓴 편지만 모아 본다
$("#mine").onclick = () => {
  $("#mylist ul").replaceChildren(...letters.filter(l => l.mine).map(l => {
    const li = document.createElement("li"), img = new Image(), p = document.createElement("p"), b = document.createElement("b"), bar = document.createElement("div");
    img.src = `img/${l.kind}${tint(l)}.webp`; img.alt = LABEL[l.kind]; p.textContent = l.message; b.textContent = l.name; bar.className = "bar";
    const button = (text, act) => { const q = document.createElement("button"); q.className = "quiet"; q.textContent = text; q.onclick = () => { $("#mylist").close(); act(); }; bar.append(q); };
    button("트리에서 찾기", () => { tree = place().get(l.id).tree; render(); sparkle(l.id); });
    button("고치기", () => startEdit(letters.find(q => q.id === l.id) || l));
    li.append(img, b, p, bar); return li;
  }));
  $("#mylist").showModal(); $("#mylist").scrollTop = 0;
};
$("#mylist").onclick = e => { if (e.target.id === "mylist" || e.target.id === "mylist-close") $("#mylist").close(); }; // 바깥을 눌러도 닫힌다
function sparkle(id) {
  const el = shown.get(id); if (!el) return;
  appear(el); el.focus({ preventScroll: true });
  const l = letters.find(q => q.id === id), drop = l.kind === "gift" ? 600 : 250;
  setTimeout(() => { const r = el.getBoundingClientRect(); if (!CALM) fx.burst(r.x + r.width / 2, r.y + r.height / 2, ["#fff3c9", GLOW[l.kind][tint(l)]], 34, 4); }, drop);
}

/* ---------- 이름으로 들어가기 ---------- */
let newName = null;
function askName() {
  $("#gate-error").textContent = ""; $("#real").value = me?.name || ""; newName = null; $("#enter").textContent = "들어가기";
  for (const d of ["#open", "#mylist"]) if ($(d).open) $(d).close();
  if (!$("#gate").open) $("#gate").showModal();
}
$("#me").onclick = askName;
$("#gate").addEventListener("cancel", e => { if (!me) e.preventDefault(); });
$("#real").oninput = () => { newName = null; $("#enter").textContent = "들어가기"; $("#gate-error").textContent = ""; };
$("#gate form").onsubmit = async e => {
  e.preventDefault(); $("#enter").disabled = true; $("#gate-error").textContent = "";
  try {
    const name = $("#real").value, got = await api("login", "POST", { name, create: newName === name });
    if (got.id !== me?.id) { leaveEdit(); $("#write form").reset(); count(); letters = []; tree = 0; loaded = false; }
    me = got; localStorage.setItem(ME, JSON.stringify(me)); $("#gate").close(); render(); load();
  } catch (err) {
    if (err.isNew) { newName = $("#real").value; $("#enter").textContent = "새로 시작하기"; $("#gate-error").textContent = `'${err.name}'은(는) 처음 온 이름이에요. 맞게 적었으면 '새로 시작하기'를 눌러 주세요.`; }
    else $("#gate-error").textContent = err.message;
  }
  $("#enter").disabled = false;
};

/* ---------- 편지 쓰기·고치기 ---------- */
let editing = null, draft = null;
const form = $("#write form");
$("#kinds").innerHTML = Object.entries(LABEL).map(([k, v], i) => `<label><input type="radio" name="kind" value="${k}" ${i ? "" : "checked"}><img src="img/${k}0.webp" alt="">${v}</label>`).join("");
const count = () => $("#left").textContent = `${form.message.value.length} / 500`;
form.message.oninput = count;
const read = () => ({ kind: form.kind.value, name: form.name.value, message: form.message.value });
const fill = d => { form.kind.value = d.kind; $("#name").value = d.name; form.message.value = d.message; count(); $("#error").textContent = ""; };
function label() { $("#write-title").textContent = editing ? "내 편지 고치기" : "트리에 편지 달기"; $("#send").textContent = editing ? "고친 내용 저장" : "트리에 달기"; $("#cancel").textContent = editing ? "그만 고치기" : "닫기"; }
function startEdit(l) { if (!editing) draft = read(); editing = l.id; fill(l); label(); $("#write").showModal(); }
function leaveEdit() { if (!editing) return; editing = null; fill(draft); label(); }
$("#add").onclick = () => $("#write").showModal();
$("#cancel").onclick = () => { leaveEdit(); $("#write").close(); };
$("#write").addEventListener("cancel", leaveEdit);
form.onsubmit = async e => {
  e.preventDefault(); $("#send").disabled = true; $("#error").textContent = "";
  try {
    const id = editing, l = await api("letters" + (id ? "?id=" + id : ""), id ? "PUT" : "POST", { ...read(), name: $("#name").value });
    changed = Date.now();
    letters = id ? letters.map(q => q.id === id ? l : q) : [...letters, l];
    if (id) leaveEdit(); else { form.message.value = ""; count(); }
    $("#write").close();
    tree = place().get(l.id).tree; render(); sparkle(l.id);
  } catch (err) { $("#error").textContent = err.message; }
  $("#send").disabled = false;
};

/* ---------- 편지 열기: 요소마다 다른 연출 ---------- */
const [rollImg, ribbonImg, foldImg] = ["roll", "ribbon", "fold"].map(n => Object.assign(new Image(), { src: `img/${n}.webp` }));
let run = 0, skip = false, openId = null, openEl = null;
const SPEED = 2.15; // 편지 여는 장면 전체의 빠르기(아래 시간은 1배 기준, 실제로 재면 처음의 절반)
const anims = new Set(), waits = new Set();
const OUT = "cubic-bezier(.2,.8,.25,1)", IO = "cubic-bezier(.5,0,.2,1)";
const move = (el, kf, duration, opt) => { const a = el.animate(kf, { duration: duration / SPEED, easing: IO, fill: "both", ...opt }); anims.add(a); if (skip) a.finish(); return a.finished.catch(() => {}); };
const wait = ms => skip ? Promise.resolve() : new Promise(r => { const w = () => { clearTimeout(t); waits.delete(w); r(); }, t = setTimeout(w, ms / SPEED); waits.add(w); });
const hurry = () => { skip = true; for (const a of anims) a.finish(); for (const w of [...waits]) w(); };
const actor = $("#actor"), letter = $("#letter");
const LAST = 35; // 마지막 장면: 장식은 그대로이고 편지만 빠진 그림
const setFrame = f => actor.style.backgroundPosition = `${f % 6 * 20}% ${Math.floor(f / 6) * 20}%`;
async function play(ms, id, at = {}, end = LAST) { // at = { 장면 번호: 그때 할 일 }
  for (let f = 0; f < end; f++) { if (id !== run) return; setFrame(f); if (!skip) at[f]?.(); await wait(ms / LAST); }
  if (id === run && end === LAST) setFrame(LAST);
}
const put = (cls, r, html = "") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; Object.assign(d.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" }); $("#open").append(d); return d; };
const flash = big => { const d = put("flash", {}); d.removeAttribute("style"); $("#open").insertBefore(d, actor); move(d, [{ transform: "scale(.1)", opacity: 0 }, { opacity: .85, offset: .4 }, { transform: `scale(${big})`, opacity: 0 }], 1300, { easing: "ease-out" }).then(() => d.remove()); };
const center = () => { const r = actor.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; };
// 편지가 나올 때 장식이 비켜서는 자리
const aside = (y, k = .62, ms = 700) => move(actor, [{ transform: "none" }, { transform: `translateY(${y}dvh) scale(${k})` }], ms);

// 편지를 넘겨받는 자리: 블렌더 그림 속 편지와 똑같은 곳·똑같은 크기
function handoff(kind) { const r = actor.getBoundingClientRect(), [u, v, w] = layout.paper[kind]; setFrame(LAST); return { x: r.x + u * r.width, y: r.y + v * r.height, w: w * r.width }; }
const fromTo = (at, r) => `translate(${at.x - r.x - r.w / 2}px,${at.y - r.y - r.h / 2}px) scale(${at.w / r.w})`;

// 말린 편지가 편지 자리로 날아와, 리본이 풀려 떨어지고 아래로 굴러가며 펼쳐진다
async function unroll(id, kind) {
  const at = handoff(kind), L = letter.getBoundingClientRect(), w = L.width * 1.07, h = w * rollImg.height / rollImg.width, q = w * layout.paper.ribbon, cx = L.x + L.width / 2;
  const box = { x: cx - w / 2, y: L.y - h / 2, w, h }, rbox = { x: cx - q / 2, y: L.y - q / 2, w: q, h: q };
  const roll = put("roll", box, '<img src="img/roll.webp" alt="">'), ribbon = put("ribbon", rbox);
  const tie = f => ribbon.style.backgroundPosition = `${f % 5 * 25}% ${Math.floor(f / 5) * 50}%`; tie(0);
  aside(28, .5);
  move(ribbon, [{ transform: fromTo({ ...at, w: at.w * layout.paper.ribbon }, rbox) }, { transform: "none" }], 850);
  await move(roll, [{ transform: fromTo(at, box) }, { transform: "none" }], 850);
  const untie = (async () => {
    for (let f = 0; f < 15; f++) {
      if (id !== run) return; tie(f);
      if (f === 7 && !skip) fxOpen.burst(cx, L.y, ["#ff6b5e", "#ffd36b", "#fff4cf"], 26, 4);
      if (f === 9) move(ribbon, [{ transform: "none", opacity: 1 }, { opacity: 1, offset: .45 }, { transform: "translateY(75%) rotate(14deg)", opacity: 0 }], 800, { easing: "ease-in" }).then(() => ribbon.remove());
      await wait(75);
    }
  })();
  await wait(800);
  if (id !== run) return;
  const go = { easing: "cubic-bezier(.45,.05,.35,1)" };
  move(letter, [{ clipPath: "inset(0 -20% 100% -20%)", opacity: 1 }, { clipPath: "inset(0 -20% 0% -20%)", opacity: 1 }], 1150, go);
  await Promise.all([untie, move(roll, [{ transform: "none" }, { transform: `translateY(${L.height}px) scaleY(.5)` }], 1150, go)]);
  if (id !== run) return;
  move(letter, [{ clipPath: "inset(-100vmax)", opacity: 1 }, { clipPath: "inset(-100vmax)", opacity: 1 }], 1);
  await move(roll, [{ opacity: 1 }, { opacity: 0 }], 260); roll.remove();
}

// 네모로 접은 편지가 날아와, 먼저 옆으로 한 번, 그다음 아래로 한 칸씩 펴진다
async function unfold(id, kind) {
  letter.style.minHeight = letter.offsetWidth / 2 + "px"; // 짧은 편지도 접은 모양이 네모가 되게
  const at = handoff(kind), L = letter.getBoundingClientRect(), W = L.width, H = L.height, rows = Math.max(1, Math.round(H / (W / 2))), ch = H / rows;
  const mid = { x: L.x + W / 4, y: L.y + (H - ch) / 2, w: W / 2, h: ch }, packet = put("fold", mid, '<img src="img/fold.webp" alt="">');
  aside(26, .46);
  await move(packet, [{ transform: fromTo(at, mid) + ` scaleY(${W / 2 / ch})` }, { transform: "rotate(8deg)", offset: .55 }, { transform: "none" }], 1000);
  if (id !== run) return;
  const sheet = put("sheet", { x: L.x, y: L.y, w: W, h: H }); sheet.setAttribute("aria-hidden", "true");
  const cell = (cls, row, col) => { // 편지의 row번째 줄, col번째 칸(없으면 줄 전체)만 보이는 조각
    const e = cls === "page" ? letter.cloneNode(true) : document.createElement("div"); e.className = cls; e.removeAttribute("id"); e.removeAttribute("tabindex"); e.style.minHeight = "0";
    e.style.clipPath = `inset(${row * 100 / rows}% ${col === 0 ? 50 : 0}% ${100 - (row + 1) * 100 / rows}% ${col === 1 ? 50 : 0}%)`; sheet.append(e); return e;
  };
  const downs = []; for (let i = rows - 1; i > 0; i--) { const e = cell("page", i); e.style.transformOrigin = `50% ${i * 100 / rows}%`; e.style.opacity = 0; downs.unshift(e); }
  cell("page", 0, 0); const back = cell("back", 0, 1), front = cell("page", 0, 1); back.style.backfaceVisibility = "visible";
  for (const e of [back, front]) e.style.transform = "rotateY(-180deg)";
  const shift = y => `translate(${W / 4}px,${y}px)`;
  move(sheet, [{ transform: shift((H - ch) / 2) }, { transform: shift((H - ch) / 2) }], 1);
  if (!skip) fxOpen.burst(L.x + W / 2, L.y + H / 2, [getComputedStyle(actor).getPropertyValue("--glow"), "#fff"], 60, 6, { g: .03, twinkle: true });
  await move(packet, [{ opacity: 1 }, { opacity: 0 }], 260); packet.remove();
  move(sheet, [{ transform: shift((H - ch) / 2) }, { transform: "none" }], 750);
  move(back, [{ transform: "rotateY(-180deg)" }, { transform: "rotateY(0deg)" }], 750);
  await move(front, [{ transform: "rotateY(-180deg)", filter: "brightness(.75)" }, { transform: "rotateY(0deg)", filter: "brightness(1)" }], 750);
  for (const e of downs) { if (id !== run) return; await move(e, [{ transform: "rotateX(-90deg)", filter: "brightness(.65)", opacity: 1 }, { transform: "rotateX(0deg)", filter: "brightness(1)", opacity: 1 }], 520, { easing: OUT }); }
  if (id !== run) return;
  await move(letter, [{ opacity: 1 }, { opacity: 1 }], 1); sheet.remove();
}

const SCENES = {
  // 선물: 흔들리다 뚜껑이 열리고, 상자 안에서 네모로 접은 편지가 떠오른다
  async gift(id) {
    const pop = () => { const [x, y, s] = center(); fxOpen.burst(x - s * .05, y - s * .02, ["#ffd36b", "#fff4cf", "#ff6b5e", "#7fd6a0"], 16, 7, { up: 7, g: .16, tail: 1 }); };
    await play(2700, id, { 9: () => flash(1.2), 10: pop, 12: pop, 14: pop, 16: pop });
    if (id === run) await unfold(id, "gift");
  },
  // 구슬: 한 바퀴 돌아 반으로 갈라지고, 이음매에서 접힌 편지가 양옆으로 펴진다
  async ball(id) {
    await play(1800, id, { 22: () => { const [x, y] = center(); fxOpen.burst(x, y, ["#ffd98a", "#fff"], 46, 6, { g: .02, twinkle: true }); flash(1.5); } });
    if (id !== run) return;
    aside(-31);
    await move(letter, [{ transform: "perspective(900px) scaleX(.02) rotateY(40deg)", opacity: 0 }, { transform: "perspective(900px) scaleX(.06) rotateY(40deg)", opacity: 1, offset: .2 }, { transform: "perspective(900px) scaleX(.55) rotateY(-16deg)", offset: .6 }, { transform: "perspective(900px) scaleX(1) rotateY(0deg)", opacity: 1 }], 1000, { easing: "ease-out" });
  },
  // 전구: 깜깜한 데서 깜빡이다 켜지고, 위 뚜껑이 젖혀지며 말린 편지가 올라온다
  async bulb(id) {
    $("#open").classList.add("dark");
    await play(2600, id, { 13: () => flash(2.2), 20: () => { const [x, y, s] = center(); fxOpen.burst(x, y - s * .1, [getComputedStyle(actor).getPropertyValue("--glow"), "#fff"], 40, 5, { up: 4, g: .08, twinkle: true }); } });
    if (id !== run) return;
    await unroll(id, "bulb");
    if (id === run) letter.style.boxShadow = "0 0 90px color-mix(in srgb, var(--glow) 55%, transparent)";
  },
  // 별: 한 바퀴 돌고 금색 테두리를 따라 앞뒤로 갈라지며, 안에서 네모로 접은 편지가 떠오른다
  async star(id) {
    await play(2700, id, { 14: () => { const [x, y] = center(); fxOpen.burst(x, y, [getComputedStyle(actor).getPropertyValue("--glow"), "#fff", "#ffd98a"], 80, 8, { g: .03, twinkle: true }); flash(1.5); } });
    if (id === run) await unfold(id, "star");
  },
};

async function openLetter(l, from) {
  const id = ++run; skip = CALM; openId = l.id; openEl = from;
  const img = sheetOf(l), box = from.getBoundingClientRect();
  letter.firstElementChild.textContent = l.message; letter.lastElementChild.textContent = l.name; letter.scrollTop = 0;
  $("#edit").hidden = !l.mine; $("#remove").hidden = !adminKey();
  $("#open").style.setProperty("--glow", GLOW[l.kind][tint(l)]);
  await Promise.all([img, rollImg, ribbonImg, foldImg].map(q => q.decode().catch(() => {}))); // 그림을 못 받아도 편지는 보여 준다
  if (id !== run || $("#gate").open) return;
  actor.style.backgroundImage = `url(${img.src})`; setFrame(0);
  $("#open").showModal(); fxOpen.size(); letter.focus({ preventScroll: true });
  from.classList.add("away");
  // 눌렀던 자리에서 가운데로 날아온다
  const s = actor.offsetWidth, [x0, y0, x1, y1] = layout.bbox[l.kind], k = box.height / ((y1 - y0) * s), a = actor.getBoundingClientRect();
  const tx = box.x + box.width / 2 - (a.x + s / 2) - ((x0 + x1) / 2 - .5) * s * k, ty = box.y + box.height / 2 - (a.y + s / 2) - ((y0 + y1) / 2 - .5) * s * k;
  await move(actor, [{ transform: `translate(${tx}px,${ty}px) scale(${k})` }, { transform: "none" }], 750, { easing: OUT });
  if (id === run) await SCENES[l.kind](id);
  if (id === run) skip = true;
}
$("#open").addEventListener("close", () => {
  run++; openEl?.classList.remove("away");
  for (const w of [...waits]) w();
  for (const a of anims) a.cancel(); anims.clear(); fxOpen.clear();
  $("#open").classList.remove("dark"); document.querySelectorAll("#open > :is(.flash, .roll, .ribbon, .fold, .sheet)").forEach(e => e.remove()); letter.removeAttribute("style");
});
$("#open").onclick = e => { if (e.target.closest("button, #letter")) return; if (skip) $("#open").close(); else hurry(); }; // 연출 중 누르면 건너뛰고, 끝난 뒤 누르면 닫는다
$("#close").onclick = () => $("#open").close();
$("#edit").onclick = () => { const l = letters.find(q => q.id === openId); $("#open").close(); if ($("#finale").hidden === false) endFinale(); if (l) startEdit(l); };
$("#remove").onclick = async () => {
  if (!confirm("이 편지를 지울까요? 되돌릴 수 없어요.")) return;
  try { await api("letters?id=" + openId, "DELETE", null, { "x-admin-key": adminKey() }); changed = Date.now(); letters = letters.filter(l => l.id !== openId); $("#open").close(); render(); } catch (e) { alert(e.message); }
};

/* ---------- 12월 25일 0시 ---------- */
// 주소 끝에 #preview 를 붙이면 15초 뒤를 0시로 치고 미리 볼 수 있다
const now = () => Date.now() + skew;
let XMAS = location.hash.includes("preview") ? Date.now() + 15000 : Date.parse("2026-12-25T00:00:00+09:00");
let armed = null, shownCount = null, show = 0;
function tick() {
  const left = XMAS - now(), s = Math.ceil(left / 1000);
  // 편지를 쓰는 중이거나 이름을 적는 중이면 다 쓸 때까지 기다린다
  const busy = $("#gate").open || $("#write").open;
  if (armed === null && loaded) armed = left > 0;
  $("#clock").hidden = left <= 0; $("#replay").hidden = (left > 0 && !TEST) || !loaded;
  if (left > 0) {
    const d = Math.floor(s / 86400), p = n => String(n).padStart(2, "0");
    $("#clock b").textContent = (d ? d + "일 " : "") + `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  }
  const big = armed && left > 0 && s <= 10 && !busy ? s : null;
  if (big !== shownCount) { shownCount = big; if (big) for (const d of ["#open", "#mylist"]) if ($(d).open) $(d).close(); $("#count").innerHTML = big ? `<span>${big}</span>` : ""; }
  if (armed && left <= 0 && !busy) { armed = false; finale(); }
}
const FIRE = [["#ffd36b", "#fff3cf"], ["#ff5a5f", "#ffc2b8"], ["#6fe3a1", "#e2ffe9"], ["#7fb6ff", "#e8f1ff"], ["#ff8fc7", "#ffe3f2"], ["#ffae42", "#ffe2a6"]]; // img/fire0~5.webp 와 같은 차례
// 아래에서 (x, y)로 쏘아 올려 터뜨린다
function rocket(x, y, c, n, sp, life) {
  const H = fx.h(), gold = Math.random() > .75;
  fx.add({ x: x + (Math.random() - .5) * 60, y: H, vx: 0, vy: 0, g: 0, drag: 1, life: 1, color: c[0], size: 1, tail: 0, end: b => fx.add({ x: b.x, y: H, vx: (x - b.x) / life, vy: (y - H) / life, g: 0, drag: 1, life, color: "#ffe2a6", size: 2.5, tail: 5, end: b => {
    for (let i = 0; i < n; i++) { // 둥근 공 모양으로 고르게 퍼진다
      const a = i * 2.39996, z = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - z * z) * sp * (.95 + Math.random() * .1);
      fx.add({ x: b.x, y: b.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: gold ? .06 : .035, drag: .966, life: (gold ? 105 : 72) + Math.random() * 26, color: c[i % 3 ? 0 : 1], size: 2.2, tail: gold ? 6 : 3, twinkle: true });
    }
    fx.burst(b.x, b.y, ["#fff"], 14, sp * .4, { life: 16, size: 4 });
  } }) });
}
const anyRocket = () => { const W = fx.w(), H = fx.h(); rocket(W * (.1 + Math.random() * .8), H * (.1 + Math.random() * .45), FIRE[Math.floor(Math.random() * 6)], W < 700 ? 80 : 120, Math.min(W, H) / 85, 46); };
const later = (f, ms, id) => setTimeout(() => { if (id === show) f(); }, ms);

// 불꽃 메모를 무작위로 흩는다: 아무 데나 뿌린 뒤 겹친 것끼리만 서로 밀어낸다. 줄이 생기지 않고, 넓이를 글 양에 맞춰 멀어지지도 않는다
const rnd = (a, b) => a + Math.random() * (b - a);
function scatter(sizes, W, H) {
  const PAD = 3, big = 2 * Math.max(...sizes), need = sizes.reduce((s, r) => s + Math.PI * (r + PAD) ** 2, 0) / .7;
  const s = Math.min(1, Math.sqrt(need / (W * H))), out = [];
  let w = Math.min(W, Math.max(big, W * s)), h = Math.max(big, need / w);
  for (const r of sizes) { // 세 곳만 찍어 보고 그중 빈 곳에: 뭉친 곳과 빈 곳이 섞인다
    let best, far = -Infinity;
    for (let k = 0; k < 3; k++) {
      const x = rnd(r, w - r), y = rnd(r, h - r), d = Math.min(1e9, ...out.map(q => Math.hypot(q.x - x, q.y - y) - q.r - r));
      if (d > far) { far = d; best = { x, y, r }; }
    }
    out.push(best);
  }
  const near = [...out]; // 위아래 차례로 세워 가까운 것끼리만 본다
  for (let k = 1, hit = true; hit && k < 4000; k++) {
    hit = false; near.sort((a, b) => a.y - b.y);
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const a = near[i], b = near[j], dy = b.y - a.y, min = a.r + b.r + 2 * PAD;
      if (dy > big * 1.5) break;
      const dx = b.x - a.x, d = Math.hypot(dx, dy) || 1, o = min - d;
      if (o <= 0) continue;
      if (o > 1) hit = true;
      const m = o / d * .51; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m;
    }
    for (const q of out) { q.x = Math.min(w - q.r, Math.max(q.r, q.x)); q.y = Math.min(h - q.r, Math.max(q.r, q.y)); }
    if (k % 40 === 0) { h *= 1.01; w = Math.min(W, w * 1.01); for (const q of out) q.y *= 1.01; } // 안 풀리면 자리를 조금 넓힌다
  }
  const top = Math.min(...out.map(q => q.y - q.r)), tall = Math.max(...out.map(q => q.y + q.r)) - top;
  for (const q of out) { q.x += (W - w) / 2; q.y += Math.max(0, (H - tall) / 2) - top; }
  return { spots: out, height: Math.max(tall, H) };
}
const wall = $("#wall"), sky = $("#sky");
function spread() { // 화면 크기에 맞춰 불꽃 메모 자리를 정한다
  const W = sky.clientWidth, H = wall.clientHeight - 56, memos = [...sky.children], big = Math.min(122, Math.max(82, W * .222));
  if (!memos.length) return [];
  const fit = Math.sqrt(W * H * .66 / memos.length / Math.PI) - 8, R = fit < big * .78 ? big : Math.min(big, fit); // 조금만 넘칠 때는 살짝 줄여 한 화면에 담는다
  const { spots, height } = scatter(memos.map(b => R * (.72 + .33 * Math.min(1, b.textContent.length / 70) + .5 * Math.random() ** 2)), W, H);
  sky.style.height = height + "px";
  memos.forEach((b, i) => {
    const { x, y, r } = spots[i]; Object.assign(b.style, { left: x - r + "px", top: y - r + "px", width: 2 * r + "px", height: 2 * r + "px", rotate: rnd(-26, 26) + "deg" });
    b.style.setProperty("--k", Math.min(1.3, Math.max(.82, r / big)));
  });
  return spots;
}
// 마우스로 잡고 끌면 하늘이 움직인다(휴대폰은 원래 손가락으로 밀린다)
let drag = null;
wall.addEventListener("pointerdown", e => { drag = e.pointerType === "mouse" && e.button === 0 ? { y: e.clientY, top: wall.scrollTop, moved: false } : null; });
addEventListener("pointermove", e => {
  if (!drag) return;
  if (!drag.moved && Math.abs(e.clientY - drag.y) < 6) return;
  drag.moved = true; follow = false; wall.classList.add("drag"); wall.scrollTop = drag.top + drag.y - e.clientY;
});
for (const t of ["pointerup", "pointercancel", "blur"]) addEventListener(t, () => { wall.classList.remove("drag"); const moved = drag?.moved; drag = null; if (moved) { dragged = true; setTimeout(() => dragged = false); } });
wall.addEventListener("click", e => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true); // 끌다가 놓은 것은 누른 것이 아니다
let dragged = false, follow = true;
async function finale() {
  const id = ++show; FIRE.forEach((_, i) => new Image().src = `img/fire${i}.webp`);
  await load(); if (id !== show) return;
  for (const d of ["#open", "#mylist"]) if ($(d).open) $(d).close();
  document.body.classList.add("sky"); sky.replaceChildren(); $("#finale").hidden = false; wall.scrollTop = 0;
  const volley = t => { if (document.hidden || CALM) return later(() => volley(t), 1000, id); anyRocket(); if (t < 8) later(anyRocket, 180, id); later(() => volley(t + 1), t < 8 ? 420 + Math.random() * 300 : 3500 + Math.random() * 3000, id); };
  volley(0);
  const gap = Math.min(520, Math.max(80, 16000 / letters.length)), behavior = CALM ? "auto" : "smooth";
  letters.forEach(l => {
    const b = document.createElement("button"), t = document.createElement("span"), n = document.createElement("b");
    b.className = "memo"; t.textContent = l.message; n.textContent = l.name; b.append(t, n);
    b.style.setProperty("--fire", `url(img/fire${l.id % 6}.webp)`); b.style.setProperty("--d", -Math.random() * 4 + "s");
    b.onclick = () => { follow = false; openLetter(letters.find(q => q.id === l.id) || l, b); };
    sky.append(b);
  });
  const spots = spread(), order = spots.map((q, i) => [q.y + rnd(0, 320), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]); follow = true; wall.onwheel = wall.ontouchstart = () => follow = false;
  const memos = [...sky.children];
  order.forEach((i, nth) => later(() => { // 위에서부터 뒤죽박죽 터진다
    const b = memos[i], { y } = spots[i], to = Math.max(0, Math.min(wall.scrollHeight - wall.clientHeight, y - wall.clientHeight * .6));
    if (follow) wall.scrollTo({ top: to, behavior });
    if (!CALM && !document.hidden) { const w = wall.getBoundingClientRect(), s = sky.getBoundingClientRect(); rocket(s.x + b.offsetLeft + b.offsetWidth / 2, w.y + b.offsetTop + b.offsetHeight / 2 - (follow ? to : wall.scrollTop), FIRE[letters[i] ? letters[i].id % 6 : 0], 46, b.offsetWidth / 52, 38); }
    later(() => b.classList.add("lit"), CALM ? 0 : 650, id); // 불꽃이 터지는 순간 메모가 켜진다
    if (nth === spots.length - 1) later(() => follow && wall.scrollTo({ top: 0, behavior }), 2600, id);
  }, CALM ? 0 : 4400 + nth * gap, id));
}
addEventListener("resize", () => { if (!$("#finale").hidden) spread(); });
function endFinale() { show++; $("#finale").hidden = true; document.body.classList.remove("sky"); render(); }
$("#back").onclick = endFinale; $("#replay").onclick = TEST ? () => { XMAS = now() + 10900; armed = true; } : finale; // 시험용은 10부터 세는 것도 본다

/* ---------- 시작 ---------- */
(async () => {
  layout = await (await fetch("layout.json?v=2")).json();
  count(); status();
  if (me) load(); else askName();
  tick(); setInterval(tick, 200);
  setInterval(() => document.hidden || load(), 15000);
  document.addEventListener("visibilitychange", () => document.hidden || load());
})();
