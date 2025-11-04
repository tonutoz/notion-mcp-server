# Notion MCP Server - stdio 모드 사용 가이드

## 📌 stdio 모드란?

stdio (Standard Input/Output) 모드는 Claude Code가 직접 MCP 서버 프로세스를 실행하고 stdin/stdout으로 통신하는 방식입니다.

### 장점

- ✅ **간단한 설정**: 복잡한 서버 구성 불필요
- ✅ **안정적**: 프로세스 격리로 안전
- ✅ **자동 관리**: Claude Code가 프로세스 생명주기 관리
- ✅ **로컬 최적화**: 로컬 개발에 가장 적합
- ✅ **보안**: 각 사용자가 자신의 API 키로 독립 실행

### 단점

- ❌ 멀티 유저 지원 없음 (각자 로컬에서 실행)
- ❌ 중앙 관리 불가
- ❌ 원격 접속 불가

---

## 🚀 빠른 시작

### 1. 설치

```bash
# 프로젝트 클론
git clone <repository-url>
cd notion-mcp-server

# 의존성 설치
npm install

# 빌드
npm run build
```

### 2. Notion API 키 발급

1. https://www.notion.so/my-integrations 방문
2. "+ New integration" 클릭
3. 이름 입력 (예: "Claude MCP")
4. Integration Token 복사
5. **중요**: Notion 페이지에서 Integration 연결
   - 페이지 열기 → `...` → "Add connections" → Integration 선택

### 3. Claude Code CLI에 등록

프로젝트 디렉토리에서:

```bash
claude mcp add --transport stdio notion \
  --env NOTION_API_KEY=secret_your_api_key_here \
  --env USER_ID=your_optional_user_id \
  -- node /absolute/path/to/notion-mcp-server/dist/index.js
```

**Windows 예제**:
```bash
claude mcp add --transport stdio notion \
  --env NOTION_API_KEY=ntn_xxxxxxxxxx \
  --env USER_ID=user123 \
  -- node C:/IdeaProject/mcp/notion-mcp-server/dist/index.js
```

**Mac/Linux 예제**:
```bash
claude mcp add --transport stdio notion \
  --env NOTION_API_KEY=ntn_xxxxxxxxxx \
  --env USER_ID=user123 \
  -- node /Users/username/notion-mcp-server/dist/index.js
```

### 4. 확인

```bash
# MCP 서버 목록 확인
claude mcp list

# 연결 상태 확인
# 출력: notion: node ... - ✓ Connected
```

### 5. 사용

Claude Code를 실행하고:

```bash
claude
```

MCP 서버 확인:
```
/mcp
```

Notion 사용:
```
내 Notion 페이지를 검색해줘
```

---

## 📝 상세 설정

### 환경 변수

| 변수 | 필수 | 설명 |
|------|------|------|
| `NOTION_API_KEY` | ✅ | Notion Integration Token |
| `USER_ID` | ❌ | 사용자 식별자 (선택사항, 로깅용) |

### 설정 파일 위치

Claude Code CLI는 다음 파일에 MCP 설정을 저장합니다:

**프로젝트 레벨**:
```
~/.claude.json
```

해당 프로젝트 디렉토리의 설정이 저장됩니다.

**설정 내용 예시**:
```json
{
  "projects": {
    "C:\\IdeaProject\\mcp\\notion-mcp-server": {
      "mcpServers": {
        "notion": {
          "type": "stdio",
          "command": "node",
          "args": [
            "C:/IdeaProject/mcp/notion-mcp-server/dist/index.js"
          ],
          "env": {
            "NOTION_API_KEY": "secret_xxx",
            "USER_ID": "user123"
          }
        }
      }
    }
  }
}
```

---

## 🛠️ MCP 관리 명령어

### MCP 서버 추가
```bash
claude mcp add --transport stdio <name> --env KEY=value -- <command>
```

### MCP 서버 목록
```bash
claude mcp list
```

### MCP 서버 상세 정보
```bash
claude mcp get <name>
```

### MCP 서버 제거
```bash
claude mcp remove <name>
```

