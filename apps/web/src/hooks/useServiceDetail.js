import { useQuery } from '@tanstack/react-query';
import { rulesApi, serviceKeys, servicesApi } from '../api/services.js';
import { POLL_INTERVAL_MS } from './useServices.js';

export const CHART_MINUTES = 30;

// Status, metrics and incidents change on their own (agent, evaluator), so they are polled.
// Rules change only when the user changes them, and each change refreshes them directly.

export function useService(id) {
  return useQuery({
    queryKey: serviceKeys.detail(id),
    queryFn: () => servicesApi.get(id),
    refetchInterval: POLL_INTERVAL_MS,
    select: (body) => body.service,
  });
}

export function useMetrics(id, minutes = CHART_MINUTES) {
  return useQuery({
    queryKey: serviceKeys.metrics(id, minutes),
    queryFn: () => servicesApi.metrics(id, minutes),
    refetchInterval: POLL_INTERVAL_MS,
    select: (body) => body.metrics,
  });
}

export function useIncidents(id) {
  return useQuery({
    queryKey: serviceKeys.incidents(id),
    queryFn: () => servicesApi.incidents(id),
    refetchInterval: POLL_INTERVAL_MS,
    select: (body) => body.incidents,
  });
}

export function useRules(id) {
  return useQuery({
    queryKey: serviceKeys.rules(id),
    queryFn: () => rulesApi.list(id),
    select: (body) => body.rules,
  });
}
