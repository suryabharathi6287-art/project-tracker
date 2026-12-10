const express = require('express');

// All counts are computed from the saved data on every request.
module.exports = function dashboardRoutes(db) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const totals = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM projects) AS totalProjects,
           COUNT(*) AS totalTasks,
           SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
           SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS inProgress,
           SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
           SUM(CASE WHEN status != 'Completed' AND due_date < date('now','localtime') THEN 1 ELSE 0 END) AS overdue
         FROM tasks`
      )
      .get();

    for (const key of Object.keys(totals)) totals[key] = totals[key] || 0;

    const upcoming = db
      .prepare(
        `SELECT t.id, t.title, t.due_date AS dueDate, t.status, t.priority,
                p.name AS projectName, d.name AS developerName
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         LEFT JOIN developers d ON d.id = t.developer_id
         WHERE t.status != 'Completed' AND t.due_date >= date('now','localtime')
           AND t.due_date <= date('now','localtime','+7 days')
         ORDER BY t.due_date ASC LIMIT 5`
      )
      .all();

    res.json({ ...totals, dueThisWeek: upcoming });
  });

  return router;
};
