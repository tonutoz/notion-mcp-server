import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { randomUUID } from 'crypto';
import { NotionClientWrapper } from './notion-client.js';
import { UserManager } from './user-manager.js';
import cors from 'cors';
import { z } from 'zod';

export class NotionHTTPServer {
  private app: express.Application;
  private userManager: UserManager;
  private notionClients: Map<string, NotionClientWrapper> = new Map();
  private port: number;
  private sessions: Map<string, { mcpServer: McpServer; transport: StreamableHTTPServerTransport }> = new Map();

  constructor(port: number = 3000) {
    this.port = port;
    this.app = express();
    this.userManager = new UserManager();

    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    // CORS 설정 - Mcp-Session-Id 헤더 노출
    this.app.use(cors({
      origin: '*',
      exposedHeaders: ['Mcp-Session-Id'],
      allowedHeaders: ['Content-Type', 'Mcp-Session-Id', 'X-User-Id', 'X-Api-Key'],
    }));
  }

  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        transport: 'streamable-http',
      });
    });

    // Server info
    this.app.get('/info', (req, res) => {
      res.json({
        name: 'notion-mcp-server',
        version: '1.0.0',
        protocol: 'Streamable HTTP',
        capabilities: ['tools', 'resources'],
      });
    });

    // User registration (HTTP API)
    this.app.post('/register', express.json(), async (req, res) => {
      try {
        const { notionApiKey } = req.body;

        if (!notionApiKey) {
          return res.status(400).json({ error: 'notionApiKey is required' });
        }

        // Test the API key
        const client = new NotionClientWrapper(notionApiKey);
        const isValid = await client.testConnection();

        if (!isValid) {
          return res.status(401).json({ error: 'Invalid Notion API key' });
        }

        const userId = await this.userManager.addUser(notionApiKey);

        res.json({
          userId,
          message: 'User registered successfully',
          instructions: 'Use this userId and notionApiKey for MCP connections',
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    // Authentication test
    this.app.post('/auth/test', express.json(), async (req, res) => {
      try {
        const { userId, notionApiKey } = req.body;

        if (!userId || !notionApiKey) {
          return res.status(400).json({ error: 'userId and notionApiKey are required' });
        }

        const isValid = await this.userManager.validateUser(userId, notionApiKey);

        if (!isValid) {
          return res.status(401).json({ error: 'Invalid credentials' });
        }

        res.json({ message: 'Authentication successful' });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    // Main MCP endpoint - Streamable HTTP
    this.app.all('/mcp', async (req, res) => {
      try {
        // Extract authentication from headers or query
        const userId = req.headers['x-user-id'] as string || req.query.userId as string;
        const apiKey = req.headers['x-api-key'] as string || req.query.apiKey as string;

        if (!userId || !apiKey) {
          return res.status(401).json({
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'Authentication required: x-user-id and x-api-key headers are required',
            },
            id: null,
          });
        }

        // Validate credentials
        const isValid = await this.userManager.validateUser(userId, apiKey);
        if (!isValid) {
          return res.status(401).json({
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'Invalid credentials',
            },
            id: null,
          });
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
          res.status(500).json({
            jsonrpc: '2.0',
            error: {
              code: -32603,
              message: error.message,
            },
            id: null,
          });
        }
      }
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

    this.app.listen(this.port, () => {
      console.log(`Notion MCP HTTP Server (Streamable HTTP) running on port ${this.port}`);
      console.log(`Health check: http://localhost:${this.port}/health`);
      console.log(`MCP endpoint: http://localhost:${this.port}/mcp`);
      console.log(`\nUsage with Claude Code:`);
      console.log(`  claude mcp add --transport http notion \\`);
      console.log(`    --header "X-User-Id: YOUR_USER_ID" \\`);
      console.log(`    --header "X-Api-Key: YOUR_NOTION_KEY" \\`);
      console.log(`    http://localhost:${this.port}/mcp`);
    });
  }

  stop(): void {
    // Cleanup sessions
    for (const [sessionId, session] of this.sessions) {
      session.transport.close();
    }
    this.sessions.clear();
  }
}
