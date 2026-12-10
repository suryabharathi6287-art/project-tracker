[README.md](https://github.com/user-attachments/files/36154463/README.md)
# Project Tracker

A simple full-stack web app that helps a software company track projects, tasks and deadlines in one place, so project managers can see **what is pending, who owns it, what is late, and how each project is progressing**.

**Stack:** React (Vite) · Node.js + Express · SQLite (Node.js built-in `node:sqlite` module, no native packages)

---

## 1. The problem

Project information, task assignments, progress updates and deadlines are scattered. Project managers can't easily answer:

- What work is still pending?
- Who is responsible for each task?
- Which tasks are delayed?
- How far along is each project?

**The most important problem to solve first:** visibility. One place where every task has an owner, a status and a due date, and where late work is obvious without anyone having to look for it.

## 2. Users and their needs

| User | Main needs |
|---|---|
| **Project manager** (primary) | See overall status at a glance, spot overdue work, create and assign tasks, check each project's progress and each developer's workload |
| **Developer** | Find their own tasks quickly (filter by developer) and update status as work moves |

## 3. MVP scope: what I built and why

| Area | Included |
|---|---|
| **Dashboard** | Total projects, total tasks, Pending / In Progress / Completed / Overdue counts (computed live from the database), progress bar per project, tasks due in the next 7 days. Every count card is clickable and opens the task list already filtered. |
| **Projects** | Create, view, edit, delete. Each card shows completed/total tasks and overdue count. |
| **Tasks** | Create, view, edit, delete. Each task has title, description, project, assigned developer, status, priority and due date. Status can be changed directly from the list. |
| **Search & filters** | Search by title; filter by status, priority, developer, project and "overdue only". Filters are stored in the URL, so they survive a refresh and can be shared as a link. |
| **Team** | Add/remove developers and see each one's open and overdue task count. |
| **UX** | Responsive layout (tables turn into cards on mobile), loading / empty / error states, required-field validation on the client **and** the server, confirmation before every delete. |

**Definition of "Overdue":** the due date is before today **and** the status is not Completed. Overdue is not a separate status. It is calculated, so it can never get out of sync.

### Left for future versions (and why)

| Feature | Reason it was left out |
|---|---|
| Login and roles (manager vs developer) | Important for real use, but the core problem is visibility. Authentication adds a lot of work without proving the main idea. |
| Comments / activity history on tasks | Useful for collaboration; not required to see status and deadlines. |
| Email or in-app notifications for due dates | Needs background jobs and an email service. The dashboard's "due in 7 days" panel covers the main need for now. |
| Pagination | Not needed at the data size of a single team; easy to add to the `/api/tasks` endpoint later. |
| Kanban (drag-and-drop) board | A nicer view of the same data; the table + inline status change already covers updates. |

## 4. Architecture

```
React (Vite)  ──fetch /api/*──▶  Express REST API  ──SQL──▶  SQLite file (backend/data.sqlite)
```

- In development, Vite proxies `/api` to the Express server on port 5000.
- In production, Express also serves the built React app, so the whole thing runs as **one server on one port**.

### Data model

```
projects   (id, name UNIQUE, description, created_at)
developers (id, name UNIQUE, email, created_at)
tasks      (id, title, description, project_id → projects, developer_id → developers,
            status  ∈ {Pending, In Progress, Completed},
            priority ∈ {Low, Medium, High},
            due_date, created_at, updated_at)
```

- Deleting a project also deletes its tasks (`ON DELETE CASCADE`). The confirm dialog says so.
- A developer who still has tasks cannot be removed (API returns `409`), so tasks never lose their owner.
- `CHECK` constraints in the database back up the API validation for status and priority.

### API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/dashboard` | Counts + tasks due in the next 7 days |
| GET / POST | `/api/projects` | List (with progress) / create |
| GET / PUT / DELETE | `/api/projects/:id` | Read / update / delete |
| GET / POST | `/api/developers` | List (with workload) / create |
| DELETE | `/api/developers/:id` | Remove (blocked if tasks are assigned) |
| GET / POST | `/api/tasks` | List with `?search=&status=&priority=&developerId=&projectId=&overdue=true` / create |
| GET / PUT / DELETE | `/api/tasks/:id` | Read / update / delete |

Validation errors return `400` with a field-by-field `errors` object, which the forms show under each input. Unknown IDs return `404`. Duplicate names return `409`.

## 5. How to run

**Requirements:** Node.js 22.13 or newer (uses the built-in `node:sqlite` module). On Node 22–24 you may see an "ExperimentalWarning" for SQLite; it is harmless.

```bash
# 1. Install backend and frontend dependencies
npm run setup

# 2. (Optional) Load sample data: 3 projects, 3 developers, 7 tasks
npm run seed
```

**Development mode** (two terminals, hot reload):

```bash
# Terminal 1: API on http://localhost:5000
cd backend && npm run dev

# Terminal 2: React app on http://localhost:5173
cd frontend && npm run dev
```

**Production mode** (one server):

```bash
npm run build     # builds the React app into frontend/dist
npm start         # serves app + API on http://localhost:5000
```

The SQLite database file is created automatically at `backend/data.sqlite`. No database server or account is needed.

## 6. How I verified it works

**Automated API tests** (`backend/tests/api.test.js`, Node's built-in test runner + Supertest, using a fresh in-memory database each time):

```bash
npm test
```

They cover:
- creating and listing projects
- rejecting a project with no name
- rejecting a task with missing required fields
- rejecting invalid status/priority values
- full task create → update → delete flow
- search and each filter
- dashboard counts, including the overdue rule (a completed past-due task is **not** overdue)
- deleting a project removes its tasks
- a developer with tasks cannot be removed

**Manual checks:** create/edit/delete for each entity, form validation messages, delete confirmations, dashboard numbers updating after changes, filters surviving a page refresh, and layout at phone width (~390px) and desktop width.

**How we'd know it's working in real use:** managers stop asking developers for status updates, and the overdue count goes down over time because late work becomes visible early.

## 7. Assumptions and limitations

- One company, one shared workspace. No login, so anyone with the URL can edit.
- A task belongs to exactly one project and is assigned to exactly one developer.
- "Today" for overdue calculations uses the server's local date.
- SQLite fits a small team on a single server. For many concurrent users, switch to PostgreSQL; the SQL used is standard and would move over easily.
- Sample data is for demo only. `npm run seed` **clears** existing data.

## 8. Project structure

```
project-tracker/
├── backend/
│   ├── src/
│   │   ├── app.js          Express app (routes, error handler, serves frontend build)
│   │   ├── server.js       Starts the server
│   │   ├── db.js           SQLite connection + table creation
│   │   ├── validation.js   Input validation rules
│   │   ├── seed.js         Sample data
│   │   └── routes/         projects, developers, tasks, dashboard
│   └── tests/api.test.js
├── frontend/
│   └── src/
│       ├── App.jsx         Layout + routes
│       ├── api.js          fetch wrapper
│       ├── useFetch.js     data-loading hook (loading/error state)
│       ├── components/ui.jsx  Modal, ConfirmDialog, badges, states, form field
│       └── pages/          Dashboard, Tasks, Projects, Developers
└── package.json            Convenience scripts for the whole project
```
