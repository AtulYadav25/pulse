import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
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
        <div>
          <h1>Services</h1>
          <p className="muted page-sub">Every app reporting to Pulse, refreshed every 5 seconds.</p>
        </div>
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
  const navigate = useNavigate();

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

      <SummaryTiles services={services} />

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
              <tr
                key={service.id}
                className="row-link"
                // The name is a real link (keyboard, middle-click); the rest of the row clicks too.
                onClick={(e) => !e.target.closest('a') && navigate(`/services/${service.id}`)}
              >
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

/** Four numbers at the top of the dashboard: the whole fleet at a glance. */
function SummaryTiles({ services }) {
  const count = (status) => services.filter((s) => s.status === status).length;
  const openIncidents = services.reduce((sum, s) => sum + s.openIncidentCount, 0);
  const attention = count('degraded') + count('down');

  const tiles = [
    { label: 'Services', value: services.length },
    { label: 'Healthy', value: count('healthy') },
    { label: 'Degraded or down', value: attention, alert: attention > 0 },
    { label: 'Open incidents', value: openIncidents, alert: openIncidents > 0 },
  ];

  return (
    <div className="stat-grid">
      {tiles.map((tile) => (
        <div key={tile.label} className="card stat">
          <div className="stat-label">{tile.label}</div>
          <div className={`stat-value${tile.alert ? ' count-alert' : ''}`}>{tile.value}</div>
        </div>
      ))}
    </div>
  );
}
