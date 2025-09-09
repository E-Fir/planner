/**
 * @fileoverview Configuration management for Task Planner MCP Server
 */

interface Config {
  transport: 'stdio' | 'http';
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  dataDirectory: string;
  defaultPlanFile: string;
}

export const config: Config = {
  transport: (process.env.MCP_TRANSPORT_TYPE as 'stdio' | 'http') || 'stdio',
  logLevel: (process.env.MCP_LOG_LEVEL as 'debug' | 'info' | 'warn' | 'error') || 'info',
  dataDirectory: process.env.PLANNER_DATA_DIR || './data',
  defaultPlanFile: process.env.PLANNER_DEFAULT_FILE || 'tasks.yaml'
};