/**
 * @fileoverview YAML task file loading and saving
 */

import * as yaml from 'js-yaml';
import * as fs from 'fs/promises';
import * as path from 'path';
import { 
  YamlTaskStructure, 
  YamlTaskValue, 
  YamlRootStructure, 
  TaskNode, 
  TaskTree,
  TaskMetadataEntry
} from '../types/index.js';
import { IncludeResolver } from './include-resolver.js';
import { IdGenerator } from './id-generator.js';
import { logger } from '../utils/logger.js';
import { PlannerError } from '../utils/error-handler.js';

export class TaskLoader {
  private includeResolver = new IncludeResolver();

  async loadTaskFile(filePath: string): Promise<TaskTree> {
    try {
      const fullPath = path.resolve(filePath);
      const fileContent = await fs.readFile(fullPath, 'utf-8');
      const parsed = yaml.load(fileContent) as YamlRootStructure;
      
      logger.debug('Loaded YAML file', { filePath: fullPath });
      
      const resolved = await this.resolveRootIncludes(parsed, path.dirname(fullPath));
      const taskTree = this.convertToTaskTree(resolved);
      
      // Load metadata to set completed status
      await this.loadMetadata(taskTree, path.dirname(fullPath));
      
      // Debug log the final structure
      logger.debug('Final task tree after loading', {
        rootTasks: taskTree.tasks.map(t => ({
          id: t.id,
          text: t.text,
          childrenCount: t.children.length,
          hasChildren: t.children.length > 0
        }))
      });
      
      return taskTree;
    } catch (error) {
      if (error instanceof PlannerError) {
        throw error;
      }
      
      throw new PlannerError(
        'TASK_LOAD_ERROR',
        `Failed to load task file: ${filePath}`,
        { filePath, error: String(error) }
      );
    }
  }

  private async loadMetadata(taskTree: TaskTree, basePath: string): Promise<void> {
    const metadataFilePath = path.join(basePath, 'metadata.yaml');
    
    try {
      const metadataContent = await fs.readFile(metadataFilePath, 'utf-8');
      if (metadataContent.trim() === '') {
        return; // Empty file
      }
      
      const metadata = yaml.load(metadataContent) as Record<string, TaskMetadataEntry>;
      
      // Update completed status for tasks based on metadata
      this.updateTaskCompletion(taskTree.tasks, metadata);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        logger.warn('Error reading metadata file', { error });
      }
      // File doesn't exist or is invalid, continue without metadata
    }
  }

  private updateTaskCompletion(tasks: TaskNode[], metadata: Record<string, TaskMetadataEntry>): void {
    for (const task of tasks) {
      if (metadata[task.text]) {
        task.completed = metadata[task.text].done;
      }
      
      // Recursively process children
      this.updateTaskCompletion(task.children, metadata);
    }
  }

  private async resolveRootIncludes(rootStructure: YamlRootStructure, basePath: string): Promise<YamlRootStructure> {
    const resolved: YamlRootStructure = [];
    
    for (const item of rootStructure) {
      if (typeof item === 'string' && item.startsWith('@include ')) {
        const included = await this.includeResolver.resolveIncludes({ temp: item }, basePath);
        if (Array.isArray(included.temp)) {
          resolved.push(...included.temp);
        } else {
          resolved.push(included.temp);
        }
      } else if (typeof item === 'string') {
        resolved.push(item);
      } else {
        const resolvedItem = await this.includeResolver.resolveIncludes(item, basePath);
        resolved.push(resolvedItem);
      }
    }
    
    return resolved;
  }

  async saveTaskFile(filePath: string, taskTree: TaskTree): Promise<void> {
    try {
      const yamlStructure = this.convertToYamlStructure(taskTree);
      const yamlContent = yaml.dump(yamlStructure, {
        indent: 2,
        lineWidth: 120,
        quotingType: '"',
        forceQuotes: false
      });
      
      const fullPath = path.resolve(filePath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, yamlContent, 'utf-8');
      
      logger.info('Saved task file', { filePath: fullPath });
    } catch (error) {
      throw new PlannerError(
        'TASK_SAVE_ERROR',
        `Failed to save task file: ${filePath}`,
        { filePath, error: String(error) }
      );
    }
  }

  private convertToTaskTree(rootStructure: YamlRootStructure): TaskTree {
    const taskTree: TaskTree = {
      tasks: this.convertValue(rootStructure)
    };
    
    // Log the loaded structure for debugging
    logger.debug('Loaded task tree', {
      rootTasks: taskTree.tasks.map(t => ({
        id: t.id,
        text: t.text,
        hasChildren: t.children.length > 0,
        childrenCount: t.children.length
      }))
    });
    
    return taskTree;
  }

  private convertValue(value: YamlTaskValue, parent?: TaskNode): TaskNode[] {
    if (typeof value === 'string') {
      const id = IdGenerator.generateTaskId(value);
      const task: TaskNode = {
        id,
        text: value,
        children: [],
        parent,
        completed: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      return [task];
    }

    if (Array.isArray(value)) {
      const tasks: TaskNode[] = [];
      for (const item of value) {
        tasks.push(...this.convertValue(item, parent));
      }
      return tasks;
    }

    if (typeof value === 'object' && value !== null) {
      const tasks: TaskNode[] = [];
      for (const [key, subValue] of Object.entries(value)) {
        const id = IdGenerator.generateTaskId(key);
        const task: TaskNode = {
          id,
          text: key,
          children: [],
          parent,
          completed: false,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        
        const subTasks = this.convertValue(subValue, task);
        task.children = subTasks;
        subTasks.forEach(child => {
          child.parent = task;
        });
        
        tasks.push(task);
      }
      return tasks;
    }

    return [];
  }

  private convertToYamlStructure(taskTree: TaskTree): YamlRootStructure {
    return this.convertTasksToYaml(taskTree.tasks) as YamlRootStructure;
  }

  private convertTasksToYaml(tasks: TaskNode[]): YamlTaskValue {
    const result: (string | YamlTaskStructure)[] = [];
    
    for (const task of tasks) {
      if (task.children.length === 0) {
        result.push(task.text);
      } else {
        const taskObj: YamlTaskStructure = {};
        taskObj[task.text] = this.convertTasksToYaml(task.children);
        result.push(taskObj);
      }
    }
    
    // Debug log the YAML structure
    logger.debug('Generated YAML structure', {
      structure: result.map(item => typeof item === 'object' ? { [Object.keys(item)[0]]: 'has children' } : item)
    });
    
    return result;
  }
}