import { useAuth } from './context/AuthContext';
import AuthForm from './components/AuthForm';
import AdminDashboard from './components/AdminDashboard';
import UserDashboard from './components/UserDashboard';

export default function App() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Checking session...</div>;
  }

  if (!user) {
    return <AuthForm />;
  }

  return user.role === 'admin' ? (
    <AdminDashboard user={user} onLogout={logout} />
  ) : (
    <UserDashboard user={user} onLogout={logout} />
  );
}