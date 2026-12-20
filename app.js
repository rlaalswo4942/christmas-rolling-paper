"use strict";
const $ = s => document.querySelector(s);
const ZONE = { gift: "gift", ball: "ornament", bell: "ornament", bulb: "light", star: "light" };
const LABEL = { gift: "선물상자", ball: "유리구슬", bell: "종", bulb: "전구", star: "별" };
const HEIGHT = { gift: 8.8, ball: 6, bell: 6, bulb: 6.4, star: 5.8 }; // 배경 세로 길이의 몇 %
const GLOW = { bulb: ["#ffb02e", "#ff4038", "#3fe07a"], star: ["#ffc23d", "#a9ccff", "#ff6a86"], gift: ["#ffb84d", "#ffb84d", "#ffb84d"], ball: ["#ffb84d", "#ffb84d", "#ffb84d"], bell: ["#ffd98a", "#e8ecff", "#ffc7b0"] };
const PAPER = ["#fff1b8", "#ffd9d2", "#d8efd0", "#d3e6fb", "#fff8ea"];
const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isPC = () => document.documentElement.dataset.view === "pc";
const tint = l => l.id % 3;
const adminKey = () => new URLSearchParams(location.hash.slice(1)).get("admin"); // 관리자: 주소 끝에 #admin=암호

let layout, letters = [], tree = 0, me = JSON.parse(localStorage.getItem("me") || "null");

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
  const burst = (x, y, colors, n, speed, opt) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (.25 + .75 * Math.sqrt(Math.random())); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: colors[i % colors.length], life: 40 + Math.random() * 45, size: 1.5 + Math.random() * 2, ...opt }); } };
  if (flakes && !CALM) wake();
  return { add, burst, size, clear: () => { bits.length = 0; }, w: () => W, h: () => H };
}
const fx = makeFx($("#fx"), 90), fxOpen = makeFx($("#open canvas"), 0);

