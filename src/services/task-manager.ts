/**
 * @fileoverview Task management operations
 */

import * as path from 'path';
import { 
  TaskTree, 
  TaskNode, 
  UpdatePlanAction,
  NewTaskArgs,
  UpdateTaskArgs,
  RemoveTaskArgs,
  DoneTaskArgs,
  UpdatePlanResponse
} from '../types/index.js';
import { TaskLoader } from './task-loader.js';
import { IdGenerator } from './id-generator.js';
import { TaskHierarchyManager } from './task-hierarchy.js';
import { config } from '../config/index.js';
import { promises as fsPromises } from 'fs';
import { logger } from '../utils/logger.js';
import { PlannerError } from '../utils/error-handler.js';

export class TaskManager {
  private taskLoader = new TaskLoader();
  private taskTree: TaskTree = { tasks: [] };
  private filePath: string;
  private metadataFilePath: string;

  constructor(filePath?: string) {
    this.filePath = filePath || path.join(config.dataDirectory, config.defaultPlanFile);
    this.metadataFilePath = path.join(config.dataDirectory, 'metadata.yaml');
  }

  async loadTasks(): Promise<void> {
    try {
      this.taskTree = await this.taskLoader.loadTaskFile(this.filePath);
      logger.info('Tasks loaded successfully', { filePath: this.filePath });
      // Debug: log loaded tasks structure
      logger.debug('Loaded tasks structure', { 
        tasks: this.taskTree.tasks.map(t => ({ 
          id: t.id, 
          text: t.text, 
          childrenCount: t.children.length,
          children: t.children.map(c => ({ id: c.id, text: c.text }))
        }))
      });
    } catch (error) {
      if (error instanceof PlannerError && error.code === 'TASK_LOAD_ERROR') {
        logger.warn('Task file not found, starting with empty tree', { filePath: this.filePath });
        this.taskTree = { tasks: [] };
      } else {
        throw error;
      }
    }
  }

  async saveTasks(): Promise<void> {
    await this.taskLoader.saveTaskFile(this.filePath, this.taskTree);
  }

  async updatePlan(id: string, action: UpdatePlanAction, args: Record<string, unknown>): Promise<UpdatePlanResponse> {
    await this.loadTasks();
    
    // Debug: log loaded tasks
    logger.debug('Loaded tasks', { 
      tasks: this.taskTree.tasks.map(t => ({ id: t.id, text: t.text, children: t.children.length }))
    });

    try {
      let result: UpdatePlanResponse;

      switch (action) {
        case 'new':
          result = await this.createTask(id, this.validateArgs<NewTaskArgs>(args, ['text']));
          break;
        case 'update':
          result = await this.updateTask(id, args as UpdateTaskArgs);
          break;
        case 'remove':
          result = await this.removeTask(id, args as RemoveTaskArgs);
          break;
        case 'done':
          result = await this.markTaskDone(id, args as DoneTaskArgs);
          break;
        default:
          throw new PlannerError('INVALID_ACTION', `Unknown action: ${action}`);
      }

      await this.saveTasks();
      // metadata updated in markTaskDone
    
      return result;
    } catch (error) {
      if (error instanceof PlannerError) {
        return {
          success: false,
          message: error.message
        };
      }
      
      return {
        success: false,
        message: `Failed to ${action} task: ${String(error)}`
      };
    }
  }

  private validateArgs<T>(args: Record<string, unknown>, requiredKeys: string[]): T {
    for (const key of requiredKeys) {
      if (!(key in args)) {
        throw new PlannerError('MISSING_ARG', `Required argument '${key}' is missing`);
      }
    }
    return args as T;
  }

