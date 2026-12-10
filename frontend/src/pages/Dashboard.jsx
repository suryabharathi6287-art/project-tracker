import { Link } from 'react-router-dom';
import { useFetch } from '../useFetch';
import { formatDate } from '../api';
import { Empty, ErrorMessage, Loading, PriorityBadge, StatusBadge } from '../components/ui';

export default function Dashboard() {
  const stats = useFetch('/dashboard');
  const projects = useFetch('/projects');

  if (stats.loading || projects.loading) return <Loading text="Loading dashboard…" />;
  if (stats.error || projects.error)
    return (
      <ErrorMessage
        message={stats.error || projects.error}
        onRetry={() => {
          stats.reload();
          projects.reload();
        }}
      />
    );

  const s = stats.data;
  // Each card links to the task list with the matching filter applied
  const cards = [
    { label: 'Projects', value: s.totalProjects, to: '/projects' },
    { label: 'Total tasks', value: s.totalTasks, to: '/tasks' },
    { label: 'Pending', value: s.pending, to: '/tasks?status=Pending', cls: 'pending' },
    { label: 'In progress', value: s.inProgress, to: '/tasks?status=In%20Progress', cls: 'progress' },
    { label: 'Completed', value: s.completed, to: '/tasks?status=Completed', cls: 'done' },
    { label: 'Overdue', value: s.overdue, to: '/tasks?overdue=true', cls: 'overdue' },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Where every project stands today.</p>
        </div>
      </div>

      <section className="stats">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className={`stat ${c.cls || ''}`}>
            <span className="stat-value">{c.value}</span>
            <span className="stat-label">{c.label}</span>
          </Link>
        ))}
      </section>

      <div className="two-col">
        <section className="panel">
          <h2>Project progress</h2>
          {projects.data.length === 0 ? (
            <Empty title="No projects yet">
              <Link to="/projects">Create your first project</Link>
            </Empty>
          ) : (
            <ul className="progress-list">
              {projects.data.map((p) => {
                const pct = p.totalTasks ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
                return (
                  <li key={p.id}>
                    <div className="progress-top">
                      <Link to={`/tasks?projectId=${p.id}`}>{p.name}</Link>
                      <span className="muted">
                        {p.completedTasks}/{p.totalTasks} done
                        {p.overdueTasks > 0 && <span className="overdue-text"> · {p.overdueTasks} overdue</span>}
                      </span>
                    </div>
                    <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Due in the next 7 days</h2>
          {s.dueThisWeek.length === 0 ? (
            <Empty title="Nothing due this week" />
          ) : (
            <ul className="due-list">
              {s.dueThisWeek.map((t) => (
                <li key={t.id}>
                  <div>
                    <strong>{t.title}</strong>
                    <div className="muted small">
                      {t.projectName} · {t.developerName}
                    </div>
                  </div>
                  <div className="due-meta">
                    <span className="small">{formatDate(t.dueDate)}</span>
                    <div>
                      <StatusBadge status={t.status} /> <PriorityBadge priority={t.priority} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
