import mongoose from 'mongoose';

const ContactConsentSchema = new mongoose.Schema(
  {
    submissionId: { type: String, required: true, unique: true, index: true },
    consentStatus: {
      type: String,
      enum: ['granted', 'withdrawn'],
      default: 'granted',
    },
    consentTimestamp: { type: Date, required: true, default: Date.now },
    privacyPolicyVersion: { type: String, required: true },
    consentTextVersion: { type: String, required: true },
    purpose: { type: String, required: true },
    marketingConsent: { type: Boolean, default: false },
    marketingConsentTimestamp: { type: Date, default: null },
    retentionUntil: { type: Date, required: true },
  },
  { timestamps: true }
);

ContactConsentSchema.index({ consentTimestamp: -1 });
ContactConsentSchema.index({ consentStatus: 1, retentionUntil: 1 });

export default mongoose.models.ContactConsent ||
  mongoose.model('ContactConsent', ContactConsentSchema);
