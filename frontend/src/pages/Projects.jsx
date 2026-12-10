import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useFetch } from '../useFetch';
import { ConfirmDialog, Empty, ErrorMessage, Field, Loading, Modal } from '../components/ui';

function ProjectForm({ project, onSaved, onCancel }) {
  const [form, setForm] = useState({ name: project?.name || '', description: project?.description || '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    // Client-side check first; the server validates again
    if (!form.name.trim()) return setErrors({ name: 'Project name is required' });

    setSaving(true);
    setServerError('');
    try {
      if (project) await api.put(`/projects/${project.id}`, form);
      else await api.post('/projects', form);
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
      <Field label="Name" required error={errors.name}>
        <input
          autoFocus
          value={form.name}
          maxLength={100}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </Field>
      <Field label="Description" error={errors.description}>
        <textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" disabled={saving}>
          {saving ? 'Saving…' : project ? 'Save changes' : 'Create project'}
        </button>
      </div>
    </form>
  );
}

export default function Projects() {
  const { data, loading, error, reload } = useFetch('/projects');
  const [editing, setEditing] = useState(null); // null = closed, {} = new, project = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function confirmDelete() {
    setBusy(true);
    try {
      await api.del(`/projects/${deleting.id}`);
      setDeleting(null);
      reload();
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p className="muted">All projects the team is working on.</p>
        </div>
        <button className="btn primary" onClick={() => setEditing({})}>
          + New project
        </button>
      </div>

      {deleteError && <div className="alert">{deleteError}</div>}

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage message={error} onRetry={reload} />
      ) : data.length === 0 ? (
        <Empty title="No projects yet">Create a project to start adding tasks.</Empty>
      ) : (
        <div className="card-grid">
          {data.map((p) => {
            const pct = p.totalTasks ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
            return (
              <article key={p.id} className="card">
                <h3>{p.name}</h3>
                <p className="muted">{p.description || 'No description'}</p>
                <div className="bar">
                  <div style={{ width: `${pct}%` }} />
                </div>
                <div className="small muted card-meta">
                  {p.completedTasks}/{p.totalTasks} tasks done
                  {p.overdueTasks > 0 && <span className="overdue-text"> · {p.overdueTasks} overdue</span>}
                </div>
                <div className="card-actions">
                  <Link to={`/tasks?projectId=${p.id}`} className="btn small">
                    View tasks
                  </Link>
                  <button className="btn small" onClick={() => setEditing(p)}>
                    Edit
                  </button>
                  <button className="btn small danger-text" onClick={() => setDeleting(p)}>
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit project' : 'New project'} onClose={() => setEditing(null)}>
          <ProjectForm
            project={editing.id ? editing : null}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              reload();
            }}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete project?"
          message={`"${deleting.name}" and its ${deleting.totalTasks} task(s) will be permanently deleted.`}
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
