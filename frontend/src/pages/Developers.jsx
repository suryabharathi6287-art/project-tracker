import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useFetch } from '../useFetch';
import { ConfirmDialog, Empty, ErrorMessage, Field, Loading } from '../components/ui';

export default function Developers() {
  const { data, loading, error, reload } = useFetch('/developers');
  const [form, setForm] = useState({ name: '', email: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e.preventDefault();
    if (!form.name.trim()) return setErrors({ name: 'Developer name is required' });
    setSaving(true);
    setMessage('');
    try {
      await api.post('/developers', form);
      setForm({ name: '', email: '' });
      setErrors({});
      reload();
    } catch (err) {
      setErrors(err.errors);
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await api.del(`/developers/${deleting.id}`);
      reload();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Team</h1>
          <p className="muted">Developers who can be assigned tasks, and their current workload.</p>
        </div>
      </div>

      <form className="panel inline-form" onSubmit={add} noValidate>
        <Field label="Name" required error={errors.name}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <button className="btn primary" disabled={saving}>
          {saving ? 'Adding…' : 'Add developer'}
        </button>
      </form>

      {message && <div className="alert">{message}</div>}

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage message={error} onRetry={reload} />
      ) : data.length === 0 ? (
        <Empty title="No developers yet">Add a developer above so tasks can be assigned.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Open tasks</th>
                <th>Overdue</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.id}>
                  <td data-label="Name">
                    <Link to={`/tasks?developerId=${d.id}`}>{d.name}</Link>
                  </td>
                  <td data-label="Email">{d.email || '—'}</td>
                  <td data-label="Open tasks">{d.openTasks}</td>
                  <td data-label="Overdue" className={d.overdueTasks ? 'overdue-text' : ''}>
                    {d.overdueTasks}
                  </td>
                  <td className="actions">
                    <button className="btn small danger-text" onClick={() => setDeleting(d)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          title="Remove developer?"
          message={`Remove ${deleting.name} from the team?`}
          confirmLabel="Remove"
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
