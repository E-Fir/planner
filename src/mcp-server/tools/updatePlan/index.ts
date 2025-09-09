/**
 * @fileoverview updatePlan tool registration
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { UpdatePlanInputSchema } from '../../../types/index.js';
import { updatePlanLogic, UpdatePlanContext } from './logic.js';
import { handleError } from '../../../utils/error-handler.js';
import { logger } from '../../../utils/logger.js';

export const registerUpdatePlanTool = async (server: McpServer): Promise<void> => {
  const toolName = 'update_plan';
  const toolDescription = 'Update task planner - create, update, remove, or mark tasks as done';

  logger.info(`Registering tool: '${toolName}'`);

  try {
    server.tool(
      toolName,
      toolDescription,
      UpdatePlanInputSchema.shape,
      async (params: Record<string, unknown>): Promise<CallToolResult> => {
        let validatedParams = UpdatePlanInputSchema.parse(params);
        const context: UpdatePlanContext = {
          operation: 'HandleUpdatePlan',
          toolName: toolName,
          requestId: `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        };

        // For 'new' action, if no text is provided in args, use id as text
        if (validatedParams.action === 'new' && (!validatedParams.args || !validatedParams.args.text)) {
          validatedParams = {
            ...validatedParams,
            args: {
              ...validatedParams.args,
              text: validatedParams.id
            }
          };
        }

        try {
          const result = await updatePlanLogic(validatedParams, context);
          
          return {
            content: [
              { type: 'text', text: JSON.stringify(result, null, 2) }
            ],
            isError: false,
          };
        } catch (error) {
          const handledError = handleError(error, 'updatePlanHandler', { 
            context, 
            input: validatedParams 
          });

          logger.error('UpdatePlan tool error', {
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