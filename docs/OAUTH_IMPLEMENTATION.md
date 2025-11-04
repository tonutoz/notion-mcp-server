# Google OAuth Implementation Guide

Google OAuth 인증 구현을 완성하기 위한 가이드입니다.

## 📦 현재 구현 상태

✅ **Phase 1 완료 (2025-01-04):**
- JWT 유틸리티 (`src/auth/jwt.ts`)
- Google OAuth 전략 (`src/auth/google-strategy.ts`)
- 인증 미들웨어 (`src/auth/auth-middleware.ts`)
- User 타입 확장 (`src/types.ts`)
- UserManager OAuth 지원 확장 (`src/user-manager.ts`)
  - `addOAuthUser()` - OAuth 사용자 추가
  - `findByGoogleId()` - Google ID로 사용자 검색
  - `updateNotionApiKey()` - Notion API 키 업데이트
- HTTP 서버에 OAuth 라우트 통합 (`src/http-server-native.ts`)
  - `/auth/google` - Google OAuth 시작
  - `/auth/google/callback` - OAuth 콜백 및 JWT 발급
  - `/auth/refresh` - JWT 토큰 갱신
  - `/auth/notion-key` - Notion API 키 설정
  - `/mcp` - JWT + Legacy 인증 모두 지원
- 환경 변수 설정 (`.env.example`)
- 필요한 패키지 설치 완료

⚠️ **Phase 2 대기 중 (다음 작업):**
- Google Cloud Console 설정 (Client ID/Secret 발급)
- 로그인 UI 페이지 (`public/login.html`)
- Notion API 키 설정 UI (`public/setup-notion.html`)
- 로그인 성공 페이지 (`public/login-success.html`)
- 실제 환경에서 OAuth 플로우 테스트

## 🚀 완성하기

### 1단계: Google Cloud Console 설정

1. **Google Cloud Console 접속**
   - https://console.cloud.google.com/

2. **프로젝트 생성**
   - "새 프로젝트" 클릭
   - 이름: `notion-mcp-server`

3. **OAuth 동의 화면 설정**
   - APIs & Services → OAuth consent screen
   - User Type: External 선택
   - App name: "Notion MCP Server"
   - User support email: 본인 이메일
   - Developer contact email: 본인 이메일
   - Scopes 추가: `email`, `profile`

4. **OAuth 2.0 Client ID 생성**
   - Credentials → Create Credentials → OAuth client ID
   - Application type: Web application
   - Name: "Notion MCP Web Client"
   - Authorized JavaScript origins:
     ```
     http://localhost:3000
     https://your-domain.com
     ```
   - Authorized redirect URIs:
     ```
     http://localhost:3000/auth/google/callback
     https://your-domain.com/auth/google/callback
     ```

5. **Client ID와 Secret 저장**
   - Client ID: `xxxxx.apps.googleusercontent.com`
   - Client Secret: `GOCSPX-xxxxx`

### 2단계: 환경 변수 설정

`.env` 파일 생성 (`.env.example` 복사):

```bash
cp .env.example .env
```

`.env` 파일 편집:

```bash
# Google OAuth
GOOGLE_CLIENT_ID=your-actual-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-your-actual-secret
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback

# JWT (Generate with: openssl rand -base64 32)
JWT_SECRET=your-generated-secret-key-here
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Session
SESSION_SECRET=your-generated-session-secret
```

### 3단계: UserManager 확장

`src/user-manager.ts`에 OAuth 사용자 지원 추가:

```typescript
import { OAuthUserConfig, isOAuthUser } from './types.js';

// 기존 UserManager 클래스에 메서드 추가:

/**
 * Add OAuth user
 */
async addOAuthUser(user: OAuthUserConfig): Promise<void> {
  await this.initialize();
  this.users[user.userId] = user;
  await this.saveUsers();
}

/**
 * Find user by Google ID
 */
async findByGoogleId(googleId: string): Promise<OAuthUserConfig | null> {
  await this.initialize();
  for (const userId in this.users) {
    const user = this.users[userId];
    if (isOAuthUser(user) && user.googleId === googleId) {
      return user;
    }
  }
  return null;
}

/**
 * Update user's Notion API key
 */
async updateNotionApiKey(userId: string, notionApiKey: string): Promise<boolean> {
  await this.initialize();
  const user = this.users[userId];
  if (user) {
    user.notionApiKey = notionApiKey;
    await this.saveUsers();
    return true;
  }
  return false;
}

/**
 * Get all users
 */
async getAllUsers(): Promise<(UserConfig | OAuthUserConfig)[]> {
  await this.initialize();
  return Object.values(this.users);
}
```

