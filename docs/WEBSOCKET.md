# WebSocket Mode (DEPRECATED)

> ⚠️ **이 문서는 더 이상 권장되지 않습니다.**
>
> **최신 방식을 사용하세요:**
> 👉 **[HTTP_MODE.md](HTTP_MODE.md)** - Streamable HTTP (MCP 2025-03-26)

## 왜 HTTP 모드로 변경해야 하나요?

| 특징 | HTTP (Streamable) | WebSocket |
|------|-------------------|-----------|
| **MCP 표준** | ✅ 최신 (2025-03-26) | ❌ 비표준 |
| **Claude Code 지원** | ✅ 네이티브 | ⚠️ 브릿지 필요 |
| **설정 복잡도** | 간단 (헤더만) | 복잡 (wscat, 브릿지) |
| **방화벽** | ✅ 매우 친화적 | ⚠️ 제한적 |
| **프록시 지원** | ✅ 표준 HTTP | ⚠️ 추가 설정 |
| **유지보수** | ✅ 지속 지원 | ⚠️ 레거시 |

## HTTP 모드 빠른 시작

### 1. 서버 시작

```bash
cd notion-mcp-server
npm run build
npm run start:http
# 서버가 포트 3000에서 시작됩니다
```

### 2. 사용자 등록

```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_your_key"}'

# 응답에서 userId를 저장하세요
```

### 3. Claude Code 연결

```bash
claude mcp add --transport http notion http://localhost:3000/mcp \
  --header "X-User-Id: YOUR_USER_ID" \
  --header "X-Api-Key: YOUR_NOTION_API_KEY"
```

### 4. 사용

```bash
claude
> /mcp
> 내 Notion 페이지를 검색해줘
```

## HTTP 모드의 장점

✅ **간단한 설정** - 헤더만으로 인증
✅ **표준 프로토콜** - 모든 HTTP 도구와 호환
✅ **네이티브 지원** - Claude Code CLI에서 바로 작동
✅ **프록시 친화적** - Nginx, CloudFlare 등과 완벽 호환
✅ **최신 MCP 표준** - 지속적인 업데이트 및 지원

## WebSocket 코드는 어떻게 되나요?

WebSocket 서버 코드는 레거시 지원을 위해 프로젝트에 남아있습니다:
- `src/websocket-server.ts`
- `src/index-ws.ts`
- `ws-bridge.js`

하지만 **새로운 배포에는 사용하지 마세요**.

## 상세 가이드

**HTTP 모드 완전 가이드:**
👉 [HTTP_MODE.md](HTTP_MODE.md)

다음 내용을 포함합니다:
- 완전한 설정 가이드
- VM 배포 방법
- HTTPS 설정
- PM2 프로세스 관리
- 보안 모범 사례
- 문제 해결

## 마이그레이션

기존 WebSocket 배포에서 HTTP로 마이그레이션하는 방법:

```bash
# 1. WebSocket 서버 중지
pm2 stop notion-mcp-ws

# 2. HTTP 서버 시작
pm2 start dist/index-http.js --name notion-mcp-http
pm2 save

# 3. 사용자들에게 새 연결 방법 안내
# (WebSocket URL → HTTP URL + 헤더)
```

## 여전히 WebSocket이 필요한가요?

특별한 사유로 WebSocket이 필요하다면:

1. `npm run dev:ws` 또는 `npm run start:ws`로 서버 시작
2. wscat 또는 브릿지 스크립트 사용
3. 자세한 내용은 Git 히스토리의 이전 버전 참조

하지만 대부분의 경우 **HTTP 모드가 더 나은 선택**입니다.

---

**마지막 업데이트**: 2025-11-04
**권장 방식**: [HTTP_MODE.md](HTTP_MODE.md)
