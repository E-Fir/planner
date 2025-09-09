/**
 * @fileoverview Simple error handling utilities
 */

import { logger } from './logger.js';

export class PlannerError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'PlannerError';
  }
}

export function handleError(
  error: unknown,
  operation: string,
  context?: Record<string, unknown>
): PlannerError {
  const contextInfo = { operation, ...context };
  
  if (error instanceof PlannerError) {
    logger.error('PlannerError occurred', { ...contextInfo, error: error.message, code: error.code });
    return error;
  }
  
  if (error instanceof Error) {
    logger.error('Error occurred', { ...contextInfo, error: error.message, stack: error.stack });
    return new PlannerError('UNKNOWN_ERROR', error.message, { originalError: error.name });
  }
  
  logger.error('Unknown error occurred', { ...contextInfo, error: String(error) });
  return new PlannerError('UNKNOWN_ERROR', String(error));
}