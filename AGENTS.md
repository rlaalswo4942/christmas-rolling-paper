# 크리스마스 롤링페이퍼

동아리 이벤트용 사이트. 편지를 쓰면 트리에 선물(아래)·구슬(가운데)·전구·별(위)이 하나씩 달리고, 누르면 요소마다 다른 연출로 편지가 열린다.
2026-12-25 0시(한국 시각)에 카운트다운 → 불꽃놀이 → 트리가 안 보이는 밤하늘에서 불꽃 하나하나가 메모가 된다(글은 불꽃 가운데, 자리·크기·기울기는 무작위, 겹치지 않음, 마우스로 끌어 내림). 불꽃 그림은 `blender/fireworks.py`.

## 구조
- `public/` 빌드 없는 정적 화면. `app.js` 하나에 전부 있고, 자리와 그림 크기는 `layout.json`(블렌더가 계산)에서 읽는다.
- `api/login.js` 이름 → 고유 아이디, `api/letters.js` 편지 목록·쓰기·고치기·지우기. Vercel 함수 + Neon Postgres, 표는 `schema.sql`.
- `blender/` 배경(`scene.py`)·장식(`items.py`)을 만드는 코드와 `.blend`. 36장면짜리 그림을 `pack.py`로 묶는다.

## 규칙
- 본명(members.name)과 아이디(members.id)는 다른 사람에게 가는 응답에 절대 넣지 않는다. 아이디는 로그인 표 노릇을 한다. `test.mjs`가 지킨다.
- 편지 글은 남이 쓴 값이다. 화면에는 `textContent`로만 넣는다.
- PC(마우스 + 1000px 이상)와 휴대폰 화면은 따로 구성한다. 편지 쓰기 칸은 둘 다 평소에 숨기고 '메모 남기기'로 연다(PC는 오른쪽에서, 휴대폰은 아래에서). 메모 여는 장면은 화면 가운데다. `html[data-view]`로 나뉘며 둘 다 확인한다.

- 편지는 장식 **안에서** 나온다: 선물은 뚜껑이 열리고 네모로 접은 편지가, 전구는 위 뚜껑이 열리고 리본 묶인 말린 편지가, 별은 금색 테두리대로 갈라지고 네모로 접은 편지가 나온다. 빠르기는 `app.js`의 `SPEED` 하나로 정한다(사용자 결정: 처음보다 2배 빠르게). 마지막 장면(35번)은 편지만 빠진 그림이고, 그 자리(`layout.json`의 `paper`)에서 화면의 편지 그림이 이어받아 펼쳐진다.

## 명령
- `npm run dev` → http://localhost:8795 (끄면 지워지는 시험용 저장소)
- `npm test` 저장 기능 시험
- 주소 끝 `#preview` = 15초 뒤를 0시로 치고 미리 보기, `#admin=암호` = 편지 지우기 단추(서버의 `ADMIN_KEY`와 같아야 함)
- 주소 끝 `?test` = 시험용. 예시 편지 14통, 서버를 부르지 않고 `public/demo.js`가 브라우저 안에서만 흉내 낸다. '불꽃놀이 보기'를 누르면 10부터 센다
- 그림 다시 만들기(장식은 종류별로 나눠 동시에 돌려도 된다):
  - `blender -b --factory-startup -P blender/items.py -- <폴더> 400 40 all gift,ball,bulb,star,paper`
  - `blender -b --factory-startup -P blender/scene.py -- <폴더> 3840 96`
  - `blender -b --factory-startup -P blender/fireworks.py -- <장식 폴더>` (0시 불꽃 메모 그림)
  - `python blender/pack.py <장식 폴더> <배경 폴더>`

## 배포 (2026-12-20 공개)
- 화면: GitHub Pages https://rlaalswo4942.github.io/christmas-rolling-paper/ ← `gh-pages` 가지(=`public/` 폴더). 올리기: `git subtree push --prefix public origin gh-pages`
- 저장: Vercel `christmas-rolling-paper-api`(싱가포르) + Neon `christmas-rolling-paper`. 올리기: `vercel deploy --prod`
- 화면은 주소가 `.github.io`로 끝나면 Vercel 주소로, 내 PC면 `/api/`로 부탁한다. 다른 주소로 옮기면 `api/_cors.js`와 `app.js`의 `API`를 같이 고친다.
- 환경 변수 `DATABASE_URL`, `ADMIN_KEY`는 Vercel과 이 PC의 `.env`(저장소에 안 올라감)에 있다. 표는 처음 한 번 `schema.sql`로 만들었다.
