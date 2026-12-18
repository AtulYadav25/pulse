import { Link, useParams } from 'react-router';

// Placeholder until the next task (chart, rules, incidents, edit, rotate token, delete).
export function ServicePage() {
  const { id } = useParams();

  return (
    <section>
      <p>
        <Link to="/">← All services</Link>
      </p>
      <h1>Service</h1>
      <p className="muted">Details for service {id} are built in the next task.</p>
    </section>
  );
}
