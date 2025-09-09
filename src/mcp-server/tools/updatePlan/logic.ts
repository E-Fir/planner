/**
 * @fileoverview Core logic for updatePlan tool
 */

import { UpdatePlanInput, UpdatePlanInputSchema, UpdatePlanResponse } from '../../../types/index.js';
import { TaskManager } from '../../../services/task-manager.js';
import { logger } from '../../../utils/logger.js';

export { UpdatePlanInputSchema };
export type { UpdatePlanInput };

export interface UpdatePlanContext {
  operation: string;
  toolName: string;
  requestId?: string;
}

export async function updatePlanLogic(
  params: UpdatePlanInput,
  context: UpdatePlanContext
): Promise<UpdatePlanResponse> {
  logger.debug('Processing updatePlan logic', { 
    ...context, 
    params: {
      id: params.id,
      action: params.action,
      argsKeys: Object.keys(params.args || {})
    }
  });

  const taskManager = new TaskManager();
  
  const result = await taskManager.updatePlan(
    params.id,
    params.action,
    params.args || {}
  );

  logger.debug('UpdatePlan operation completed', {
    ...context,
    success: result.success,
    taskId: result.taskId
  });

  return result;
}