import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext.jsx';

/** Shows its children only to a logged-in user; anyone else goes to /login. */
export function RequireAuth({ children }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <p className="page-message">Loading…</p>;
  if (!user) {
    // Remember where they were going, so login can send them back there.
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