/* ---------- 서버 ---------- */
async function api(path, method = "GET", body, headers) {
  let r;
  try { r = await fetch("/api/" + path, { method, headers: { "Content-Type": "application/json", ...(me && { "x-member": me.id }), ...headers }, body: body && JSON.stringify(body) }); }
  catch { throw new Error("인터넷 연결을 확인해 주세요."); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { me = null; localStorage.removeItem("me"); askName(); }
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
const shown = new Map(); // 편지 id → 트리에 걸린 버튼
function place() {
  const n = {}, out = new Map();
  for (const l of letters) {
    const z = ZONE[l.kind], i = n[z] = (n[z] ?? -1) + 1, S = layout.slots[z], c = S.length;
    // 한쪽부터 차지 않게 건너뛰며 채운다(간격은 자리 수와 서로소)
    const step = c === 9 ? 4 : 8, [x, y] = S[(i % c * step + (c >> 1)) % c];
    out.set(l.id, { tree: Math.floor(i / c), x, y });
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
      if (animate) appear(el);
      shown.set(l.id, el); $("#items").append(el);
    }
    el.setAttribute("aria-label", `${l.name}의 편지, ${LABEL[l.kind]}`);
    Object.assign(el.style, { left: 50 + p.x * 15 / 32 * 100 + "%", top: p.y * 100 + "%", height: HEIGHT[l.kind] + "%", zIndex: Math.round(p.y * 1000) });
  }
  $("#prev").hidden = tree === 0; $("#next").hidden = tree >= trees - 1;
  status();
}
function appear(el) { el.classList.remove("new"); void el.offsetWidth; el.classList.add("new"); setTimeout(() => el.classList.remove("new"), 1600); }
function status() {
  $("#status").textContent = offline ? "연결이 끊겼어요. 곧 다시 이어 볼게요." : !loaded ? "" : letters.length ? `편지 ${letters.length}통` : "아직 편지가 없어요. 첫 편지를 달아 주세요.";
  $("#mine").hidden = !letters.some(l => l.mine);
  $("#me").hidden = !me; $("#me").textContent = me ? `${me.name} 님` : "";
}
const turn = d => { tree += d; render(); };
$("#prev").onclick = () => turn(-1); $("#next").onclick = () => turn(1);
let lastMine = -1;
$("#mine").onclick = () => { // 누를 때마다 다음 내 편지를 흔들어 보여 준다
  const mine = letters.filter(l => l.mine), l = mine[lastMine = (lastMine + 1) % mine.length];
  tree = place().get(l.id).tree; render(); sparkle(l.id);
};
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
  if ($("#open").open) $("#open").close();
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
    me = got; localStorage.setItem("me", JSON.stringify(me)); $("#gate").close(); render(); load();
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
function dock() { // PC는 옆에 늘 열어 두고, 휴대폰은 누를 때만 연다
  const w = $("#write"); if (w.open) w.close();
  if (isPC()) { const f = document.activeElement; w.show(); f?.focus?.(); if (f === document.body || !f) document.activeElement.blur(); }
}
function showForm() { if (isPC()) form.message.focus(); else $("#write").showModal(); }
function label() { $("#write").classList.toggle("editing", !!editing); $("#write-title").textContent = editing ? "내 편지 고치기" : "트리에 편지 달기"; $("#send").textContent = editing ? "고친 내용 저장" : "트리에 달기"; $("#cancel").textContent = editing ? "그만 고치기" : "닫기"; }
function startEdit(l) { if (!editing) draft = read(); editing = l.id; fill(l); label(); showForm(); }
function leaveEdit() { if (!editing) return; editing = null; fill(draft); label(); }
$("#add").onclick = showForm;
$("#cancel").onclick = () => { leaveEdit(); if (!isPC()) $("#write").close(); };
$("#write").addEventListener("cancel", leaveEdit);
PC.addEventListener("change", dock);
form.onsubmit = async e => {
  e.preventDefault(); $("#send").disabled = true; $("#error").textContent = "";
  try {
    const id = editing, l = await api("letters" + (id ? "?id=" + id : ""), id ? "PUT" : "POST", { ...read(), name: $("#name").value });
    changed = Date.now();
    letters = id ? letters.map(q => q.id === id ? l : q) : [...letters, l];
    if (id) leaveEdit(); else { form.message.value = ""; count(); }
    if (!isPC()) $("#write").close();
    tree = place().get(l.id).tree; render(); sparkle(l.id);
  } catch (err) { $("#error").textContent = err.message; }
  $("#send").disabled = false;
};

/* ---------- 편지 열기: 요소마다 다른 연출 ---------- */
let run = 0, skip = false, openId = null, openEl = null;
const anims = new Set(), waits = new Set();
const OUT = "cubic-bezier(.2,.8,.25,1)", IO = "cubic-bezier(.5,0,.2,1)";
const move = (el, kf, duration, opt) => { const a = el.animate(kf, { duration, easing: IO, fill: "both", ...opt }); anims.add(a); if (skip) a.finish(); return a.finished.catch(() => {}); };
const wait = ms => skip ? Promise.resolve() : new Promise(r => { const w = () => { clearTimeout(t); waits.delete(w); r(); }, t = setTimeout(w, ms); waits.add(w); });
const hurry = () => { skip = true; for (const a of anims) a.finish(); for (const w of [...waits]) w(); };
const actor = $("#actor"), letter = $("#letter");
const setFrame = f => actor.style.backgroundPosition = `${f % 6 * 20}% ${Math.floor(f / 6) * 100 / 3}%`;
async function play(ms, onFrame, id) { for (let f = 0; f < 24; f++) { if (id !== run) return; setFrame(f); if (!skip) onFrame?.(f); await wait(ms / 24); } }
const ring = (cls, kf, ms, opt) => { const d = document.createElement("div"); d.className = cls; $("#open").insertBefore(d, actor); move(d, kf, ms, { easing: "ease-out", ...opt }).then(() => d.remove()); };
const center = () => { const r = actor.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; };
// 편지가 나올 때 장식이 비켜서는 자리(PC는 이미 왼쪽에 있으니 그대로)
const aside = (y, ms = 700) => isPC() ? null : move(actor, [{ transform: "none" }, { transform: `translateY(${y}dvh) scale(.62)` }], ms);

const SCENES = {
  // 선물: 흔들리다 뚜껑이 열리고, 상자 속에서 편지가 솟아오른다
  async gift(id) {
    await play(1500, f => { const [x, y, s] = center(); if (f === 8) ring("flash", [{ transform: "scale(.1)", opacity: 0 }, { opacity: .9, offset: .4 }, { transform: "scale(1.2)", opacity: 0 }], 1100); if (f > 7 && f < 20) fxOpen.burst(x - s * .06, y - s * .04, ["#ffd36b", "#fff4cf", "#ff6b5e", "#7fd6a0"], 9, 7, { vy: -5 - Math.random() * 7, g: .16, tail: 1 }); }, id);
    if (id !== run) return;
    aside(31);
    const dx = isPC() ? "-40vw" : "0px";
    await move(letter, [{ transform: `translate(${dx},${isPC() ? 4 : 20}dvh) scale(.12)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(calc(${dx} * .7),-16dvh) scale(.5) rotate(-5deg)`, offset: .5 }, { transform: "none", opacity: 1 }], 1150, { easing: "ease-in-out" });
  },
  // 구슬: 한 바퀴 돌아 반으로 갈라지고, 이음매에서 접힌 편지가 양옆으로 펴진다
  async ball(id) {
    await play(1700, f => { if (f === 15) { const [x, y] = center(); fxOpen.burst(x, y, ["#ffd98a", "#fff"], 46, 6, { g: .02, twinkle: true }); ring("flash", [{ transform: "scale(.2)", opacity: 0 }, { opacity: 1, offset: .3 }, { transform: "scale(1.5)", opacity: 0 }], 1000); } }, id);
    if (id !== run) return;
    aside(-31);
    await move(letter, [{ transform: "perspective(900px) scaleX(.02) rotateY(40deg)", opacity: 0 }, { transform: "perspective(900px) scaleX(.06) rotateY(40deg)", opacity: 1, offset: .2 }, { transform: "perspective(900px) scaleX(.55) rotateY(-16deg)", offset: .6 }, { transform: "perspective(900px) scaleX(1) rotateY(0deg)", opacity: 1 }], 1000, { easing: "ease-out" });
  },
  // 종: 좌우로 울리며 소리 물결이 퍼지고, 두루마리 편지가 아래로 풀린다
  async bell(id) {
    await play(2100, f => { if (f % 4 === 2 && f < 20) ring("wave", [{ transform: "scale(.6)", opacity: .9 }, { transform: "scale(3.2)", opacity: 0 }], 1300); }, id);
    if (id !== run) return;
    aside(-33, 600);
    letter.style.transformOrigin = "50% 0";
    await move(letter, [{ clipPath: "inset(0 -10% 100% -10%)", transform: "rotate(0)", opacity: 1 }, { clipPath: "inset(0 -10% 45% -10%)", transform: "rotate(3deg)", offset: .5 }, { clipPath: "inset(-5% -20% -20% -20%)", transform: "rotate(-2deg)", offset: .8 }, { clipPath: "inset(-5% -20% -20% -20%)", transform: "rotate(0)", opacity: 1 }], 1500, { easing: "ease-in-out" });
  },
  // 전구: 깜깜해졌다가 깜빡깜빡 켜지고, 빛이 닿는 곳부터 편지가 드러난다
  async bulb(id) {
    $("#open").classList.add("dark");
    await play(2300, null, id);
    if (id !== run) return;
    aside(-33, 600);
    ring("flash", [{ transform: "scale(.3)", opacity: 0 }, { opacity: .75, offset: .6 }, { transform: "scale(2.6)", opacity: 0 }], 2200);
    const at = isPC() ? "0% 50%" : "50% 0%";
    await move(letter, [{ clipPath: `circle(0% at ${at})`, filter: "brightness(1.6)", opacity: 1 }, { clipPath: `circle(150% at ${at})`, filter: "brightness(1)", opacity: 1 }], 1500);
    letter.style.boxShadow = "0 0 90px color-mix(in srgb, var(--glow) 55%, transparent)";
  },
  // 별: 빙글빙글 돌다 별똥별이 되어 하늘을 가르고, 떨어진 자리에 글자가 한 자씩 빛난다
  async star(id) {
    const p = letter.firstElementChild; let i = 0;
    const step = Math.min(38, 2600 / p.textContent.length);
    p.replaceChildren(...[...new Intl.Segmenter("ko").segment(p.textContent)].map(({ segment: c }) => { const e = document.createElement("i"); e.textContent = c; e.style.setProperty("--d", 120 + i++ * step + "ms"); return e; }));
    await play(1500, null, id);
    if (id !== run) return;
    const c = [getComputedStyle(actor).getPropertyValue("--glow"), "#fff"]; let flying = true;
    const trail = () => { if (!flying || id !== run) return; const [x, y] = center(); fxOpen.burst(x, y, c, 5, 1.6, { g: .04, twinkle: true }); requestAnimationFrame(trail); };
    if (!skip) trail();
    const tx = isPC() ? "40vw" : "0px";
    await move(actor, [{ transform: "none" }, { transform: "translate(-34vw,-38dvh) scale(.45) rotate(-200deg)", offset: .42, easing: "ease-in" }, { transform: `translate(${tx},0) scale(.1) rotate(-620deg)`, opacity: 1, offset: .98 }, { transform: `translate(${tx},0) scale(0)`, opacity: 0 }], 1500);
    flying = false; if (id !== run) return;
    const r = letter.getBoundingClientRect(); if (!skip) fxOpen.burst(r.x + r.width / 2, r.y + r.height / 2, c, 110, 9, { g: .03, twinkle: true });
    if (skip) for (const e of p.children) e.style.animation = "none";
    else { p.style.display = "none"; void p.offsetWidth; p.style.display = ""; } // 글자 빛나기를 지금부터 시작
    await move(letter, [{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], 450, { easing: OUT });
  },
};

async function openLetter(l, from) {
  const id = ++run; skip = CALM; openId = l.id; openEl = from;
  const src = `img/${l.kind}${tint(l)}-open.webp`, box = from.getBoundingClientRect();
  letter.firstElementChild.textContent = l.message; letter.lastElementChild.textContent = l.name; letter.scrollTop = 0;
  $("#edit").hidden = !l.mine; $("#remove").hidden = !adminKey();
  $("#open").style.setProperty("--glow", GLOW[l.kind][tint(l)]);
  const img = new Image(); img.src = src;
  await img.decode().catch(() => {}); // 그림을 못 받아도 편지는 보여 준다
  if (id !== run || $("#gate").open) return;
  actor.style.backgroundImage = `url(${src})`; setFrame(0);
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
  $("#open").classList.remove("dark"); document.querySelectorAll("#open .wave, #open .flash").forEach(e => e.remove()); letter.removeAttribute("style");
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
const XMAS = location.hash.includes("preview") ? Date.now() + 15000 : Date.parse("2026-12-25T00:00:00+09:00");
let armed = null, shownCount = null, show = 0;
function tick() {
  const left = XMAS - now(), s = Math.ceil(left / 1000);
  // 편지를 쓰는 중(휴대폰)이거나 이름을 적는 중이면 다 쓸 때까지 기다린다
  const busy = $("#gate").open || (!isPC() && $("#write").open);
  if (armed === null && loaded) armed = left > 0;
  $("#clock").hidden = left <= 0; $("#replay").hidden = left > 0 || !loaded;
  if (left > 0) {
    const d = Math.floor(s / 86400), p = n => String(n).padStart(2, "0");
    $("#clock b").textContent = (d ? d + "일 " : "") + `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  }
  const big = armed && left > 0 && s <= 10 && !busy ? s : null;
  if (big !== shownCount) { shownCount = big; if (big && $("#open").open) $("#open").close(); $("#count").innerHTML = big ? `<span>${big}</span>` : ""; }
  if (armed && left <= 0 && !busy) { armed = false; finale(); }
}
const FIRE = [["#ffd36b", "#fff3cf"], ["#ff5a5f", "#ffc2b8"], ["#6fe3a1", "#e2ffe9"], ["#7fb6ff", "#e8f1ff"], ["#ff8fc7", "#ffe3f2"], ["#ffae42", "#ff5a5f"]];
function rocket() {
  const W = fx.w(), H = fx.h(), x = W * (.12 + Math.random() * .76), top = H * (.1 + Math.random() * .4), v = (H - top) / 46, c = FIRE[Math.floor(Math.random() * FIRE.length)], R = Math.min(W, H);
  fx.add({ x, y: H * .92, vx: (Math.random() - .5) * 1.4, vy: -v, g: 0, drag: 1, life: 46, color: "#ffe2a6", size: 2.5, tail: 5, end: b => {
    const n = W < 700 ? 80 : 120, sp = R / 85, kind = Math.random();
    for (let i = 0; i < n; i++) { // 둥근 공 모양으로 고르게 퍼진다
      const a = i * 2.39996, z = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - z * z) * sp * (kind < .25 ? (i % 2 ? 1 : .5) : .95 + Math.random() * .1);
      fx.add({ x: b.x, y: b.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: kind > .75 ? .06 : .035, drag: .966, life: (kind > .75 ? 105 : 72) + Math.random() * 26, color: c[i % 3 ? 0 : 1], size: 2.2, tail: kind > .75 ? 6 : 3, twinkle: true });
    }
    fx.burst(b.x, b.y, ["#fff"], 14, sp * .4, { life: 16, size: 4 });
  } });
}
const later = (f, ms, id) => setTimeout(() => { if (id === show) f(); }, ms);
async function finale() {
  const id = ++show; await load(); if (id !== show) return;
  if ($("#open").open) $("#open").close();
  document.body.classList.add("sky"); $("#wall").replaceChildren(); $("#finale").hidden = false;
  const volley = t => { if (document.hidden || CALM) return later(() => volley(t), 1000, id); rocket(); if (t < 26) later(rocket, 180, id); later(() => volley(t + 1), t < 26 ? 420 + Math.random() * 380 : 2200 + Math.random() * 1800, id); };
  volley(0);
  const list = [...letters], gap = Math.min(450, Math.max(70, 16000 / list.length));
  const wall = $("#wall"); let follow = true; wall.onwheel = wall.ontouchstart = () => follow = false;
  list.forEach((l, i) => later(() => {
    const b = document.createElement("button"), t = document.createElement("span"), n = document.createElement("b"), rnd = k => Math.abs(Math.sin(l.id * 12.9898 + k * 78.233) * 43758.5453) % 1;
    b.className = "note"; t.textContent = l.message; n.textContent = l.name; b.append(t, n);
    b.style.cssText = `--paper:${PAPER[Math.floor(rnd(1) * PAPER.length)]};--r:${rnd(2) * 9 - 4.5}deg;--x:${rnd(3) * 12 - 6}px;--y:${rnd(4) * 16 - 8}px`;
    b.onclick = () => { follow = false; openLetter(letters.find(q => q.id === l.id) || l, b); };
    wall.append(b); if (follow) wall.scrollTo({ top: wall.scrollHeight, behavior: CALM ? "auto" : "smooth" });
    if (i === list.length - 1) later(() => follow && wall.scrollTo({ top: 0, behavior: CALM ? "auto" : "smooth" }), 2200, id);
  }, CALM ? 0 : 5200 + i * gap, id));
}
function endFinale() { show++; $("#finale").hidden = true; document.body.classList.remove("sky"); render(); }
$("#back").onclick = endFinale; $("#replay").onclick = finale;

/* ---------- 시작 ---------- */
(async () => {
  layout = await (await fetch("layout.json")).json();
  dock(); count(); status();
  if (me) load(); else askName();
  tick(); setInterval(tick, 200);
  setInterval(() => document.hidden || load(), 15000);
  document.addEventListener("visibilitychange", () => document.hidden || load());
})();
