import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { NotionClientWrapper } from './notion-client.js';
import { UserManager } from './user-manager.js';
import * as http from 'http';
import * as url from 'url';

interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  notionApiKey?: string;
  isAlive?: boolean;
}

export class NotionWebSocketServer {
  private app: express.Application;
  private httpServer: http.Server;
  private wss: WebSocketServer;
  private userManager: UserManager;
  private notionClients: Map<string, NotionClientWrapper> = new Map();
  private port: number;

  constructor(port: number = 3000) {
    this.port = port;
    this.app = express();
    this.httpServer = http.createServer(this.app);
    this.wss = new WebSocketServer({ noServer: true });
    this.userManager = new UserManager();

    this.setupRoutes();
    this.setupWebSocket();
  }

  private setupRoutes(): void {
    this.app.use(express.json());

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // Get server info
    this.app.get('/info', (req, res) => {
      res.json({
        name: 'notion-mcp-server',
        version: '1.0.0',
        protocol: 'WebSocket',
        capabilities: ['tools', 'resources'],
      });
    });

    // Register new user (public endpoint)
    this.app.post('/register', async (req, res) => {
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
          instructions: 'Save this userId and your notionApiKey for authentication',
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    // Test authentication
    this.app.post('/auth/test', async (req, res) => {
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
  }

  private setupWebSocket(): void {
    // Handle WebSocket upgrade
    this.httpServer.on('upgrade', async (request, socket, head) => {
      try {
        const { query } = url.parse(request.url || '', true);
        const userId = query.userId as string;
        const apiKey = query.apiKey as string;

        if (!userId || !apiKey) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        // Validate credentials
        const isValid = await this.userManager.validateUser(userId, apiKey);
        if (!isValid) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        // Upgrade to WebSocket
        this.wss.handleUpgrade(request, socket, head, (ws: AuthenticatedWebSocket) => {
          ws.userId = userId;
          ws.notionApiKey = apiKey;
          ws.isAlive = true;

          this.wss.emit('connection', ws, request);
        });
      } catch (error) {
        console.error('WebSocket upgrade error:', error);
        socket.write('HTTP/1.1 500 Internal Server Error\r\n\r\n');
        socket.destroy();
      }
    });

    // Handle WebSocket connections
    this.wss.on('connection', (ws: AuthenticatedWebSocket) => {
      console.log(`Client connected: ${ws.userId}`);

      // Update last access
      if (ws.userId) {
        this.userManager.updateLastAccess(ws.userId);
      }

      // Create MCP server instance for this connection
      const mcpServer = this.createMCPServer(ws.userId!, ws.notionApiKey!);

      // Handle messages
      ws.on('message', async (data: Buffer) => {
        try {
          const message = JSON.parse(data.toString());

          // Route message to MCP server
          const response = await this.handleMCPMessage(mcpServer, message, ws.userId!, ws.notionApiKey!);

          ws.send(JSON.stringify(response));
        } catch (error: any) {
          console.error('Message handling error:', error);
          ws.send(JSON.stringify({
            jsonrpc: '2.0',
            error: {
              code: -32603,
              message: error.message,
            },
            id: null,
          }));
        }
      });

      // Handle ping/pong for keepalive
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('close', () => {
        console.log(`Client disconnected: ${ws.userId}`);
      });

      ws.on('error', (error) => {
        console.error(`WebSocket error for ${ws.userId}:`, error);
      });

      // Send welcome message
      ws.send(JSON.stringify({
        type: 'welcome',
        message: 'Connected to Notion MCP Server',
        userId: ws.userId,
      }));
    });

    // Keepalive ping
    const interval = setInterval(() => {
      this.wss.clients.forEach((ws: AuthenticatedWebSocket) => {
        if (ws.isAlive === false) {
          return ws.terminate();
        }
        ws.isAlive = false;
        ws.ping();
      });
    }, 30000);

    this.wss.on('close', () => {
      clearInterval(interval);
    });
  }

  private createMCPServer(userId: string, apiKey: string): Server {
    const server = new Server(
      {
        name: 'notion-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    this.setupMCPHandlers(server, userId, apiKey);
    return server;
  }

  private getNotionClient(userId: string, apiKey: string): NotionClientWrapper {
    const cacheKey = `${userId}:${apiKey}`;
    if (!this.notionClients.has(cacheKey)) {
      this.notionClients.set(cacheKey, new NotionClientWrapper(apiKey));
    }
    return this.notionClients.get(cacheKey)!;
  }

  private setupMCPHandlers(server: Server, userId: string, apiKey: string): void {
    const notionClient = this.getNotionClient(userId, apiKey);

    // List tools
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'search_pages',
          description: 'Search for Notion pages',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Search query' },
              page_size: { type: 'number', description: 'Number of results (max 100)', default: 10 },
            },
          },
        },
        {
          name: 'search_databases',
          description: 'Search for Notion databases',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Search query' },
              page_size: { type: 'number', description: 'Number of results (max 100)', default: 10 },
            },
          },
        },
        {
          name: 'get_page',
          description: 'Get a specific Notion page by ID',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: { type: 'string', description: 'Page ID' },
            },
            required: ['page_id'],
          },
        },
        {
          name: 'get_page_content',
          description: 'Get the content blocks of a page',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: { type: 'string', description: 'Page ID' },
            },
            required: ['page_id'],
          },
        },
        {
          name: 'create_page',
          description: 'Create a new Notion page',
          inputSchema: {
            type: 'object',
            properties: {
              parent: { type: 'object', description: 'Parent page or database' },
              title: { type: 'string', description: 'Page title' },
              content: { type: 'array', description: 'Content blocks' },
            },
            required: ['parent', 'title'],
          },
        },
        {
          name: 'append_blocks',
          description: 'Append content blocks to a page',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: { type: 'string', description: 'Page ID' },
              blocks: { type: 'array', description: 'Content blocks' },
            },
            required: ['page_id', 'blocks'],
          },
        },
        {
          name: 'query_database',
          description: 'Query a Notion database',
          inputSchema: {
            type: 'object',
            properties: {
              database_id: { type: 'string', description: 'Database ID' },
              filter: { type: 'object', description: 'Filter criteria' },
              sorts: { type: 'array', description: 'Sort criteria' },
            },
            required: ['database_id'],
          },
        },
        {
          name: 'get_database',
          description: 'Get database schema and properties',
          inputSchema: {
            type: 'object',
            properties: {
              database_id: { type: 'string', description: 'Database ID' },
            },
            required: ['database_id'],
          },
        },
      ],
    }));

    // Handle tool calls
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'search_pages':
            const pages = await notionClient.searchPages({
              query: (args as any).query,
              page_size: (args as any).page_size,
            });
            return { content: [{ type: 'text', text: JSON.stringify(pages, null, 2) }] };

          case 'search_databases':
            const dbs = await notionClient.searchDatabases({
              query: (args as any).query,
              page_size: (args as any).page_size,
            });
            return { content: [{ type: 'text', text: JSON.stringify(dbs, null, 2) }] };

          case 'get_page':
            const page = await notionClient.getPage((args as any).page_id);
            return { content: [{ type: 'text', text: JSON.stringify(page, null, 2) }] };

          case 'get_page_content':
            const content = await notionClient.getPageContent((args as any).page_id);
            return { content: [{ type: 'text', text: JSON.stringify(content, null, 2) }] };

          case 'create_page':
            const { parent, title, content: pageContent } = args as any;
            const newPage = await notionClient.createPage({
              parent,
              properties: { title: { title: [{ text: { content: title } }] } },
              children: pageContent || [],
            });
            return { content: [{ type: 'text', text: JSON.stringify(newPage, null, 2) }] };

          case 'append_blocks':
            const appendResult = await notionClient.appendBlockChildren(
              (args as any).page_id,
              (args as any).blocks
            );
            return { content: [{ type: 'text', text: JSON.stringify(appendResult, null, 2) }] };

          case 'query_database':
            const queryResult = await notionClient.queryDatabase(
              (args as any).database_id,
              (args as any).filter,
              (args as any).sorts
            );
            return { content: [{ type: 'text', text: JSON.stringify(queryResult, null, 2) }] };

          case 'get_database':
            const db = await notionClient.getDatabase((args as any).database_id);
            return { content: [{ type: 'text', text: JSON.stringify(db, null, 2) }] };

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error: any) {
        return {
          content: [{ type: 'text', text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    });

    // List resources
    server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [],
    }));

    // Read resource
    server.setRequestHandler(ReadResourceRequestSchema, async () => {
      throw new Error('Resource reading not implemented');
    });
  }

  private async handleMCPMessage(
    server: Server,
    message: any,
    userId: string,
    apiKey: string
  ): Promise<any> {
    const notionClient = this.getNotionClient(userId, apiKey);

    try {
      // Handle JSON-RPC request
      if (!message.jsonrpc || message.jsonrpc !== '2.0') {
        throw new Error('Invalid JSON-RPC version');
      }

      let result;

      switch (message.method) {
        case 'tools/list':
          result = await this.handleListTools();
          break;

        case 'tools/call':
          result = await this.handleToolCall(message.params, notionClient);
          break;

        case 'resources/list':
          result = { resources: [] };
          break;

        case 'resources/read':
          throw new Error('Resource reading not implemented');

        default:
          throw new Error(`Unknown method: ${message.method}`);
      }

      return {
        jsonrpc: '2.0',
        id: message.id,
        result,
      };
    } catch (error: any) {
      return {
        jsonrpc: '2.0',
        id: message.id,
        error: {
          code: -32603,
          message: error.message,
        },
      };
    }
  }

  private async handleListTools(): Promise<any> {
    return {
      tools: [
        {
          name: 'search_pages',
          description: 'Search for Notion pages',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Search query' },
              page_size: { type: 'number', description: 'Number of results (max 100)', default: 10 },
            },
          },
        },
        {
          name: 'search_databases',
          description: 'Search for Notion databases',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Search query' },
              page_size: { type: 'number', description: 'Number of results (max 100)', default: 10 },
            },
          },
        },
        {
          name: 'get_page',
          description: 'Get a specific Notion page by ID',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: { type: 'string', description: 'Page ID' },
            },
            required: ['page_id'],
          },
        },
        {
          name: 'get_page_content',
          description: 'Get the content blocks of a page',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: { type: 'string', description: 'Page ID' },
            },
            required: ['page_id'],
          },
        },
        {
          name: 'create_page',
          description: 'Create a new Notion page',
          inputSchema: {
            type: 'object',
            properties: {
              parent: { type: 'object', description: 'Parent page or database' },
              title: { type: 'string', description: 'Page title' },
              content: { type: 'array', description: 'Content blocks' },
            },
            required: ['parent', 'title'],
          },
        },
        {
          name: 'append_blocks',
          description: 'Append content blocks to a page',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: { type: 'string', description: 'Page ID' },
              blocks: { type: 'array', description: 'Content blocks' },
            },
            required: ['page_id', 'blocks'],
          },
        },
        {
          name: 'query_database',
          description: 'Query a Notion database',
          inputSchema: {
            type: 'object',
            properties: {
              database_id: { type: 'string', description: 'Database ID' },
              filter: { type: 'object', description: 'Filter criteria' },
              sorts: { type: 'array', description: 'Sort criteria' },
            },
            required: ['database_id'],
          },
        },
        {
          name: 'get_database',
          description: 'Get database schema and properties',
          inputSchema: {
            type: 'object',
            properties: {
              database_id: { type: 'string', description: 'Database ID' },
            },
            required: ['database_id'],
          },
        },
      ],
    };
  }

  private async handleToolCall(params: any, notionClient: NotionClientWrapper): Promise<any> {
    const { name, arguments: args } = params;

    switch (name) {
      case 'search_pages':
        const pages = await notionClient.searchPages({
          query: args.query,
          page_size: args.page_size,
        });
        return { content: [{ type: 'text', text: JSON.stringify(pages, null, 2) }] };

      case 'search_databases':
        const dbs = await notionClient.searchDatabases({
          query: args.query,
          page_size: args.page_size,
        });
        return { content: [{ type: 'text', text: JSON.stringify(dbs, null, 2) }] };

      case 'get_page':
        const page = await notionClient.getPage(args.page_id);
        return { content: [{ type: 'text', text: JSON.stringify(page, null, 2) }] };

      case 'get_page_content':
        const content = await notionClient.getPageContent(args.page_id);
        return { content: [{ type: 'text', text: JSON.stringify(content, null, 2) }] };

      case 'create_page':
        const newPage = await notionClient.createPage({
          parent: args.parent,
          properties: { title: { title: [{ text: { content: args.title } }] } },
          children: args.content || [],
        });
        return { content: [{ type: 'text', text: JSON.stringify(newPage, null, 2) }] };

      case 'append_blocks':
        const appendResult = await notionClient.appendBlockChildren(args.page_id, args.blocks);
        return { content: [{ type: 'text', text: JSON.stringify(appendResult, null, 2) }] };

      case 'query_database':
        const queryResult = await notionClient.queryDatabase(
          args.database_id,
          args.filter,
          args.sorts
        );
        return { content: [{ type: 'text', text: JSON.stringify(queryResult, null, 2) }] };

      case 'get_database':
        const db = await notionClient.getDatabase(args.database_id);
        return { content: [{ type: 'text', text: JSON.stringify(db, null, 2) }] };

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  async start(): Promise<void> {
    await this.userManager.initialize();

    this.httpServer.listen(this.port, () => {
      console.log(`Notion MCP WebSocket Server running on port ${this.port}`);
      console.log(`Health check: http://localhost:${this.port}/health`);
      console.log(`WebSocket: ws://localhost:${this.port}?userId=xxx&apiKey=xxx`);
    });
  }

  stop(): void {
    this.wss.close();
    this.httpServer.close();
  }
}
