import { useEffect, useState } from 'react';

/**
 * The current time, updated every `intervalMs`. Lets "last seen 40s ago" keep counting
 * even when the data itself has not changed (e.g. a service that stopped reporting).
 */
export function useNow(intervalMs) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
