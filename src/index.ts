#!/usr/bin/env node

/**
 * @fileoverview Main entry point for the Task Planner MCP Server
 */

import dotenv from 'dotenv';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerUpdatePlanTool } from './mcp-server/tools/updatePlan/index.js';
import { registerViewPlanTool } from './mcp-server/tools/viewPlan/index.js';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';

dotenv.config();

async function main(): Promise<void> {
  try {
    const server = new McpServer({
      name: 'task-planner-mcp',
      version: '1.0.0',
    }, {
      capabilities: {
        tools: {},
      },
    });

    await registerUpdatePlanTool(server);
    await registerViewPlanTool(server);

    const transport = new StdioServerTransport();
    
    logger.info('Starting Task Planner MCP Server', {
      transport: config.transport,
      logLevel: config.logLevel
    });
    
    await server.connect(transport);
    
    logger.info('Task Planner MCP Server started successfully');
  } catch (error) {
    logger.error('Failed to start Task Planner MCP Server', { error });
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    logger.error('Unhandled error in main', { error });
    process.exit(1);
  });
}