import { Link, useParams } from 'react-router';
import { CHART_MINUTES, useService } from '../hooks/useServiceDetail.js';
import { useNow } from '../hooks/useNow.js';
import { IncidentsSection } from '../components/IncidentsSection.jsx';
import { MetricsChart } from '../components/MetricsChart.jsx';
import { QueryError } from '../components/QueryError.jsx';
import { RulesSection } from '../components/RulesSection.jsx';
import { ServiceSettings } from '../components/ServiceSettings.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { formatDateTime, timeAgo } from '../utils/time.js';

export function ServicePage() {
  const { id } = useParams();
  const service = useService(id);
  const now = useNow(5000);

  if (service.isPending) return <p className="page-message">Loading service…</p>;

  // Unknown id, someone else's service (the API answers 404 for both), or deleted meanwhile.
  if (service.error?.status === 404) {
    return (
      <section className="page-message">
        <h1>Service not found</h1>
        <p>It does not exist, or it was deleted.</p>
        <Link to="/">Back to all services</Link>
      </section>
    );
  }
  if (service.isError && !service.data) return <QueryError what="the service" query={service} />;

  const s = service.data;

  return (
    <section>
      <p className="crumb">
        <Link to="/">← All services</Link>
      </p>

      <div className="page-header service-header">
        <div>
          <h1 className="service-title">
            {s.name} <StatusBadge status={s.status} />
          </h1>
          <p className="muted">
            Last seen <span title={formatDateTime(s.lastSeenAt)}>{timeAgo(s.lastSeenAt, now)}</span>{' '}
            · Webhook: {s.webhookUrl ? <span className="mono">{s.webhookUrl}</span> : 'none'}
          </p>
        </div>
      </div>

      {service.isError && (
        <p className="alert alert-warning" role="status">
          Could not refresh ({service.error.message}). Showing data from{' '}
          {timeAgo(service.dataUpdatedAt, now)}.
        </p>
      )}

      {/* key: rebuild every section when moving to another service, so no state is carried over. */}
      <div key={s.id}>
        <div className="card section">
          <div className="section-head">
            <h2>Metrics</h2>
            <span className="muted">Last {CHART_MINUTES} minutes · one sample every 10 s</span>
          </div>
          <MetricsChart serviceId={s.id} />
        </div>

        <div className="card section">
          <h2>Incidents</h2>
          <IncidentsSection serviceId={s.id} />
        </div>

        <div className="card section">
          <h2>Rules</h2>
          <RulesSection serviceId={s.id} />
        </div>

        <div className="card section">
          <h2>Settings</h2>
          <ServiceSettings service={s} />
        </div>
      </div>
    </section>
  );
}