---

## 🎯 사용 예제

### 1. 페이지 검색

**질문**:
```
내 Notion에서 "프로젝트" 관련 페이지를 찾아줘
```

**Claude가 실행하는 도구**:
```
search_pages(query="프로젝트", page_size=10)
```

### 2. 페이지 내용 읽기

**질문**:
```
"OLTP VS OLAP" 페이지의 내용을 요약해줘
```

**실행 순서**:
1. `search_pages(query="OLTP VS OLAP")` - 페이지 찾기
2. `get_page_content(page_id="...")` - 내용 가져오기
3. 요약 생성

### 3. 새 페이지 만들기

**질문**:
```
"오늘 배운 내용"이라는 제목으로 새 페이지를 만들어줘
```

**실행**:
```
create_page(
  parent={database_id: "..."},
  title="오늘 배운 내용",
  content=[...]
)
```

### 4. 데이터베이스 쿼리

**질문**:
```
Task 데이터베이스에서 Status가 "In Progress"인 항목을 찾아줘
```

**실행**:
1. `search_databases(query="Task")`
2. `query_database(database_id="...", filter={...})`

---

## 🔧 문제 해결

### "No MCP servers configured"

**원인**: 설정이 등록되지 않음

**해결**:
```bash
# 현재 디렉토리 확인
pwd

# MCP 서버 추가 (프로젝트 디렉토리에서)
claude mcp add --transport stdio notion ...
```

### "NOTION_API_KEY not configured"

**원인**: 환경 변수가 전달되지 않음

**해결**:
```bash
# MCP 서버 제거 후 다시 추가
claude mcp remove notion
claude mcp add --transport stdio notion \
  --env NOTION_API_KEY=your_key \
  -- node /path/to/dist/index.js
```

### "Invalid Notion API key"

**원인**:
1. API 키가 잘못됨
2. Integration이 페이지에 연결되지 않음

**해결**:
1. https://www.notion.so/my-integrations 에서 키 확인
2. Notion 페이지 → `...` → "Add connections" → Integration 선택

### 연결 테스트 실패

**원인**: 파일 경로가 잘못됨

**해결**:
```bash
# 절대 경로 사용 확인
which node  # Node.js 경로 확인

# 수동 테스트
NOTION_API_KEY=your_key USER_ID=test node /path/to/dist/index.js
# 그런 다음 stdin에 입력:
{"jsonrpc":"2.0","id":1,"method":"tools/list"}
```

### 프로젝트 외부에서 사용 불가

**원인**: stdio 모드는 프로젝트 레벨 설정

**해결**:
현재 Claude Code CLI는 전역 MCP 설정을 지원하지 않습니다. 각 프로젝트마다 설정이 필요합니다.

**대안**:
프로젝트 디렉토리에 `.mcp.json` 파일 생성:

```json
{
  "mcpServers": {
    "notion": {
      "command": "node",
      "args": ["/absolute/path/to/dist/index.js"],
      "env": {
        "NOTION_API_KEY": "secret_xxx"
      }
    }
  }
}
```

---

## 📊 사용 가능한 도구

stdio 모드에서 사용할 수 있는 8가지 도구:

### 1. search_pages
Notion 페이지 검색

**입력**:
- `query` (string, 선택): 검색어
- `page_size` (number, 선택): 결과 수 (기본값: 10, 최대: 100)

**출력**: 페이지 목록 (제목, ID, URL, 수정일 등)

### 2. search_databases
Notion 데이터베이스 검색

**입력**:
- `query` (string, 선택): 검색어
- `page_size` (number, 선택): 결과 수

**출력**: 데이터베이스 목록

### 3. get_page
특정 페이지 정보 조회

**입력**:
- `page_id` (string, 필수): 페이지 ID

**출력**: 페이지 메타데이터

### 4. get_page_content
페이지 내용 블록 조회

**입력**:
- `page_id` (string, 필수): 페이지 ID

**출력**: 페이지의 모든 콘텐츠 블록

### 5. create_page
새 페이지 생성

