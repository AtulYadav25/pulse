/**
 * "just now", "12s ago", "5 min ago", "3 h ago", "2 d ago", or "never" for null.
 * `now` is a parameter (milliseconds) so tests and the useNow ticker control it.
 */
export function timeAgo(value, now = Date.now()) {
  if (!value) return 'never';
  // A clock slightly ahead of the browser's could give a negative age: treat it as now.
  const seconds = Math.max(0, Math.round((now - new Date(value).getTime()) / 1000));

  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/** Full local date and time, for tooltips: "18/12/2026, 10:42:05". */
export function formatDateTime(value) {
  return value ? new Date(value).toLocaleString() : '';
}
