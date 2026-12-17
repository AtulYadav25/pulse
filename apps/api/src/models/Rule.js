import mongoose from 'mongoose';
import { METRIC_FIELDS } from './Metric.js';

export const RULE_TYPES = ['threshold', 'heartbeat'];
export const OPERATORS = ['>', '>=', '<', '<='];

// Which fields belong to which rule type. Used by validation and by PATCH.
export const THRESHOLD_FIELDS = ['metric', 'operator', 'threshold', 'forSamples'];
export const HEARTBEAT_FIELDS = ['maxSilenceSeconds'];

const ruleSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    type: { type: String, enum: RULE_TYPES, required: true },
    enabled: { type: Boolean, default: true },

    // threshold: "<metric> <operator> <threshold>" for <forSamples> samples in a row
    metric: { type: String, enum: METRIC_FIELDS },
    operator: { type: String, enum: OPERATORS },
    threshold: { type: Number },
    forSamples: { type: Number, min: 1, max: 20 },

    // heartbeat: no data for more than <maxSilenceSeconds>
    maxSilenceSeconds: { type: Number, min: 10, max: 86400 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

ruleSchema.set('toJSON', {
  transform(doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Rule = mongoose.model('Rule', ruleSchema);