  private async createTask(_parentId: string, args: NewTaskArgs): Promise<UpdatePlanResponse> {
    const { text, parent: argParentId } = args;
    
    if (!text) {
      throw new PlannerError('INVALID_ARGS', 'Task text is required');
    }

    const id = IdGenerator.generateTaskId(text);
    const newTask: TaskNode = {
      id,
      text,
      children: [],
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // If parent_id is explicitly provided in args, use it
    // Otherwise, don't use parentId as parent (it's the new task's ID)
    const actualParentId = argParentId;

    if (actualParentId) {
      logger.debug('Searching for parent task', { actualParentId, availableTasks: this.taskTree.tasks.map(t => ({ id: t.id, text: t.text })) });
      const parentTask = this.findTask(actualParentId);
      logger.debug('Parent task search result', { actualParentId, found: !!parentTask, parentTaskId: parentTask?.id, parentTaskText: parentTask?.text });
      if (!parentTask) {
        throw new PlannerError('PARENT_NOT_FOUND', `Parent task not found: ${actualParentId}`);
      }
      
      // Check if this task is already a child of the parent
      const existingChild = parentTask.children.find(child => child.id === id);
      if (!existingChild) {
        logger.debug('Before adding child', { parentId: parentTask.id, currentChildrenCount: parentTask.children.length });
        parentTask.children.push(newTask);
        newTask.parent = parentTask;
        logger.debug('After adding child', { parentId: parentTask.id, newChildrenCount: parentTask.children.length });
        logger.debug('Parent task after adding child', { parentId: parentTask.id, childrenCount: parentTask.children.length });
      } else {
        logger.debug('Task already exists as child', { childId: id });
      }
    } else {
      this.taskTree.tasks.push(newTask);
    }
    
    logger.info('Task created', { taskId: id, text, parentId: actualParentId });

    return {
      success: true,
      message: 'Task created successfully',
      taskId: id,
      newState: { id, text, completed: false }
    };
  }

  private async updateTask(id: string, args: UpdateTaskArgs): Promise<UpdatePlanResponse> {
    const task = this.findTask(id);
    if (!task) {
      throw new PlannerError('TASK_NOT_FOUND', `Task not found: ${id}`);
    }

    const previousState = { 
      text: task.text,
      updatedAt: task.updatedAt,
      parentId: task.parent?.id
    };

    // Handle text update
    if (args.text) {
      task.text = args.text;
      task.id = IdGenerator.generateTaskId(args.text);
    }

    // Handle parent change
    if ('parent' in args) {
      await TaskHierarchyManager.changeTaskParent(task, args.parent ?? null, this.taskTree, this.findTask.bind(this));
    }
    
    task.updatedAt = new Date();

    logger.info('Task updated', { taskId: task.id, changes: args });

    return {
      success: true,
      message: 'Task updated successfully',
      taskId: task.id,
      previousState,
      newState: { text: task.text, updatedAt: task.updatedAt, parentId: task.parent?.id }
    };
  }

  private async removeTask(id: string, args: RemoveTaskArgs): Promise<UpdatePlanResponse> {
    const task = this.findTask(id);
    if (!task) {
      throw new PlannerError('TASK_NOT_FOUND', `Task not found: ${id}`);
    }

    const previousState = {
      text: task.text,
      completed: task.completed,
      childrenCount: task.children.length
    };

    if (task.children.length > 0 && !args.cascade) {
      throw new PlannerError(
        'HAS_CHILDREN', 
        'Task has children. Use cascade=true to remove with children'
      );
    }

    TaskHierarchyManager.removeTaskFromTree(task, this.taskTree);

    logger.info('Task removed', { taskId: task.id, cascade: args.cascade });

    return {
      success: true,
      message: 'Task removed successfully',
      taskId: task.id,
      previousState
    };
  }

  private async markTaskDone(id: string, args: DoneTaskArgs): Promise<UpdatePlanResponse> {
    const task = this.findTask(id);
    if (!task) {
      throw new PlannerError('TASK_NOT_FOUND', `Task not found: ${id}`);
    }

    const previousState = {
      completed: task.completed,
      updatedAt: task.updatedAt
    };

    task.completed = true;
    task.updatedAt = new Date();

    if (args.archive) {
      TaskHierarchyManager.removeTaskFromTree(task, this.taskTree);
    }

    logger.info('Task marked as done', { taskId: task.id, archive: args.archive });

    // Update metadata file
    await this.updateMetadataOnDone(task.text, true, args.archive ?? false);

    return {
      success: true,
      message: args.archive ? 'Task completed and archived' : 'Task marked as done',
      taskId: task.id,
      previousState,
      newState: { completed: task.completed, updatedAt: task.updatedAt }
    };
  }

  private async updateMetadataOnDone(text: string, done: boolean, archived: boolean): Promise<void> {
    interface MetadataEntry {
      done: boolean;
      archived: boolean;
    }
    
    let metadata: Record<string, MetadataEntry> = {};
    try {
      const data = await fsPromises.readFile(this.metadataFilePath, 'utf8');
      metadata = JSON.parse(data);
    } catch (error) {
      // File doesn't exist or is invalid, we'll create a new one
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        logger.warn('Error reading metadata file', { error });
      }
    }

    metadata[text] = { done, archived: archived || false };
    await fsPromises.writeFile(this.metadataFilePath, JSON.stringify(metadata, null, 2));
  }

  private findTask(idOrText: string): TaskNode | undefined {
    logger.debug('Searching for task', { idOrText, tasksCount: this.taskTree.tasks.length });
    const result = this.findTaskInList(this.taskTree.tasks, idOrText);
    logger.debug('Task search result', { idOrText, found: !!result, taskId: result?.id, taskText: result?.text });
    return result;
  }

  private findTaskInList(tasks: TaskNode[], idOrText: string): TaskNode | undefined {
    for (const task of tasks) {
      logger.debug('Checking task', { taskId: task.id, taskText: task.text, searchId: idOrText });
      
      // First try exact ID match
      if (task.id === idOrText) {
        logger.debug('Task matched by ID', { taskId: task.id, taskText: task.text });
        return task;
      }
      
      // Then try text match with special character normalization
      if (this.normalizeTaskText(task.text) === this.normalizeTaskText(idOrText)) {
        logger.debug('Task matched by normalized text', { taskId: task.id, taskText: task.text });
        return task;
      }
      
      // Search in children recursively
      const foundInChildren = this.findTaskInList(task.children, idOrText);
      if (foundInChildren) return foundInChildren;
    }
    return undefined;
  }

  private normalizeTaskText(text: string): string {
    // Replace escaped underscores with regular underscores for comparison
    return text.replace(/\\_/g, '_').trim();
  }

}