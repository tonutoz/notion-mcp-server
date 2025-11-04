# TODO - Notion MCP Server

## 🔐 Authentication & Security (Phase 1)

### Google OAuth Integration
- [ ] **Google Cloud Console 설정**
  - [ ] OAuth 2.0 Client ID 생성
  - [ ] Authorized redirect URIs 설정
  - [ ] 환경 변수에 Client ID/Secret 추가

- [ ] **Backend - OAuth 구현**
  - [ ] `passport-google-oauth20` 설치
  - [ ] Google OAuth 전략 설정
  - [ ] `/auth/google` - OAuth 시작 엔드포인트
  - [ ] `/auth/google/callback` - 콜백 처리
  - [ ] Google 프로필 → User 매핑
  - [ ] JWT 토큰 발급 (Access + Refresh)

- [ ] **Database Schema 업데이트**
  - [ ] User 모델 확장
    ```typescript
    {
      id: string,              // UUID
      googleId: string,        // Google sub
      email: string,           // Google email
      name: string,            // Google name
      picture: string,         // Google profile picture
      notionApiKey: string,    // Encrypted
      createdAt: Date,
      lastLogin: Date
    }
    ```
  - [ ] Notion API 키 암호화 저장 (AES-256)
  - [ ] users.json → PostgreSQL/MongoDB 마이그레이션 고려

- [ ] **Session & Token Management**
  - [ ] JWT 생성/검증 유틸리티
  - [ ] Access token: 15분 만료
  - [ ] Refresh token: 7일 만료
  - [ ] Token refresh 엔드포인트 (`/auth/refresh`)
  - [ ] 토큰 블랙리스트 (로그아웃 시)

- [ ] **Frontend - 로그인 UI**
  - [ ] 간단한 로그인 페이지 (`public/login.html`)
  - [ ] "Sign in with Google" 버튼
  - [ ] 로그인 후 JWT 저장 (localStorage)
  - [ ] Notion API 키 입력/연동 페이지

### API Security Enhancements
- [ ] **Rate Limiting**
  - [ ] `express-rate-limit` 설치
  - [ ] 사용자별: 100 req/15min
  - [ ] IP별: 200 req/15min
  - [ ] 로그인 시도: 5 req/15min

- [ ] **HTTPS Enforcement**
  - [ ] Production에서 HTTP 차단
  - [ ] HSTS 헤더 추가
  - [ ] Nginx 설정 예시 문서화

- [ ] **CORS 정책**
  - [ ] 허용된 도메인만 접근
  - [ ] Credentials 포함 요청 허용

- [ ] **Input Validation**
  - [ ] `joi` 또는 `zod`로 요청 검증
  - [ ] SQL Injection 방지
  - [ ] XSS 방지

### Audit & Monitoring
- [ ] **로깅**
  - [ ] Winston 또는 Pino 설정
  - [ ] 로그인 시도 기록
  - [ ] API 호출 기록
  - [ ] 에러 추적

- [ ] **감사 로그**
  - [ ] 누가, 언제, 무엇을 했는지 기록
  - [ ] Notion API 호출 이력
  - [ ] 민감한 작업 (키 변경, 계정 삭제)

---

## 📦 Infrastructure (Phase 2)

### Database Migration
- [ ] SQLite → PostgreSQL/MongoDB
- [ ] User 테이블 스키마
- [ ] Session 테이블
- [ ] Audit log 테이블
- [ ] Migration 스크립트

### Caching
- [ ] Redis 설정
- [ ] Notion API 응답 캐싱 (5분)
- [ ] 사용자 세션 캐싱
- [ ] Rate limiting 카운터

### Deployment
- [ ] Docker 이미지 최적화
- [ ] Kubernetes 배포 설정 (optional)
- [ ] Health check 엔드포인트 개선
- [ ] Graceful shutdown
- [ ] Auto-restart on failure

---

## 🎨 User Experience (Phase 3)

### Admin Dashboard
- [ ] 관리자 페이지 (React/Vue)
- [ ] 사용자 목록 및 관리
- [ ] 사용 통계 (API 호출 수)
- [ ] 시스템 상태 모니터링

### User Settings
- [ ] 사용자 프로필 페이지
- [ ] Notion API 키 변경
- [ ] 계정 삭제
- [ ] 사용 이력 조회

### Documentation
- [ ] OAuth 설정 가이드
- [ ] Production 배포 체크리스트
- [ ] 보안 Best Practices
- [ ] Troubleshooting 가이드

---

## 🚀 Features (Phase 4)

### Notion API Extensions
- [ ] 페이지 업데이트 (update_page)
- [ ] 블록 삭제 (delete_block)
- [ ] 댓글 조회/추가
- [ ] 파일 업로드 지원

### Multi-workspace Support
- [ ] 사용자당 여러 Notion workspace 연동
- [ ] Workspace 전환 기능
- [ ] Workspace별 권한 관리

### Webhooks
- [ ] Notion 변경 사항 알림
- [ ] 외부 서비스 연동 (Slack, Discord)

---

## 📊 Current Priority

**Phase 1 우선 구현:**
1. ✅ Google OAuth 로그인 (가장 중요!)
2. ✅ JWT 토큰 관리
3. ✅ Rate Limiting
4. ✅ HTTPS

**예상 작업 시간:**
- Google OAuth 통합: 4-6 시간
- JWT + 보안 강화: 3-4 시간
- 테스트 및 문서화: 2-3 시간

**총 예상: 1-2일**

---

## 🔧 Tech Stack Updates

### New Dependencies
```json
{
  "passport": "^0.7.0",
  "passport-google-oauth20": "^2.0.0",
  "jsonwebtoken": "^9.0.2",
  "bcryptjs": "^2.4.3",
  "express-rate-limit": "^7.1.5",
  "helmet": "^7.1.0",
  "joi": "^17.11.0",
  "winston": "^3.11.0"
}
```

### Optional (Phase 2)
```json
{
  "pg": "^8.11.3",              // PostgreSQL
  "mongoose": "^8.0.3",         // MongoDB
  "redis": "^4.6.11",           // Caching
  "crypto-js": "^4.2.0"         // Encryption
}
```

---

**Last Updated:** 2025-11-04
**Next Review:** After Phase 1 completion
