# 플레어 샷 노트

Flair 58로 내린 샷을 부쿠 저울과 압력계로 기록하는 웹앱. 아이패드 11인치 가로, Safari에 맞춘다.
빌드 없음(ES 모듈). 저장은 그 기기의 localStorage. `main`에 올리면 GitHub Pages가 1분쯤 뒤 보여 준다.
답은 한국어로 짧고 쉽게, 코드 이야기 없이 한다.

## 고치는 순서

읽는 양과 기다리는 시간을 줄이는 것이 목표다. 아래 표에서 화면을 찾아 **그 파일만** 연다. 파일 전체가 필요 없으면 `grep -n`으로 자리를 찾아 그 둘레만 읽는다.

1. 예상 시간을 먼저 말한다.
2. 표에서 파일을 찾아 고친다. 여러 바람은 한 번에 모아 고친다.
3. `node tools/check.mjs` — 고친 파일과 관련된 시험만 골라 한꺼번에 돌린다. 통과하면 한 줄만 나온다.
4. 모양이 바뀌었으면 `node tools/look.mjs plan` — 바뀐 화면만 한 번 찍어 본다. 여럿이면 한 장에 모인다.
5. `node tools/ship.mjs <커밋 글 파일>` — 이름표, 전체 시험, 커밋, 올리기, 실제 주소 확인을 한 번에 한다. 2~3분 걸리니 명령의 제한 시간을 5분으로 둔다. 커밋 글은 한국어로.
6. `js`, `app.css`, `index.html`이 바뀌었으면 코치 창도 업데이트한다(아래).

글자 모양은 `npx -y prettier@3 --write <고친 js 파일>`로 맞춘다(설정은 `.prettierrc.json`). `app.css`는 한 줄에 규칙 하나로 손으로 적는다.
시험을 새로 쓸 때는 `test/unit/<주제>.mjs`(계산)나 `test/ui/<묶음>.cjs`(화면)에 더한다. 새 js 파일을 만들면 `tools/check.mjs`의 `AREAS`에 관련 시험을 적는다. 새 모습(창, 상태, 띠)을 만들면 `tools/views.cjs`에 한 줄 더한다. 사진과 글자 시험이 그 표를 같이 쓴다.

## 처음 쓰는 컴퓨터라면

