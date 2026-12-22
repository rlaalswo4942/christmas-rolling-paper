import assert from "node:assert/strict";
process.env.ADMIN_KEY = "test-key";
const { start } = await import("./dev.mjs");
const s = await start(0), B = `http://127.0.0.1:${s.address().port}/api/`, U = B + "letters";
const login = (name, create) => fetch(B + "login", { method: "POST", body: JSON.stringify({ name, create }) });

// 이름 하나 = 아이디 하나, 띄어쓰기와 기기가 달라도 같다
assert.equal((await login("김민수")).status, 404);
const a = await (await login("김민수", true)).json(), b = await (await login("이영희", true)).json();
assert.equal((await (await login(" 김 민수 ")).json()).id, a.id);
assert.equal((await (await login("김민수", true)).json()).id, a.id);
assert.notEqual(a.id, b.id);
for (const bad of ["  ", "가".repeat(21), 3, undefined]) assert.equal((await login(bad, true)).status, 400);

// 장식 자리: 자리를 빠뜨리지 않고, 몇 통이 달려도 좌우 차이는 하나까지
const { readFileSync } = await import("node:fs");
const evenOrder = new Function(readFileSync("public/spots.js", "utf8") + ";return evenOrder")();
for (const { light, ornament, gift } of Object.values(JSON.parse(readFileSync("public/layout.json", "utf8")).slots)) for (const S of [[...light, ...ornament], gift]) {
  const o = evenOrder(S); assert.deepEqual([...o].sort(), [...S].sort());
  for (let i = 1; i <= o.length; i++) assert.ok(Math.abs(o.slice(0, i).reduce((n, [x]) => n + Math.sign(Math.round(x * 100)), 0)) <= 1, `${i}통에서 한쪽으로 쏠림`);
}

const call = (method, who, body, id, key) => fetch(U + (id ? `?id=${id}` : ""), { method, headers: { ...(who && { "x-member": who.id }), ...(key && { "x-admin-key": key }) }, body: body && JSON.stringify(body) });
const list = async who => (await (await call("GET", who)).json()).letters;
const ok = { kind: "gift", name: " 루돌프 ", message: "메리 <b>크리스마스</b>'; drop table letters;--" };
for (const who of [null, { id: "x" }, { id: crypto.randomUUID() }]) assert.equal((await call("GET", who)).status, 401);
assert.equal((await call("POST", null, ok)).status, 401);
const made = await (await call("POST", a, ok)).json();
assert.deepEqual(await list(a), [made]); assert.equal(made.name, "루돌프"); assert.equal(made.mine, true);

// GitHub Pages 화면에서 부르기 전에 브라우저가 먼저 묻는 요청
for (const u of [U, B + "login"]) { const r = await fetch(u, { method: "OPTIONS" }); assert.equal(r.status, 204); assert.equal(r.headers.get("access-control-allow-origin"), "https://rlaalswo4942.github.io"); }

// 남에게는 본명도 아이디도 가지 않는다
const seen = await (await call("GET", b)).text();
assert.equal(JSON.parse(seen).letters[0].mine, false);
assert.ok(!seen.includes("김민수") && !seen.includes(a.id));

for (const bad of [{ ...ok, kind: "x" }, { ...ok, kind: "bell" }, { ...ok, name: "  " }, { ...ok, name: "가".repeat(21) }, { ...ok, message: "가".repeat(501) }, { ...ok, message: 3 }, {}])
  for (const [m, id] of [["POST"], ["PUT", made.id]]) assert.equal((await call(m, a, bad, id)).status, 400);

// 고치기는 본인만
const edit = { kind: "bulb", name: "산타", message: "고쳤어요" };
assert.equal((await call("PUT", b, edit, made.id)).status, 403);
assert.deepEqual(await list(a), [made]);
assert.equal((await call("PUT", a, edit, made.id)).status, 200);
assert.deepEqual(await list(a), [{ ...edit, id: made.id, mine: true }]);

// 지우기는 관리자만
assert.equal((await call("DELETE", a, null, made.id)).status, 403);
assert.equal((await call("DELETE", a, null, made.id, "wrong-ky")).status, 403);
assert.equal((await call("DELETE", a, null, "abc", "test-key")).status, 400);
assert.equal((await call("DELETE", a, null, made.id, "test-key")).status, 200);
assert.equal((await list(a)).length, 0);
for (let i = 0; i < 500; i++) assert.equal((await call("POST", a, ok)).status, 201);
assert.equal((await call("POST", a, ok)).status, 409);
s.close(); console.log("ok"); process.exit(0);
