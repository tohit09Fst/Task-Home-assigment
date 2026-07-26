const taskService = require('../src/services/taskService');

describe('taskService', () => {
  beforeEach(() => {
    taskService._reset();
  });

  describe('getAll', () => {
    it('should return empty array when no tasks exist', () => {
      const result = taskService.getAll();
      expect(result).toEqual([]);
    });

    it('should return all tasks', () => {
      const t1 = taskService.create({ title: 'Task 1' });
      const t2 = taskService.create({ title: 'Task 2' });
      const result = taskService.getAll();
      expect(result).toHaveLength(2);
      expect(result.map(t => t.id)).toEqual(expect.arrayContaining([t1.id, t2.id]));
    });

    it('should return a copy of tasks, not the internal reference', () => {
      taskService.create({ title: 'Task 1' });
      const result = taskService.getAll();
      result.push({ id: 'fake' });
      expect(taskService.getAll()).toHaveLength(1);
    });
  });

  describe('findById', () => {
    it('should return null when task does not exist', () => {
      const result = taskService.findById('non-existent-id');
      expect(result).toBeNull();
    });

    it('should return the task when it exists', () => {
      const task = taskService.create({ title: 'Find me' });
      const result = taskService.findById(task.id);
      expect(result).toEqual(task);
    });
  });

  describe('getByStatus', () => {
    beforeEach(() => {
      taskService.create({ title: 'Todo task', status: 'todo' });
      taskService.create({ title: 'In progress task', status: 'in_progress' });
      taskService.create({ title: 'Done task', status: 'done' });
    });

    it('should filter tasks by todo status', () => {
      const result = taskService.getByStatus('todo');
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('todo');
    });

    it('should filter tasks by in_progress status', () => {
      const result = taskService.getByStatus('in_progress');
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('in_progress');
    });

    it('should filter tasks by done status', () => {
      const result = taskService.getByStatus('done');
      expect(result).toHaveLength(1);
      expect(result[0].status).toBe('done');
    });

    it('should return empty array for status with no tasks', () => {
      const result = taskService.getByStatus('archived');
      expect(result).toEqual([]);
    });

    it('should perform exact match, not substring match', () => {
      taskService.create({ title: 'Another todo', status: 'todo' });
      const result = taskService.getByStatus('do');
      expect(result).toHaveLength(0);
    });
  });

  describe('getPaginated', () => {
    beforeEach(() => {
      for (let i = 1; i <= 25; i++) {
        taskService.create({ title: `Task ${i}` });
      }
    });

    it('should return first page correctly (page 1)', () => {
      const result = taskService.getPaginated(1, 10);
      expect(result).toHaveLength(10);
      expect(result[0].title).toBe('Task 1');
      expect(result[9].title).toBe('Task 10');
    });

    it('should return second page correctly (page 2)', () => {
      const result = taskService.getPaginated(2, 10);
      expect(result).toHaveLength(10);
      expect(result[0].title).toBe('Task 11');
      expect(result[9].title).toBe('Task 20');
    });

    it('should return remaining items on last page', () => {
      const result = taskService.getPaginated(3, 10);
      expect(result).toHaveLength(5);
      expect(result[0].title).toBe('Task 21');
      expect(result[4].title).toBe('Task 25');
    });

    it('should return empty array for page beyond total', () => {
      const result = taskService.getPaginated(10, 10);
      expect(result).toEqual([]);
    });

    it('should handle limit larger than total tasks', () => {
      taskService._reset();
      taskService.create({ title: 'Only 1' });
      const result = taskService.getPaginated(1, 100);
      expect(result).toHaveLength(1);
    });
  });

  describe('getStats', () => {
    it('should return zero counts and zero overdue for empty tasks', () => {
      const result = taskService.getStats();
      expect(result).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
    });

    it('should count tasks by status correctly', () => {
      taskService.create({ title: 'Todo 1', status: 'todo' });
      taskService.create({ title: 'Todo 2', status: 'todo' });
      taskService.create({ title: 'In Prog 1', status: 'in_progress' });
      taskService.create({ title: 'Done 1', status: 'done' });
      const result = taskService.getStats();
      expect(result.todo).toBe(2);
      expect(result.in_progress).toBe(1);
      expect(result.done).toBe(1);
    });

    it('should count overdue tasks (not done and past due date)', () => {
      const pastDate = new Date(Date.now() - 86400000).toISOString();
      const futureDate = new Date(Date.now() + 86400000).toISOString();
      taskService.create({ title: 'Overdue todo', status: 'todo', dueDate: pastDate });
      taskService.create({ title: 'Overdue in_progress', status: 'in_progress', dueDate: pastDate });
      taskService.create({ title: 'Done but overdue date', status: 'done', dueDate: pastDate });
      taskService.create({ title: 'Future todo', status: 'todo', dueDate: futureDate });
      taskService.create({ title: 'No due date', status: 'todo', dueDate: null });
      const result = taskService.getStats();
      expect(result.overdue).toBe(2);
    });

    it('should ignore tasks with unknown status in counts', () => {
      const task = taskService.create({ title: 'Custom status task' });
      taskService.update(task.id, { status: 'unknown_status' });
      const result = taskService.getStats();
      expect(result.todo).toBe(0);
      expect(result.in_progress).toBe(0);
      expect(result.done).toBe(0);
    });
  });

  describe('create', () => {
    it('should create a task with minimal required fields', () => {
      const result = taskService.create({ title: 'New Task' });
      expect(result.id).toBeDefined();
      expect(result.title).toBe('New Task');
      expect(result.description).toBe('');
      expect(result.status).toBe('todo');
      expect(result.priority).toBe('medium');
      expect(result.dueDate).toBeNull();
      expect(result.completedAt).toBeNull();
      expect(result.createdAt).toBeDefined();
    });

    it('should create a task with all fields provided', () => {
      const dueDate = new Date().toISOString();
      const result = taskService.create({
        title: 'Full Task',
        description: 'Description here',
        status: 'in_progress',
        priority: 'high',
        dueDate,
      });
      expect(result.title).toBe('Full Task');
      expect(result.description).toBe('Description here');
      expect(result.status).toBe('in_progress');
      expect(result.priority).toBe('high');
      expect(result.dueDate).toBe(dueDate);
    });

    it('should assign unique IDs to different tasks', () => {
      const t1 = taskService.create({ title: 'T1' });
      const t2 = taskService.create({ title: 'T2' });
      expect(t1.id).not.toBe(t2.id);
    });

    it('should persist created tasks', () => {
      const task = taskService.create({ title: 'Persisted' });
      expect(taskService.getAll()).toHaveLength(1);
      expect(taskService.findById(task.id)).toEqual(task);
    });
  });

  describe('update', () => {
    it('should return null when task does not exist', () => {
      const result = taskService.update('non-existent', { title: 'Updated' });
      expect(result).toBeNull();
    });

    it('should update task title', () => {
      const task = taskService.create({ title: 'Original' });
      const result = taskService.update(task.id, { title: 'Updated' });
      expect(result.title).toBe('Updated');
      expect(taskService.findById(task.id).title).toBe('Updated');
    });

    it('should update multiple fields at once', () => {
      const task = taskService.create({ title: 'Original', status: 'todo', priority: 'low' });
      const result = taskService.update(task.id, {
        title: 'Updated',
        status: 'done',
        priority: 'high',
        description: 'New desc',
      });
      expect(result.title).toBe('Updated');
      expect(result.status).toBe('done');
      expect(result.priority).toBe('high');
      expect(result.description).toBe('New desc');
    });

    it('should preserve fields not included in update', () => {
      const dueDate = new Date().toISOString();
      const task = taskService.create({
        title: 'Original',
        description: 'Keep me',
        dueDate,
        priority: 'high',
      });
      const result = taskService.update(task.id, { status: 'in_progress' });
      expect(result.title).toBe('Original');
      expect(result.description).toBe('Keep me');
      expect(result.dueDate).toBe(dueDate);
      expect(result.priority).toBe('high');
      expect(result.status).toBe('in_progress');
    });
  });

  describe('remove', () => {
    it('should return false when task does not exist', () => {
      const result = taskService.remove('non-existent');
      expect(result).toBe(false);
    });

    it('should remove existing task and return true', () => {
      const task = taskService.create({ title: 'To delete' });
      expect(taskService.getAll()).toHaveLength(1);
      const result = taskService.remove(task.id);
      expect(result).toBe(true);
      expect(taskService.getAll()).toHaveLength(0);
      expect(taskService.findById(task.id)).toBeNull();
    });

    it('should only remove the specified task', () => {
      const t1 = taskService.create({ title: 'Keep' });
      const t2 = taskService.create({ title: 'Delete' });
      taskService.remove(t2.id);
      expect(taskService.getAll()).toHaveLength(1);
      expect(taskService.findById(t1.id)).toBeDefined();
      expect(taskService.findById(t2.id)).toBeNull();
    });
  });

  describe('completeTask', () => {
    it('should return null when task does not exist', () => {
      const result = taskService.completeTask('non-existent');
      expect(result).toBeNull();
    });

    it('should mark task status as done', () => {
      const task = taskService.create({ title: 'To complete', status: 'in_progress' });
      const result = taskService.completeTask(task.id);
      expect(result.status).toBe('done');
    });

    it('should set completedAt timestamp', () => {
      const task = taskService.create({ title: 'To complete' });
      expect(task.completedAt).toBeNull();
      const result = taskService.completeTask(task.id);
      expect(result.completedAt).not.toBeNull();
      expect(() => new Date(result.completedAt)).not.toThrow();
    });

    it('should persist completion', () => {
      const task = taskService.create({ title: 'To complete' });
      taskService.completeTask(task.id);
      const stored = taskService.findById(task.id);
      expect(stored.status).toBe('done');
      expect(stored.completedAt).not.toBeNull();
    });

    it('should preserve original priority when completing', () => {
      const task = taskService.create({ title: 'High priority', priority: 'high', status: 'todo' });
      const result = taskService.completeTask(task.id);
      expect(result.priority).toBe('high');
    });
  });

  describe('assignTask', () => {
    it('should return null when task does not exist', () => {
      const result = taskService.assignTask('non-existent', 'Alice');
      expect(result).toBeNull();
    });

    it('should assign a name to an unassigned task', () => {
      const task = taskService.create({ title: 'Unassigned' });
      expect(task.assignee).toBeNull();
      const result = taskService.assignTask(task.id, 'Alice');
      expect(result.assignee).toBe('Alice');
    });

    it('should reassign a name to an already-assigned task', () => {
      const task = taskService.create({ title: 'Assigned', assignee: 'Bob' });
      const result = taskService.assignTask(task.id, 'Charlie');
      expect(result.assignee).toBe('Charlie');
    });

    it('should preserve all other fields when assigning', () => {
      const task = taskService.create({
        title: 'Important',
        description: 'Do it',
        status: 'in_progress',
        priority: 'high',
      });
      const result = taskService.assignTask(task.id, 'Dana');
      expect(result.title).toBe('Important');
      expect(result.description).toBe('Do it');
      expect(result.status).toBe('in_progress');
      expect(result.priority).toBe('high');
      expect(result.id).toBe(task.id);
    });

    it('should persist the assignment', () => {
      const task = taskService.create({ title: 'Persist me' });
      taskService.assignTask(task.id, 'Eve');
      const stored = taskService.findById(task.id);
      expect(stored.assignee).toBe('Eve');
    });

    it('should allow assignment of names with whitespace trimmed by caller', () => {
      const task = taskService.create({ title: 'Trim check' });
      const result = taskService.assignTask(task.id, 'Frank');
      expect(result.assignee).toBe('Frank');
    });
  });

  describe('create with assignee', () => {
    it('should default assignee to null when not provided', () => {
      const task = taskService.create({ title: 'No assignee' });
      expect(task.assignee).toBeNull();
    });

    it('should allow creating a task with an assignee', () => {
      const task = taskService.create({ title: 'Owned task', assignee: 'Grace' });
      expect(task.assignee).toBe('Grace');
    });
  });

  describe('update with assignee', () => {
    it('should allow updating the assignee via generic update', () => {
      const task = taskService.create({ title: 'To update' });
      const updated = taskService.update(task.id, { assignee: 'Hank' });
      expect(updated.assignee).toBe('Hank');
    });

    it('should allow clearing assignee via generic update', () => {
      const task = taskService.create({ title: 'To clear', assignee: 'Ivy' });
      const updated = taskService.update(task.id, { assignee: null });
      expect(updated.assignee).toBeNull();
    });
  });
});
