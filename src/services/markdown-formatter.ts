/**
 * @fileoverview Markdown formatting service for task lists
 */

import { TaskNode, TaskTree, ViewPlanInput } from '../types/index.js';

export interface FormattingMetadata {
  total_tasks: number;
  completed_tasks: number;
  depth_reached: number;
}

export interface FormattingResult {
  markdown: string;
  metadata: FormattingMetadata;
}

export class MarkdownFormatter {
  private taskFilter?: string[];
  private showIds: boolean = false;
  private showCompleted: boolean = true;
  private maxDepth?: number;
  private metadata: FormattingMetadata = {
    total_tasks: 0,
    completed_tasks: 0,
    depth_reached: 0
  };

  formatTaskTree(taskTree: TaskTree, options: ViewPlanInput): FormattingResult {
    this.taskFilter = options.task_filter;
    this.showIds = options.show_ids || false;
    this.showCompleted = options.show_completed ?? true;
    this.maxDepth = options.max_depth;
    this.metadata = {
      total_tasks: 0,
      completed_tasks: 0,
      depth_reached: 0
    };

    const lines: string[] = [];
    
    // If we have a filter, find and format only matching tasks
    if (this.taskFilter && this.taskFilter.length > 0) {
      const matchedTasks = this.findMatchingTasks(taskTree, this.taskFilter);
      for (const task of matchedTasks) {
        this.formatTaskNode(task, 0, lines);
      }
    } else {
      // Format all tasks
      for (const [_rootName, tasks] of Object.entries(taskTree)) {
        if (tasks.length === 0) continue;
        
        for (const task of tasks) {
          this.formatTaskNode(task, 0, lines);
        }
      }
    }

    return {
      markdown: lines.join('\n'),
      metadata: this.metadata
    };
  }

  private formatTaskNode(task: TaskNode, depth: number, lines: string[]): void {
    if (this.maxDepth !== undefined && depth >= this.maxDepth) {
      return;
    }

    if (!this.showCompleted && task.completed) {
      return;
    }

    this.metadata.total_tasks++;
    if (task.completed) {
      this.metadata.completed_tasks++;
    }
    this.metadata.depth_reached = Math.max(this.metadata.depth_reached, depth + 1);

    const checkbox = this.createCheckbox(task.completed);
    const indentation = this.getIndentation(depth);
    const taskText = this.formatTaskText(task);
    
    lines.push(`${indentation}${checkbox} ${taskText}`);

    for (const child of task.children) {
      this.formatTaskNode(child, depth + 1, lines);
    }
  }

  private createCheckbox(completed: boolean): string {
    return completed ? '- [x]' : '- [ ]';
  }

  private getIndentation(depth: number): string {
    return '  '.repeat(depth);
  }

  private formatTaskText(task: TaskNode): string {
    let text = task.text;
    
    if (this.showIds) {
      text += ` (${task.id})`;
    }
    
    return text;
  }

  private findMatchingTasks(taskTree: TaskTree, filters: string[]): TaskNode[] {
    const matchedTasks: TaskNode[] = [];
    
    for (const [_rootName, tasks] of Object.entries(taskTree)) {
      for (const task of tasks) {
        this.searchTaskRecursively(task, filters, matchedTasks);
      }
    }
    
    return matchedTasks;
  }

  private searchTaskRecursively(task: TaskNode, filters: string[], matches: TaskNode[]): void {
    // Check if this task matches any filter
    const isMatch = filters.some(filter => 
      task.id === filter || 
      task.text === filter || 
      task.text.toLowerCase().includes(filter.toLowerCase())
    );

    if (isMatch) {
      matches.push(task);
    }

    // Search in children
    for (const child of task.children) {
      this.searchTaskRecursively(child, filters, matches);
    }
  }
}