### 4단계: HTTP 서버에 OAuth 라우트 추가

`src/http-server-native.ts` 업데이트 필요:

```typescript
import passport from 'passport';
import session from 'express-session';
import { configureGoogleStrategy } from './auth/google-strategy.js';
import { JWTService } from './auth/jwt.js';

// 생성자에서 Passport 설정
constructor(port: number = 3000) {
  // ... 기존 코드

  // Configure passport
  configureGoogleStrategy(this.userManager);

  // Session middleware (필요한 경우)
  // this.setupSession();
}

// OAuth 라우트 추가
private setupOAuthRoutes(): void {
  // Google OAuth 시작
  app.get('/auth/google',
    passport.authenticate('google', {
      scope: ['profile', 'email']
    })
  );

  // Google OAuth 콜백
  app.get('/auth/google/callback',
    passport.authenticate('google', { session: false }),
    async (req, res) => {
      const user = req.user as OAuthUserConfig;

      // Generate JWT tokens
      const tokens = JWTService.generateTokenPair(user.userId, user.email);

      // Redirect to frontend with tokens
      // Option 1: Query parameters (for SPA)
      res.redirect(`/login-success?token=${tokens.accessToken}&refresh=${tokens.refreshToken}`);

      // Option 2: Set in cookies
      // res.cookie('accessToken', tokens.accessToken, { httpOnly: true });
      // res.cookie('refreshToken', tokens.refreshToken, { httpOnly: true });
      // res.redirect('/dashboard');
    }
  );

  // Token refresh endpoint
  app.post('/auth/refresh', async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token required' });
    }

    const payload = JWTService.verifyToken(refreshToken);

    if (!payload || payload.type !== 'refresh') {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    // Generate new access token
    const newAccessToken = JWTService.generateAccessToken(payload.userId, payload.email);

    res.json({
      accessToken: newAccessToken,
      expiresIn: process.env.JWT_EXPIRES_IN || '15m'
    });
  });

  // Set/Update Notion API Key
  app.post('/auth/notion-key', async (req, res) => {
    // Extract JWT from Authorization header
    const authUser = authenticateJWT(req, res);
    if (!authUser) return; // Response already sent by middleware

    const { notionApiKey } = req.body;

    if (!notionApiKey) {
      return res.status(400).json({ error: 'notionApiKey required' });
    }

    // Validate Notion API key
    const client = new NotionClientWrapper(notionApiKey);
    const isValid = await client.testConnection();

    if (!isValid) {
      return res.status(400).json({ error: 'Invalid Notion API key' });
    }

    // Update user
    const success = await this.userManager.updateNotionApiKey(authUser.userId, notionApiKey);

    if (success) {
      res.json({ message: 'Notion API key updated successfully' });
    } else {
      res.status(500).json({ error: 'Failed to update API key' });
    }
  });
}
```

### 5단계: 로그인 UI 페이지

간단한 HTML 로그인 페이지를 `public/login.html`에 생성:

