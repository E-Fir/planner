/**
 * @fileoverview viewPlan tool registration
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { ViewPlanInputSchema } from '../../../types/index.js';
import { viewPlanLogic, ViewPlanContext } from './logic.js';
import { handleError } from '../../../utils/error-handler.js';
import { logger } from '../../../utils/logger.js';

export const registerViewPlanTool = async (server: McpServer): Promise<void> => {
  const toolName = 'view_plan';
  const toolDescription = 'View tasks as markdown list with checkboxes';

  logger.info(`Registering tool: '${toolName}'`);

  try {
    server.tool(
      toolName,
      toolDescription,
      ViewPlanInputSchema.shape,
      async (params: Record<string, unknown>): Promise<CallToolResult> => {
        const validatedParams = ViewPlanInputSchema.parse(params);
        const context: ViewPlanContext = {
          operation: 'HandleViewPlan',
          toolName: toolName,
          requestId: `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        };

        try {
          const result = await viewPlanLogic(validatedParams, context);
          
          return {
            content: [
              { type: 'text', text: result.markdown }
            ],
            isError: false,
          };
        } catch (error) {
          const handledError = handleError(error, 'viewPlanHandler', { 
            context, 
            input: validatedParams 
          });

          logger.error('ViewPlan tool error', {
            ...context,
            error: handledError.message,
            code: handledError.code
          });

          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  success: false,
                  message: handledError.message,
                  error: {
                    code: handledError.code,
                    details: handledError.details,
                  },
                }, null, 2),
              },
            ],
            isError: true,
          };
        }
      },
    );

    logger.info(`Tool '${toolName}' registered successfully`);
  } catch (error) {
    const handledError = handleError(error, `RegisteringTool_${toolName}`);
    logger.error(`Failed to register tool '${toolName}'`, { 
      error: handledError.message,
      code: handledError.code 
    });
    throw handledError;
  }
};