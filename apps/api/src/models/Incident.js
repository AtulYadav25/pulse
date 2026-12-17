import mongoose from 'mongoose';

export const INCIDENT_STATUSES = ['open', 'resolved'];

// One record per problem: opened when a rule starts breaching, resolved when it stops.
// It is how Pulse alerts once at the start and once at the end, and keeps the history.
const incidentSchema = new mongoose.Schema(
  {
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    ruleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Rule', required: true },
    status: { type: String, enum: INCIDENT_STATUSES, default: 'open' },
    openedAt: { type: Date, required: true },
    resolvedAt: { type: Date, default: null },
    peakValue: { type: Number },
    message: { type: String },
    // Why the webhook failed, if it did. A failed alert never undoes the incident.
    notifyError: { type: String, default: null },
  },
  { versionKey: false },
);

// At most ONE open incident per (service, rule), enforced by MongoDB itself.
// The index only contains documents with status "open", so resolved incidents
// (the history) never collide. A second open insert fails with E11000.
incidentSchema.index(
  { serviceId: 1, ruleId: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } },
);

// "Incidents of this service, newest first", for the incident lists.
incidentSchema.index({ serviceId: 1, openedAt: -1 });

incidentSchema.set('toJSON', {
  transform(doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
});

export const Incident = mongoose.model('Incident', incidentSchema);
