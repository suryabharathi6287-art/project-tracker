const express = require('express');
const { isUniqueError } = require('../db');
const { validateDeveloper } = require('../validation');

module.exports = function developerRoutes(db) {
  const router = express.Router();

  const listSql = `
    SELECT d.id, d.name, d.email,
           SUM(CASE WHEN t.status != 'Completed' THEN 1 ELSE 0 END) AS openTasks,
           SUM(CASE WHEN t.status != 'Completed' AND t.due_date < date('now','localtime') THEN 1 ELSE 0 END) AS overdueTasks
    FROM developers d
    LEFT JOIN tasks t ON t.developer_id = d.id
    GROUP BY d.id
    ORDER BY d.name COLLATE NOCASE`;

  router.get('/', (req, res) => {
    const rows = db.prepare(listSql).all().map((d) => ({
      ...d,
      openTasks: d.openTasks || 0,
      overdueTasks: d.overdueTasks || 0,
    }));
    res.json(rows);
  });

  router.post('/', (req, res) => {
    const errors = validateDeveloper(req.body);
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Validation failed', errors });
    try {
      const info = db
        .prepare('INSERT INTO developers (name, email) VALUES (?, ?)')
        .run(req.body.name.trim(), (req.body.email || '').trim());
      res.status(201).json(db.prepare('SELECT id, name, email FROM developers WHERE id = ?').get(info.lastInsertRowid));
    } catch (err) {
      if (isUniqueError(err))
        return res.status(409).json({ error: 'A developer with this name already exists', errors: { name: 'Name already used' } });
      throw err;
    }
  });

  // A developer with assigned tasks cannot be deleted (tasks would lose their owner)
  router.delete('/:id', (req, res) => {
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM tasks WHERE developer_id = ?').get(req.params.id);
    if (count > 0)
      return res.status(409).json({ error: `This developer has ${count} task(s). Reassign or delete them first.` });
    const info = db.prepare('DELETE FROM developers WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Developer not found' });
    res.status(204).end();
  });

  return router;
};
