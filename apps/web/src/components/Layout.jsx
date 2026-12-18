import { Link, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';

/** Header with the user's email and a logout button, around every logged-in page. */
export function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          Pulse
        </Link>
        <div className="topbar-user">
          <span className="muted">{user.email}</span>
          <button type="button" className="button" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
