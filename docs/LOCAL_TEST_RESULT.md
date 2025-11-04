# Local Test Results

## ✅ All Tests Passed!

### Test Summary
- ✅ Health check: OK
- ✅ Server info: OK
- ✅ User registration: Success
- ✅ Authentication: Success
- ✅ WebSocket connection: Success
- ✅ Tools list: 8 tools available
- ✅ Notion API integration: 5 pages retrieved

### Your Credentials

**User ID**: `6cac9d26381f8d60b516c590ef90b7dd`
**API Key**: `ntn_y7061282032cTxwqgclgXYSgZhUQ9Apc4IHsP3hkOHscv2`
**Server**: `ws://localhost:3000`

### Retrieved Notion Pages
1. OLTP VS OLAP
2. 스터디
3. oltp-api
4. 학습플랜
5. 백엔드 로드맵

---

## 🔧 Next Steps: Connect to Claude Code

### Method 1: Using ws-bridge.js (Recommended)

Create/edit your Claude Code config file:

**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
**Mac/Linux**: `~/.claude/claude_desktop_config.json`

Add this configuration:

```json
{
  "mcpServers": {
    "notion": {
      "command": "node",
      "args": [
        "C:\\IdeaProject\\mcp\\notion-mcp-server\\ws-bridge.js",
        "6cac9d26381f8d60b516c590ef90b7dd",
        "ntn_y7061282032cTxwqgclgXYSgZhUQ9Apc4IHsP3hkOHscv2",
        "ws://localhost:3000"
      ]
    }
  }
}
```

**Important**: Make sure the WebSocket server is running:
```bash
npm run start:ws
```

### Method 2: Using wscat

Alternatively, use wscat:

```json
{
  "mcpServers": {
    "notion": {
      "command": "wscat",
      "args": [
        "-c",
        "ws://localhost:3000?userId=6cac9d26381f8d60b516c590ef90b7dd&apiKey=ntn_y7061282032cTxwqgclgXYSgZhUQ9Apc4IHsP3hkOHscv2"
      ]
    }
  }
}
```

---

## 🚀 Starting the Server

### Development (with auto-reload):
```bash
npm run dev:ws
```

### Production:
```bash
npm run start:ws
```

### With PM2 (auto-restart):
```bash
npm install -g pm2
pm2 start dist/index-ws.js --name notion-mcp
pm2 save
pm2 startup
```

---

## 🧪 Testing Commands

### Health Check
```bash
curl http://localhost:3000/health
```

### Test Authentication
```bash
curl -X POST http://localhost:3000/auth/test \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "6cac9d26381f8d60b516c590ef90b7dd",
    "notionApiKey": "ntn_y7061282032cTxwqgclgXYSgZhUQ9Apc4IHsP3hkOHscv2"
  }'
```

### Test WebSocket
```bash
node test-ws-connection.js
```

---

## 📚 Available Tools in Claude Code

Once connected, Claude will have access to:

1. **search_pages** - Search for Notion pages
2. **search_databases** - Search for Notion databases
3. **get_page** - Get a specific page by ID
4. **get_page_content** - Get page content blocks
5. **create_page** - Create a new page
6. **append_blocks** - Add content to a page
7. **query_database** - Query database with filters
8. **get_database** - Get database schema

---

## 🔒 Security Notes

- Your API key is hashed (SHA-256) in `users.json`
- WebSocket connections are authenticated via query parameters
- For production, use HTTPS/WSS with nginx reverse proxy
- Keep your User ID and API Key secure

---

## 🆘 Troubleshooting

### Server won't start
```bash
# Check if port 3000 is in use
netstat -ano | findstr :3000

# Kill the process if needed
taskkill /PID <PID> /F
```

### Claude Code can't connect
1. Verify server is running: `curl http://localhost:3000/health`
2. Check config file path is correct
3. Ensure Node.js is in PATH
4. Check Claude Code logs

### Notion API errors
- Verify API key is correct
- Check integration is shared with pages
- Visit Notion page → ... → Add connections → Select integration

---

## 📖 Documentation

- [README.md](../README.md) - Full documentation
- [HTTP_MODE.md](HTTP_MODE.md) - HTTP deployment guide (recommended)
- [STDIO_MODE.md](STDIO_MODE.md) - Local stdio mode guide
- [DEPLOYMENT.md](DEPLOYMENT.md) - VM deployment guide
- [QUICK_START.md](QUICK_START.md) - Quick start guide

---

**Test completed**: 2025-11-04
**Server status**: ✅ Running on http://localhost:3000
