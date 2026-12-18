import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_MINUTES, useMetrics } from '../hooks/useServiceDetail.js';
import { formatClock, formatDateTime } from '../utils/time.js';
import { QueryError } from './QueryError.jsx';

// Heap is in MB (left axis); system memory and CPU are percentages (right axis, 0-100).
const SERIES = [
  { key: 'heapUsedMB', name: 'Heap used (MB)', axis: 'mb', color: '#2f6fdf' },
  { key: 'systemMemUsedPercent', name: 'System memory (%)', axis: 'pct', color: '#b7791f' },
  { key: 'cpuPercent', name: 'CPU (% of one core)', axis: 'pct', color: '#2f855a' },
];

export function MetricsChart({ serviceId }) {
  const metrics = useMetrics(serviceId);

  if (metrics.isPending) return <p className="muted">Loading metrics…</p>;
  if (metrics.isError && !metrics.data) return <QueryError what="metrics" query={metrics} />;
  if (metrics.data.length === 0) {
    return (
      <p className="muted">
        No metrics in the last {CHART_MINUTES} minutes. The chart fills in once the agent reports
        (every 10 seconds).
      </p>
    );
  }

  // A numeric time axis spaces samples by real time, so a gap in reporting shows as a gap.
  const data = metrics.data.map((sample) => ({ ...sample, time: Date.parse(sample.ts) }));

  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#e5e8ec" strokeDasharray="3 3" />
          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={formatClock}
          />
          <YAxis yAxisId="mb" unit=" MB" width={72} />
          <YAxis yAxisId="pct" orientation="right" domain={[0, 100]} unit="%" width={48} />
          <Tooltip labelFormatter={formatDateTime} />
          <Legend />
          {SERIES.map((series) => (
            <Line
              key={series.key}
              yAxisId={series.axis}
              dataKey={series.key}
              name={series.name}
              stroke={series.color}
              strokeWidth={2}
              dot={false}
              // No animation: the chart redraws every 5 seconds while polling.
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