git, Node.js 22 이상이 있어야 한다. 이 폴더에서 `npm install`, `npx playwright install chromium`을 한 번 하고 `npm test`로 확인한다. 클라우드에는 이미 있으니 건너뛴다.
공개 저장소라 커밋한 사람의 이메일이 그대로 보인다. `git config user.email`이 진짜 주소이면 이 폴더만 `noreply@anthropic.com`(이름은 `Claude`)으로 바꾼다.
도구는 윈도우에서도 돌아야 한다. 경로는 `join`과 `pathToFileURL`로 만들고, 파일 이름을 주소로 쓸 때는 `\`를 `/`로 바꾼다. 명령을 글자로 이어 붙이지 않는다(폴더 이름에 띄어쓰기와 한글이 있다).

## 어디에 무엇이 있나

| 화면 (주소) | 파일 `js/ui/` | 스타일 `app.css`의 주석 |
|---|---|---|
| 원두 고르기, 아래에 다 마신 원두 (#brew) | `brew.js`, 원두에 대해 아는 것 `beaninfo.js` | 원두 고르기, 다 마신 원두, 원두 그림 |
| 내리는 법 (#plan) | `plan.js` | 내리는 법 |
| 추출 (#go) | `go.js` 그리기, `session.js` 신호를 추출 한 번으로 엮기 | 추출 |
| 핸드드립: 원두 고르기 (#drip), 내리는 법 (#dripplan) | `drip.js` | 에스프레소와 같은 규칙을 나눠 쓴다 |
| 핸드드립: 추출 (#dripgo) | `dripgo.js` | 추출, 핸드드립 |
| 기록 (#log) | `log.js` | 기록 |
| 핸드드립 기록 (#driplog), 하나 (#dripshot/…) | `driplog.js`, 맛 평가는 `taste.js`를 같이 쓴다 | 기록, 샷 상세 |
| 샷 하나 (#shot/…) | `shot.js`, 오른쪽 맛 평가 `taste.js` | 샷 상세, 맛 적기 |
| 분쇄도 (#grind) | `grind.js` | 분쇄도 |
| 코치 (#coach) | `coach.js`, 조언 읽기 창 `advice.js`, 말로 묻기 `mic.js` | 코치 |
| 설정 (#gear) | `gear.js` | 기기 |
| 원두 창(메뉴, 추가, 새 봉투)과 도구 등록 | `beans.js` | 입력, 받은 원두 재기 |
| 작은 창의 규칙 (모든 창은 `pop`으로 연다) | `window.js` | 공통 |
| 누르기 | `events.js`의 `acts` 표. HTML의 `data-act` 이름이 그대로 열쇠다 | |
| 화면 이동, 보던 자리, 넘기기, 자판 | `nav.js` | 자판이 올라온 동안 |
| 작은 도구, 저장, 알림 | `base.js` | 버튼, 공통 |

여러 화면이 함께 고치는 값은 `js/ui/state.js`의 `S`에 있다. 기록은 `store.js`의 `db`이고, 고친 뒤 `persist()`로 저장한다.

화면을 모르는 계산은 `js/`에 있다. 화면 파일에 계산을 쓰지 않는다.

- 기기: `ble.js` 통신, `beat.js` 신호 간격 고르기, `zero.js` 영점, `follow.js` 저울에 올린 순서 알아보기, `record.js` 추출의 시작과 끝, `road.js` 추출하는 동안 앞으로 갈 길(목표), `trace.js` 받은 신호 남기기, `pour.js` 원두 무게 재기
- 핸드드립: `drip.js` 시작값과 붓는 순서, `pot.js` 저울로 손 따라가기, `next.js` 다음 잔에 바꿀 한 가지(분쇄도는 맛과 물 빠진 시간이 같은 쪽일 때만), `pours.js` 그림. 기록은 `db.drips`, 맞춰 둔 값은 `db.drip`에 있다(핫은 원두 id, 아이스는 `id/ice`). 쓴 원두는 남은 양에서 뺀다. 맛은 `taste.js`의 `DRIP_TONES`로 적는다. 코치, 설정에는 아직 나오지 않는다
- 분쇄도: `speck.js` 사진에서 동전을 찾아 가루 크기를 잰다, `grind.js` 잰 기록(`db.grinds`)과 예시, `sample.js` 답을 아는 지어낸 사진. 사진은 저장하지 않는다. 재는 법을 고치면 `sample.js`로 여러 경우를 다시 재 보고 예시의 숫자도 맞춘다. 예시(`example`)는 실제 기록이 생기면 숨고 계산에 쓰지 않는다
- 원두와 레시피: `plan.js` 다음 값 정하기, `fit.js` 원두 특성에서 시작값, `beans.js` 나라와 순서, `fresh.js` 마실 때와 남은 양, `cost.js` 값, `kit.js` 도구 등록 주소, `art.js`·`shapes.js` 그림
- 샷: `coach.js` 분석과 다음 샷 제안, `read.js` 추출 양상 읽기, `taste.js` 맛 적는 법, `chart.js` 그래프
- Claude: `ai.js` 보내는 글과 답 읽기, `code.js` 샷을 짧은 글자로, `relay.js` 앱과 코치 창 사이의 주소
- `store.js` 저장, 백업, 옛 기록 옮기기. 저장 모양을 바꾸면 `migrate`에 옮기는 길을 넣는다

## 코치 창 (claude.ai 아티팩트)

앱에서 Claude에게 물으면 열리는 창. 같은 코드로 돈다. 주소는 `js/relay.js`에 있고, 요금제 안에서만 쓴다(API 키를 쓰지 않는다).

1. `read_artifact`로 첫 두 줄만 읽는다(`limit: 2`). `data-from`이 지난번에 올린 커밋이다.
2. `node tools/coach.mjs <빈 폴더> <그 커밋>` — 달라진 파일의 목록(`files`, `remove`)이 나온다.
3. `list_files`를 한 번 보고, 그 목록을 그대로 `publish_files`에 넣는다. 나만 보는 상태는 바꾸지 않는다.

로컬에서는 이 이름의 도구 대신 `Artifact` 도구가 있을 수 있다. 하는 일은 같다. 코치 창의 주소를 주고 읽기, 파일 목록, 올리기를 한다. **새 아티팩트를 만들지 않는다.** 주소가 바뀌면 앱의 단추가 엉뚱한 곳을 연다.

## 지킬 것

- **공개 저장소다.** 이름, 이메일, 비밀 열쇠, 그 사람의 실제 기록을 넣지 않는다. 사진과 시험에는 `tools/demo.cjs`의 지어낸 기록을 쓴다.
- 기록은 그 사람의 기기에만 있다. 저장된 것을 지우거나 못 읽게 하지 않는다. `upgrade` 시험이 지금 버전의 기록을 새 버전이 여는지 본다.
- 디자인: 차분한 흑백에 압력의 붉은색 하나. 글은 적게, 그래프와 원두는 크게, 누르는 수는 적게. 유치한 그림과 수다스러운 말투는 쓰지 않는다. 물은 ℃로 적는다.
- 앱이 손이 하는 일을 따라간다. 먼저 묻거나 값을 넣게 하지 않는다. 추출이 끝난 뒤 남은 물을 빼는 압력에는 반응하지 않는다.
- 추출하는 동안의 목표는 쫓을 선이 아니다. 늘 지금 압력에서 이어지게 그리고(`road.js`), 흐름이 느릴 때 말고는 더 누르라고 하지 않는다. 고칠 것은 다음 샷으로 넘긴다. 면으로 채우지 않고 가는 선과 작은 점으로 그린다.
- 모양과 방식은 묻지 말고 정해서 만든다. 화면을 고치면 열고, 닫고, 뒤로 가고, 떠났다 돌아와 본다. 걸리는 것은 말하지 않아도 고친다.
- 모든 작은 창은 바깥을 누르면 닫힌다. 화면을 떠났다 와도 하던 일이 이어진다. 옆으로 밀어야 보이는 글을 만들지 않는다. README의 "어느 화면에서나 같은 것"을 따른다.
- 색은 `:root`의 변수만 쓴다. 글자는 13~19px, 큰 숫자는 24px부터. 어두운 화면에서도 본다(`look.mjs --dark`). `--ghost`와 `--edge`는 선과 바탕에만 쓰고 글자에는 쓰지 않는다.
- 바탕을 뒤집은 자리(`background:var(--ink)`나 `var(--cue)`)에 단추를 넣으면 글자색도 정해 준다. `.btn`은 늘 `--ink`라 그대로 두면 바탕에 묻힌다. `ink` 시험이 `tools/views.cjs`의 모든 모습을 밝은 화면과 어두운 화면에서 재어 안 보이는 글자를 찾는다.
- 판매처 주소로 원두를 등록할 때: 이름은 농장이나 생산자 + 가공 방식, 값은 배송비를 뺀 것, 알 수 없는 것(로스팅한 날)은 비워 둔다. 등록 주소는 `tools/bean.mjs`로 만들어 건넨다.
- 실제 기기와 Safari는 여기서 시험할 수 없다. 그런 점은 확인하지 못했다고 말한다.

## 도구

    node tools/check.mjs [all | 이름…]     # 시험. 이름은 test/unit, test/ui의 파일 이름
    node tools/look.mjs [화면…] [--tap 선택자] [--size 834x1120] [--dark] [--sharp] [--live]
                                           # 화면: brew plan menu add go ready run drip dripplan driprun driplog dripshot log shot rate coach gear
    node tools/ship.mjs <커밋 글 파일> [--tested]
    node tools/bean.mjs, tools/gear.mjs    # 원두와 도구를 등록하는 주소 만들기
    node tools/replay.mjs <백업 파일>      # 받은 신호를 지금 코드에 다시 흘려 보기
