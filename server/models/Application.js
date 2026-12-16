const mongoose = require('mongoose');

const APPLICATION_STAGES = [
  'applied',
  'screening',
  'interview',
  'offer',
  'hired',
  'rejected',
];

const applicationSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    candidateName: { type: String, required: true, trim: true },
    candidateEmail: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    coverNote: { type: String, trim: true, default: '' },
    resumeUrl: { type: String, default: '' },
    resumeFileKey: { type: String, default: '' },
    resumeOriginalName: { type: String, default: '' },
    resumeMimeType: { type: String, default: '' },
    extractedSkills: { type: [String], default: [] },
    matchSummary: { type: String, default: '' },
    stage: {
      type: String,
      enum: APPLICATION_STAGES,
      default: 'applied',
    },
    notes: { type: String, trim: true, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

applicationSchema.index({ jobId: 1, stage: 1, createdAt: -1 });

module.exports = mongoose.model('Application', applicationSchema);
module.exports.APPLICATION_STAGES = APPLICATION_STAGES;
