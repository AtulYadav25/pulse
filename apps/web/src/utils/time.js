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

/** A length of time: "45s", "3 min 20s", "2 h 5 min", "1 d 3 h". */
export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const minutes = Math.floor(s / 60);
  if (minutes < 60) return s % 60 ? `${minutes} min ${s % 60}s` : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days} d ${hours % 24} h` : `${days} d`;
}

/** Clock time for chart axes: "14:05". */
export function formatClock(value) {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Full local date and time, for tooltips: "18/12/2026, 10:42:05". */
export function formatDateTime(value) {
  return value ? new Date(value).toLocaleString() : '';
}
