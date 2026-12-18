import { Link, Outlet } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';

/** Header with the user's email and a logout button, around every logged-in page. */
export function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <BrandMark />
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

/** A heartbeat line: the logo. */
export function BrandMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="brand-mark">
      <path
        d="M2 12h5l2.5-6 5 12 2.5-6H22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
