// Fills the database with sample data so the app is easy to try out.
// Run with: npm run seed   (this clears existing data first)
const { createDb } = require('./db');

const db = createDb();
const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

db.exec('DELETE FROM tasks; DELETE FROM projects; DELETE FROM developers;');

const addProject = db.prepare('INSERT INTO projects (name, description) VALUES (?, ?)');
const addDev = db.prepare('INSERT INTO developers (name, email) VALUES (?, ?)');
const addTask = db.prepare(
  `INSERT INTO tasks (title, description, project_id, developer_id, status, priority, due_date)
   VALUES (?, ?, ?, ?, ?, ?, ?)`
);

const shop = addProject.run('E-commerce Website', 'Online store for a retail client').lastInsertRowid;
const hr = addProject.run('HR Portal', 'Internal portal for leave and payroll').lastInsertRowid;
const app = addProject.run('Mobile Banking App', 'Customer-facing banking app').lastInsertRowid;

const ravi = addDev.run('Ravi Kumar', 'ravi@example.com').lastInsertRowid;
const priya = addDev.run('Priya Sharma', 'priya@example.com').lastInsertRowid;
const arjun = addDev.run('Arjun Das', 'arjun@example.com').lastInsertRowid;

const tasks = [
  ['Build product listing page', 'Grid of products with filters', shop, ravi, 'Completed', 'High', day(-5)],
  ['Fix login page bug', 'Login fails on Safari', shop, priya, 'In Progress', 'High', day(-2)],
  ['Payment gateway integration', 'Integrate Razorpay checkout', shop, ravi, 'Pending', 'High', day(4)],
  ['Leave request form', 'Employees can apply for leave', hr, arjun, 'In Progress', 'Medium', day(2)],
  ['Payroll report export', 'Export monthly payroll as CSV', hr, priya, 'Pending', 'Low', day(-1)],
  ['Design onboarding screens', 'Three welcome screens', app, arjun, 'Completed', 'Medium', day(-8)],
  ['Add fingerprint login', 'Biometric login for Android and iOS', app, ravi, 'Pending', 'Medium', day(10)],
];
tasks.forEach((t) => addTask.run(...t));

console.log('Sample data added: 3 projects, 3 developers, 7 tasks');
