import mongoose from 'mongoose';

// The values the agent reports. Rules (Task 6) may only use these names.
export const METRIC_FIELDS = [
  'heapUsedMB',
  'rssMB',
  'systemMemUsedPercent',
  'cpuPercent',
  'loadAvg1',
  'uptimeSec',
];

export const METRIC_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const metricFields = Object.fromEntries(
  METRIC_FIELDS.map((field) => [field, { type: Number, required: true }]),
);

// One document per sample.
const metricSchema = new mongoose.Schema(
  {
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    // Set by the server when the sample arrives, never by the agent.
    ts: { type: Date, required: true },
    ...metricFields,
  },
  { versionKey: false },
);

// "Latest samples of one service", used by the chart and the evaluator.
metricSchema.index({ serviceId: 1, ts: -1 });
// TTL index: MongoDB deletes each sample 7 days after its ts (checked about once a minute).
metricSchema.index({ ts: 1 }, { expireAfterSeconds: METRIC_TTL_SECONDS });

metricSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret._id;
    delete ret.serviceId;
    return ret;
  },
});

export const Metric = mongoose.model('Metric', metricSchema);
