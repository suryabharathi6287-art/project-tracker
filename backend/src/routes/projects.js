const express = require('express');
const { isUniqueError } = require('../db');
const { validateProject } = require('../validation');

module.exports = function projectRoutes(db) {
  const router = express.Router();

  // List projects with task progress for each one
  const listSql = `
    SELECT p.id, p.name, p.description, p.created_at AS createdAt,
           COUNT(t.id) AS totalTasks,
           SUM(CASE WHEN t.status = 'Completed' THEN 1 ELSE 0 END) AS completedTasks,
           SUM(CASE WHEN t.status != 'Completed' AND t.due_date < date('now','localtime') THEN 1 ELSE 0 END) AS overdueTasks
    FROM projects p
    LEFT JOIN tasks t ON t.project_id = p.id
    GROUP BY p.id
    ORDER BY p.created_at DESC, p.id DESC`;

  const findById = (id) =>
    db.prepare(`SELECT id, name, description, created_at AS createdAt FROM projects WHERE id = ?`).get(id);

  router.get('/', (req, res) => {
    const rows = db.prepare(listSql).all().map((p) => ({
      ...p,
      completedTasks: p.completedTasks || 0,
      overdueTasks: p.overdueTasks || 0,
    }));
    res.json(rows);
  });

  router.get('/:id', (req, res) => {
    const project = findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  });

  router.post('/', (req, res) => {
    const errors = validateProject(req.body);
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed', errors });
    try {
      const info = db
        .prepare('INSERT INTO projects (name, description) VALUES (?, ?)')
        .run(req.body.name.trim(), (req.body.description || '').trim());
      res.status(201).json(findById(info.lastInsertRowid));
    } catch (err) {
      if (isUniqueError(err))
        return res.status(409).json({ error: 'A project with this name already exists', errors: { name: 'Name already used' } });
      throw err;
    }
  });

  router.put('/:id', (req, res) => {
    if (!findById(req.params.id)) return res.status(404).json({ error: 'Project not found' });
    const errors = validateProject(req.body);
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed', errors });
    try {
      db.prepare('UPDATE projects SET name = ?, description = ? WHERE id = ?').run(
        req.body.name.trim(),
        (req.body.description || '').trim(),
        req.params.id
      );
      res.json(findById(req.params.id));
    } catch (err) {
      if (isUniqueError(err))
        return res.status(409).json({ error: 'A project with this name already exists', errors: { name: 'Name already used' } });
      throw err;
    }
  });

  // Deleting a project also deletes its tasks (ON DELETE CASCADE)
  router.delete('/:id', (req, res) => {
    const info = db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Project not found' });
    res.status(204).end();
  });

  return router;
};
