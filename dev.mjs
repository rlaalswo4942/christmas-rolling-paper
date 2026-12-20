// 내 PC에서 보는 서버: 진짜 Postgres(pglite, 끄면 지워짐) + api/letters.js + public/
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import letters from "./api/letters.js";
import login from "./api/login.js";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp" };
const PUB = path.resolve("public");

export async function start(port) {
  const db = new PGlite();
  await db.exec(await readFile("schema.sql", "utf8"));
  const sql = (s, ...v) => db.sql(s, ...v).then(r => r.rows);
  const API = { "/api/letters": letters.make(sql), "/api/login": login.make(sql) };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (API[url.pathname]) {
      let raw = ""; for await (const c of req) raw += c;
      req.query = Object.fromEntries(url.searchParams);
      try { req.body = raw ? JSON.parse(raw) : undefined; } catch { res.writeHead(400).end(); return; }
      res.status = c => (res.statusCode = c, res);
      res.json = o => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); };
      return API[url.pathname](req, res);
    }
    const file = path.resolve(PUB, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(PUB + path.sep)) return res.writeHead(403).end();
    try { const b = await readFile(file); res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" }).end(b); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(port, "127.0.0.1", r));
  return server;
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve("dev.mjs")) {
  const s = await start(Number(process.env.PORT) || 8795);
  console.log(`http://localhost:${s.address().port}`);
}
