// 시험용(주소 끝 ?test): 서버 대신 이 브라우저 안에서만 도는 가짜 저장소. 새로 고치면 처음으로 돌아간다
const KIND = ["gift", "ball", "bulb", "ball", "star", "ball", "gift", "ball"];
const TEXT = [["산타", "올 한 해 정말 고마웠어! 내년에도 같이 재미있게 활동하자."], ["눈사람", "동아리 들어온 게 올해 제일 잘한 일이야."], ["루돌프", "MT 때 라면 끓여 준 사람 최고. 잊지 않을게!\n다음엔 내가 끓일게."], ["귤", "메리 크리스마스! 따뜻한 겨울 보내."], ["핫초코", "늘 먼저 말 걸어 줘서 고마워. 덕분에 금방 친해졌어."], ["겨울이", "발표 준비하느라 밤새운 날, 사실 조금 즐거웠어요. 모두 건강하고 행복한 연말 보내세요. 새해에는 더 자주 모여요!"]];
const rows = Array.from({ length: 14 }, (_, i) => ({ id: i + 1, kind: KIND[i % 8], name: TEXT[i % 6][0], message: TEXT[i % 6][1], by: "" }));
const show = ({ by, ...l }, me) => ({ ...l, mine: by === me });

export default (path, method, body, me) => {
  if (path === "login") {
    const name = body.name.normalize("NFC").replace(/\s/g, "");
    if (!name) throw new Error("이름을 확인해 주세요.");
    if (!body.create) throw Object.assign(new Error(), { isNew: true, name });
    return { id: name, name };
  }
  if (method === "GET") return { now: Date.now(), letters: rows.map(l => show(l, me)) };
  if (method === "DELETE") throw new Error("시험용에서는 지울 수 없어요.");
  const name = body.name.trim(), message = body.message.trim(), id = Number(path.split("id=")[1]);
  if (!name || !message) throw new Error("이름과 편지를 확인해 주세요.");
  let l = rows.find(l => l.id === id && l.by === me);
  if (!l) rows.push(l = { id: rows.length + 1, by: me });
  return show(Object.assign(l, { kind: body.kind, name, message }), me);
};
