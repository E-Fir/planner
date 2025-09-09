/**
 * @fileoverview Task hierarchy management utilities
 */

import { TaskNode } from '../types/index.js';
import { PlannerError } from '../utils/error-handler.js';
import { logger } from '../utils/logger.js';

interface TaskTreeInterface {
  tasks: TaskNode[];
}

export class TaskHierarchyManager {
  
  static async changeTaskParent(
    task: TaskNode, 
    newParentId: string | null,
    taskTree: TaskTreeInterface,
    findTaskFn: (id: string) => TaskNode | undefined
  ): Promise<void> {
    logger.debug('Starting changeTaskParent', { taskId: task.id, currentParent: task.parent?.id, newParentId });
    
    // Prevent circular dependencies
    if (newParentId && this.wouldCreateCircularDependency(task, newParentId)) {
      throw new PlannerError('CIRCULAR_DEPENDENCY', 'Cannot create circular dependency');
    }

    // Remove task from current parent
    logger.debug('Removing task from current parent', { taskId: task.id, currentParent: task.parent?.id });
    this.removeTaskFromTree(task, taskTree);

    // Add to new parent or root
    if (newParentId === null || newParentId === undefined) {
      // Move to root
      taskTree.tasks.push(task);
      task.parent = undefined;
      logger.debug('Task moved to root', { taskId: task.id });
    } else {
      // Move to new parent
      const newParent = findTaskFn(newParentId);
      if (!newParent) {
        throw new PlannerError('PARENT_NOT_FOUND', `Parent task not found: ${newParentId}`);
      }
      
      newParent.children.push(task);
      task.parent = newParent;
      logger.debug('Task moved to new parent', { taskId: task.id, parentId: newParentId });
    }
  }

  private static wouldCreateCircularDependency(task: TaskNode, newParentId: string): boolean {
    // Check if the new parent is actually a descendant of this task
    return this.isDescendant(task, newParentId);
  }

  private static isDescendant(ancestor: TaskNode, potentialDescendantId: string): boolean {
    // Check all children recursively
    for (const child of ancestor.children) {
      if (child.id === potentialDescendantId) {
        return true;
      }
      if (this.isDescendant(child, potentialDescendantId)) {
        return true;
      }
    }
    return false;
  }

  static removeTaskFromTree(taskToRemove: TaskNode, taskTree: TaskTreeInterface): void {
    if (taskToRemove.parent) {
      const index = taskToRemove.parent.children.indexOf(taskToRemove);
      if (index >= 0) {
        taskToRemove.parent.children.splice(index, 1);
      }
    } else {
      const index = taskTree.tasks.indexOf(taskToRemove);
      if (index >= 0) {
        taskTree.tasks.splice(index, 1);
      }
    }
  }
}