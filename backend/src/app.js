// Builds the Express app. Kept separate from server.js so tests can use it directly.
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const { createDb } = require('./db');

function createApp(db = createDb()) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/projects', require('./routes/projects')(db));
  app.use('/api/developers', require('./routes/developers')(db));
  app.use('/api/tasks', require('./routes/tasks')(db));
  app.use('/api/dashboard', require('./routes/dashboard')(db));

  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }));

  // In production, serve the built React app from the same server
  const distDir = path.join(__dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  // Central error handler: never leak stack traces to the client
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });

  return app;
}

module.exports = { createApp };
