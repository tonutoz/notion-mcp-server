# Notion MCP Server - HTTP Mode (Streamable HTTP)

Streamable HTTP를 사용한 중앙 서버 배포 가이드입니다.

## 📖 개요

**HTTP Mode**는 Streamable HTTP 프로토콜을 사용하여 중앙 서버를 구축하는 방식입니다.

### 특징

✅ **중앙 서버 배포** - VM이나 클라우드에 한 번 배포
✅ **멀티 유저 지원** - 여러 사용자가 각자의 Notion API 키로 접속
✅ **표준 HTTP 프로토콜** - 방화벽 친화적, 프록시 지원
✅ **MCP 2025-03-26** - 최신 Streamable HTTP 표준 구현
✅ **세션 관리** - 자동 세션 유지 및 관리

### Streamable HTTP란?

Streamable HTTP는 MCP의 최신 전송 프로토콜입니다:
- HTTP POST 요청으로 JSON-RPC 메시지 전송
- Server-Sent Events (SSE) 스타일의 스트리밍 응답
- 세션 기반 상태 관리
- WebSocket보다 단순하고 안정적

## 🚀 빠른 시작

### 1단계: 서버 설치 및 빌드

```bash
cd notion-mcp-server
npm install
npm run build
```

### 2단계: 서버 실행

```bash
# 개발 모드 (자동 재시작)
npm run dev:http

# 프로덕션 모드
npm run start:http
```

서버가 포트 3000에서 시작됩니다:
```
Notion MCP HTTP Server (Streamable HTTP) running on port 3000
Health check: http://localhost:3000/health
MCP endpoint: http://localhost:3000/mcp
```

### 3단계: Notion API 키 발급

1. https://www.notion.so/my-integrations 방문
2. "+ New integration" 클릭
3. Integration Token 복사 (secret_로 시작)
4. Notion 페이지에 Integration 연결

### 4단계: 사용자 등록

```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_your_key_here"}'
```

응답에서 `userId`를 저장:
```json
{
  "userId": "ebbcbdf67925908e4ced1f27c201ec38",
  "message": "User registered successfully"
}
```

### 5단계: Claude Code 연결

```bash
claude mcp add --transport http notion \
  --header "X-User-Id: YOUR_USER_ID" \
  --header "X-Api-Key: YOUR_NOTION_API_KEY" \
  http://localhost:3000/mcp
```

**실제 예시**:
```bash
claude mcp add --transport http notion \
  --header "X-User-Id: ebbcbdf67925908e4ced1f27c201ec38" \
  --header "X-Api-Key: secret_xxx" \
  http://localhost:3000/mcp
```

### 6단계: 사용

```bash
claude
> /mcp
> 내 Notion 페이지를 검색해줘
```

## 🏗️ 아키텍처

### 요청 흐름

```
Claude Code Client
    ↓ HTTP POST + Headers
    ↓ (X-User-Id, X-Api-Key)
    ↓
HTTP Server (Express)
    ↓ 인증 확인
    ↓
Session Manager
    ↓ 세션 생성/재사용
    ↓
MCP Server (per session)
    ↓ Tool 실행
    ↓
Notion API
```

### 주요 컴포넌트

1. **Express HTTP Server** (`src/http-server.ts`)
   - 요청 라우팅
   - 인증 처리
   - 세션 관리

2. **StreamableHTTPServerTransport**
   - MCP SDK의 Streamable HTTP 구현
   - 세션 ID 관리
   - 스트리밍 응답 처리

3. **McpServer**
   - 사용자별 MCP 서버 인스턴스
   - Tool 등록 및 실행
   - Notion API 호출

4. **UserManager**
   - 사용자 등록
   - API 키 검증 (SHA-256 해시)
   - users.json 저장

## 📡 API 엔드포인트

### Health Check

```bash
curl http://localhost:3000/health
```

응답:
```json
{
  "status": "ok",
  "timestamp": "2025-11-04T12:00:00.000Z",
  "transport": "streamable-http"
}
```

### Server Info

```bash
curl http://localhost:3000/info
```

응답:
```json
{
  "name": "notion-mcp-server",
  "version": "1.0.0",
  "protocol": "Streamable HTTP",
  "capabilities": ["tools", "resources"]
}
```

### User Registration

```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_xxx"}'
```

응답:
```json
{
  "userId": "generated-user-id",
  "message": "User registered successfully",
  "instructions": "Use this userId and notionApiKey for MCP connections"
}
```

### Authentication Test

```bash
curl -X POST http://localhost:3000/auth/test \
  -H "Content-Type: application/json" \
  -d '{"userId": "xxx", "notionApiKey": "secret_xxx"}'
```

응답:
```json
{
  "message": "Authentication successful"
}
```

### MCP Endpoint

```bash
# Claude Code에서 자동으로 호출됨
POST http://localhost:3000/mcp
Headers:
  - X-User-Id: user-id
  - X-Api-Key: notion-api-key
  - Content-Type: application/json
  - Accept: application/json, text/event-stream
```

## 🔐 인증 방식

### 헤더 기반 인증

```
X-User-Id: <사용자 ID>
X-Api-Key: <Notion API Key>
```

- 모든 MCP 요청에 필수
- UserManager가 검증
- API 키는 SHA-256 해시로 저장

### 세션 관리

- 첫 요청 시 세션 자동 생성
- `Mcp-Session-Id` 헤더로 세션 추적
- 세션별로 독립적인 MCP 서버 인스턴스

