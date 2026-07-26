const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

describe('Task API Integration Tests', () => {
  beforeEach(() => {
    taskService._reset();
  });

  describe('GET /tasks', () => {
    it('should return empty array when no tasks exist', async () => {
      const res = await request(app).get('/tasks');
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('should return all tasks', async () => {
      taskService.create({ title: 'Task 1' });
      taskService.create({ title: 'Task 2' });
      const res = await request(app).get('/tasks');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveLength(2);
    });

    it('should filter tasks by status query param', async () => {
      taskService.create({ title: 'Todo', status: 'todo' });
      taskService.create({ title: 'Done', status: 'done' });
      const res = await request(app).get('/tasks?status=todo');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].status).toBe('todo');
    });

    it('should return paginated results', async () => {
      for (let i = 1; i <= 25; i++) {
        taskService.create({ title: `Task ${i}` });
      }
      const res = await request(app).get('/tasks?page=1&limit=10');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveLength(10);
      expect(res.body[0].title).toBe('Task 1');
    });

    it('should use default limit=10 when only page is specified', async () => {
      for (let i = 1; i <= 15; i++) {
        taskService.create({ title: `Task ${i}` });
      }
      const res = await request(app).get('/tasks?page=1');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveLength(10);
    });

    it('should use default page=1 when only limit is specified', async () => {
      for (let i = 1; i <= 5; i++) {
        taskService.create({ title: `Task ${i}` });
      }
      const res = await request(app).get('/tasks?limit=3');
      expect(res.statusCode).toBe(200);
      expect(res.body).toHaveLength(3);
      expect(res.body[0].title).toBe('Task 1');
    });

    it('should handle invalid page/limit values gracefully', async () => {
      taskService.create({ title: 'Task 1' });
      const res = await request(app).get('/tasks?page=invalid&limit=invalid');
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /tasks/stats', () => {
    it('should return zero stats when no tasks exist', async () => {
      const res = await request(app).get('/tasks/stats');
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
    });

    it('should return correct counts and overdue', async () => {
      const pastDate = new Date(Date.now() - 86400000).toISOString();
      const futureDate = new Date(Date.now() + 86400000).toISOString();
      taskService.create({ title: 'Todo 1', status: 'todo' });
      taskService.create({ title: 'Todo 2', status: 'todo', dueDate: pastDate });
      taskService.create({ title: 'In Prog', status: 'in_progress', dueDate: pastDate });
      taskService.create({ title: 'Done 1', status: 'done' });
      taskService.create({ title: 'Future', status: 'todo', dueDate: futureDate });
      const res = await request(app).get('/tasks/stats');
      expect(res.statusCode).toBe(200);
      expect(res.body.todo).toBe(3);
      expect(res.body.in_progress).toBe(1);
      expect(res.body.done).toBe(1);
      expect(res.body.overdue).toBe(2);
    });
  });

  describe('POST /tasks', () => {
    it('should create a task with valid data', async () => {
      const dueDate = new Date().toISOString();
      const res = await request(app)
        .post('/tasks')
        .send({
          title: 'New Task',
          description: 'A new task description',
          status: 'in_progress',
          priority: 'high',
          dueDate,
        });
      expect(res.statusCode).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.title).toBe('New Task');
      expect(res.body.description).toBe('A new task description');
      expect(res.body.status).toBe('in_progress');
      expect(res.body.priority).toBe('high');
      expect(res.body.dueDate).toBe(dueDate);
    });

    it('should create a task with only title (defaults)', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'Minimal Task' });
      expect(res.statusCode).toBe(201);
      expect(res.body.title).toBe('Minimal Task');
      expect(res.body.status).toBe('todo');
      expect(res.body.priority).toBe('medium');
      expect(res.body.description).toBe('');
      expect(res.body.dueDate).toBeNull();
    });

    it('should return 400 for missing title', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ description: 'No title' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return 400 for empty title string', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: '   ' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return 400 for non-string title', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 12345 });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return 400 for invalid status', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'Bad status', status: 'invalid_status' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('status');
    });

    it('should return 400 for invalid priority', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'Bad priority', priority: 'urgent' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('priority');
    });

    it('should return 400 for invalid dueDate', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'Bad date', dueDate: 'not-a-date' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('dueDate');
    });

    it('should persist created task', async () => {
      const createRes = await request(app)
        .post('/tasks')
        .send({ title: 'Persisted' });
      const getRes = await request(app).get(`/tasks`);
      expect(getRes.statusCode).toBe(200);
      expect(getRes.body).toHaveLength(1);
      expect(getRes.body[0].id).toBe(createRes.body.id);
    });
  });

  describe('PUT /tasks/:id', () => {
    it('should update an existing task', async () => {
      const task = taskService.create({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ title: 'Updated', status: 'done' });
      expect(res.statusCode).toBe(200);
      expect(res.body.title).toBe('Updated');
      expect(res.body.status).toBe('done');
    });

    it('should return 404 for non-existent task', async () => {
      const res = await request(app)
        .put('/tasks/non-existent-id')
        .send({ title: 'Nope' });
      expect(res.statusCode).toBe(404);
      expect(res.body.error).toBe('Task not found');
    });

    it('should return 400 for empty title update', async () => {
      const task = taskService.create({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ title: '   ' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return 400 for non-string title update', async () => {
      const task = taskService.create({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ title: null });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return 400 for invalid status on update', async () => {
      const task = taskService.create({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ status: 'archived' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return 400 for invalid priority on update', async () => {
      const task = taskService.create({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ priority: 'critical' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should return 400 for invalid dueDate on update', async () => {
      const task = taskService.create({ title: 'Original' });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ dueDate: '2021-13-45' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('should update without changing fields not in request', async () => {
      const task = taskService.create({
        title: 'Original',
        description: 'Keep this',
        priority: 'high',
        status: 'todo',
      });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ status: 'in_progress' });
      expect(res.statusCode).toBe(200);
      expect(res.body.title).toBe('Original');
      expect(res.body.description).toBe('Keep this');
      expect(res.body.priority).toBe('high');
      expect(res.body.status).toBe('in_progress');
    });
  });

  describe('DELETE /tasks/:id', () => {
    it('should delete an existing task', async () => {
      const task = taskService.create({ title: 'Delete me' });
      const res = await request(app).delete(`/tasks/${task.id}`);
      expect(res.statusCode).toBe(204);
      expect(res.body).toEqual({});
      expect(taskService.findById(task.id)).toBeNull();
    });

    it('should return 404 for non-existent task', async () => {
      const res = await request(app).delete('/tasks/non-existent-id');
      expect(res.statusCode).toBe(404);
      expect(res.body.error).toBe('Task not found');
    });

    it('should only delete the specified task', async () => {
      const t1 = taskService.create({ title: 'Keep' });
      const t2 = taskService.create({ title: 'Delete' });
      await request(app).delete(`/tasks/${t2.id}`);
      const res = await request(app).get('/tasks');
      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe(t1.id);
    });
  });

  describe('PATCH /tasks/:id/complete', () => {
    it('should mark task as complete', async () => {
      const task = taskService.create({ title: 'Complete me', status: 'todo' });
      const res = await request(app).patch(`/tasks/${task.id}/complete`);
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('done');
      expect(res.body.completedAt).not.toBeNull();
    });

    it('should return 404 for non-existent task', async () => {
      const res = await request(app).patch('/tasks/non-existent-id/complete');
      expect(res.statusCode).toBe(404);
      expect(res.body.error).toBe('Task not found');
    });

    it('should persist completed status', async () => {
      const task = taskService.create({ title: 'Complete me' });
      await request(app).patch(`/tasks/${task.id}/complete`);
      const stored = taskService.findById(task.id);
      expect(stored.status).toBe('done');
      expect(stored.completedAt).not.toBeNull();
    });

    it('should preserve high priority on completed task', async () => {
      const task = taskService.create({ title: 'High priority', priority: 'high' });
      const res = await request(app).patch(`/tasks/${task.id}/complete`);
      expect(res.statusCode).toBe(200);
      expect(res.body.priority).toBe('high');
    });
  });

  describe('PATCH /tasks/:id/assign', () => {
    it('should assign a task to a name', async () => {
      const task = taskService.create({ title: 'Assign me' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: 'Alice' });
      expect(res.statusCode).toBe(200);
      expect(res.body.assignee).toBe('Alice');
      expect(res.body.id).toBe(task.id);
    });

    it('should return 404 for non-existent task', async () => {
      const res = await request(app)
        .patch('/tasks/non-existent-id/assign')
        .send({ assignee: 'Alice' });
      expect(res.statusCode).toBe(404);
      expect(res.body.error).toBe('Task not found');
    });

    it('should re-assign a task that already has an assignee', async () => {
      const task = taskService.create({ title: 'Reassign me', assignee: 'Bob' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: 'Charlie' });
      expect(res.statusCode).toBe(200);
      expect(res.body.assignee).toBe('Charlie');
    });

    it('should trim whitespace around assignee name', async () => {
      const task = taskService.create({ title: 'Trim me' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: '  Dana  ' });
      expect(res.statusCode).toBe(200);
      expect(res.body.assignee).toBe('Dana');
    });

    it('should preserve other task fields when assigning', async () => {
      const dueDate = new Date().toISOString();
      const task = taskService.create({
        title: 'Keep fields',
        description: 'Keep this too',
        status: 'in_progress',
        priority: 'high',
        dueDate,
        assignee: 'Eve',
      });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: 'Frank' });
      expect(res.statusCode).toBe(200);
      expect(res.body.title).toBe('Keep fields');
      expect(res.body.description).toBe('Keep this too');
      expect(res.body.status).toBe('in_progress');
      expect(res.body.priority).toBe('high');
      expect(res.body.dueDate).toBe(dueDate);
    });

    it('should persist the assignment', async () => {
      const task = taskService.create({ title: 'Persist assign' });
      await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: 'Grace' });
      const stored = taskService.findById(task.id);
      expect(stored.assignee).toBe('Grace');
    });

    it('should return 400 when assignee field is missing', async () => {
      const task = taskService.create({ title: 'No assignee body' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({});
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBeDefined();
      expect(res.body.error).toContain('assignee');
    });

    it('should return 400 for empty string assignee', async () => {
      const task = taskService.create({ title: 'Empty assignee' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: '' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('assignee');
    });

    it('should return 400 for whitespace-only assignee', async () => {
      const task = taskService.create({ title: 'Whitespace assignee' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: '   \t\n  ' });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('assignee');
    });

    it('should return 400 for non-string assignee (number)', async () => {
      const task = taskService.create({ title: 'Numeric assignee' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: 42 });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('assignee');
    });

    it('should return 400 for non-string assignee (null)', async () => {
      const task = taskService.create({ title: 'Null assignee' });
      const res = await request(app)
        .patch(`/tasks/${task.id}/assign`)
        .send({ assignee: null });
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('assignee');
    });

    it('should allow creating a task with assignee via POST', async () => {
      const res = await request(app)
        .post('/tasks')
        .send({ title: 'Owned task', assignee: 'Hank' });
      expect(res.statusCode).toBe(201);
      expect(res.body.assignee).toBe('Hank');
    });

    it('should allow updating assignee via PUT', async () => {
      const task = taskService.create({ title: 'Put update' });
      const res = await request(app)
        .put(`/tasks/${task.id}`)
        .send({ assignee: 'Ivy' });
      expect(res.statusCode).toBe(200);
      expect(res.body.assignee).toBe('Ivy');
    });
  });
});
