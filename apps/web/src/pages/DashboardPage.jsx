import { useAuth } from '../auth/AuthContext.jsx';

// Placeholder until the next task (service list, add-service form, polling).
export function DashboardPage() {
  const { user } = useAuth();

  return (
    <section>
      <h1>Services</h1>
      <p className="muted">
        Logged in as {user.email}. The service list is built in the next task.
      </p>
    </section>
  );
}
