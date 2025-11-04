# VM Deployment Guide

This guide explains how to deploy the Notion MCP Server on a VM for multi-user access.

## Deployment Options

### Option 1: SSH Tunnel (Recommended)

This is the simplest approach. Users connect to the VM via SSH, and the MCP server runs remotely.

#### Server Setup

1. **Install Node.js on VM**:
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

2. **Clone and setup the server**:
```bash
git clone <your-repo-url> /opt/notion-mcp-server
cd /opt/notion-mcp-server
npm install
npm run build
```

3. **Create systemd service** (optional, for auto-start):
```bash
sudo cp deployment/notion-mcp.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable notion-mcp
sudo systemctl start notion-mcp
```

4. **Configure SSH for users**:
```bash
# Create dedicated user for MCP
sudo useradd -m -s /bin/bash mcpuser
sudo su - mcpuser

# Setup SSH key authentication
mkdir -p ~/.ssh
chmod 700 ~/.ssh
# Add user public keys to ~/.ssh/authorized_keys
```

#### User Setup

1. **Generate SSH key** (if not already done):
```bash
ssh-keygen -t ed25519 -C "your-email@example.com"
```

2. **Send public key to VM administrator**:
```bash
cat ~/.ssh/id_ed25519.pub
```

3. **Register with server**:
```bash
ssh mcpuser@your-vm-address
cd /opt/notion-mcp-server
npm run register
# Save the User ID provided
exit
```

4. **Configure Claude Code**:

Create/edit `~/.claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "notion": {
      "command": "ssh",
      "args": [
        "mcpuser@your-vm-address",
        "NOTION_API_KEY=secret_your_key USER_ID=your-user-id node /opt/notion-mcp-server/dist/index.js"
      ]
    }
  }
}
```

### Option 2: SSE/WebSocket Server (Advanced)

For a true client-server architecture, you would need to implement SSE or WebSocket transport.

**Note**: This requires additional implementation beyond the current stdio-based server.

#### Architecture

```
Claude Code <--> HTTP/WS Client <--> VM Server <--> Notion API
```

This would require:
1. HTTP/WebSocket transport layer
2. Session management
3. Authentication middleware
4. HTTPS/TLS for security

**Status**: Not yet implemented. Contributions welcome!

## Security Best Practices

### 1. SSH Hardening

Edit `/etc/ssh/sshd_config`:

```bash
# Disable password authentication
PasswordAuthentication no

# Disable root login
PermitRootLogin no

# Only allow key-based authentication
PubkeyAuthentication yes

# Limit users
AllowUsers mcpuser
```

Restart SSH:
```bash
sudo systemctl restart sshd
```

### 2. Firewall Configuration

```bash
# Allow SSH only
sudo ufw allow 22/tcp
sudo ufw enable
```

### 3. Fail2Ban for SSH Protection

```bash
sudo apt-get install fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### 4. Regular Updates

```bash
# Setup automatic security updates
sudo apt-get install unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 5. Backup users.json

```bash
# Add to crontab
crontab -e

# Backup daily at 2 AM
0 2 * * * cp /opt/notion-mcp-server/users.json /opt/notion-mcp-server/backups/users-$(date +\%Y\%m\%d).json
```

## Monitoring

### Using PM2

```bash
# Install PM2
npm install -g pm2

# Start server with PM2
pm2 start dist/index.js --name notion-mcp

# View logs
pm2 logs notion-mcp

# Monitor
pm2 monit

# Auto-start on reboot
pm2 startup
pm2 save
```

### Using systemd

Check status:
```bash
sudo systemctl status notion-mcp
```

View logs:
```bash
sudo journalctl -u notion-mcp -f
```

## User Management

### Adding a New User

1. User requests access
2. Admin adds their SSH public key to `~/.ssh/authorized_keys`
3. User connects and runs registration:
```bash
ssh mcpuser@vm-address
cd /opt/notion-mcp-server
npm run register
```

### Removing a User

1. Remove their entry from `users.json`
2. Remove their SSH key from `authorized_keys`

### Listing Users

```bash
node -e "console.log(JSON.stringify(require('./users.json'), null, 2))"
```

## Troubleshooting

### SSH Connection Issues

Test SSH connection:
```bash
ssh -v mcpuser@vm-address
```

Common issues:
- Wrong SSH key
- Key permissions too open (should be 600)
- Firewall blocking port 22
- SSH service not running

### Server Not Starting

Check logs:
```bash
pm2 logs notion-mcp
# or
sudo journalctl -u notion-mcp -n 50
```

Common issues:
- Node.js not installed
- Missing dependencies (run `npm install`)
- Port already in use
- Missing environment variables

### Notion API Errors

- Check API key is valid
- Verify integration is shared with pages
- Check Notion API status: https://status.notion.so/

## Scaling Considerations

For larger deployments:

1. **Load Balancing**: Deploy multiple VMs behind a load balancer
2. **Shared Storage**: Use a shared database instead of `users.json`
3. **Caching**: Implement Redis for session caching
4. **Rate Limiting**: Add rate limits per user
5. **Monitoring**: Use Prometheus + Grafana

## Cost Estimation

### Small Team (< 10 users)

- VM: $5-10/month (1 CPU, 1GB RAM)
- Total: ~$10/month

### Medium Team (10-50 users)

- VM: $20-40/month (2 CPU, 4GB RAM)
- Backup storage: $5/month
- Total: ~$45/month

### Large Team (50+ users)

- VM: $80+/month (4+ CPU, 8GB+ RAM)
- Load balancer: $10/month
- Backup storage: $10/month
- Total: ~$100+/month

## Alternative: Docker Deployment

Create `Dockerfile`:

```dockerfile
FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

CMD ["node", "dist/index.js"]
```

Deploy with Docker Compose:

```yaml
version: '3'
services:
  notion-mcp:
    build: .
    volumes:
      - ./users.json:/app/users.json
    restart: unless-stopped
```

## Support

For deployment issues, contact your VM administrator or open a GitHub issue.
