import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_MINUTES, useMetrics, useRules } from '../hooks/useServiceDetail.js';
import { formatClock, formatDateTime } from '../utils/time.js';
import { QueryError } from './QueryError.jsx';

// One chart per metric, so each has its own scale (MB and % never share an axis).
// Colours are the first three slots of a colour-blind-checked categorical palette.
const CHARTS = [
  {
    key: 'heapUsedMB',
    title: 'Heap used',
    unit: 'MB',
    color: '#257de0',
    domain: [0, 'auto'],
    format: (v) => `${Math.round(v)} MB`,
  },
  {
    key: 'systemMemUsedPercent',
    title: 'System memory',
    unit: '%',
    color: '#f47230',
    domain: [0, 100],
    format: (v) => `${Math.round(v)}%`,
  },
  {
    key: 'cpuPercent',
    title: 'CPU',
    unit: '% of one core',
    color: '#00b894',
    domain: [0, 'auto'],
    format: (v) => `${v.toFixed(1)}%`,
  },
];

export function MetricsChart({ serviceId }) {
  const metrics = useMetrics(serviceId);
  const rules = useRules(serviceId);

  if (metrics.isPending) return <p className="muted">Loading metrics…</p>;
  if (metrics.isError && !metrics.data) return <QueryError what="metrics" query={metrics} />;
  if (metrics.data.length === 0) {
    return (
      <p className="muted">
        No metrics in the last {CHART_MINUTES} minutes. The charts fill in once the agent reports
        (every 10 seconds).
      </p>
    );
  }

  // A numeric time axis spaces samples by real time, so a gap in reporting shows as a gap.
  const data = metrics.data.map((sample) => ({ ...sample, time: Date.parse(sample.ts) }));
  const latest = data[data.length - 1];
  const thresholdRules = (rules.data ?? []).filter((r) => r.type === 'threshold' && r.enabled);

  return (
    <div className="chart-grid">
      {CHARTS.map((chart) => (
        <MetricPanel
          key={chart.key}
          chart={chart}
          data={data}
          latest={latest[chart.key]}
          rules={thresholdRules.filter((r) => r.metric === chart.key)}
        />
      ))}
    </div>
  );
}

function MetricPanel({ chart, data, latest, rules }) {
  const gradientId = `fill-${chart.key}`;
  const hasValue = typeof latest === 'number';

  return (
    <figure className="metric-panel">
      <figcaption className="metric-head">
        <span className="metric-title">
          {chart.title} <span className="muted">({chart.unit})</span>
        </span>
        <span className="metric-value">{hasValue ? chart.format(latest) : '—'}</span>
      </figcaption>

      <div className="chart">
        <ResponsiveContainer width="100%" height={170}>
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chart.color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={chart.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#eceef1" vertical={false} />
            <XAxis
              dataKey="time"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={formatClock}
              tick={{ fill: '#5f6b7a' }}
              tickLine={false}
              axisLine={{ stroke: '#dde1e6' }}
              minTickGap={40}
            />
            <YAxis
              domain={chart.domain}
              tick={{ fill: '#5f6b7a' }}
              tickLine={false}
              axisLine={false}
              width={48}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ stroke: '#9aa4b1', strokeWidth: 1 }}
              content={<ChartTooltip chart={chart} />}
            />
            {rules.map((rule) => (
              <ReferenceLine
                key={rule.id}
                y={rule.threshold}
                stroke="#c4372f"
                strokeDasharray="4 4"
                ifOverflow="extendDomain"
                label={{
                  value: `rule ${rule.operator} ${rule.threshold}`,
                  position: 'insideTopRight',
                  fill: '#c4372f',
                  fontSize: 11,
                }}
              />
            ))}
            <Area
              type="monotone"
              dataKey={chart.key}
              name={chart.title}
              stroke={chart.color}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }}
              // No animation: the charts redraw every 5 seconds while polling.
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function ChartTooltip({ active, payload, label, chart }) {
  if (!active || !payload?.length) return null;
  const value = payload[0].value;
  return (
    <div className="chart-tooltip">
      <div className="muted">{formatDateTime(label)}</div>
      <div>
        <span className="swatch" style={{ background: chart.color }} /> {chart.title}:{' '}
        <strong>{typeof value === 'number' ? chart.format(value) : '—'}</strong>
      </div>
    </div>
  );
}
