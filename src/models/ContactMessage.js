import mongoose from 'mongoose';

const EmbeddedConsentSchema = new mongoose.Schema(
  {
    status: { type: Boolean, required: true, default: false },
    consentTimestamp: { type: Date, required: true },
    privacyPolicyVersion: { type: String, required: true },
    consentTextVersion: { type: String, required: true },
    purpose: { type: String, required: true },
    marketingConsent: { type: Boolean, default: false },
    marketingConsentTimestamp: { type: Date, default: null },
  },
  { _id: false }
);

const ContactMessageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: '' },
    category: { type: String, default: 'General Support' },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    preferredContact: { type: String, default: 'Email' },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'replied', 'resolved'],
      default: 'pending',
    },
    adminNotes: { type: String, default: '' },
    consent: { type: EmbeddedConsentSchema, default: undefined },
    retentionExpiresAt: { type: Date, default: undefined },
  },
  { timestamps: true }
);

ContactMessageSchema.index({ createdAt: -1 });
ContactMessageSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.ContactMessage || mongoose.model('ContactMessage', ContactMessageSchema);
