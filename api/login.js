/* 이름으로 들어가기: POST /api/login { name, create } → { id, name }
 * 처음 보는 이름이면 404 { isNew: true }, create: true 로 다시 보내면 새로 만든다(오타로 새 사람이 생기는 것을 막음)
 * shortcut: 이름만 알면 그 사람으로 들어갈 수 있다, 사칭이 걱정되면 비밀번호 칸을 추가 */
const { neon } = require("@neondatabase/serverless");
const cors = require("./_cors.js");

const make = sql => async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (cors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  try {
    const raw = (req.body || {}).name;
    const name = typeof raw === "string" ? raw.normalize("NFC").replace(/[\s\u0000]/g, "") : "";
    if (!name || name.length > 20) return res.status(400).json({ error: "이름을 확인해 주세요." });
    const rows = req.body.create === true
      ? await sql`INSERT INTO members (name) VALUES (${name}) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id, name`
      : await sql`SELECT id, name FROM members WHERE name = ${name}`;
    return rows.length ? res.status(200).json(rows[0]) : res.status(404).json({ isNew: true, name });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "잠시 문제가 생겼어요. 다시 눌러 주세요." });
  }
};
module.exports = make(process.env.DATABASE_URL && neon(process.env.DATABASE_URL));
module.exports.make = make;
