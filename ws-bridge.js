#!/usr/bin/env node

/**
 * WebSocket to stdio bridge for Claude Code
 *
 * This script connects to a WebSocket MCP server and bridges
 * the communication to stdin/stdout for Claude Code compatibility.
 *
 * Usage: node ws-bridge.js <userId> <apiKey> <serverUrl>
 * Example: node ws-bridge.js abc123 secret_xxx wss://mcp.example.com
 */

import WebSocket from 'ws';

const [userId, apiKey, serverUrl] = process.argv.slice(2);

if (!userId || !apiKey || !serverUrl) {
  console.error('Error: Missing required arguments\n');
  console.error('Usage: node ws-bridge.js <userId> <apiKey> <serverUrl>');
  console.error('Example: node ws-bridge.js abc123 secret_xxx wss://mcp.example.com');
  process.exit(1);
}

// Validate URL
let wsUrl;
try {
  wsUrl = new URL(serverUrl);
  if (!wsUrl.protocol.startsWith('ws')) {
    throw new Error('URL must use ws:// or wss:// protocol');
  }
} catch (error) {
  console.error(`Error: Invalid server URL: ${error.message}`);
  process.exit(1);
}

// Add authentication parameters
wsUrl.searchParams.set('userId', userId);
wsUrl.searchParams.set('apiKey', apiKey);

console.error(`Connecting to ${serverUrl}...`);

const ws = new WebSocket(wsUrl.toString());

ws.on('open', () => {
  console.error('✓ Connected to Notion MCP Server\n');

  // Forward stdin to WebSocket
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (data) => {
    try {
      // Validate JSON before sending
      JSON.parse(data);
      ws.send(data);
    } catch (error) {
      console.error(`Error: Invalid JSON input: ${error.message}`);
    }
  });

  process.stdin.on('end', () => {
    console.error('stdin closed, closing connection');
    ws.close();
  });
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data.toString());

    // Skip welcome messages (not part of MCP protocol)
    if (message.type === 'welcome') {
      console.error(`Server: ${message.message}`);
      return;
    }

    // Forward MCP messages to stdout
    process.stdout.write(JSON.stringify(message) + '\n');
  } catch (error) {
    console.error(`Error: Failed to parse message: ${error.message}`);
  }
});

ws.on('close', (code, reason) => {
  console.error(`\nConnection closed: ${code} ${reason || ''}`);
  process.exit(0);
});

ws.on('error', (error) => {
  console.error(`\nWebSocket error: ${error.message}`);
  process.exit(1);
});

// Handle process termination
process.on('SIGINT', () => {
  console.error('\nClosing connection...');
  ws.close();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.error('\nClosing connection...');
  ws.close();
  process.exit(0);
});
