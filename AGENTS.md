# 크리스마스 롤링페이퍼

동아리 이벤트용 사이트. 편지를 쓰면 트리 아래에 선물이, 트리에 구슬·전구·별이 하나씩 달리고, 누르면 요소마다 다른 연출로 편지가 열린다.
2026-12-25 0시(한국 시각)에 카운트다운 → 불꽃놀이 → 트리가 안 보이는 밤하늘에서 불꽃 하나하나가 메모가 된다(글은 불꽃 가운데, 자리·크기·기울기는 무작위, 겹치지 않음, 마우스로 끌어 내림). 불꽃 그림은 `blender/fireworks.py`.

## 구조
- `public/` 빌드 없는 정적 화면. `app.js` 하나에 전부 있고, 자리와 그림 크기는 `layout.json`에서 읽는다.
- `api/login.js` 이름 → 고유 아이디, `api/letters.js` 편지 목록·쓰기·고치기·지우기. Vercel 함수 + Neon Postgres, 표는 `schema.sql`.
- 트리는 두 가지다: 세로 화면(폭 ≤ 높이)은 `tall`, 가로 화면은 `wide`. 그림(`scene.webp`=wide, `scene-t.webp`=tall, `scene-m.webp`=tall의 가운데, 휴대폰용)과 자리(`layout.json`의 `spots.tall/wide`)가 짝이다. 트리 모양을 바꾸면 `tools/spots.mjs`의 `AREA`(테두리)도 맞춘다. `scene.py`가 내놓는 자리 파일(`wide.json`·`tall.json`)은 테두리를 잴 때 참고만 한다. 다 차면 다음 트리로 넘어간다.
- 장식 자리(사용자 결정 12-23): 트리 하나에 **35개**(가로 화면 트리 27+선물 8, 세로 화면 29+6). `tools/spots.mjs`가 미리 뽑아 `layout.json`의 `spots`에 적는다: 보이지 않는 칸마다 1~3개를 칸 안 아무 데나 겹치지 않게. 적힌 차례(먼 자리부터, 좌우 맞춰)대로 달리니 모두에게 같은 자리로 보이고 먼저 달린 장식은 안 움직인다. 구슬·전구·별은 트리 전체를 같이 쓴다. 장식 크기는 `layout.json`의 `size`(배경 세로의 %). 크기나 개수를 바꾸면 `node tools/spots.mjs`를 다시 돌린다(약 25초, 편지 자리가 모두 바뀐다).
- `blender/` 배경(`scene.py`)·장식(`items.py`)을 만드는 코드와 `.blend`(지금 트리는 `tree_wide.blend`·`tree_tall.blend`, `tree_scene.blend`는 12-20 옛 트리). 36장면짜리 그림을 `pack.py`로 묶는다.

## 규칙
- 본명(members.name)과 아이디(members.id)는 다른 사람에게 가는 응답에 절대 넣지 않는다. 아이디는 로그인 표 노릇을 한다. `test.mjs`가 지킨다.
- 편지 글은 남이 쓴 값이다. 화면에는 `textContent`로만 넣는다.
- PC(마우스 + 1000px 이상)와 휴대폰 화면은 따로 구성한다. 편지 쓰기 칸은 둘 다 평소에 숨기고 '메모 남기기'로 연다(PC는 오른쪽에서, 휴대폰은 아래에서). 메모 여는 장면은 화면 가운데다. `html[data-view]`로 나뉘며 둘 다 확인한다.

- 장식은 마우스를 올리거나 눌러도 **움직이지 않는다**(사용자 결정 12-23). 0시 메모도 누를 때 자리가 바뀌지 않는다(마우스를 올리면 제자리에서 조금 커지기만 한다). `.item`은 `transform`으로 자리를 잡으므로 `button:active` 같은 공통 규칙이 `transform`을 덮으면 오른쪽으로 튄다. 빛·그림자(`.item::before`)는 눌리지 않게 둔다. 장식끼리 겹치지 않게 자리를 정한다.
- 이름 아래 '내 편지 (n)'을 누르면 오른쪽 사이드바(`#mylist`)에 내가 쓴 편지만 모인다. 여기서 트리에서 찾기·고치기를 한다.
- 그림·코드를 바꿔 올릴 때는 `index.html`과 `app.js`(`layout.json`)의 `?v=` 숫자를 올린다. 옛 파일과 섞이면 화면이 깨진다.
- 편지는 장식 **안에서** 나온다: 선물은 뚜껑이 열리고 네모로 접은 편지가, 전구는 위 뚜껑이 열리고 리본 묶인 말린 편지가, 별은 금색 테두리대로 갈라지고 네모로 접은 편지가 나온다. 빠르기는 `app.js`의 `SPEED` 하나로 정한다(사용자 결정: 처음보다 2배 빠르게). 마지막 장면(35번)은 편지만 빠진 그림이고, 그 자리(`layout.json`의 `paper`)에서 화면의 편지 그림이 이어받아 펼쳐진다.

## 명령
- `npm run dev` → http://localhost:8795 (끄면 지워지는 시험용 저장소)
- `npm test` 저장 기능 시험
- 주소 끝 `#preview` = 15초 뒤를 0시로 치고 미리 보기, `#admin=암호` = 편지 지우기 단추(서버의 `ADMIN_KEY`와 같아야 함)
- 주소 끝 `?test` = 시험용. 예시 편지 14통, 서버를 부르지 않고 `public/demo.js`가 브라우저 안에서만 흉내 낸다. '불꽃놀이 보기'를 누르면 10부터 센다
- 그림 다시 만들기(장식은 종류별로 나눠 동시에 돌려도 된다):
  - `blender -b --factory-startup -P blender/items.py -- <폴더> 400 40 all gift,ball,bulb,star,paper`
  - `blender -b --factory-startup -P blender/scene.py -- <폴더> wide 1800 96` 그리고 `… tall 1800 96` (동시에 돌려도 된다)
  - `blender -b --factory-startup -P blender/fireworks.py -- <장식 폴더>` (0시 불꽃 메모 그림)
  - `python blender/pack.py <장식 폴더> <배경 폴더>` (배경만 새로 뽑았으면 장식 폴더 자리에 `-`)

## 배포 (2026-12-20 공개)
- 화면: GitHub Pages https://rlaalswo4942.github.io/christmas-rolling-paper/ ← `gh-pages` 가지(=`public/` 폴더). 올리기: `git subtree push --prefix public origin gh-pages`
- 저장: Vercel `christmas-rolling-paper-api`(싱가포르) + Neon `christmas-rolling-paper`. 올리기: `vercel deploy --prod`
- 화면은 주소가 `.github.io`로 끝나면 Vercel 주소로, 내 PC면 `/api/`로 부탁한다. 다른 주소로 옮기면 `api/_cors.js`와 `app.js`의 `API`를 같이 고친다.
- 환경 변수 `DATABASE_URL`, `ADMIN_KEY`는 Vercel과 이 PC의 `.env`(저장소에 안 올라감)에 있다. 표는 처음 한 번 `schema.sql`로 만들었다.
