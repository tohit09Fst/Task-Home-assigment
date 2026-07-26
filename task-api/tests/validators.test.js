const { validateCreateTask, validateUpdateTask, validateAssignTask } = require('../src/utils/validators');

describe('validators', () => {
  describe('validateCreateTask', () => {
    it('should return null for valid task with only title', () => {
      const result = validateCreateTask({ title: 'Valid Task' });
      expect(result).toBeNull();
    });

    it('should return null for valid task with all fields', () => {
      const result = validateCreateTask({
        title: 'Valid',
        description: 'Desc',
        status: 'in_progress',
        priority: 'high',
        dueDate: new Date().toISOString(),
      });
      expect(result).toBeNull();
    });

    it('should return error for missing title', () => {
      const result = validateCreateTask({ description: 'No title' });
      expect(result).toContain('title');
      expect(result).toContain('required');
    });

    it('should return error for empty title', () => {
      const result = validateCreateTask({ title: '' });
      expect(result).toContain('title');
    });

    it('should return error for whitespace-only title', () => {
      const result = validateCreateTask({ title: '   \t\n  ' });
      expect(result).toContain('title');
    });

    it('should return error for non-string title (number)', () => {
      const result = validateCreateTask({ title: 123 });
      expect(result).toContain('title');
    });

    it('should return error for non-string title (object)', () => {
      const result = validateCreateTask({ title: {} });
      expect(result).toContain('title');
    });

    it('should return error for invalid status', () => {
      const result = validateCreateTask({ title: 'T', status: 'invalid' });
      expect(result).toContain('status');
    });

    it('should return error for invalid priority', () => {
      const result = validateCreateTask({ title: 'T', priority: 'urgent' });
      expect(result).toContain('priority');
    });

    it('should return error for invalid dueDate', () => {
      const result = validateCreateTask({ title: 'T', dueDate: 'not-a-date' });
      expect(result).toContain('dueDate');
    });

    it('should accept valid status values (todo, in_progress, done)', () => {
      expect(validateCreateTask({ title: 'T', status: 'todo' })).toBeNull();
      expect(validateCreateTask({ title: 'T', status: 'in_progress' })).toBeNull();
      expect(validateCreateTask({ title: 'T', status: 'done' })).toBeNull();
    });

    it('should accept valid priority values (low, medium, high)', () => {
      expect(validateCreateTask({ title: 'T', priority: 'low' })).toBeNull();
      expect(validateCreateTask({ title: 'T', priority: 'medium' })).toBeNull();
      expect(validateCreateTask({ title: 'T', priority: 'high' })).toBeNull();
    });
  });

  describe('validateUpdateTask', () => {
    it('should return null for empty update (no fields)', () => {
      const result = validateUpdateTask({});
      expect(result).toBeNull();
    });

    it('should return null for valid partial update', () => {
      const result = validateUpdateTask({ status: 'done' });
      expect(result).toBeNull();
    });

    it('should return null for valid full update', () => {
      const result = validateUpdateTask({
        title: 'Updated',
        description: 'New desc',
        status: 'done',
        priority: 'low',
        dueDate: new Date().toISOString(),
      });
      expect(result).toBeNull();
    });

    it('should return error for empty string title', () => {
      const result = validateUpdateTask({ title: '' });
      expect(result).toContain('title');
    });

    it('should return error for whitespace-only title', () => {
      const result = validateUpdateTask({ title: '   ' });
      expect(result).toContain('title');
    });

    it('should return error for non-string title (number)', () => {
      const result = validateUpdateTask({ title: 0 });
      expect(result).toContain('title');
    });

    it('should NOT return error for undefined title (field not being updated)', () => {
      const result = validateUpdateTask({ status: 'done' });
      expect(result).toBeNull();
    });

    it('should return error for invalid status', () => {
      const result = validateUpdateTask({ status: 'cancelled' });
      expect(result).toContain('status');
    });

    it('should return error for invalid priority', () => {
      const result = validateUpdateTask({ priority: 'p0' });
      expect(result).toContain('priority');
    });

    it('should return error for invalid dueDate', () => {
      const result = validateUpdateTask({ dueDate: 'not-a-valid-date-string' });
      expect(result).toContain('dueDate');
    });
  });

  describe('validateAssignTask', () => {
    it('should return null for valid assignee', () => {
      const result = validateAssignTask({ assignee: 'Alice' });
      expect(result).toBeNull();
    });

    it('should return null for assignee with spaces that trim to non-empty', () => {
      const result = validateAssignTask({ assignee: '  Bob Smith  ' });
      expect(result).toBeNull();
    });

    it('should return error for missing assignee field', () => {
      const result = validateAssignTask({});
      expect(result).toContain('assignee');
      expect(result).toContain('required');
    });

    it('should return error for empty string assignee', () => {
      const result = validateAssignTask({ assignee: '' });
      expect(result).toContain('assignee');
    });

    it('should return error for whitespace-only assignee', () => {
      const result = validateAssignTask({ assignee: '   \t\n  ' });
      expect(result).toContain('assignee');
    });

    it('should return error for non-string assignee (number)', () => {
      const result = validateAssignTask({ assignee: 123 });
      expect(result).toContain('assignee');
    });

    it('should return error for non-string assignee (object)', () => {
      const result = validateAssignTask({ assignee: { name: 'Bob' } });
      expect(result).toContain('assignee');
    });

    it('should return error for non-string assignee (null)', () => {
      const result = validateAssignTask({ assignee: null });
      expect(result).toContain('assignee');
    });

    it('should return error for non-string assignee (undefined)', () => {
      const result = validateAssignTask({ assignee: undefined });
      expect(result).toContain('assignee');
    });
  });
});
