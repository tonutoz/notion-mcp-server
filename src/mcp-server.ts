import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { NotionClientWrapper } from './notion-client.js';
import { UserManager } from './user-manager.js';

export class NotionMCPServer {
  private server: Server;
  private userManager: UserManager;
  private notionClients: Map<string, NotionClientWrapper> = new Map();
  private notionApiKey: string;
  private userId: string;

  constructor() {
    this.server = new Server(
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

    // Read credentials from environment variables
    this.notionApiKey = process.env.NOTION_API_KEY || '';
    this.userId = process.env.USER_ID || '';

    if (!this.notionApiKey) {
      console.error('Error: NOTION_API_KEY environment variable is required');
    }

    this.userManager = new UserManager();
    this.setupHandlers();
  }

  private getNotionClient(userId: string, apiKey: string): NotionClientWrapper {
    const cacheKey = `${userId}:${apiKey}`;
    if (!this.notionClients.has(cacheKey)) {
      this.notionClients.set(cacheKey, new NotionClientWrapper(apiKey));
    }
    return this.notionClients.get(cacheKey)!;
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: 'search_pages',
          description: 'Search for Notion pages',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query',
              },
              page_size: {
                type: 'number',
                description: 'Number of results to return (max 100)',
                default: 10,
              },
            },
          },
        },
        {
          name: 'search_databases',
          description: 'Search for Notion databases',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query',
              },
              page_size: {
                type: 'number',
                description: 'Number of results to return (max 100)',
                default: 10,
              },
            },
          },
        },
        {
          name: 'get_page',
          description: 'Get a specific Notion page by ID',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: {
                type: 'string',
                description: 'The ID of the page',
              },
            },
            required: ['page_id'],
          },
        },
        {
          name: 'get_page_content',
          description: 'Get the content blocks of a Notion page',
          inputSchema: {
            type: 'object',
            properties: {
              page_id: {
                type: 'string',
                description: 'The ID of the page',
              },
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
              parent: {
                type: 'object',
                description: 'Parent page or database',
                properties: {
                  page_id: { type: 'string' },
                  database_id: { type: 'string' },
                },
              },
              title: {
                type: 'string',
                description: 'Page title',
              },
              content: {
                type: 'array',
                description: 'Page content blocks',
              },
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
              page_id: {
                type: 'string',
                description: 'The ID of the page',
              },
              blocks: {
                type: 'array',
                description: 'Content blocks to append',
              },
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
              database_id: {
                type: 'string',
                description: 'The ID of the database',
              },
              filter: {
                type: 'object',
                description: 'Filter criteria',
              },
              sorts: {
                type: 'array',
                description: 'Sort criteria',
              },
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
              database_id: {
                type: 'string',
                description: 'The ID of the database',
              },
            },
            required: ['database_id'],
          },
        },
      ],
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      // Use credentials from environment variables
      if (!this.notionApiKey) {
        throw new Error('NOTION_API_KEY not configured');
      }

      const notionClient = this.getNotionClient(this.userId, this.notionApiKey);

      try {
        switch (name) {
          case 'search_pages': {
            const results = await notionClient.searchPages({
              query: (args as any).query,
              page_size: (args as any).page_size,
            });
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(results, null, 2),
                },
              ],
            };
          }

          case 'search_databases': {
            const results = await notionClient.searchDatabases({
              query: (args as any).query,
              page_size: (args as any).page_size,
            });
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(results, null, 2),
                },
              ],
            };
          }

          case 'get_page': {
            const page = await notionClient.getPage((args as any).page_id);
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(page, null, 2),
                },
              ],
            };
          }

          case 'get_page_content': {
            const content = await notionClient.getPageContent((args as any).page_id);
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(content, null, 2),
                },
              ],
            };
          }

          case 'create_page': {
            const { parent, title, content } = args as any;
            const properties: any = {
              title: {
                title: [{ text: { content: title } }],
              },
            };

            const page = await notionClient.createPage({
              parent,
              properties,
              children: content || [],
            });

            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(page, null, 2),
                },
              ],
            };
          }

          case 'append_blocks': {
            const { page_id, blocks } = args as any;
            const result = await notionClient.appendBlockChildren(page_id, blocks);
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(result, null, 2),
                },
              ],
            };
          }

          case 'query_database': {
            const { database_id, filter, sorts } = args as any;
            const results = await notionClient.queryDatabase(database_id, filter, sorts);
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(results, null, 2),
                },
              ],
            };
          }

          case 'get_database': {
            const db = await notionClient.getDatabase((args as any).database_id);
            return {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(db, null, 2),
                },
              ],
            };
          }

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error: any) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error.message}`,
            },
          ],
          isError: true,
        };
      }
    });

    // List resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [],
    }));

    // Read resource
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      throw new Error('Resource reading not implemented');
    });
  }

  async start(): Promise<void> {
    await this.userManager.initialize();
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Notion MCP Server started');
  }
}
