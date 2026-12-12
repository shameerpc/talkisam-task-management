import { useEffect, useState, useCallback } from 'react';
import api from '../api/axios';
import useDebounce from '../hooks/useDebounce';
import {
  CheckSquare,
  Search,
  LogOut,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Send,
  RefreshCw
} from 'lucide-react';

export default function UserDashboard({ user, onLogout }) {
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 6, totalPages: 1 });

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priority: '',
    overdue: false,
    page: 1
  });

    const debouncedSearch = useDebounce(filters.search, 400);

  // Per-task draft edits for status & remarks
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 3500);
  };

const fetchMyTasks = useCallback(async () => {
  setLoading(true);
  try {
    const params = {
      page: filters.page,
      limit: 6
    };
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (filters.status) params.status = filters.status;
    if (filters.priority) params.priority = filters.priority;
    if (filters.overdue) params.overdue = 'true';

    const { data } = await api.get('/tasks', { params });
    setTasks(data.tasks);
    setPagination(data.pagination);

    const initialDrafts = {};
    data.tasks.forEach((task) => {
      initialDrafts[task._id] = {
        status: task.status,
        userRemarks: task.userRemarks || ''
      };
    });
    setDrafts(initialDrafts);
  } catch (err) {
    showFeedback('error', err.response?.data?.message || 'Failed to load your tasks');
  } finally {
    setLoading(false);
  }
}, [
  debouncedSearch,
  filters.page,
  filters.status,
  filters.priority,
  filters.overdue
]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial task list fetch
    fetchMyTasks();
  }, [fetchMyTasks]);

  const handleDraftChange = (taskId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [taskId]: {
        ...prev[taskId],
        [field]: value
      }
    }));
  };



  const handleSaveTaskUpdate = async (taskId) => {
    const draft = drafts[taskId];
    if (!draft) return;

    setSavingId(taskId);
    try {
      const { data: updated } = await api.patch(`/tasks/${taskId}/status`, {
        status: draft.status,
        userRemarks: draft.userRemarks
      });

      setTasks((prev) => prev.map((t) => (t._id === taskId ? updated : t)));
      showFeedback('success', 'Task status and remarks updated');
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update task');
    } finally {
      setSavingId(null);
    }
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === 'page' ? value : 1
    }));
  };

  const isOverdue = (task) =>
    task.status !== 'completed' && new Date(task.dueDate) < new Date();

  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const activeCount = tasks.filter((t) => t.status !== 'completed').length;

  return (
    <div style={styles.page}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.brand}>
          <CheckSquare size={22} color="#2563eb" />
          <div>
            <h1 style={styles.brandTitle}>Talkisam ERP — Employee Workspace</h1>
            <span style={styles.brandSub}>
              Welcome, {user.name} ({user.email})
            </span>
          </div>
        </div>
        <div style={styles.navActions}>
          <button type="button" onClick={fetchMyTasks} style={styles.secondaryBtn}>
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          <button type="button" onClick={onLogout} style={styles.logoutBtn}>
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main style={styles.container}>
        {feedback.message && (
          <div
            style={{
              ...styles.banner,
              backgroundColor: feedback.type === 'error' ? '#fef2f2' : '#ecfdf5',
              color: feedback.type === 'error' ? '#b91c1c' : '#047857',
              borderColor: feedback.type === 'error' ? '#fecaca' : '#a7f3d0'
            }}
          >
            {feedback.message}
          </div>
        )}

        {/* Quick Summary Strip */}
        <section style={styles.summaryRow}>
          <div style={{ ...styles.summaryCard, borderLeft: '4px solid #2563eb' }}>
            <span style={styles.summaryLabel}>Matching Tasks</span>
            <strong style={styles.summaryVal}>{pagination.total}</strong>
          </div>
          <div style={{ ...styles.summaryCard, borderLeft: '4px solid #d97706' }}>
            <span style={styles.summaryLabel}>Active on Page</span>
            <strong style={styles.summaryVal}>{activeCount}</strong>
          </div>
          <div style={{ ...styles.summaryCard, borderLeft: '4px solid #059669' }}>
            <span style={styles.summaryLabel}>Completed on Page</span>
            <strong style={styles.summaryVal}>{completedCount}</strong>
          </div>
        </section>

        {/* Filter Bar */}
        <section style={styles.filterCard}>
          <div style={styles.searchWrap}>
            <Search size={15} color="#64748b" />
            <input
              type="text"
              placeholder="Search my tasks..."
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              style={styles.searchInput}
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            style={styles.filterSelect}
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In Progress</option>
            <option value="under-review">Under Review</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={filters.priority}
            onChange={(e) => updateFilter('priority', e.target.value)}
            style={styles.filterSelect}
          >
            <option value="">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>

          <label style={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={filters.overdue}
              onChange={(e) => updateFilter('overdue', e.target.checked)}
            />
            <span>Overdue only</span>
          </label>
        </section>

        {/* Task Cards Grid */}
        {loading ? (
          <p style={styles.muted}>Loading your assigned tasks...</p>
        ) : tasks.length === 0 ? (
          <div style={styles.emptyCard}>
            <p style={{ margin: 0, fontWeight: 600 }}>No assigned tasks found.</p>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>
              Tasks assigned to your account by an Admin will appear here automatically.
            </p>
          </div>
        ) : (
          <section style={styles.taskGrid}>
            {tasks.map((task) => {
              const overdue = isOverdue(task);
              const draft = drafts[task._id] || {
                status: task.status,
                userRemarks: task.userRemarks || ''
              };
              const isDirty =
                draft.status !== task.status ||
                draft.userRemarks !== (task.userRemarks || '');

              return (
                <article
                  key={task._id}
                  style={{
                    ...styles.taskCard,
                    borderTop: `4px solid ${
                      task.status === 'completed'
                        ? '#10b981'
                        : overdue
                        ? '#ef4444'
                        : '#2563eb'
                    }`
                  }}
                >
                  <div style={styles.taskTop}>
                    <span style={styles.deptBadge}>{task.department}</span>
                    <span style={priorityStyle(task.priority)}>{task.priority}</span>
                  </div>

                  <h3 style={styles.taskTitle}>{task.title}</h3>
                  {task.description && <p style={styles.taskDesc}>{task.description}</p>}

                  <div style={styles.metaRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      {overdue ? (
                        <AlertTriangle size={14} color="#dc2626" />
                      ) : task.status === 'completed' ? (
                        <CheckCircle2 size={14} color="#059669" />
                      ) : (
                        <Clock size={14} color="#64748b" />
                      )}
                      <span
                        style={{
                          fontSize: '0.8rem',
                          color: overdue ? '#dc2626' : '#475569',
                          fontWeight: overdue ? 600 : 400
                        }}
                      >
                        Due: {new Date(task.dueDate).toLocaleDateString()}
                        {overdue ? ' (OVERDUE)' : ''}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      By: {task.createdBy?.name || 'Admin'}
                    </span>
                  </div>

                  {task.completedAt && (
                    <div style={styles.completedStamp}>
                      Completed on {new Date(task.completedAt).toLocaleString()}
                    </div>
                  )}

                  {/* Employee Status & Remarks Update Controls */}
                  <div style={styles.updateBox}>
                    <div style={styles.field}>
                      <label style={styles.label}>Workflow Status</label>
                      <select
                        value={draft.status}
                        onChange={(e) => handleDraftChange(task._id, 'status', e.target.value)}
                        style={styles.input}
                      >
                        <option value="pending">Pending</option>
                        <option value="in-progress">In Progress</option>
                        <option value="under-review">Under Review</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>

                    <div style={styles.field}>
                      <label style={styles.label}>Progress / Completion Remarks</label>
                      <textarea
                        rows={2}
                        placeholder="Add status notes or completion summary for Admin..."
                        value={draft.userRemarks}
                        onChange={(e) =>
                          handleDraftChange(task._id, 'userRemarks', e.target.value)
                        }
                        style={{ ...styles.input, resize: 'vertical' }}
                      />
                    </div>

                    <button
                      type="button"
                      disabled={savingId === task._id || !isDirty}
                      onClick={() => handleSaveTaskUpdate(task._id)}
                      style={{
                        ...styles.saveBtn,
                        opacity: savingId === task._id || !isDirty ? 0.6 : 1
                      }}
                    >
                      <Send size={14} />
                      <span>
                        {savingId === task._id
                          ? 'Saving...'
                          : isDirty
                          ? 'Submit Update'
                          : 'Saved'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div style={styles.paginationBar}>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => updateFilter('page', pagination.page - 1)}
                style={styles.pageBtn}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => updateFilter('page', pagination.page + 1)}
                style={styles.pageBtn}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function priorityStyle(priority) {
  const map = {
    low: { backgroundColor: '#f1f5f9', color: '#475569' },
    medium: { backgroundColor: '#eff6ff', color: '#1d4ed8' },
    high: { backgroundColor: '#fef3c7', color: '#b45309' },
    critical: { backgroundColor: '#fee2e2', color: '#b91c1c' }
  };
  return {
    padding: '2px 8px',
    borderRadius: '999px',
    fontSize: '0.72rem',
    fontWeight: 700,
    textTransform: 'uppercase',
    ...(map[priority] || map.medium)
  };
}

const styles = {
  page: {
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    color: '#0f172a'
  },
  navbar: {
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    padding: '0.9rem 1.5rem',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem'
  },
  brand: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  brandTitle: { margin: 0, fontSize: '1.1rem', fontWeight: 700 },
  brandSub: { fontSize: '0.8rem', color: '#64748b' },
  navActions: { display: 'flex', gap: '0.6rem' },
  secondaryBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '0.45rem 0.85rem',
    backgroundColor: '#f1f5f9',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '0.85rem'
  },
  logoutBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '0.45rem 0.85rem',
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '0.85rem'
  },
  container: {
    maxWidth: '1180px',
    margin: '0 auto',
    padding: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.1rem'
  },
  banner: {
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '0.875rem',
    fontWeight: 500
  },
  summaryRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '0.9rem'
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    padding: '0.95rem 1.1rem',
    borderRadius: '10px',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem'
  },
  summaryLabel: { fontSize: '0.8rem', color: '#64748b', fontWeight: 600 },
  summaryVal: { fontSize: '1.5rem', color: '#0f172a' },
  filterCard: {
    backgroundColor: '#ffffff',
    padding: '0.9rem 1rem',
    borderRadius: '10px',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.65rem',
    alignItems: 'center'
  },
  searchWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '0.45rem 0.7rem',
    flex: '1 1 220px'
  },
  searchInput: { border: 'none', outline: 'none', fontSize: '0.875rem', width: '100%' },
  filterSelect: {
    padding: '0.48rem 0.65rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.85rem',
    backgroundColor: '#ffffff'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#b91c1c',
    cursor: 'pointer'
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    padding: '2.5rem 1.5rem',
    borderRadius: '12px',
    textAlign: 'center',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)'
  },
  taskGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))',
    gap: '1.1rem'
  },
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.15rem',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.07)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.65rem'
  },
  taskTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  deptBadge: {
    fontSize: '0.75rem',
    fontWeight: 700,
    color: '#334155',
    backgroundColor: '#f1f5f9',
    padding: '2px 8px',
    borderRadius: '6px'
  },
  taskTitle: { margin: 0, fontSize: '1.02rem', fontWeight: 700, color: '#0f172a' },
  taskDesc: { margin: 0, fontSize: '0.85rem', color: '#475569', lineHeight: 1.45 },
  metaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '0.35rem',
    borderTop: '1px solid #f1f5f9'
  },
  completedStamp: {
    fontSize: '0.76rem',
    color: '#047857',
    backgroundColor: '#ecfdf5',
    padding: '0.3rem 0.55rem',
    borderRadius: '6px',
    fontWeight: 600
  },
  updateBox: {
    marginTop: 'auto',
    paddingTop: '0.65rem',
    borderTop: '1px dashed #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.6rem'
  },
  field: { display: 'flex', flexDirection: 'column', gap: '0.25rem' },
  label: { fontSize: '0.78rem', fontWeight: 600, color: '#334155' },
  input: {
    padding: '0.5rem 0.65rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.85rem'
  },
  saveBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.45rem',
    padding: '0.55rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 600,
    fontSize: '0.85rem',
    cursor: 'pointer'
  },
  paginationBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  pageBtn: {
    padding: '0.4rem 0.8rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    cursor: 'pointer',
    fontSize: '0.82rem',
    fontWeight: 600
  },
  muted: { color: '#64748b', fontSize: '0.875rem' }
};