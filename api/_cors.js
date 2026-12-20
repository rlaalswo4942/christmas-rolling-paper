// 화면은 GitHub Pages, 저장은 Vercel: 우리 화면 주소에서 온 요청만 브라우저가 받아 가게 한다
const SITE = "https://rlaalswo4942.github.io";
module.exports = (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", SITE);
  if (req.method !== "OPTIONS") return false;
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
  res.setHeader("Access-Control-Allow-Headers", "content-type, x-member, x-admin-key");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.status(204).end();
  return true;
};
