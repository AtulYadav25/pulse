import { useQuery } from '@tanstack/react-query';
import { SERVICES_KEY, servicesApi } from '../api/services.js';

export const POLL_INTERVAL_MS = 5000;

/**
 * The user's services, refreshed every 5 seconds while the tab is visible
 * (TanStack pauses refetchInterval in a background tab). data is the array of services.
 */
export function useServices() {
  return useQuery({
    queryKey: SERVICES_KEY,
    queryFn: servicesApi.list,
    refetchInterval: POLL_INTERVAL_MS,
    select: (body) => body.services,
  });
}
