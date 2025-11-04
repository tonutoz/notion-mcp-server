# WebSocket Server Guide

This guide explains how to use the WebSocket version of the Notion MCP Server, which is ideal for central VM deployment with multiple users.

## Why WebSocket?

The WebSocket version provides:

- **True Central Server**: One server handles multiple users simultaneously
- **Real-time Communication**: Bi-directional, low-latency messaging
- **Standard Web Protocol**: Works with HTTP/HTTPS infrastructure
- **Easy Deployment**: No SSH tunnel needed
- **Better Performance**: Persistent connections vs. repeated SSH handshakes

## Architecture

```
Claude Code → WebSocket Client → [Internet] → WebSocket Server (VM) → Notion API
                                                      ↓
                                              User Auth & Management
```

Each user connects with their `userId` and `notionApiKey` via WebSocket URL parameters.

## Server Setup

### 1. Install on VM

```bash
# Clone repository
git clone <repo-url> /opt/notion-mcp-server
cd /opt/notion-mcp-server

# Install dependencies
npm install

# Build
npm run build

# Create environment file
cp .env.example .env
nano .env
```

Edit `.env`:
```env
PORT=3000
HOST=0.0.0.0
```

### 2. Start WebSocket Server

**Development:**
```bash
npm run dev:ws
```

**Production:**
```bash
npm run start:ws
```

**Using PM2 (recommended):**
```bash
npm install -g pm2
pm2 start dist/index-ws.js --name notion-mcp-ws
pm2 save
pm2 startup
```

### 3. Configure Firewall

```bash
# Allow WebSocket port
sudo ufw allow 3000/tcp
sudo ufw enable
```

### 4. Setup HTTPS (Recommended)

Use nginx as a reverse proxy with SSL:

```nginx
# /etc/nginx/sites-available/notion-mcp
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$host$request_uri;
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/notion-mcp /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## User Registration

### Method 1: Via API (Recommended for WebSocket)

```bash
curl -X POST http://your-server:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_your_notion_api_key"}'
```

Response:
```json
{
  "userId": "a1b2c3d4e5f6...",
  "message": "User registered successfully",
  "instructions": "Save this userId and your notionApiKey for authentication"
}
```

### Method 2: SSH + CLI

```bash
ssh user@your-vm
cd /opt/notion-mcp-server
npm run register
```

**Save both the `userId` and your `notionApiKey`!**

## Claude Code Configuration

Currently, Claude Code uses stdio transport for MCP. To use the WebSocket server, you need a WebSocket-to-stdio bridge.

### Option 1: Using wscat Proxy

Install `wscat`:
```bash
npm install -g wscat
```

Configure Claude Code (`~/.claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "notion": {
      "command": "wscat",
      "args": [
        "-c",
        "ws://your-server:3000?userId=YOUR_USER_ID&apiKey=YOUR_API_KEY"
      ]
    }
  }
}
```

For HTTPS:
```json
{
  "mcpServers": {
    "notion": {
      "command": "wscat",
      "args": [
        "-c",
        "wss://your-domain.com?userId=YOUR_USER_ID&apiKey=YOUR_API_KEY"
      ]
    }
  }
}
```

### Option 2: Custom Bridge Script (Better)

Create `ws-bridge.js`:

```javascript
#!/usr/bin/env node
import WebSocket from 'ws';

const [userId, apiKey, serverUrl] = process.argv.slice(2);

if (!userId || !apiKey || !serverUrl) {
  console.error('Usage: node ws-bridge.js <userId> <apiKey> <serverUrl>');
  process.exit(1);
}

const ws = new WebSocket(`${serverUrl}?userId=${userId}&apiKey=${apiKey}`);

ws.on('open', () => {
  console.error('Connected to Notion MCP Server');

  // Forward stdin to WebSocket
  process.stdin.on('data', (data) => {
    ws.send(data.toString());
  });
});

ws.on('message', (data) => {
  // Forward WebSocket messages to stdout
  process.stdout.write(data.toString() + '\n');
});

ws.on('close', () => {
  console.error('Disconnected from server');
  process.exit(0);
});

ws.on('error', (error) => {
  console.error('WebSocket error:', error.message);
  process.exit(1);
});
```

Claude Code config:
```json
{
  "mcpServers": {
    "notion": {
      "command": "node",
      "args": [
        "/path/to/ws-bridge.js",
        "YOUR_USER_ID",
        "YOUR_API_KEY",
        "wss://your-domain.com"
      ]
    }
  }
}
```

## API Endpoints

### Health Check
```bash
GET http://your-server:3000/health
```

Response:
```json
{
  "status": "ok",
  "timestamp": "2025-11-04T12:00:00.000Z"
}
```

### Server Info
```bash
GET http://your-server:3000/info
```

Response:
```json
{
  "name": "notion-mcp-server",
  "version": "1.0.0",
  "protocol": "WebSocket",
  "capabilities": ["tools", "resources"]
}
```

### Register User
```bash
POST http://your-server:3000/register
Content-Type: application/json