**입력**:
- `parent` (object, 필수): `{page_id: "..."}` 또는 `{database_id: "..."}`
- `title` (string, 필수): 페이지 제목
- `content` (array, 선택): 콘텐츠 블록

**출력**: 생성된 페이지 정보

### 6. append_blocks
페이지에 콘텐츠 추가

**입력**:
- `page_id` (string, 필수): 페이지 ID
- `blocks` (array, 필수): 추가할 블록

**출력**: 추가된 블록 정보

### 7. query_database
데이터베이스 쿼리

**입력**:
- `database_id` (string, 필수): 데이터베이스 ID
- `filter` (object, 선택): 필터 조건
- `sorts` (array, 선택): 정렬 조건

**출력**: 쿼리 결과

### 8. get_database
데이터베이스 스키마 조회

**입력**:
- `database_id` (string, 필수): 데이터베이스 ID

**출력**: 데이터베이스 속성 정보

---

## 🔄 업데이트

코드 변경 후:

```bash
# 1. 빌드
npm run build

# 2. 자동 적용됨 (재시작 불필요)
# Claude Code가 다음 사용 시 새 프로세스 실행
```

---

## 🧪 수동 테스트

stdio 모드를 직접 테스트하려면:

```bash
# 환경 변수 설정 후 실행
NOTION_API_KEY=secret_xxx USER_ID=test node dist/index.js
```

stdin에 JSON-RPC 요청 입력:

```json
{"jsonrpc":"2.0","id":1,"method":"tools/list"}
```

Enter를 누르면 도구 목록이 stdout에 출력됩니다.

종료: `Ctrl+C`

---

## 📚 관련 문서

- [README.md](../README.md) - 전체 문서
- [WEBSOCKET.md](WEBSOCKET.md) - WebSocket 모드 (중앙 서버)
- [DEPLOYMENT.md](DEPLOYMENT.md) - VM 배포 가이드
- [QUICK_START.md](QUICK_START.md) - 빠른 시작

---

## 🆚 stdio vs WebSocket 비교

| 특징 | stdio | WebSocket |
|------|-------|-----------|
| **설정 복잡도** | ⭐ 간단 | ⭐⭐⭐ 복잡 |
| **사용 대상** | 개인, 로컬 | 팀, 원격 |
| **멀티 유저** | ❌ | ✅ |
| **서버 관리** | 불필요 | 필요 (PM2, nginx) |
| **보안** | ⭐⭐⭐ 로컬 | ⭐⭐ 네트워크 |
| **성능** | ⭐⭐⭐ 직접 | ⭐⭐ 네트워크 오버헤드 |
| **확장성** | ❌ | ⭐⭐⭐ |
| **비용** | 무료 | VM 비용 |

**권장사항**:
- 개인 사용: **stdio** ✅
- 팀 사용 (< 5명): stdio (각자 설정)
- 팀 사용 (5명+): WebSocket

---

## 💡 팁

### 1. API 키 보안

환경 변수로 전달되므로 코드에 하드코딩하지 마세요.

### 2. 여러 Workspace

여러 Notion workspace를 사용한다면:

```bash
# Workspace 1
claude mcp add --transport stdio notion-work \
  --env NOTION_API_KEY=work_key \
  -- node /path/to/dist/index.js

# Workspace 2
claude mcp add --transport stdio notion-personal \
  --env NOTION_API_KEY=personal_key \
  -- node /path/to/dist/index.js
```

### 3. 디버깅

로그 확인:

```bash
# MCP 서버 로그는 stderr에 출력
# Claude Code에서 확인 가능
```

### 4. 성능 최적화

- 빌드된 `dist/index.js` 사용 (소스 코드 X)
- Node.js 최신 버전 사용
- SSD에서 실행

---

## 🆘 지원

문제가 발생하면:

1. `claude mcp list` - 등록 확인
2. `claude mcp get notion` - 설정 확인
3. 수동 테스트로 서버 작동 확인
4. GitHub Issues에 문의

---

**마지막 업데이트**: 2025-11-04
