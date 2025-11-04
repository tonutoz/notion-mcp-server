import { Client } from '@notionhq/client';
import { NotionPage, NotionDatabase, SearchParams } from './types.js';

export class NotionClientWrapper {
  private client: Client;

  constructor(notionApiKey: string) {
    this.client = new Client({ auth: notionApiKey });
  }

  async searchPages(params: SearchParams = {}): Promise<NotionPage[]> {
    const response = await this.client.search({
      query: params.query,
      filter: params.filter || { property: 'object', value: 'page' },
      sort: params.sort,
      page_size: params.page_size || 100,
    });

    return response.results.map((page: any) => ({
      id: page.id,
      title: this.extractTitle(page),
      url: page.url,
      createdTime: page.created_time,
      lastEditedTime: page.last_edited_time,
    }));
  }

  async searchDatabases(params: SearchParams = {}): Promise<NotionDatabase[]> {
    const response = await this.client.search({
      query: params.query,
      filter: { property: 'object', value: 'database' },
      sort: params.sort,
      page_size: params.page_size || 100,
    });

    return response.results.map((db: any) => ({
      id: db.id,
      title: this.extractTitle(db),
      url: db.url,
      properties: db.properties,
    }));
  }

  async getPage(pageId: string): Promise<any> {
    return await this.client.pages.retrieve({ page_id: pageId });
  }

  async getPageContent(pageId: string): Promise<any> {
    const blocks = await this.client.blocks.children.list({
      block_id: pageId,
      page_size: 100,
    });
    return blocks.results;
  }

  async createPage(params: {
    parent: { database_id: string } | { page_id: string };
    properties: Record<string, any>;
    children?: any[];
  }): Promise<any> {
    return await this.client.pages.create(params);
  }

  async updatePage(pageId: string, properties: Record<string, any>): Promise<any> {
    return await this.client.pages.update({
      page_id: pageId,
      properties,
    });
  }

  async appendBlockChildren(blockId: string, children: any[]): Promise<any> {
    return await this.client.blocks.children.append({
      block_id: blockId,
      children,
    });
  }

  async queryDatabase(databaseId: string, filter?: any, sorts?: any[]): Promise<any> {
    return await this.client.databases.query({
      database_id: databaseId,
      filter,
      sorts,
    });
  }

  async getDatabase(databaseId: string): Promise<any> {
    return await this.client.databases.retrieve({ database_id: databaseId });
  }

  private extractTitle(item: any): string {
    if (item.properties?.title?.title?.[0]?.plain_text) {
      return item.properties.title.title[0].plain_text;
    }
    if (item.properties?.Name?.title?.[0]?.plain_text) {
      return item.properties.Name.title[0].plain_text;
    }
    if (item.title?.[0]?.plain_text) {
      return item.title[0].plain_text;
    }
    return 'Untitled';
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.client.search({ page_size: 1 });
      return true;
    } catch (error) {
      return false;
    }
  }
}
