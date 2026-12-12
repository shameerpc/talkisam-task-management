import { useEffect, useState, useCallback } from 'react';
import api from '../api/axios';
import useDebounce from '../hooks/useDebounce';
import {
  LayoutDashboard,
  PlusCircle,
  Search,
  Trash2,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  RefreshCw
} from 'lucide-react';

const INITIAL_FORM = {
  title: '',
  description: '',
  department: 'General',
  priority: 'medium',
  dueDate: '',
  assignedTo: ''
};

export default function AdminDashboard({ user, onLogout }) {
  const [stats, setStats] = useState({
    statusSummary: { total: 0, pending: 0, 'in-progress': 0, 'under-review': 0, completed: 0 },
    overdue: 0,
    employeeWorkload: []
  });
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 6, totalPages: 1 });

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    priority: '',
    department: '',
    assignedTo: '',
    overdue: false,
    page: 1
  });

  // Create Task Form
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });


   const debouncedSearch = useDebounce(filters.search, 400);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 3500);
  };

  // Load assignable employees & aggregation stats
  const fetchMetaAndStats = useCallback(async () => {
    try {
      const [usersRes, statsRes] = await Promise.all([
        api.get('/auth/users'),
        api.get('/tasks/stats')
      ]);
      setEmployees(usersRes.data);
      setStats(statsRes.data);
      if (usersRes.data.length > 0) {
        setFormData((prev) =>
          prev.assignedTo ? prev : { ...prev, assignedTo: usersRes.data[0]._id }
        );
      }
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to load dashboard metrics');
    }
  }, []);

 const fetchTasks = useCallback(async () => {
  setLoading(true);
  try {
    const params = {
      page: filters.page,
      limit: 6
    };
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (filters.status) params.status = filters.status;
    if (filters.priority) params.priority = filters.priority;
    if (filters.department) params.department = filters.department;
    if (filters.assignedTo) params.assignedTo = filters.assignedTo;
    if (filters.overdue) params.overdue = 'true';

    const { data } = await api.get('/tasks', { params });
    setTasks(data.tasks);
    setPagination(data.pagination);
  } catch (err) {
    showFeedback('error', err.response?.data?.message || 'Failed to load tasks');
  } finally {
    setLoading(false);
  }
}, [
  debouncedSearch,
  filters.page,
  filters.status,
  filters.priority,
  filters.department,
  filters.assignedTo,
  filters.overdue
]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial dashboard data fetch
    fetchMetaAndStats();
  }, [fetchMetaAndStats]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial task list fetch
    fetchTasks();
  }, [fetchTasks]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!formData.assignedTo) {
      showFeedback('error', 'No employees registered yet. Register an employee account first.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/tasks', formData);
      setFormData((prev) => ({
        ...INITIAL_FORM,
        assignedTo: employees[0]?._id || prev.assignedTo
      }));
      showFeedback('success', 'Task created and assigned successfully');
      await Promise.all([fetchTasks(), fetchMetaAndStats()]);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminStatusChange = async (taskId, newStatus) => {
    try {
      await api.put(`/tasks/${taskId}`, { status: newStatus });
      showFeedback('success', `Task status updated to ${newStatus}`);
      await Promise.all([fetchTasks(), fetchMetaAndStats()]);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Delete this task permanently?')) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      showFeedback('success', 'Task deleted');
      await Promise.all([fetchTasks(), fetchMetaAndStats()]);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to delete task');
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

  return (
    <div style={styles.page}>
      {/* Top Navbar */}
      <header style={styles.navbar}>
        <div style={styles.brand}>
          <LayoutDashboard size={22} color="#2563eb" />
          <div>
            <h1 style={styles.brandTitle}>Talkisam ERP — Admin Console</h1>
            <span style={styles.brandSub}>Logged in as {user.name} ({user.email})</span>
          </div>
        </div>
        <div style={styles.navActions}>
          <button
            type="button"
            onClick={() => Promise.all([fetchTasks(), fetchMetaAndStats()])}
            style={styles.secondaryBtn}
            title="Refresh metrics & tasks"
          >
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

        {/* KPI Cards Row */}
        <section style={styles.kpiGrid}>
          <KpiCard label="Total Tasks" value={stats.statusSummary.total} accent="#2563eb" />
          <KpiCard label="Pending" value={stats.statusSummary.pending} accent="#d97706" />
          <KpiCard label="In Progress" value={stats.statusSummary['in-progress']} accent="#0284c7" />
          <KpiCard label="Under Review" value={stats.statusSummary['under-review']} accent="#7c3aed" />
          <KpiCard label="Completed" value={stats.statusSummary.completed} accent="#059669" />
          <KpiCard label="Overdue SLA" value={stats.overdue} accent="#dc2626" />
        </section>

        {/* Main 2-Column Workspace: Create/Assign Form + Employee Workload */}
        <section style={styles.topWorkspace}>
          {/* Create & Assign Task Form */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <PlusCircle size={18} color="#2563eb" />
              <h2 style={styles.cardTitle}>Create & Assign Task</h2>
            </div>

            <form onSubmit={handleCreateTask} style={styles.form}>
              <div style={styles.field}>
                <label style={styles.label}>Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Monthly GST Reconciliation"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  style={styles.input}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Description / Instructions</label>
                <textarea
                  rows={2}
                  placeholder="Scope, deliverable format, or SOP notes..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  style={{ ...styles.input, resize: 'vertical' }}
                />
              </div>

              <div style={styles.row2}>
                <div style={styles.field}>
                  <label style={styles.label}>Assign Employee *</label>
                  <select
                    required
                    value={formData.assignedTo}
                    onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                    style={styles.input}
                  >
                    {employees.length === 0 ? (
                      <option value="">No employees registered yet</option>
                    ) : (
                      employees.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.name} ({emp.email})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Due Date (SLA) *</label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    style={styles.input}
                  />
                </div>
              </div>

              <div style={styles.row2}>
                <div style={styles.field}>
                  <label style={styles.label}>Department</label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    style={styles.input}
                  >
                    <option value="General">General</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Operations">Operations</option>
                    <option value="Marketing">Marketing</option>
                    <option value="HR">HR</option>
                  </select>
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    style={styles.input}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <button type="submit" disabled={submitting} style={styles.primaryBtn}>
                {submitting ? 'Assigning...' : 'Assign Task'}
              </button>
            </form>
          </div>

          {/* Per-Employee Workload Summary (MongoDB Aggregation) */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <Users size={18} color="#2563eb" />
              <h2 style={styles.cardTitle}>Employee Workload Summary</h2>
            </div>

            {stats.employeeWorkload.length === 0 ? (
              <p style={styles.muted}>No tasks assigned yet. Create a task or register employees.</p>
            ) : (
              <div style={styles.workloadList}>
                {stats.employeeWorkload.map((emp) => {
                  const pct =
                    emp.totalTasks > 0
                      ? Math.round((emp.completedTasks / emp.totalTasks) * 100)
                      : 0;
                  return (
                    <div key={emp._id} style={styles.workloadItem}>
                      <div style={styles.workloadTop}>
                        <div>
                          <strong style={{ color: '#0f172a' }}>{emp.name}</strong>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{emp.email}</div>
                        </div>
                        <div style={styles.workloadBadges}>
                          <span style={styles.pillBlue}>Active: {emp.activeTasks}</span>
                          <span style={styles.pillGreen}>Done: {emp.completedTasks}/{emp.totalTasks}</span>
                        </div>
                      </div>
                      <div style={styles.progressTrack}>
                        <div style={{ ...styles.progressFill, width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Master Task Table + Filters + Pagination */}
        <section style={styles.card}>
          <div style={styles.tableTopBar}>
            <h2 style={styles.cardTitle}>All Assigned Tasks ({pagination.total})</h2>

            <div style={styles.filterBar}>
              <div style={styles.searchWrap}>
                <Search size={15} color="#64748b" />
                <input
                  type="text"
                  placeholder="Search title or description..."
                  value={filters.search}
                  onChange={(e) => updateFilter('search', e.target.value)}
                  style={styles.searchInput}
                />
              </div>

              <select
                value={filters.assignedTo}
                onChange={(e) => updateFilter('assignedTo', e.target.value)}
                style={styles.filterSelect}
              >
                <option value="">All Employees</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name}
                  </option>
                ))}
              </select>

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

              <select
                value={filters.department}
                onChange={(e) => updateFilter('department', e.target.value)}
                style={styles.filterSelect}
              >
                <option value="">All Depts</option>
                <option value="General">General</option>
                <option value="Engineering">Engineering</option>
                <option value="Operations">Operations</option>
                <option value="Marketing">Marketing</option>
                <option value="HR">HR</option>
              </select>

              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={filters.overdue}
                  onChange={(e) => updateFilter('overdue', e.target.checked)}
                />
                <span>Overdue only</span>
              </label>
            </div>
          </div>

          {loading ? (
            <p style={styles.muted}>Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p style={styles.muted}>No tasks match your current filters.</p>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Task & Remarks</th>
                    <th style={styles.th}>Assignee</th>
                    <th style={styles.th}>Dept / Priority</th>
                    <th style={styles.th}>Due Date</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => {
                    const overdue = isOverdue(task);
                    return (
                      <tr key={task._id} style={styles.tr}>
                        <td style={styles.td}>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{task.title}</div>
                          {task.description && (
                            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>
                              {task.description}
                            </div>
                          )}
                          {task.userRemarks && (
                            <div style={styles.remarkBox}>
                              <strong>Employee Note:</strong> {task.userRemarks}
                            </div>
                          )}
                        </td>

                        <td style={styles.td}>
                          <div style={{ fontWeight: 500 }}>{task.assignedTo?.name || '—'}</div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {task.assignedTo?.email}
                          </div>
                        </td>

                        <td style={styles.td}>
                          <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>{task.department}</div>
                          <span style={priorityStyle(task.priority)}>{task.priority}</span>
                        </td>

                        <td style={styles.td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.85rem' }}>
                            {overdue ? (
                              <AlertTriangle size={14} color="#dc2626" />
                            ) : task.status === 'completed' ? (
                              <CheckCircle2 size={14} color="#059669" />
                            ) : (
                              <Clock size={14} color="#64748b" />
                            )}
                            <span style={{ color: overdue ? '#dc2626' : '#334155', fontWeight: overdue ? 600 : 400 }}>
                              {new Date(task.dueDate).toLocaleDateString()}
                            </span>
                          </div>
                          {overdue && <span style={styles.overdueTag}>OVERDUE</span>}
                        </td>

                        <td style={styles.td}>
                          <select
                            value={task.status}
                            onChange={(e) => handleAdminStatusChange(task._id, e.target.value)}
                            style={styles.statusSelect}
                          >
                            <option value="pending">Pending</option>
                            <option value="in-progress">In Progress</option>
                            <option value="under-review">Under Review</option>
                            <option value="completed">Completed</option>
                          </select>
                        </td>

                        <td style={styles.td}>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task._id)}
                            style={styles.deleteBtn}
                            title="Delete task"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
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
        </section>
      </main>
    </div>
  );
}

function KpiCard({ label, value, accent }) {
  return (
    <div style={{ ...styles.kpiCard, borderTop: `4px solid ${accent}` }}>
      <span style={styles.kpiLabel}>{label}</span>
      <strong style={styles.kpiValue}>{value}</strong>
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
    display: 'inline-block',
    marginTop: 4,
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
    maxWidth: '1240px',
    margin: '0 auto',
    padding: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem'
  },
  banner: {
    padding: '0.75rem 1rem',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '0.875rem',
    fontWeight: 500
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: '0.9rem'
  },
  kpiCard: {
    backgroundColor: '#ffffff',
    padding: '1rem',
    borderRadius: '10px',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.35rem'
  },
  kpiLabel: { fontSize: '0.8rem', color: '#64748b', fontWeight: 600 },
  kpiValue: { fontSize: '1.6rem', color: '#0f172a' },
  topWorkspace: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
    gap: '1.25rem'
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '1.25rem',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)'
  },
  cardHeader: { display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' },
  cardTitle: { margin: 0, fontSize: '1rem', fontWeight: 700 },
  form: { display: 'flex', flexDirection: 'column', gap: '0.8rem' },
  row2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' },
  field: { display: 'flex', flexDirection: 'column', gap: '0.3rem' },
  label: { fontSize: '0.8rem', fontWeight: 600, color: '#334155' },
  input: {
    padding: '0.55rem 0.7rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.875rem'
  },
  primaryBtn: {
    marginTop: '0.25rem',
    padding: '0.65rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  workloadList: { display: 'flex', flexDirection: 'column', gap: '0.85rem' },
  workloadItem: {
    padding: '0.75rem',
    borderRadius: '8px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0'
  },
  workloadTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.5rem',
    gap: '0.5rem'
  },
  workloadBadges: { display: 'flex', gap: '0.4rem' },
  pillBlue: {
    backgroundColor: '#dbeafe',
    color: '#1e40af',
    padding: '2px 8px',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: 600
  },
  pillGreen: {
    backgroundColor: '#d1fae5',
    color: '#065f46',
    padding: '2px 8px',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: 600
  },
  progressTrack: {
    height: '6px',
    backgroundColor: '#e2e8f0',
    borderRadius: '999px',
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10b981',
    transition: 'width 0.3s ease'
  },
  tableTopBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem',
    marginBottom: '1rem'
  },
  filterBar: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' },
  searchWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '0.4rem 0.65rem',
    backgroundColor: '#ffffff'
  },
  searchInput: { border: 'none', outline: 'none', fontSize: '0.85rem', width: '180px' },
  filterSelect: {
    padding: '0.45rem 0.6rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.82rem',
    backgroundColor: '#ffffff'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 5,
    fontSize: '0.82rem',
    fontWeight: 600,
    color: '#b91c1c',
    cursor: 'pointer'
  },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  th: {
    padding: '0.7rem',
    fontSize: '0.78rem',
    textTransform: 'uppercase',
    color: '#64748b',
    borderBottom: '1px solid #e2e8f0'
  },
  tr: { borderBottom: '1px solid #f1f5f9' },
  td: { padding: '0.75rem 0.7rem', verticalAlign: 'top', fontSize: '0.875rem' },
  remarkBox: {
    marginTop: 6,
    padding: '0.35rem 0.55rem',
    backgroundColor: '#f0fdf4',
    borderLeft: '3px solid #16a34a',
    fontSize: '0.78rem',
    color: '#166534'
  },
  overdueTag: {
    display: 'inline-block',
    marginTop: 3,
    fontSize: '0.68rem',
    fontWeight: 700,
    color: '#dc2626',
    backgroundColor: '#fef2f2',
    padding: '1px 6px',
    borderRadius: '4px'
  },
  statusSelect: {
    padding: '0.35rem 0.5rem',
    borderRadius: '6px',
    border: '1px solid #cbd5e1',
    fontSize: '0.82rem',
    fontWeight: 600
  },
  deleteBtn: {
    padding: '0.4rem',
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    border: '1px solid #fecaca',
    borderRadius: '6px',
    cursor: 'pointer'
  },
  paginationBar: {
    marginTop: '1rem',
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