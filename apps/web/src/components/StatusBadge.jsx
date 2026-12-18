// The four statuses the evaluator sets on a service, with what each one means.
const STATUSES = {
  healthy: { label: 'Healthy', help: 'Reporting, no open incidents' },
  degraded: { label: 'Degraded', help: 'A threshold rule is breached' },
  down: { label: 'Down', help: 'No data for longer than the heartbeat rule allows' },
  unknown: { label: 'Unknown', help: 'No data received yet' },
};

export function StatusBadge({ status }) {
  const { label, help } = STATUSES[status] ?? STATUSES.unknown;
  return (
    <span className={`badge badge-${status in STATUSES ? status : 'unknown'}`} title={help}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
