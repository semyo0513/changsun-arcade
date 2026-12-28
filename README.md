# 창순기획 오락실

로그인 없이 바로 즐기는 웹 게임 모음입니다.

**바로 가기:** https://semyo0513.github.io/changsun-arcade/

## 게임 넣는 방법

### 1. 게임을 파일 하나로 준비

- HTML 파일 하나로 된 게임: 확장자를 `.txt`로 바꿔 `games/게임-id.txt`로 넣거나, 아래 명령에 폴더 대신 HTML 파일 경로를 씁니다.
- `index.html`과 `css`, `js`, 그림 폴더로 나뉜 게임: 아래 명령이 하나로 합쳐 `games/`에 넣습니다.

```
node tools/add-game.mjs "게임 폴더 경로" 게임-id
```

`게임-id`는 영문, 숫자, `-`만 씁니다. 그림과 소리 파일도 함께 담깁니다. 합친 크기가 10MB를 넘거나 Unity처럼 특수한 게임은 아래의 링크 방식으로 넣습니다. 합친 뒤에는 한 번 실행해 보세요.

### 2. 표지 넣기

가로 1280×720 정도의 그림을 `covers/게임-id.jpg`로 넣습니다.

### 3. `games.json`에 추가

```json
{
  "id": "게임-id",
  "title": "게임 이름",
  "desc": "한두 문장 설명",
  "author": "만든 사람",
  "type": "html",
  "cover": "covers/게임-id.jpg",
  "controls": ["keyboard", "touch", "gamepad"],
  "updatedAt": "2026-12-23"
}
```

목록은 적힌 순서대로 나옵니다. 게임을 고쳐 다시 올릴 때는 `updatedAt`도 바꿔야 새 내용이 바로 보입니다. 잠시 감추려면 `"hidden": true`를 넣습니다.

다른 사이트에 있는 게임은 `"type": "link"`와 `"url": "https://..."`를 씁니다. 화면 안에서 열리지 않는 사이트는 `"openMode": "tab"`을 더합니다.

### 4. 랭킹에 참여시키기(선택)

게임이 끝나는 곳에 아래 한 줄을 넣습니다. `note`는 캐릭터 이름처럼 순위 옆에 보일 말이며 빼도 됩니다.

```js
parent.postMessage({ type: 'arcade-score', score: 1234, note: '휠체어' }, '*');
```

그리고 `games.json`의 게임 정보에 점수 규칙을 더합니다.

```json
"scoreOrder": "high",
"scoreUnit": "점",
"scoreMin": 1,
"scoreMax": 50000,
"scoreDecimals": 0
```

`scoreOrder`는 점수가 높을수록 좋으면 `high`, 시간처럼 낮을수록 좋으면 `low`입니다. `scoreMin`과 `scoreMax`를 벗어난 점수는 받지 않습니다. 원본 게임을 고치기 어려우면 `tools/hooks/게임-id.js`에 코드를 두면 합칠 때 덧붙습니다.

### 5. 올리기

바뀐 파일을 커밋해 푸시하면 몇 분 안에 반영됩니다. 깃허브 웹 화면의 **Add file → Upload files**로 올려도 됩니다.

## 심해 연구소 다시 복사하기

`apps/cs-kit-game/`은 [cs-kit-game](https://github.com/semyo0513/cs-kit-game)을 복사해 만든 것입니다. 원본을 고친 뒤 원본 폴더에서 `npm ci`를 하고 아래 명령을 실행하면 다시 복사합니다. `apps/cs-kit-game/` 안을 직접 고치면 덮어써집니다.

기본 문제는 원본과 달리 청소년 사회참여 문제입니다. `tools/cs-kit-questions.txt`에서 고치고 같은 명령을 실행하세요. 한 줄에 `문제|보기1|보기2|보기3|보기4|정답|해설` 순서로 씁니다.

```
node tools/add-cs-kit.mjs "cs-kit-game 폴더 경로"
```

게임 연결에는 원본과 같은 파이어베이스를 쓰며, 설정은 `apps/cs-kit-game/firebase-config.json`에 있습니다.

## 내 컴퓨터에서 확인

```
node test/dev-server.mjs 8790
```

브라우저에서 http://localhost:8790 을 엽니다.

이때 랭킹은 실제 서버가 아니라 가짜 점수로 동작합니다. 점수 서버 점검은 `node test/gas-test.cjs`로 합니다. 랭킹 서버를 연결하는 방법은 [랭킹_연결방법.md](랭킹_연결방법.md)에 있습니다.

## 게임이 실행되는 방식

게임은 격리된 창에서 실행되어 오락실의 정보에 접근할 수 없습니다. `localStorage`에 저장한 기록은 게임을 나가면 사라집니다. 게임 파일을 `.html`이 아닌 `.txt`로 두는 것도 격리를 지키기 위해서이므로 바꾸지 마세요.

ⓒ 2026. 창순기획 Co. All rights reserved.
