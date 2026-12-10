const { createApp } = require('./app');

const PORT = process.env.PORT || 5000;

createApp().listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
