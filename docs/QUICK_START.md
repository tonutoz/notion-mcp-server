# Quick Start Guide

## 🚀 Choose Your Deployment Method

### Method 1: HTTP Server (Recommended for VM) ⭐

**Best for**: Central server with multiple users (modern MCP standard)

1. **Start the server:**
```bash
npm run build
npm run start:http
# Server runs on http://localhost:3000
```

2. **Register users:**
```bash
curl -X POST http://your-server:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_your_notion_api_key"}'

# Returns: {"userId": "xxx", "message": "User registered successfully"}
```

3. **Connect from Claude Code:**
```bash
claude mcp add --transport http notion \
  --header "X-User-Id: YOUR_USER_ID" \
  --header "X-Api-Key: YOUR_NOTION_API_KEY" \
  http://your-server:3000/mcp
```

4. **Use it:**
```bash
claude
> /mcp
> 내 Notion 페이지를 검색해줘
```

**Advantages:**
- ✅ Standard HTTP protocol (firewall-friendly)
- ✅ Latest MCP Streamable HTTP standard (2025-03-26)
- ✅ Simple authentication with headers
- ✅ Automatic session management
- ✅ Works with Claude Code CLI natively

📘 **Full guide**: [HTTP_MODE.md](HTTP_MODE.md)

---

### Method 2: SSH Tunnel (Simple)

**Best for**: Quick setup, small teams

1. **On VM:**
```bash
git clone <repo> /opt/notion-mcp-server
cd /opt/notion-mcp-server
npm install
npm run build
```

2. **Register user:**
```bash
npm run register
# Save the User ID!
```

3. **Configure Claude Code:**
```json
{
  "mcpServers": {
    "notion": {
      "command": "ssh",
      "args": [
        "user@your-vm",
        "NOTION_API_KEY=secret_xxx USER_ID=xxx node /opt/notion-mcp-server/dist/index.js"
      ]
    }
  }
}
```

📘 **Full guide**: [DEPLOYMENT.md](DEPLOYMENT.md)

---

### Method 3: Local (Development)

**Best for**: Personal use, testing

1. **Install:**
```bash
git clone <repo>
cd notion-mcp-server
npm install
npm run build
```

2. **Register:**
```bash
npm run register
# Save the User ID!
```

3. **Configure Claude Code:**
```json
{
  "mcpServers": {
    "notion": {
      "command": "node",
      "args": ["/absolute/path/to/notion-mcp-server/dist/index.js"],
      "env": {
        "NOTION_API_KEY": "secret_your_key",
        "USER_ID": "your_user_id"
      }
    }
  }
}
```

📘 **Full guide**: [README.md](../README.md)

---

## 📋 Getting Notion API Key

1. Go to https://www.notion.so/my-integrations
2. Click "+ New integration"
3. Name it (e.g., "Claude MCP")
4. Copy the "Internal Integration Token"
5. **Share integration with pages**:
   - Open page → "..." → "Add connections" → Select your integration

---

## 🧪 Testing

### Test HTTP Server:

```bash
# 1. Health check
curl http://localhost:3000/health

# 2. Server info
curl http://localhost:3000/info

# 3. Register
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_xxx"}'

# 4. Test authentication
curl -X POST http://localhost:3000/auth/test \
  -H "Content-Type: application/json" \
  -d '{"userId": "xxx", "notionApiKey": "secret_xxx"}'

# 5. Use with Claude Code
claude mcp add --transport http notion \
  --header "X-User-Id: xxx" \
  --header "X-Api-Key: secret_xxx" \
  http://localhost:3000/mcp
```

---

## 🔧 Troubleshooting

### "Cannot connect to server"
- Check server is running: `curl http://localhost:3000/health`
- Check firewall: `sudo ufw status`
- Verify port 3000 is open

### "Invalid credentials"
- Verify userId and apiKey are correct
- Test: `curl -X POST http://localhost:3000/auth/test -H "Content-Type: application/json" -d '{"userId":"xxx","notionApiKey":"secret_xxx"}'`

### "Invalid Notion API key"
- Check key is correct (starts with `secret_`)
- Verify integration is shared with pages in Notion

---

## 📚 Documentation

- [README.md](../README.md) - Full documentation
- [HTTP_MODE.md](HTTP_MODE.md) - HTTP deployment guide (recommended)
- [STDIO_MODE.md](STDIO_MODE.md) - Local stdio mode guide
- [DEPLOYMENT.md](DEPLOYMENT.md) - VM deployment guide

---

## 🎯 Quick Comparison

| Feature | WebSocket | SSH Tunnel | Local |
|---------|-----------|------------|-------|
| Setup | Medium | Easy | Easy |
| Multi-user | ✅ Native | ⚠️ Requires work | ❌ Single |
| Performance | ⚡ Fast | 🐢 Slower | ⚡ Fast |
| Security | 🔒 Good | 🔐 Excellent | 🔒 Local |
| Scalability | 📈 Excellent | 📉 Limited | ❌ N/A |

---

## 💡 Recommended Setup

**For Production VM Deployment:**
1. Use WebSocket mode
2. Add HTTPS with nginx
3. Use PM2 for process management
4. Setup automatic backups
5. Enable monitoring

```bash
# Install PM2
npm install -g pm2

# Start server
pm2 start dist/index-ws.js --name notion-mcp-ws

# Auto-start on reboot
pm2 startup
pm2 save

# Monitor
pm2 monit
```

---

## 🆘 Support

- GitHub Issues: [Create an issue]
- Check logs: `pm2 logs notion-mcp-ws`
- Health check: `curl http://localhost:3000/health`
