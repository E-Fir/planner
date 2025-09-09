/**
 * @fileoverview Task type definitions for the Task Planner MCP Server
 */

import { z } from 'zod';

export interface TaskNode {
  id: string;
  text: string;
  children: TaskNode[];
  parent?: TaskNode;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskTree {
  tasks: TaskNode[];
}

export interface YamlTaskStructure {
  [key: string]: YamlTaskValue;
}

export type YamlTaskValue = string | YamlTaskStructure | (string | YamlTaskStructure)[];

export type YamlRootStructure = (string | YamlTaskStructure)[];

export const UpdatePlanActionSchema = z.enum(['new', 'update', 'remove', 'done']);
export type UpdatePlanAction = z.infer<typeof UpdatePlanActionSchema>;

export const UpdatePlanInputSchema = z.object({
  id: z.string()
    .describe('Task text or known ID to identify the task'),
  action: UpdatePlanActionSchema
    .describe('Action to perform: new, update, remove, done'),
  args: z.record(z.string(), z.any())
    .optional()
    .default({})
    .describe('Action-specific arguments')
});

export type UpdatePlanInput = z.infer<typeof UpdatePlanInputSchema>;

export interface UpdatePlanResponse {
  success: boolean;
  message: string;
  taskId?: string;
  previousState?: Partial<TaskNode> & { parentId?: string };
  newState?: Partial<TaskNode> & { parentId?: string };
}

export interface NewTaskArgs {
  text: string;
  parent_id?: string;
  parent?: string;
}

export interface UpdateTaskArgs {
  text?: string;
  parent?: string | null;
}

export interface RemoveTaskArgs {
  cascade?: boolean;
}

export interface DoneTaskArgs {
  archive?: boolean;
}

export interface TaskMetadataEntry {
  done: boolean;
  archived: boolean;
}

export const ViewPlanInputSchema = z.object({
  task_filter: z.array(z.string())
    .optional()
    .describe('Filter by specific task IDs or text (if empty, show all tasks)'),
  show_ids: z.boolean()
    .optional()
    .default(false)
    .describe('Show task IDs in parentheses'),
  show_completed: z.boolean()
    .optional()
    .default(true)
    .describe('Include completed tasks in output'),
  max_depth: z.number()
    .int()
    .min(1)
    .max(10)
    .optional()
    .describe('Maximum nesting depth to display')
});

export type ViewPlanInput = z.infer<typeof ViewPlanInputSchema>;

export interface ViewPlanResponse {
  success: boolean;
  markdown: string;
  metadata: {
    total_tasks: number;
    completed_tasks: number;
    depth_reached: number;
  };
}