```html
<!DOCTYPE html>
<html>
<head>
  <title>Notion MCP Server - Login</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      height: 100vh;
      margin: 0;
      background-color: #f5f5f5;
    }
    .login-container {
      background: white;
      padding: 2rem;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
      text-align: center;
    }
    .google-btn {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 12px 24px;
      background: #4285f4;
      color: white;
      border: none;
      border-radius: 4px;
      font-size: 16px;
      cursor: pointer;
      text-decoration: none;
    }
    .google-btn:hover {
      background: #357ae8;
    }
  </style>
</head>
<body>
  <div class="login-container">
    <h1>Notion MCP Server</h1>
    <p>Sign in with your Google account to continue</p>
    <a href="/auth/google" class="google-btn">
      <svg width="18" height="18" xmlns="http://www.w3.org/2000/svg">
        <g fill="none" fill-rule="evenodd">
          <path d="M17.6 9.2l-.1-1.8H9v3.4h4.8C13.6 12 13 13 12 13.6v2.2h3a8.8 8.8 0 0 0 2.6-6.6z" fill="#4285F4"/>
          <path d="M9 18c2.4 0 4.5-.8 6-2.2l-3-2.2a5.4 5.4 0 0 1-8-2.9H1V13a9 9 0 0 0 8 5z" fill="#34A853"/>
          <path d="M4 10.7a5.4 5.4 0 0 1 0-3.4V5H1a9 9 0 0 0 0 8l3-2.3z" fill="#FBBC05"/>
          <path d="M9 3.6c1.3 0 2.5.4 3.4 1.3L15 2.3A9 9 0 0 0 1 5l3 2.4a5.4 5.4 0 0 1 5-3.7z" fill="#EA4335"/>
        </g>
      </svg>
      Sign in with Google
    </a>
  </div>
</body>
</html>
```

HTTP 서버에서 static 파일 제공:

```typescript
// In handleRequest method
if (url.pathname === '/login') {
  const html = await fs.readFile('public/login.html', 'utf-8');
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(html);
  return;
}
```

### 6단계: Notion API 키 설정 페이지

`public/setup-notion.html`:

```html
<!DOCTYPE html>
<html>
<head>
  <title>Setup Notion API</title>
  <style>
    /* Similar styling as login page */
  </style>
</head>
<body>
  <div class="container">
    <h1>Connect Your Notion</h1>
    <p>Enter your Notion Integration Token</p>
    <form id="notionForm">
      <input
        type="text"
        id="notionApiKey"
        placeholder="secret_xxxxxxxxxxxxx"
        required
      />
      <button type="submit">Save API Key</button>
    </form>
  </div>

  <script>
    // Get JWT from URL or localStorage
    const urlParams = new URLSearchParams(window.location.search);
    const accessToken = urlParams.get('token') || localStorage.getItem('accessToken');

    if (!accessToken) {
      window.location.href = '/login';
    }

    document.getElementById('notionForm').addEventListener('submit', async (e) => {
      e.preventDefault();

      const notionApiKey = document.getElementById('notionApiKey').value;

      const res = await fetch('/auth/notion-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({ notionApiKey })
      });

      if (res.ok) {
        alert('Notion API key saved successfully!');
        window.location.href = '/dashboard';
      } else {
        const error = await res.json();
        alert(`Error: ${error.error}`);
      }
    });
  </script>
</body>
</html>
```

## 🔄 전체 플로우

1. 사용자가 `/login`에 접속
2. "Sign in with Google" 버튼 클릭 → `/auth/google`
3. Google 로그인 페이지로 리다이렉트
4. 로그인 성공 → `/auth/google/callback`
5. JWT 토큰 발급 → `/login-success?token=xxx`
6. 프론트엔드에서 토큰 저장
7. Notion API 키 미등록 시 → `/setup-notion`
8. Notion API 키 입력 및 저장
9. `/mcp` 엔드포인트 사용 시 JWT 인증

## 🧪 테스트

```bash
# 1. 서버 시작
npm run build
npm run start:http

# 2. 브라우저에서 테스트
http://localhost:3000/login

# 3. JWT 토큰으로 MCP 요청 (after login)
curl -X POST http://localhost:3000/mcp \
  -H "Authorization: Bearer eyJhbGc..." \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## 📚 다음 단계

- [ ] Rate limiting 추가 (`express-rate-limit`)
- [ ] HTTPS 설정
- [ ] 토큰 블랙리스트 (로그아웃)
- [ ] Admin 대시보드
- [ ] Database 마이그레이션 (PostgreSQL/MongoDB)

---

**작성일**: 2025-11-04
**상태**: Phase 1 - 기본 구조 완료, 통합 작업 필요