## 🛠️ 사용 가능한 Tools

HTTP 모드에서도 모든 Notion tools 사용 가능:

1. **search_pages** - 페이지 검색
2. **search_databases** - 데이터베이스 검색
3. **get_page** - 페이지 조회
4. **get_page_content** - 페이지 내용 읽기
5. **create_page** - 페이지 생성
6. **append_blocks** - 블록 추가
7. **query_database** - 데이터베이스 쿼리
8. **get_database** - 데이터베이스 스키마 조회

각 tool의 상세 사용법은 [README.md](../README.md) 참조

## 🌐 VM 배포

### 기본 배포

```bash
# VM에서
git clone <repository-url>
cd notion-mcp-server
npm install
npm run build

# 서버 실행
PORT=3000 npm run start:http
```

### PM2로 프로세스 관리

```bash
# PM2 설치
npm install -g pm2

# 서버 시작
pm2 start dist/index-http.js --name notion-mcp-http

# 자동 시작 설정
pm2 startup
pm2 save

# 로그 확인
pm2 logs notion-mcp-http

# 재시작
pm2 restart notion-mcp-http
```

### 환경 변수

`.env` 파일 또는 환경 변수로 설정:

```bash
PORT=3000                    # 서버 포트 (기본: 3000)
```

### 방화벽 설정

포트 3000 열기:
```bash
# Ubuntu/Debian
sudo ufw allow 3000/tcp

# CentOS/RHEL
sudo firewall-cmd --permanent --add-port=3000/tcp
sudo firewall-cmd --reload
```

## 🔒 보안 고려사항

### 1. HTTPS 사용 (권장)

Nginx 리버스 프록시 설정:

```nginx
server {
    listen 443 ssl;
    server_name your-domain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Claude Code 연결:
```bash
claude mcp add --transport http notion \
  --header "X-User-Id: xxx" \
  --header "X-Api-Key: xxx" \
  https://your-domain.com/mcp
```

### 2. API 키 보안

- ✅ 환경 변수로만 전달
- ✅ SHA-256 해시로 저장
- ✅ Git에 커밋하지 않음 (.gitignore)
- ✅ 정기적으로 키 로테이션

### 3. 접근 제어

- IP 화이트리스트 (방화벽)
- Rate limiting (예: express-rate-limit)
- CORS 설정 검토

### 4. 데이터 보호

`users.json` 백업:
```bash
# 크론잡 설정
0 2 * * * cp /path/to/users.json /backup/users-$(date +\%Y\%m\%d).json
```

## 📊 모니터링

### 로그 확인

```bash
# PM2 사용 시
pm2 logs notion-mcp-http

# 직접 실행 시
npm run start:http 2>&1 | tee server.log
```

### 헬스 체크

```bash
# 주기적으로 실행
curl http://localhost:3000/health

# 크론잡으로 모니터링
*/5 * * * * curl -f http://localhost:3000/health || alert
```

## 🐛 문제 해결

### "Authentication required" 에러

헤더가 제대로 전달되지 않음:
```bash
# 헤더 확인
claude mcp get notion

# 재등록
claude mcp remove notion
claude mcp add --transport http notion \
  --header "X-User-Id: YOUR_ID" \
  --header "X-Api-Key: YOUR_KEY" \
  http://localhost:3000/mcp
```

### "Invalid credentials" 에러

1. userId와 API 키 확인
2. 재등록:
```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_xxx"}'
```

### 연결 타임아웃

1. 서버 상태 확인:
```bash
curl http://localhost:3000/health
```

2. 방화벽 확인:
```bash
telnet your-server 3000
```

3. PM2 상태 확인:
```bash
pm2 status
pm2 logs notion-mcp-http
```

### 세션 관련 에러

세션은 서버 재시작 시 초기화됨. 클라이언트가 자동으로 새 세션 생성.

## 🔄 stdio vs HTTP 비교

| 특징 | stdio 모드 | HTTP 모드 |
|------|-----------|-----------|
| **배포** | 로컬 프로세스 | 중앙 서버 |
| **사용자** | 단일 | 멀티 |
| **설정** | 매우 간단 | 중간 |
| **보안** | 로컬 격리 | 네트워크 보안 필요 |
| **확장성** | 낮음 | 높음 |
| **추천** | 개인 사용 | 팀/조직 |

### 언제 HTTP를 사용할까?

✅ 팀에서 함께 사용
✅ VM이나 클라우드에 중앙 서버 배포
✅ 여러 클라이언트에서 접속
✅ 관리 및 모니터링 필요

### 언제 stdio를 사용할까?

✅ 개인적으로 사용
✅ 간단한 설정 선호
✅ 로컬 환경에서만 사용
✅ 최대한의 보안 필요

**👉 대부분의 개인 사용자는 stdio 모드를 권장합니다.**
**👉 [STDIO_MODE.md](STDIO_MODE.md) 참조**

## 📚 추가 리소스

- [MCP Specification](https://spec.modelcontextprotocol.io/)
- [MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [Notion API](https://developers.notion.com/)
- [Express.js](https://expressjs.com/)

## 🆘 지원

문제가 발생하면:
1. [문제 해결](#-문제-해결) 섹션 확인
2. 서버 로그 확인 (`pm2 logs` 또는 콘솔 출력)
3. GitHub Issues에 문의

---

**마지막 업데이트**: 2025-11-04
**프로토콜 버전**: MCP 2025-03-26 (Streamable HTTP)
