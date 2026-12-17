import mongoose from 'mongoose';

export const SERVICE_STATUSES = ['unknown', 'healthy', 'degraded', 'down'];

const serviceSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    // sha256 of the service token. The token itself is never stored.
    tokenHash: { type: String, required: true, unique: true },
    tokenPrefix: { type: String, required: true },
    webhookUrl: { type: String, default: null },
    // Set by the evaluator (Step 2). Stays "unknown" until then.
    status: { type: String, enum: SERVICE_STATUSES, default: 'unknown' },
    lastSeenAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// One name per owner. Its first field also serves every "all services of this owner" query,
// so ownerId needs no index of its own.
serviceSchema.index({ ownerId: 1, name: 1 }, { unique: true });

serviceSchema.set('toJSON', {
  transform(doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.tokenHash;
    return ret;
  },
});

export const Service = mongoose.model('Service', serviceSchema);
