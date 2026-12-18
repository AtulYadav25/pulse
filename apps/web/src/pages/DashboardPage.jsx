import { useState } from 'react';
import { Link } from 'react-router';
import { useServices } from '../hooks/useServices.js';
import { useNow } from '../hooks/useNow.js';
import { AddServiceForm } from '../components/AddServiceForm.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { TokenNotice } from '../components/TokenNotice.jsx';
import { formatDateTime, timeAgo } from '../utils/time.js';

export function DashboardPage() {
  const services = useServices();
  const [adding, setAdding] = useState(false);
  // { service, token } right after creation, until the user confirms they saved the token.
  const [created, setCreated] = useState(null);

  return (
    <section>
      <div className="page-header">
        <h1>Services</h1>
        {!adding && !created && (
          <button type="button" className="button button-primary" onClick={() => setAdding(true)}>
            Add service
          </button>
        )}
      </div>

      {created && (
        <TokenNotice
          serviceName={created.service.name}
          token={created.token}
          onDone={() => setCreated(null)}
        />
      )}
      {adding && (
        <AddServiceForm
          onCancel={() => setAdding(false)}
          onCreated={(result) => {
            setAdding(false);
            setCreated(result);
          }}
        />
      )}

      <ServiceList query={services} />
    </section>
  );
}

/** The list with its loading, error and empty states. `query` is the useServices() result. */
function ServiceList({ query }) {
  const now = useNow(5000);

  if (query.isPending) return <p className="muted">Loading services…</p>;

  // Failed before any data arrived: nothing to show but the error.
  if (query.isError && !query.data) {
    return (
      <div className="alert alert-error" role="alert">
        Could not load services: {query.error.message}{' '}
        <button type="button" className="button" onClick={() => query.refetch()}>
          Try again
        </button>
      </div>
    );
  }

  const services = query.data;
  if (services.length === 0) {
    return (
      <div className="card empty-state">
        <p>No services yet.</p>
        <p className="muted">
          Add a service to get a token, then start the Pulse agent in your app with that token.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* A background refresh failed: keep showing the last data, but say it may be stale. */}
      {query.isError && (
        <p className="alert alert-warning" role="status">
          Could not refresh ({query.error.message}). Showing data from{' '}
          {timeAgo(query.dataUpdatedAt, now)}.
        </p>
      )}

      <div className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th>Service</th>
              <th>Status</th>
              <th>Last seen</th>
              <th>Open incidents</th>
              <th>Token</th>
            </tr>
          </thead>
          <tbody>
            {services.map((service) => (
              <tr key={service.id}>
                <td>
                  <Link to={`/services/${service.id}`}>{service.name}</Link>
                </td>
                <td>
                  <StatusBadge status={service.status} />
                </td>
                <td title={formatDateTime(service.lastSeenAt)}>
                  {timeAgo(service.lastSeenAt, now)}
                </td>
                <td className={service.openIncidentCount > 0 ? 'count-alert' : 'muted'}>
                  {service.openIncidentCount}
                </td>
                <td className="mono muted">{service.tokenPrefix}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
