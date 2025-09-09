/**
 * @fileoverview Core logic for viewPlan tool
 */

import * as path from 'path';
import { ViewPlanInput, ViewPlanInputSchema, ViewPlanResponse } from '../../../types/index.js';
import { TaskLoader } from '../../../services/task-loader.js';
import { MarkdownFormatter } from '../../../services/markdown-formatter.js';
import { config } from '../../../config/index.js';
import { logger } from '../../../utils/logger.js';
import { PlannerError } from '../../../utils/error-handler.js';

export { ViewPlanInputSchema };
export type { ViewPlanInput };

export interface ViewPlanContext {
  operation: string;
  toolName: string;
  requestId?: string;
}

export async function viewPlanLogic(
  params: ViewPlanInput,
  context: ViewPlanContext
): Promise<ViewPlanResponse> {
  logger.debug('Processing viewPlan logic', { 
    ...context, 
    params: {
      show_ids: params.show_ids,
      show_completed: params.show_completed,
      max_depth: params.max_depth
    }
  });

  try {
    const taskLoader = new TaskLoader();
    const filePath = path.join(config.dataDirectory, config.defaultPlanFile);
    
    let taskTree;
    try {
      taskTree = await taskLoader.loadTaskFile(filePath);
      logger.debug('Task file loaded successfully', { ...context, filePath });
    } catch (error) {
      if (error instanceof PlannerError && error.code === 'TASK_LOAD_ERROR') {
        logger.info('No task file found, returning empty list', { ...context, filePath });
        return {
          success: true,
          markdown: '<!-- No tasks found -->',
          metadata: {
            total_tasks: 0,
            completed_tasks: 0,
            depth_reached: 0
          }
        };
      }
      throw error;
    }

    const formatter = new MarkdownFormatter();
    const result = formatter.formatTaskTree(taskTree, params);

    logger.debug('ViewPlan operation completed', {
      ...context,
      metadata: result.metadata
    });

    return {
      success: true,
      markdown: result.markdown,
      metadata: result.metadata
    };
  } catch (error) {
    logger.error('ViewPlan logic error', { ...context, error });
    throw error;
  }
}