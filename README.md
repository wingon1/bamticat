# 고구마 찌는법 알려줘 🍠

> 클로드 코드한테 고구마 찌는법 물어봤더니 안알려줘서 만듦
> 밤티 고양이도 존재함 🐱 

<p align="center">
  <img src="assets/preview.png" alt="귀여운 고양이 위에 밤티 고양이" width="200" />
</p>

<p align="center"><i>짜잔 — 고양이가 자고 있어요 zzz</i></p>

---

클로드가 뭐 하는지에 따라 표정이 달라져요.

| 상태 | 고양이 |
|------|------|
| 기다리는 중 | 자고 있어요 😴 |
| 생각하는 중 | 턱에 발 올리고 고민해요 🤔 |
| 스트리밍 중 | 신나서 달려요 🏃 |

---

## 시작하는 방법

### 1. 의존성 설치

```bash
cd desktop-claude-bot
npm install
```

### 2. 앱 실행

```bash
npm start
```

### 3. API 키 입력

처음 실행 시 Anthropic API 키 입력 화면이 나옵니다.  
키를 입력하면 앱 내에 저장되고, 다음엔 바로 채팅 가능해요.

> API 키는 [Anthropic Console](https://console.anthropic.com)에서 발급받을 수 있어요.

---

## 단축키

| 단축키 | 동작 |
|--------|------|
| `Cmd + Shift + Space` | 앱 열기 / 숨기기 |
| `Enter` | 메시지 전송 |
| `Shift + Enter` | 줄바꿈 |
| `Cmd + Option + I` | 개발자 도구 |

---

## 기능

- 스트리밍 응답 (타이핑되듯 실시간 출력)
- 대화 저장 / 히스토리 조회
- 트레이 아이콘으로 상주
- 로그인 시 자동 시작 설정
- 밤티 🐱

---

## 기술 스택

- [Electron](https://www.electronjs.org/)
- [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-node)
- Canvas API (밤티 렌더링)
