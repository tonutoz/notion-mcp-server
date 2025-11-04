#!/usr/bin/env node

import { UserManager } from './user-manager.js';
import { NotionClientWrapper } from './notion-client.js';
import * as readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function main() {
  console.log('=== Notion MCP Server - User Registration ===\n');

  const apiKey = await question('Enter your Notion API key: ');

  if (!apiKey || apiKey.trim() === '') {
    console.error('Error: API key is required');
    process.exit(1);
  }

  console.log('\nTesting Notion API connection...');
  const client = new NotionClientWrapper(apiKey);
  const isValid = await client.testConnection();

  if (!isValid) {
    console.error('Error: Invalid Notion API key or connection failed');
    process.exit(1);
  }

  console.log('Connection successful!\n');

  const userManager = new UserManager();
  await userManager.initialize();

  const userId = await userManager.addUser(apiKey);

  console.log('\n=== Registration Complete ===');
  console.log(`User ID: ${userId}`);
  console.log('\nSave this User ID! You will need it to configure Claude Code.');
  console.log('\nConfiguration for Claude Code:');
  console.log(JSON.stringify({
    mcpServers: {
      notion: {
        command: 'node',
        args: ['path/to/notion-mcp-server/dist/index.js'],
        env: {
          NOTION_API_KEY: apiKey,
          USER_ID: userId,
        },
      },
    },
  }, null, 2));

  rl.close();
}

main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