{
  "notionApiKey": "secret_xxx"
}
```

### Test Authentication
```bash
POST http://your-server:3000/auth/test
Content-Type: application/json

{
  "userId": "xxx",
  "notionApiKey": "secret_xxx"
}
```

## WebSocket Connection

Connect via WebSocket with authentication in query parameters:

```javascript
const ws = new WebSocket('ws://your-server:3000?userId=xxx&apiKey=secret_xxx');

ws.on('open', () => {
  console.log('Connected!');
});

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log('Received:', message);
});
```

## Testing the Server

### 1. Start the server
```bash
npm run dev:ws
```

### 2. Test health endpoint
```bash
curl http://localhost:3000/health
```

### 3. Register a user
```bash
curl -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"notionApiKey": "secret_your_key"}'
```

### 4. Test WebSocket connection
```bash
npm install -g wscat
wscat -c "ws://localhost:3000?userId=xxx&apiKey=secret_xxx"
```

You should see:
```json
{"type":"welcome","message":"Connected to Notion MCP Server","userId":"xxx"}
```

### 5. Send MCP request
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/list"
}
```

## Security Best Practices

### 1. Always Use HTTPS/WSS in Production

Never transmit API keys over unencrypted connections.

### 2. Rate Limiting

Add rate limiting middleware:

```bash
npm install express-rate-limit
```

### 3. CORS Protection

Configure CORS if accessing from web clients:

```javascript
app.use(cors({
  origin: ['https://claude.ai'],
  credentials: true
}));
```

### 4. API Key Rotation

Provide an endpoint for users to update their API keys:

```bash
POST /auth/rotate
{
  "userId": "xxx",
  "oldApiKey": "secret_old",
  "newApiKey": "secret_new"
}
```

### 5. Connection Limits

Limit concurrent connections per user:

```javascript
const userConnections = new Map();
const MAX_CONNECTIONS_PER_USER = 3;
```

### 6. Audit Logging

Log all API calls for security auditing:

```javascript
ws.on('message', (data) => {
  logger.info({
    userId: ws.userId,
    timestamp: new Date(),
    message: data.toString()
  });
});
```

## Monitoring

### Using PM2

```bash
# View logs
pm2 logs notion-mcp-ws

# Monitor resources
pm2 monit

# View connections
pm2 status
```

### Custom Monitoring

Add Prometheus metrics:

```bash
npm install prom-client
```

Track:
- Active connections
- Messages per second
- Error rates
- Response times

## Troubleshooting

### Connection Refused

Check if server is running:
```bash
pm2 status
# or
curl http://localhost:3000/health
```

### 401 Unauthorized

- Verify userId and apiKey are correct
- Test authentication: `POST /auth/test`
- Check if user exists in `users.json`

### WebSocket Upgrade Failed

- Check nginx configuration for WebSocket support
- Verify firewall allows the port
- Check SSL/TLS certificates

### High Latency

- Check server resources: `pm2 monit`
- Monitor network latency
- Consider using a CDN or closer datacenter

## Scaling

### Horizontal Scaling

Deploy multiple servers behind a load balancer:

```nginx
upstream notion_mcp {
    ip_hash;  # Sticky sessions
    server 10.0.1.10:3000;
    server 10.0.1.11:3000;
    server 10.0.1.12:3000;
}

server {
    location / {
        proxy_pass http://notion_mcp;
        # ... WebSocket headers
    }
}
```

### Vertical Scaling

Increase server resources based on load:
- 1-10 users: 1 CPU, 1GB RAM
- 10-50 users: 2 CPU, 4GB RAM
- 50-200 users: 4 CPU, 8GB RAM

### Database Backend

Replace `users.json` with Redis or PostgreSQL for shared state:

```javascript
import { createClient } from 'redis';
const redis = createClient({ url: 'redis://localhost:6379' });
```

## Cost Estimation

### AWS EC2
- t3.small (2 vCPU, 2GB): ~$15/month
- t3.medium (2 vCPU, 4GB): ~$30/month

### DigitalOcean
- Basic Droplet (1 CPU, 2GB): $12/month
- Standard Droplet (2 CPU, 4GB): $24/month

### Additional Costs
- Domain: $10-15/year
- SSL Certificate: Free (Let's Encrypt)
- Backups: $1-5/month

## Comparison: WebSocket vs SSH

| Feature | WebSocket | SSH Tunnel |
|---------|-----------|------------|
| Setup Complexity | Medium | Low |
| Multi-user | Native | Requires work |
| Latency | Low | Medium |
| Firewall-friendly | Yes | Yes |
| HTTPS Support | Native | Requires proxy |
| Scalability | Excellent | Limited |
| Cost | Medium | Low |

## Support

For WebSocket-specific issues:
- Check server logs: `pm2 logs notion-mcp-ws`
- Test connection: `wscat -c ws://...`
- Verify firewall: `sudo ufw status`

For general MCP issues, see README.md.
