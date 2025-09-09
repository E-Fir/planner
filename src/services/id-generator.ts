/**
 * @fileoverview ID generation utilities for tasks
 */

import { createHash } from 'crypto';

export class IdGenerator {
  static generateTextHash(text: string): string {
    return createHash('sha256')
      .update(text.trim())
      .digest('hex')
      .substring(0, 16);
  }

  static generateTaskId(text: string): string {
    return this.generateTextHash(text);
  }
}