# 창순기획 오락실

로그인 없이 바로 즐기는 웹 게임 모음입니다.

**바로 가기:** https://semyo0513.github.io/changsun-arcade/

## 게임 넣는 방법

### 1. 게임을 파일 하나로 준비

- HTML 파일 하나로 된 게임: 확장자를 `.txt`로 바꿔 `games/게임-id.txt`로 넣습니다.
- `index.html`과 `css`, `js` 폴더로 나뉜 게임: 아래 명령이 하나로 합쳐 `games/`에 넣습니다.

```
node tools/add-game.mjs "게임 폴더 경로" 게임-id
```

`게임-id`는 영문, 숫자, `-`만 씁니다. 그림이나 소리 파일이 따로 있으면 합쳐지지 않으며, 명령이 해당 파일을 알려 줍니다. 이런 게임은 아래의 링크 방식으로 넣습니다.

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

### 4. 올리기

바뀐 파일을 커밋해 푸시하면 몇 분 안에 반영됩니다. 깃허브 웹 화면의 **Add file → Upload files**로 올려도 됩니다.

## 내 컴퓨터에서 확인

```
node test/dev-server.mjs 8790
```

브라우저에서 http://localhost:8790 을 엽니다.

## 게임이 실행되는 방식

게임은 격리된 창에서 실행되어 오락실의 정보에 접근할 수 없습니다. `localStorage`에 저장한 기록은 게임을 나가면 사라집니다. 게임 파일을 `.html`이 아닌 `.txt`로 두는 것도 격리를 지키기 위해서이므로 바꾸지 마세요.

ⓒ 2026. 창순기획 Co. All rights reserved.
