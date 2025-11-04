import http from 'http';
import { URL } from 'url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { randomUUID } from 'crypto';
import { NotionClientWrapper } from './notion-client.js';
import { UserManager } from './user-manager.js';
import { z } from 'zod';

export class NotionHTTPServer {
  private server: http.Server;
  private userManager: UserManager;
  private notionClients: Map<string, NotionClientWrapper> = new Map();
  private port: number;
  private sessions: Map<string, { mcpServer: McpServer; transport: StreamableHTTPServerTransport }> = new Map();

  constructor(port: number = 3000) {
    this.port = port;
    this.userManager = new UserManager();
    this.server = http.createServer(this.handleRequest.bind(this));
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Id, X-Api-Key, Mcp-Session-Id');
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');

    // Handle OPTIONS preflight
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host}`);

    // Health check
    if (url.pathname === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        timestamp: new Date().toISOString(),
        transport: 'streamable-http',
      }));
      return;
    }

    // Server info
    if (url.pathname === '/info' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        name: 'notion-mcp-server',
        version: '1.0.0',
        protocol: 'Streamable HTTP',
        capabilities: ['tools', 'resources'],
      }));
      return;
    }

    // User registration
    if (url.pathname === '/register' && req.method === 'POST') {
      const body = await this.readBody(req);
      try {
        const { notionApiKey } = JSON.parse(body);

        if (!notionApiKey) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'notionApiKey is required' }));
          return;
        }

        const client = new NotionClientWrapper(notionApiKey);
        const isValid = await client.testConnection();

        if (!isValid) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid Notion API key' }));
          return;
        }

        const userId = await this.userManager.addUser(notionApiKey);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          userId,
          message: 'User registered successfully',
          instructions: 'Use this userId and notionApiKey for MCP connections',
        }));
      } catch (error: any) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: error.message }));
      }
      return;
    }

    // Authentication test
    if (url.pathname === '/auth/test' && req.method === 'POST') {
      const body = await this.readBody(req);
      try {
        const { userId, notionApiKey } = JSON.parse(body);

        if (!userId || !notionApiKey) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'userId and notionApiKey are required' }));
          return;
        }

        const isValid = await this.userManager.validateUser(userId, notionApiKey);

        if (!isValid) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid credentials' }));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Authentication successful' }));
      } catch (error: any) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: error.message }));
      }
      return;
    }

    // MCP endpoint
    if (url.pathname === '/mcp') {
      try {
        const userId = req.headers['x-user-id'] as string;
        const apiKey = req.headers['x-api-key'] as string;

        if (!userId || !apiKey) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'Authentication required: x-user-id and x-api-key headers are required',
            },
            id: null,
          }));
          return;
        }

        const isValid = await this.userManager.validateUser(userId, apiKey);
        if (!isValid) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'Invalid credentials',
            },
            id: null,
          }));
          return;
        }

        // Get or create session
        const sessionId = req.headers['mcp-session-id'] as string;
        let session = sessionId ? this.sessions.get(sessionId) : undefined;

        if (!session) {
          // Create new session
          const newSessionId = randomUUID();
          const mcpServer = this.createMCPServer(userId, apiKey);

          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => newSessionId,
            onsessioninitialized: async (id) => {
              console.log(`Session initialized: ${id}`);
              await this.userManager.updateLastAccess(userId);
            },
          });

          await mcpServer.connect(transport);

          session = { mcpServer, transport };
          this.sessions.set(newSessionId, session);

          console.log(`New session created: ${newSessionId} for user ${userId}`);
        }

        // Handle the request with the transport
        await session.transport.handleRequest(req, res);

      } catch (error: any) {
        console.error('MCP request error:', error);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            jsonrpc: '2.0',
            error: {
              code: -32603,
              message: error.message,
            },
            id: null,
          }));
        }
      }
      return;
    }

    // 404
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  }

  private readBody(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => resolve(body));
      req.on('error', reject);
    });
  }

  private createMCPServer(userId: string, apiKey: string): McpServer {
    const notionClient = this.getNotionClient(userId, apiKey);

    const server = new McpServer({
      name: 'notion-mcp-server',
      version: '1.0.0',
    }, {
      capabilities: {
        tools: {},
        resources: {},
      },
    });

    // Register tools
    server.tool('search_pages', 'Search for Notion pages', {
      query: z.string().optional().describe('Search query'),
      page_size: z.number().default(10).describe('Number of results (max 100)'),
    }, async ({ query, page_size }) => {
      const results = await notionClient.searchPages({
        query: query as string,
        page_size: page_size as number,
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(results, null, 2) }],
      };
    });

    server.tool('search_databases', 'Search for Notion databases', {
      query: z.string().optional().describe('Search query'),
      page_size: z.number().default(10).describe('Number of results (max 100)'),
    }, async ({ query, page_size }) => {
      const results = await notionClient.searchDatabases({
        query: query as string,
        page_size: page_size as number,
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(results, null, 2) }],
      };
    });

    server.tool('get_page', 'Get a specific Notion page by ID', {
      page_id: z.string().describe('Page ID'),
    }, async ({ page_id }) => {
      const page = await notionClient.getPage(page_id as string);
      return {
        content: [{ type: 'text', text: JSON.stringify(page, null, 2) }],
      };
    });

    server.tool('get_page_content', 'Get the content blocks of a page', {
      page_id: z.string().describe('Page ID'),
    }, async ({ page_id }) => {
      const content = await notionClient.getPageContent(page_id as string);
      return {
        content: [{ type: 'text', text: JSON.stringify(content, null, 2) }],
      };
    });

    server.tool('create_page', 'Create a new Notion page', {
      parent: z.any().describe('Parent page or database'),
      title: z.string().describe('Page title'),
      content: z.array(z.any()).optional().describe('Content blocks'),
    }, async ({ parent, title, content }) => {
      const newPage = await notionClient.createPage({
        parent: parent as any,
        properties: { title: { title: [{ text: { content: title as string } }] } },
        children: (content as any[]) || [],
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(newPage, null, 2) }],
      };
    });

    server.tool('append_blocks', 'Append content blocks to a page', {
      page_id: z.string().describe('Page ID'),
      blocks: z.array(z.any()).describe('Content blocks'),
    }, async ({ page_id, blocks }) => {
      const result = await notionClient.appendBlockChildren(page_id as string, blocks as any[]);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    });

    server.tool('query_database', 'Query a Notion database', {
      database_id: z.string().describe('Database ID'),
      filter: z.any().optional().describe('Filter criteria'),
      sorts: z.array(z.any()).optional().describe('Sort criteria'),
    }, async ({ database_id, filter, sorts }) => {
      const results = await notionClient.queryDatabase(
        database_id as string,
        filter as any,
        sorts as any[]
      );
      return {
        content: [{ type: 'text', text: JSON.stringify(results, null, 2) }],
      };
    });

    server.tool('get_database', 'Get database schema and properties', {
      database_id: z.string().describe('Database ID'),
    }, async ({ database_id }) => {
      const db = await notionClient.getDatabase(database_id as string);
      return {
        content: [{ type: 'text', text: JSON.stringify(db, null, 2) }],
      };
    });

    return server;
  }

  private getNotionClient(userId: string, apiKey: string): NotionClientWrapper {
    const cacheKey = `${userId}:${apiKey}`;
    if (!this.notionClients.has(cacheKey)) {
      this.notionClients.set(cacheKey, new NotionClientWrapper(apiKey));
    }
    return this.notionClients.get(cacheKey)!;
  }

  async start(): Promise<void> {
    await this.userManager.initialize();

    this.server.listen(this.port, () => {
      console.log(`Notion MCP HTTP Server (Streamable HTTP) running on port ${this.port}`);
      console.log(`Health check: http://localhost:${this.port}/health`);
      console.log(`MCP endpoint: http://localhost:${this.port}/mcp`);
      console.log(`\nUsage with Claude Code:`);
      console.log(`  claude mcp add --transport http notion http://localhost:${this.port}/mcp \\`);
      console.log(`    --header "X-User-Id: YOUR_USER_ID" \\`);
      console.log(`    --header "X-Api-Key: YOUR_NOTION_KEY"`);
    });
  }

  stop(): void {
    // Cleanup sessions
    for (const [sessionId, session] of this.sessions) {
      session.transport.close();
    }
    this.sessions.clear();
    this.server.close();
  }
}
