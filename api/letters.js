/* 편지 저장 API (Vercel + Neon)
 * 모든 요청은 머리글 x-member(로그인 때 받은 아이디)가 있어야 한다. 본명과 아이디는 응답에 넣지 않는다.
 * GET    /api/letters        → { now, letters: [{id, kind, name, message, mine}] }
 * POST   /api/letters        body { kind, name, message } → 새 편지
 * PUT    /api/letters?id=3   같은 body → 내 편지만 고침
 * DELETE /api/letters?id=3   머리글 x-admin-key 가 ADMIN_KEY 와 같을 때만
 */
const { timingSafeEqual } = require("node:crypto");
const { neon } = require("@neondatabase/serverless");
const cors = require("./_cors.js");
const KINDS = ["gift", "ball", "bulb", "star"];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const text = (v, max) => {
  const s = typeof v === "string" ? v.replace(/\u0000/g, "").trim() : "";
  return s && s.length <= max ? s : null;
};
const isAdmin = key => {
  const a = Buffer.from(String(key || "")), b = Buffer.from(process.env.ADMIN_KEY || "");
  return b.length > 0 && a.length === b.length && timingSafeEqual(a, b);
};

const make = sql => async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (cors(req, res)) return;
  try {
    const me = String(req.headers["x-member"] || "").toLowerCase();
    if (!UUID.test(me) || !(await sql`SELECT 1 FROM members WHERE id = ${me}`).length) return res.status(401).json({ error: "이름을 다시 적고 들어와 주세요." });
    const id = Number(req.query.id), idOk = Number.isInteger(id) && id > 0 && id <= 2147483647;

    if (req.method === "GET") {
      const letters = await sql`SELECT id, kind, name, message, member_id = ${me} AS mine FROM letters ORDER BY id`;
      return res.status(200).json({ now: Date.now(), letters });
    }
    if (req.method === "POST" || req.method === "PUT") {
      const b = req.body || {}, name = text(b.name, 20), message = text(b.message, 500);
      if (!KINDS.includes(b.kind) || !name || !message) return res.status(400).json({ error: "이름과 편지를 확인해 주세요." });
      if (req.method === "PUT") {
        const rows = idOk ? await sql`UPDATE letters SET kind = ${b.kind}, name = ${name}, message = ${message}
          WHERE id = ${id} AND member_id = ${me} RETURNING id, kind, name, message, true AS mine` : [];
        return rows.length ? res.status(200).json(rows[0]) : res.status(403).json({ error: "내가 쓴 편지만 고칠 수 있어요." });
      }
      // shortcut: 한 사람이 여러 번 쓰는 것은 막지 않고 전체 500통에서만 멈춘다, 장난 글이 쏟아지면 접속 암호를 추가
      const rows = await sql`INSERT INTO letters (member_id, kind, name, message)
        SELECT ${me}::uuid, ${b.kind}::text, ${name}::text, ${message}::text WHERE (SELECT count(*) FROM letters) < 500
        RETURNING id, kind, name, message, true AS mine`;
      return rows.length ? res.status(201).json(rows[0]) : res.status(409).json({ error: "트리가 가득 찼어요." });
    }
    if (req.method === "DELETE") {
      if (!isAdmin(req.headers["x-admin-key"])) return res.status(403).json({ error: "관리자만 지울 수 있어요." });
      if (!idOk) return res.status(400).json({ error: "bad id" });
      await sql`DELETE FROM letters WHERE id = ${id}`;
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "method" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "잠시 문제가 생겼어요. 다시 눌러 주세요." });
  }
};
module.exports = make(process.env.DATABASE_URL && neon(process.env.DATABASE_URL));
module.exports.make = make;
