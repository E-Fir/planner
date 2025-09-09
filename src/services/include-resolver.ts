/**
 * @fileoverview Resolves @include directives in YAML structures
 */

import * as yaml from 'js-yaml';
import * as fs from 'fs/promises';
import * as path from 'path';
import { YamlTaskStructure, YamlTaskValue } from '../types/index.js';
import { logger } from '../utils/logger.js';
import { PlannerError } from '../utils/error-handler.js';

export class IncludeResolver {
  private processedFiles = new Set<string>();
  
  async resolveIncludes(
    structure: YamlTaskStructure,
    basePath: string = process.cwd()
  ): Promise<YamlTaskStructure> {
    this.processedFiles.clear();
    return this.resolveStructureIncludes(structure, basePath);
  }

  private async resolveStructureIncludes(
    structure: YamlTaskStructure,
    basePath: string
  ): Promise<YamlTaskStructure> {
    const resolved: YamlTaskStructure = {};

    for (const [key, value] of Object.entries(structure)) {
      resolved[key] = await this.resolveValue(value, basePath);
    }

    return resolved;
  }

  private async resolveValue(
    value: YamlTaskValue,
    basePath: string
  ): Promise<YamlTaskValue> {
    if (typeof value === 'string') {
      if (value.startsWith('@include ')) {
        const filePath = value.replace('@include ', '').trim();
        return await this.loadInclude(filePath, basePath);
      }
      return value;
    }

    if (Array.isArray(value)) {
      const resolved: (string | YamlTaskStructure)[] = [];
      for (const item of value) {
        const resolvedItem = await this.resolveValue(item, basePath);
        if (typeof resolvedItem === 'string' || (typeof resolvedItem === 'object' && !Array.isArray(resolvedItem))) {
          resolved.push(resolvedItem);
        }
      }
      return resolved;
    }

    if (typeof value === 'object' && value !== null) {
      return await this.resolveStructureIncludes(value, basePath);
    }

    return value;
  }

  private async loadInclude(
    filePath: string,
    basePath: string
  ): Promise<YamlTaskStructure> {
    const fullPath = path.resolve(basePath, filePath);
    const normalizedPath = path.normalize(fullPath);

    if (this.processedFiles.has(normalizedPath)) {
      throw new PlannerError(
        'CIRCULAR_INCLUDE',
        `Circular include detected: ${filePath}`,
        { filePath, normalizedPath }
      );
    }

    this.processedFiles.add(normalizedPath);

    try {
      const fileContent = await fs.readFile(normalizedPath, 'utf-8');
      const parsed = yaml.load(fileContent) as YamlTaskStructure;
      
      logger.debug('Loaded include file', { filePath, normalizedPath });
      
      const newBasePath = path.dirname(normalizedPath);
      return await this.resolveStructureIncludes(parsed, newBasePath);
    } catch (error) {
      if (error instanceof PlannerError) {
        throw error;
      }
      
      throw new PlannerError(
        'INCLUDE_LOAD_ERROR',
        `Failed to load include file: ${filePath}`,
        { filePath, normalizedPath, error: String(error) }
      );
    } finally {
      this.processedFiles.delete(normalizedPath);
    }
  }
}