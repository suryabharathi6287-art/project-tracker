import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, formatDate, PRIORITIES, STATUSES } from '../api';
import { useFetch } from '../useFetch';
import { ConfirmDialog, Empty, ErrorMessage, Field, Loading, Modal, PriorityBadge } from '../components/ui';

const emptyTask = { title: '', description: '', projectId: '', developerId: '', status: 'Pending', priority: 'Medium', dueDate: '' };

function validate(form) {
  const errors = {};
  if (!form.title.trim()) errors.title = 'Title is required';
  if (!form.description.trim()) errors.description = 'Description is required';
  if (!form.projectId) errors.projectId = 'Choose a project';
  if (!form.developerId) errors.developerId = 'Choose a developer';
  if (!form.dueDate) errors.dueDate = 'Due date is required';
  return errors;
}

function TaskForm({ task, projects, developers, onSaved, onCancel }) {
  const [form, setForm] = useState(task ? { ...task } : emptyTask);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      title: form.title,
      description: form.description,
      projectId: Number(form.projectId),
      developerId: Number(form.developerId),
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate,
    };
    setSaving(true);
    setServerError('');
    try {
      if (task) await api.put(`/tasks/${task.id}`, body);
      else await api.post('/tasks', body);
      onSaved();
    } catch (err) {
      setErrors(err.errors);
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {serverError && <div className="alert">{serverError}</div>}
      <Field label="Title" required error={errors.title}>
        <input autoFocus value={form.title} maxLength={150} onChange={set('title')} />
      </Field>
      <Field label="Description" required error={errors.description}>
        <textarea rows={3} value={form.description} onChange={set('description')} />
      </Field>
      <div className="form-row">
        <Field label="Project" required error={errors.projectId}>
          <select value={form.projectId} onChange={set('projectId')}>
            <option value="">Select project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assigned to" required error={errors.developerId}>
          <select value={form.developerId} onChange={set('developerId')}>
            <option value="">Select developer</option>
            {developers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="form-row three">
        <Field label="Status" required error={errors.status}>
          <select value={form.status} onChange={set('status')}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Priority" required error={errors.priority}>
          <select value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Field>
        <Field label="Due date" required error={errors.dueDate}>
          <input type="date" value={form.dueDate} onChange={set('dueDate')} />
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" disabled={saving}>
          {saving ? 'Saving…' : task ? 'Save changes' : 'Create task'}
        </button>
      </div>
    </form>
  );
}

export default function Tasks() {
  // Filters live in the URL so dashboard links (e.g. ?status=Pending) work and refresh keeps them
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');

  const projects = useFetch('/projects');
  const developers = useFetch('/developers');
  const tasks = useFetch(`/tasks?${params.toString()}`);

  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  function setFilter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  // Debounce the search box so we don't call the API on every keystroke
  useEffect(() => {
    const id = setTimeout(() => {
      if ((params.get('search') || '') !== search.trim()) setFilter('search', search.trim());
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  async function confirmDelete() {
    setBusy(true);
    try {
      await api.del(`/tasks/${deleting.id}`);
      tasks.reload();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  // Quick status change straight from the list
  async function changeStatus(task, status) {
    try {
      await api.put(`/tasks/${task.id}`, { ...task, status });
      tasks.reload();
    } catch (err) {
      setMessage(err.message);
    }
  }

  const hasFilters = [...params.keys()].length > 0;
  const canCreate = projects.data?.length && developers.data?.length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Tasks</h1>
          <p className="muted">Search, filter and update work across all projects.</p>
        </div>
        <button
          className="btn primary"
          onClick={() => setEditing({})}
          disabled={!canCreate}
          title={canCreate ? '' : 'Add at least one project and one developer first'}
        >
          + New task
        </button>
      </div>

      <div className="filters panel">
        <input
          type="search"
          placeholder="Search by title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search tasks by title"
        />
        <select value={params.get('status') || ''} onChange={(e) => setFilter('status', e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={params.get('priority') || ''} onChange={(e) => setFilter('priority', e.target.value)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select
          value={params.get('developerId') || ''}
          onChange={(e) => setFilter('developerId', e.target.value)}
          aria-label="Filter by developer"
        >
          <option value="">All developers</option>
          {developers.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={params.get('projectId') || ''}
          onChange={(e) => setFilter('projectId', e.target.value)}
          aria-label="Filter by project"
        >
          <option value="">All projects</option>
          {projects.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <label className="check">
          <input
            type="checkbox"
            checked={params.get('overdue') === 'true'}
            onChange={(e) => setFilter('overdue', e.target.checked ? 'true' : '')}
          />
          Overdue only
        </label>
        {hasFilters && (
          <button
            className="btn small"
            onClick={() => {
              setSearch('');
              setParams({}, { replace: true });
            }}
          >
            Clear
          </button>
        )}
      </div>

      {message && <div className="alert">{message}</div>}

      {tasks.loading && !tasks.data ? (
        <Loading text="Loading tasks…" />
      ) : tasks.error ? (
        <ErrorMessage message={tasks.error} onRetry={tasks.reload} />
      ) : tasks.data.length === 0 ? (
        <Empty title={hasFilters ? 'No tasks match these filters' : 'No tasks yet'}>
          {hasFilters ? 'Try clearing a filter.' : canCreate ? 'Create the first task.' : 'Add a project and a developer first.'}
        </Empty>
      ) : (
        <div className="table-wrap">
          <table className="tasks-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Project</th>
                <th>Assigned to</th>
                <th>Priority</th>
                <th>Due</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tasks.data.map((t) => (
                <tr key={t.id} className={t.isOverdue ? 'row-overdue' : ''}>
                  <td data-label="Task">
                    <strong>{t.title}</strong>
                    <div className="muted small clamp">{t.description}</div>
                  </td>
                  <td data-label="Project">{t.projectName}</td>
                  <td data-label="Assigned to">{t.developerName}</td>
                  <td data-label="Priority">
                    <PriorityBadge priority={t.priority} />
                  </td>
                  <td data-label="Due">
                    {formatDate(t.dueDate)}
                    {t.isOverdue && <div className="overdue-text small">Overdue</div>}
                  </td>
                  <td data-label="Status">
                    <select
                      className="status-select"
                      value={t.status}
                      onChange={(e) => changeStatus(t, e.target.value)}
                      aria-label={`Status of ${t.title}`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="actions">
                    <button className="btn small" onClick={() => setEditing(t)}>
                      Edit
                    </button>
                    <button className="btn small danger-text" onClick={() => setDeleting(t)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit task' : 'New task'} onClose={() => setEditing(null)}>
          <TaskForm
            task={editing.id ? editing : null}
            projects={projects.data}
            developers={developers.data}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              tasks.reload();
            }}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete task?"
          message={`"${deleting.title}" will be permanently deleted.`}
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
