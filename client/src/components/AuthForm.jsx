import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck, UserPlus, LogIn, KeyRound } from 'lucide-react';

export default function AuthForm() {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (isRegister) {
        await register(formData.name, formData.email, formData.password);
      } else {
        await login(formData.email, formData.password);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminDemoLogin = async () => {
    setSubmitting(true);
    setError('');
    try {
      await login('admin@talkisam.com', '123456');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Demo Admin login failed. Run "node seed.js" in server first.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.wrapper}>
      <div style={styles.card}>
        <div style={styles.header}>
          <ShieldCheck size={32} color="#2563eb" />
          <h2 style={styles.title}>Talkisam ERP Task Portal</h2>
          <p style={styles.subtitle}>
            {isRegister ? 'Create an Employee Account' : 'Sign in to access your workspace'}
          </p>
        </div>

        {/* One-Click Demo Admin Login */}
        {!isRegister && (
          <button
            type="button"
            onClick={handleAdminDemoLogin}
            disabled={submitting}
            style={styles.demoBtn}
          >
            <KeyRound size={16} />
            <span>One-Click Admin Demo Login (admin@talkisam.com)</span>
          </button>
        )}

        {error && <div style={styles.errorBox}>{error}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          {isRegister && (
            <div style={styles.field}>
              <label style={styles.label}>Full Name</label>
              <input
                type="text"
                name="name"
                placeholder="e.g. Rahul Nair"
                value={formData.name}
                onChange={handleChange}
                required
                style={styles.input}
              />
            </div>
          )}

          <div style={styles.field}>
            <label style={styles.label}>Email Address</label>
            <input
              type="email"
              name="email"
              placeholder="you@talkisam.com"
              value={formData.email}
              onChange={handleChange}
              required
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              name="password"
              placeholder="••••••"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={6}
              style={styles.input}
            />
          </div>

          <button type="submit" disabled={submitting} style={styles.submitBtn}>
            {isRegister ? <UserPlus size={16} /> : <LogIn size={16} />}
            <span>
              {submitting
                ? 'Please wait...'
                : isRegister
                ? 'Register Employee'
                : 'Sign In'}
            </span>
          </button>
        </form>

        <div style={styles.footer}>
          {isRegister ? 'Already have an account?' : 'New employee? Register to receive tasks:'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsRegister((prev) => !prev);
              setError('');
            }}
            style={styles.switchBtn}
          >
            {isRegister ? 'Sign In' : 'Create Employee Account'}
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  wrapper: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    padding: '1rem',
    fontFamily: 'system-ui, -apple-system, sans-serif'
  },
  card: {
    width: '100%',
    maxWidth: '420px',
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    padding: '2rem',
    boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)'
  },
  header: { textAlign: 'center', marginBottom: '1.25rem' },
  title: { margin: '0.5rem 0 0.25rem', fontSize: '1.35rem', color: '#0f172a' },
  subtitle: { margin: 0, fontSize: '0.875rem', color: '#64748b' },
  demoBtn: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.65rem 1rem',
    marginBottom: '1rem',
    backgroundColor: '#eff6ff',
    color: '#1d4ed8',
    border: '1px solid #bfdbfe',
    borderRadius: '8px',
    fontWeight: 600,
    fontSize: '0.85rem',
    cursor: 'pointer'
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    padding: '0.65rem',
    borderRadius: '8px',
    fontSize: '0.85rem',
    marginBottom: '1rem'
  },
  form: { display: 'flex', flexDirection: 'column', gap: '0.9rem' },
  field: { display: 'flex', flexDirection: 'column', gap: '0.35rem' },
  label: { fontSize: '0.85rem', fontWeight: 600, color: '#334155' },
  input: {
    padding: '0.6rem 0.75rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.95rem',
    outline: 'none'
  },
  submitBtn: {
    marginTop: '0.25rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '0.7rem',
    backgroundColor: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    fontWeight: 600,
    fontSize: '0.95rem',
    cursor: 'pointer'
  },
  footer: {
    marginTop: '1.25rem',
    textAlign: 'center',
    fontSize: '0.85rem',
    color: '#475569'
  },
  switchBtn: {
    background: 'none',
    border: 'none',
    color: '#2563eb',
    fontWeight: 600,
    cursor: 'pointer',
    textDecoration: 'underline',
    padding: 0
  }
};