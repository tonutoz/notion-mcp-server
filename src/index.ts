#!/usr/bin/env node

import { NotionMCPServer } from './mcp-server.js';

async function main() {
  const server = new NotionMCPServer();

  process.on('SIGINT', () => {
    console.error('Shutting down...');
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.error('Shutting down...');
    process.exit(0);
  });

  await server.start();
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
