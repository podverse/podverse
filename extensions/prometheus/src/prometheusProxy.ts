import { fetchWithTimeout } from '@podverse/helpers-backend';

export const fetchPrometheusMetricsText = async (internalMetricsUrl: string): Promise<string> => {
  const response = await fetchWithTimeout(internalMetricsUrl, { timeoutMs: 10_000 });
  if (!response.ok) {
    throw new Error(
      `Prometheus exporter returned HTTP ${response.status} from ${internalMetricsUrl}`
    );
  }
  return response.text();
};
