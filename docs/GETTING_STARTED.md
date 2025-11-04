# Getting Started - Notion MCP Server

가장 빠르게 Notion MCP 서버를 시작하는 방법입니다.

## ⚡ 5분 빠른 시작 (stdio 모드)

### 1️⃣ 설치 (1분)

```bash
cd notion-mcp-server
npm install
npm run build
```

### 2️⃣ Notion API 키 발급 (2분)

1. https://www.notion.so/my-integrations 방문
2. "+ New integration" 클릭
3. 이름 입력: "Claude MCP"
4. **Integration Token 복사** (secret_으로 시작)
5. Notion 페이지에서 연결:
   - 페이지 열기 → `...` → "Add connections" → Integration 선택

### 3️⃣ Claude Code에 등록 (1분)

```bash
claude mcp add --transport stdio notion \
  --env NOTION_API_KEY=secret_xxxxxxxxxx \
  -- node /absolute/path/to/dist/index.js
```

**Windows**:
```bash
claude mcp add --transport stdio notion ^
  --env NOTION_API_KEY=ntn_xxxxxxxxxx ^
  -- node C:/IdeaProject/mcp/notion-mcp-server/dist/index.js
```

### 4️⃣ 확인 및 사용 (1분)

```bash
# 연결 확인
claude mcp list
# 출력: notion: ... - ✓ Connected

# Claude Code 실행
claude

# MCP 서버 확인
> /mcp

# 사용
> 내 Notion 페이지를 검색해줘
```

---

## 📚 문서 구조

프로젝트의 문서들:

```
notion-mcp-server/
├── README.md              # 전체 개요 및 기능 설명
└── docs/
    ├── GETTING_STARTED.md     # 이 파일 - 빠른 시작
    ├── STDIO_MODE.md          # stdio 모드 상세 가이드 ⭐
    ├── HTTP_MODE.md           # HTTP 모드 가이드 (팀/VM용) ⭐
    ├── WEBSOCKET.md           # WebSocket 모드 (deprecated)
    ├── DEPLOYMENT.md          # VM 배포 가이드
    ├── QUICK_START.md         # 모든 방법 비교
    └── LOCAL_TEST_RESULT.md   # 테스트 결과
```

---

## 🎯 어떤 문서를 읽어야 할까?

### 개인 사용자
👉 **[STDIO_MODE.md](STDIO_MODE.md)** - 가장 간단하고 안정적

### 팀 사용 (VM 배포)
👉 **[HTTP_MODE.md](HTTP_MODE.md)** - 중앙 서버 구축 (최신 표준)

### 설정 비교가 필요하면
👉 **[QUICK_START.md](QUICK_START.md)** - 모든 방법 비교

---

## 🛠️ 필수 명령어

### MCP 서버 관리
```bash
# 서버 추가
claude mcp add --transport stdio <name> ...

# 서버 목록
claude mcp list

# 서버 제거
claude mcp remove <name>

# 상세 정보
claude mcp get <name>
```

### 프로젝트 빌드
```bash
# 개발 모드 (auto-reload)
npm run dev

# 빌드
npm run build

# stdio 서버 실행 (수동 테스트)
NOTION_API_KEY=xxx node dist/index.js
```

---

## 🎨 사용 예제

### 페이지 검색
```
> 내 Notion에서 "프로젝트" 관련 페이지 찾아줘
```

### 페이지 읽기
```
> "백엔드 로드맵" 페이지 내용을 요약해줘
```

### 페이지 생성
```
> "오늘 배운 내용"이라는 제목으로 새 페이지 만들어줘
```

### 데이터베이스 쿼리
```
> Task 데이터베이스에서 완료되지 않은 작업 목록을 보여줘
```

---

## 🔧 문제 해결

### "No MCP servers configured"
```bash
# 현재 디렉토리가 프로젝트 디렉토리인지 확인
pwd

# MCP 서버 다시 등록
claude mcp add --transport stdio notion ...
```

### "NOTION_API_KEY not configured"
```bash
# API 키가 제대로 전달되지 않음
# 서버 제거 후 재등록
claude mcp remove notion
claude mcp add --transport stdio notion --env NOTION_API_KEY=xxx ...
```

### "Invalid Notion API key"
1. https://www.notion.so/my-integrations 에서 키 확인
2. Integration이 페이지에 연결되어 있는지 확인
   - 페이지 → `...` → "Add connections"

### 연결 테스트 실패
```bash
# 수동으로 서버 테스트
NOTION_API_KEY=your_key node dist/index.js

# stdin에 입력:
{"jsonrpc":"2.0","id":1,"method":"tools/list"}
# Enter 누르면 도구 목록이 출력되어야 함
```

---

## 💡 유용한 팁

### 1. 여러 Workspace 사용
```bash
# Work용
claude mcp add --transport stdio notion-work \
  --env NOTION_API_KEY=work_key \
  -- node /path/to/dist/index.js

# Personal용
claude mcp add --transport stdio notion-personal \
  --env NOTION_API_KEY=personal_key \
  -- node /path/to/dist/index.js
```

### 2. 코드 변경 후
```bash
# 빌드만 하면 됨 (재시작 불필요)
npm run build

# Claude Code가 다음 사용 시 새 프로세스 실행
```

### 3. 디버깅
```bash
# MCP 서버 상세 정보
claude mcp get notion

# 수동 테스트
NOTION_API_KEY=xxx node dist/index.js
```

### 4. API 키 보안
- 절대 코드에 하드코딩하지 마세요
- 환경 변수로만 전달
- `.env` 파일은 `.gitignore`에 추가됨

---

## 🎓 더 알아보기

### stdio 모드 상세 가이드
👉 **[STDIO_MODE.md](STDIO_MODE.md)**
- 환경 변수 설정
- 사용 가능한 8가지 도구
- 고급 설정
- 문제 해결

### HTTP 모드 (팀용) - 최신!
👉 **[HTTP_MODE.md](HTTP_MODE.md)**
- Streamable HTTP 중앙 서버 구축
- 멀티 유저 지원
- 사용자 등록 및 인증
- HTTPS 설정
- PM2로 프로세스 관리

### VM 배포
👉 **[DEPLOYMENT.md](DEPLOYMENT.md)**
- SSH 터널링
- 보안 설정
- 백업 전략

---

## 🆘 지원

### 문제 발생 시

1. **문서 확인**:
   - [STDIO_MODE.md](STDIO_MODE.md) - stdio 모드 문제
   - [WEBSOCKET.md](WEBSOCKET.md) - WebSocket 모드 문제

2. **진단 명령**:
   ```bash
   claude mcp list        # 등록 확인
   claude mcp get notion  # 설정 확인
   node dist/index.js     # 수동 테스트
   ```

3. **GitHub Issues**: 해결되지 않으면 이슈 생성

---

## ✅ 체크리스트

설정 완료 체크리스트:

- [ ] Node.js 18+ 설치됨
- [ ] 프로젝트 클론 및 빌드 완료
- [ ] Notion API 키 발급
- [ ] Integration을 Notion 페이지에 연결
- [ ] Claude Code에 MCP 서버 등록
- [ ] `claude mcp list`로 연결 확인
- [ ] Claude Code에서 테스트 성공

모두 완료했다면 준비 끝! 🎉

---

**마지막 업데이트**: 2025-11-04
