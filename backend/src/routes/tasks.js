const express = require('express');
const { validateTask } = require('../validation');

module.exports = function taskRoutes(db) {
  const router = express.Router();

  // Base query: joins project + developer names and computes "isOverdue"
  const baseSql = `
    SELECT t.id, t.title, t.description, t.status, t.priority,
           t.due_date AS dueDate, t.created_at AS createdAt, t.updated_at AS updatedAt,
           t.project_id AS projectId, p.name AS projectName,
           t.developer_id AS developerId, d.name AS developerName,
           CASE WHEN t.status != 'Completed' AND t.due_date < date('now','localtime') THEN 1 ELSE 0 END AS isOverdue
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    LEFT JOIN developers d ON d.id = t.developer_id`;

  const toTask = (row) => row && { ...row, isOverdue: Boolean(row.isOverdue) };
  const findById = (id) => toTask(db.prepare(`${baseSql} WHERE t.id = ?`).get(id));

  // Checks that the referenced project and developer actually exist
  function checkReferences(body) {
    const errors = {};
    if (!db.prepare('SELECT 1 FROM projects WHERE id = ?').get(body.projectId)) errors.projectId = 'Project does not exist';
    if (!db.prepare('SELECT 1 FROM developers WHERE id = ?').get(body.developerId))
      errors.developerId = 'Developer does not exist';
    return errors;
  }

  // GET /api/tasks?search=&status=&priority=&developerId=&projectId=&overdue=true
  router.get('/', (req, res) => {
    const { search, status, priority, developerId, projectId, overdue } = req.query;
    const where = [];
    const params = [];

    if (search) { where.push('t.title LIKE ?'); params.push(`%${search}%`); }
    if (status) { where.push('t.status = ?'); params.push(status); }
    if (priority) { where.push('t.priority = ?'); params.push(priority); }
    if (developerId) { where.push('t.developer_id = ?'); params.push(developerId); }
    if (projectId) { where.push('t.project_id = ?'); params.push(projectId); }
    if (overdue === 'true') where.push(`t.status != 'Completed' AND t.due_date < date('now','localtime')`);

    const sql = `${baseSql} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY isOverdue DESC, t.due_date ASC, t.id DESC`;
    res.json(db.prepare(sql).all(...params).map(toTask));
  });

  router.get('/:id', (req, res) => {
    const task = findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json(task);
  });

  router.post('/', (req, res) => {
    let errors = validateTask(req.body);
    if (!Object.keys(errors).length) errors = checkReferences(req.body);
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed', errors });

    const b = req.body;
    const info = db
      .prepare(
        `INSERT INTO tasks (title, description, project_id, developer_id, status, priority, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(b.title.trim(), b.description.trim(), b.projectId, b.developerId, b.status, b.priority, b.dueDate);
    res.status(201).json(findById(info.lastInsertRowid));
  });

  router.put('/:id', (req, res) => {
    if (!findById(req.params.id)) return res.status(404).json({ error: 'Task not found' });
    let errors = validateTask(req.body);
    if (!Object.keys(errors).length) errors = checkReferences(req.body);
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed', errors });

    const b = req.body;
    db.prepare(
      `UPDATE tasks SET title = ?, description = ?, project_id = ?, developer_id = ?,
              status = ?, priority = ?, due_date = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(b.title.trim(), b.description.trim(), b.projectId, b.developerId, b.status, b.priority, b.dueDate, req.params.id);
    res.json(findById(req.params.id));
  });

  router.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Task not found' });
    res.status(204).end();
  });

  return router;
};
