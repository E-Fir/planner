import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TaskManager } from '../dist/services/task-manager.js';
import { promises as fs } from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

describe('TaskManager', () => {
  let taskManager: TaskManager;
  let testDir: string;
  let testFilePath: string;

  beforeEach(async () => {
    testDir = path.join(process.cwd(), 'test', 'temp');
    testFilePath = path.join(testDir, 'tasks.yaml');
    
    // Clean up test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch {
      // Directory might not exist
    }
    
    // Create test directory
    await fs.mkdir(testDir, { recursive: true });
    
    taskManager = new TaskManager(testFilePath);
  });

  afterEach(async () => {
    // Clean up test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch {
      // Directory might not exist
    }
  });

  describe('createTask', () => {
    it('should create a new task in root', async () => {
      const result = await taskManager.updatePlan('test-task', 'new', { text: 'Test task' });
      
      expect(result.success).toBe(true);
      expect(result.taskId).toBeDefined();
      expect(result.message).toBe('Task created successfully');
    });

    it('should create a subtask under parent', async () => {
      // First create parent task
      const parentResult = await taskManager.updatePlan('parent-task', 'new', { text: 'Parent task' });
      expect(parentResult.success).toBe(true);
      
      // Verify parent has no children initially
      await taskManager.loadTasks();
      let parentTask = taskManager['findTask'](parentResult.taskId);
      expect(parentTask?.children.length).toBe(0);
      
      // Then create subtask
      const subtaskResult = await taskManager.updatePlan('subtask', 'new', { 
        text: 'Subtask', 
        parent: parentResult.taskId 
      });
      
      expect(subtaskResult.success).toBe(true);
      
      // Verify immediately after creation (before save/load)
      parentTask = taskManager['findTask'](parentResult.taskId);
      expect(parentTask?.children.length).toBe(1);
      expect(parentTask?.children[0].text).toBe('Subtask');
      
      // Verify after save/load
      await taskManager.saveTasks();
      await taskManager.loadTasks();
      parentTask = taskManager['findTask'](parentResult.taskId);
      expect(parentTask?.children.length).toBe(1);
      expect(parentTask?.children[0].text).toBe('Subtask');
    });

    it('should preserve hierarchy when creating subtask by text with special characters', async () => {
      // First create parent task with text that might cause ID conflicts
      const parentResult = await taskManager.updatePlan('parent-task', 'new', { text: 'Тестовая задача' });
      expect(parentResult.success).toBe(true);
      
      // Verify parent has no children initially
      await taskManager.loadTasks();
      let parentTask = taskManager['findTask'](parentResult.taskId);
      expect(parentTask?.children.length).toBe(0);
      
      // Create subtask using parent text (with Cyrillic characters)
      const subtaskResult = await taskManager.updatePlan('Тестовая задача', 'new', { 
        text: 'Подзадача для теста',
        parent: 'Тестовая задача' 
      });
      
      expect(subtaskResult.success).toBe(true);
      
      // Verify hierarchy is preserved immediately after creation
      parentTask = taskManager['findTask'](parentResult.taskId);
      expect(parentTask?.children.length).toBe(1);
      expect(parentTask?.children[0].text).toBe('Подзадача для теста');
      
      // Save tasks to trigger the bug
      await taskManager.saveTasks();
      
      // Now check the YAML file directly - this should show the hierarchy is lost
      const yamlContent = await fs.readFile(testFilePath, 'utf-8');
      const parsedYaml = yaml.load(yamlContent) as unknown[];
      
      console.log('YAML content:', yamlContent);
      console.log('Parsed YAML:', JSON.stringify(parsedYaml, null, 2));
      
      // Check that the parent task exists as an object with children
      const parentYamlTask = parsedYaml.find(item => 
        typeof item === 'object' && item !== null && 'Тестовая задача' in item
      );
      expect(parentYamlTask).toBeDefined();
      
      // Check that the subtask exists as a child in the YAML structure
      const parentObj = parentYamlTask as Record<string, unknown>;
      const childrenArray = parentObj['Тестовая задача'];
      expect(Array.isArray(childrenArray)).toBe(true);
      expect(childrenArray.length).toBe(1);
      
      // Check that the subtask text is present in the children
      const hasSubtask = childrenArray.some(child => 
        child === 'Подзадача для теста'
      );
      expect(hasSubtask).toBe(true);
      
      // Verify after load - hierarchy is restored in memory but lost in file
      await taskManager.loadTasks();
      parentTask = taskManager['findTask'](parentResult.taskId);
      expect(parentTask?.children.length).toBe(1); // This passes in memory
      expect(parentTask?.children[0].text).toBe('Подзадача для теста');
    });
  });

  describe('updateTask - change parent', () => {
    it('should move task from root to under parent', async () => {
      // Create root task
      const rootTaskResult = await taskManager.updatePlan('root-task', 'new', { text: 'Root task' });
      expect(rootTaskResult.success).toBe(true);

      // Create parent task
      const parentResult = await taskManager.updatePlan('parent-task', 'new', { text: 'Parent task' });
      expect(parentResult.success).toBe(true);

      // Move root task under parent
      const moveResult = await taskManager.updatePlan(rootTaskResult.taskId!, 'update', { 
        parent: parentResult.taskId 
      });
      expect(moveResult.success).toBe(true);

      // Reload tasks to ensure consistency
      await taskManager.loadTasks();

      // Verify task is now under parent
      const parentTask = taskManager['findTask'](parentResult.taskId!);
      expect(parentTask?.children.length).toBe(1);
      expect(parentTask?.children[0].id).toBe(rootTaskResult.taskId);

      // Verify task is no longer in root
      await taskManager.loadTasks();
      const rootTasks = taskManager['taskTree'].tasks;
      const isInRoot = rootTasks.some(task => task.id === rootTaskResult.taskId);
      expect(isInRoot).toBe(false);
    });

    it('should move task from parent to root', async () => {
      // Create parent task
      const parentResult = await taskManager.updatePlan('parent-task', 'new', { text: 'Parent task' });
      expect(parentResult.success).toBe(true);

      // Create subtask
      const subtaskResult = await taskManager.updatePlan('subtask', 'new', { 
        text: 'Subtask', 
        parent: parentResult.taskId 
      });
      expect(subtaskResult.success).toBe(true);

      // Move subtask to root
      const moveResult = await taskManager.updatePlan(subtaskResult.taskId!, 'update', { 
        parent: null 
      });
      expect(moveResult.success).toBe(true);

      // Reload tasks to ensure consistency
      await taskManager.loadTasks();

      // Verify task is now in root
      const rootTasks = taskManager['taskTree'].tasks;
      const isInRoot = rootTasks.some(task => task.id === subtaskResult.taskId);
      expect(isInRoot).toBe(true);

      // Verify parent has no children
      const parentTask = taskManager['findTask'](parentResult.taskId!);
      expect(parentTask?.children.length).toBe(0);
    });

    it('should move task between different parents', async () => {
      // Create first parent
      const parent1Result = await taskManager.updatePlan('parent1', 'new', { text: 'Parent 1' });
      expect(parent1Result.success).toBe(true);

      // Create second parent
      const parent2Result = await taskManager.updatePlan('parent2', 'new', { text: 'Parent 2' });
      expect(parent2Result.success).toBe(true);

      // Create subtask under first parent
      const subtaskResult = await taskManager.updatePlan('subtask', 'new', { 
        text: 'Subtask', 
        parent: parent1Result.taskId 
      });
      expect(subtaskResult.success).toBe(true);

      // Move subtask to second parent
      const moveResult = await taskManager.updatePlan(subtaskResult.taskId!, 'update', { 
        parent: parent2Result.taskId 
      });
      expect(moveResult.success).toBe(true);

      // Reload tasks to ensure consistency
      await taskManager.loadTasks();

      // Verify task is now under second parent
      const parent2Task = taskManager['findTask'](parent2Result.taskId!);
      expect(parent2Task?.children.length).toBe(1);
      expect(parent2Task?.children[0].id).toBe(subtaskResult.taskId);

      // Verify task is no longer under first parent
      const parent1Task = taskManager['findTask'](parent1Result.taskId!);
      expect(parent1Task?.children.length).toBe(0);
    });

    it('should fail when trying to set non-existent parent', async () => {
      // Create task
      const taskResult = await taskManager.updatePlan('test-task', 'new', { text: 'Test task' });
      expect(taskResult.success).toBe(true);

      // Try to move to non-existent parent
      const moveResult = await taskManager.updatePlan(taskResult.taskId!, 'update', { 
        parent: 'non-existent-id' 
      });
      expect(moveResult.success).toBe(false);
      expect(moveResult.message).toContain('Parent task not found');
    });

    it('should prevent circular dependencies', async () => {
      // Create parent task
      const parentResult = await taskManager.updatePlan('parent', 'new', { text: 'Parent' });
      expect(parentResult.success).toBe(true);

      // Create child task
      const childResult = await taskManager.updatePlan('child', 'new', { 
        text: 'Child', 
        parent: parentResult.taskId 
      });
      expect(childResult.success).toBe(true);

      // Try to make parent a child of its own child (circular dependency)
      const moveResult = await taskManager.updatePlan(parentResult.taskId!, 'update', { 
        parent: childResult.taskId 
      });
      expect(moveResult.success).toBe(false);
      expect(moveResult.message).toContain('circular dependency');
    });
  });

  describe('findTask', () => {
    it('should find task by ID', async () => {
      const result = await taskManager.updatePlan('test-task', 'new', { text: 'Test task' });
      
      const foundTask = taskManager['findTask'](result.taskId);
      expect(foundTask).toBeDefined();
      expect(foundTask?.id).toBe(result.taskId);
      expect(foundTask?.text).toBe('Test task');
    });

    it('should find task by text', async () => {
      await taskManager.updatePlan('test-task', 'new', { text: 'Test task' });
      
      const foundTask = taskManager['findTask']('Test task');
      expect(foundTask).toBeDefined();
      expect(foundTask?.text).toBe('Test task');
    });

    it('should find task by text with Cyrillic characters', async () => {
      await taskManager.updatePlan('test-task', 'new', { text: 'Тестовая задача' });
      
      const foundTask = taskManager['findTask']('Тестовая задача');
      expect(foundTask).toBeDefined();
      expect(foundTask?.text).toBe('Тестовая задача');
    });
  });
});