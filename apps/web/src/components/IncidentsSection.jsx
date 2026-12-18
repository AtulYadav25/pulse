import { useIncidents } from '../hooks/useServiceDetail.js';
import { useNow } from '../hooks/useNow.js';
import { formatDateTime, formatDuration } from '../utils/time.js';
import { QueryError } from './QueryError.jsx';

/** Incident history of one service: open ones first (the API sorts them), then the newest. */
export function IncidentsSection({ serviceId }) {
  const incidents = useIncidents(serviceId);
  const now = useNow(5000);

  if (incidents.isPending) return <p className="muted">Loading incidents…</p>;
  if (incidents.isError && !incidents.data) {
    return <QueryError what="incidents" query={incidents} />;
  }
  if (incidents.data.length === 0) {
    return <p className="muted">No incidents yet. They appear here when a rule is breached.</p>;
  }

  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>Status</th>
            <th>What happened</th>
            <th>Opened</th>
            <th>Resolved</th>
            <th>Duration</th>
          </tr>
        </thead>
        <tbody>
          {incidents.data.map((incident) => {
            const isOpen = incident.status === 'open';
            // An open incident is still going: its duration grows until it resolves.
            const end = isOpen ? now : Date.parse(incident.resolvedAt);
            const seconds = (end - Date.parse(incident.openedAt)) / 1000;

            return (
              <tr key={incident.id}>
                <td>
                  <span className={`badge ${isOpen ? 'badge-down' : 'badge-unknown'}`}>
                    {isOpen ? 'Open' : 'Resolved'}
                  </span>
                </td>
                <td className="wrap">
                  {incident.message}
                  {incident.notifyError && (
                    <div className="field-error">Alert not delivered: {incident.notifyError}</div>
                  )}
                </td>
                <td>{formatDateTime(incident.openedAt)}</td>
                <td>{isOpen ? '—' : formatDateTime(incident.resolvedAt)}</td>
                <td>
                  {formatDuration(seconds)}
                  {isOpen && ' so far'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
