// API tests using Node's built-in test runner + supertest.
// Each run uses a fresh in-memory database, so real data is never touched.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

let app;
// Local date as YYYY-MM-DD (offset in days from today)
const localDate = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const today = localDate(0);
const yesterday = localDate(-1);

beforeEach(() => {
  app = createApp(createDb(':memory:'));
});

async function setup() {
  const project = (await request(app).post('/api/projects').send({ name: 'Website', description: 'Client site' })).body;
  const dev = (await request(app).post('/api/developers').send({ name: 'Ravi' })).body;
  return { project, dev };
}

const taskBody = (project, dev, extra = {}) => ({
  title: 'Fix login bug',
  description: 'Login fails on Safari',
  projectId: project.id,
  developerId: dev.id,
  status: 'Pending',
  priority: 'High',
  dueDate: today,
  ...extra,
});

test('creates and lists projects', async () => {
  await setup();
  const res = await request(app).get('/api/projects');
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.length, 1);
  assert.strictEqual(res.body[0].name, 'Website');
});

test('rejects a project without a name', async () => {
  const res = await request(app).post('/api/projects').send({ description: 'x' });
  assert.strictEqual(res.status, 400);
  assert.ok(res.body.errors.name);
});

test('rejects a task with missing required fields', async () => {
  const res = await request(app).post('/api/tasks').send({ title: '' });
  assert.strictEqual(res.status, 400);
  for (const f of ['title', 'description', 'projectId', 'developerId', 'status', 'priority', 'dueDate'])
    assert.ok(res.body.errors[f], `expected error for ${f}`);
});

test('rejects invalid status and priority values', async () => {
  const { project, dev } = await setup();
  const res = await request(app).post('/api/tasks').send(taskBody(project, dev, { status: 'Done', priority: 'Urgent' }));
  assert.strictEqual(res.status, 400);
  assert.ok(res.body.errors.status && res.body.errors.priority);
});

test('task CRUD works end to end', async () => {
  const { project, dev } = await setup();
  const created = await request(app).post('/api/tasks').send(taskBody(project, dev));
  assert.strictEqual(created.status, 201);
  assert.strictEqual(created.body.projectName, 'Website');

  const updated = await request(app)
    .put(`/api/tasks/${created.body.id}`)
    .send(taskBody(project, dev, { status: 'Completed' }));
  assert.strictEqual(updated.body.status, 'Completed');

  const del = await request(app).delete(`/api/tasks/${created.body.id}`);
  assert.strictEqual(del.status, 204);
  assert.strictEqual((await request(app).get(`/api/tasks/${created.body.id}`)).status, 404);
});

test('search and filters return matching tasks only', async () => {
  const { project, dev } = await setup();
  await request(app).post('/api/tasks').send(taskBody(project, dev, { title: 'Login page', priority: 'High' }));
  await request(app).post('/api/tasks').send(taskBody(project, dev, { title: 'Footer', priority: 'Low', status: 'Completed' }));

  assert.strictEqual((await request(app).get('/api/tasks?search=login')).body.length, 1);
  assert.strictEqual((await request(app).get('/api/tasks?priority=Low')).body.length, 1);
  assert.strictEqual((await request(app).get('/api/tasks?status=Completed')).body[0].title, 'Footer');
  assert.strictEqual((await request(app).get(`/api/tasks?developerId=${dev.id}`)).body.length, 2);
});

test('dashboard counts reflect saved data, including overdue', async () => {
  const { project, dev } = await setup();
  await request(app).post('/api/tasks').send(taskBody(project, dev, { status: 'Pending', dueDate: yesterday })); // overdue
  await request(app).post('/api/tasks').send(taskBody(project, dev, { status: 'In Progress' }));
  await request(app).post('/api/tasks').send(taskBody(project, dev, { status: 'Completed', dueDate: yesterday })); // not overdue

  const res = await request(app).get('/api/dashboard');
  assert.deepStrictEqual(
    { p: res.body.totalProjects, t: res.body.totalTasks, pe: res.body.pending, ip: res.body.inProgress, c: res.body.completed, o: res.body.overdue },
    { p: 1, t: 3, pe: 1, ip: 1, c: 1, o: 1 }
  );
});

test('deleting a project deletes its tasks', async () => {
  const { project, dev } = await setup();
  await request(app).post('/api/tasks').send(taskBody(project, dev));
  await request(app).delete(`/api/projects/${project.id}`);
  assert.strictEqual((await request(app).get('/api/tasks')).body.length, 0);
});

test('cannot delete a developer who still has tasks', async () => {
  const { project, dev } = await setup();
  await request(app).post('/api/tasks').send(taskBody(project, dev));
  const res = await request(app).delete(`/api/developers/${dev.id}`);
  assert.strictEqual(res.status, 409);
});
