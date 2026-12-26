const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    targetDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed'],
      default: 'not_started',
    },
  },
  { _id: true }
);

const performanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    reviewPeriod: { type: String, required: true, trim: true },
    goals: { type: [goalSchema], default: [] },
    rating: { type: Number, min: 1, max: 5, default: null },
    feedback: { type: String, trim: true, default: '' },
    selfSummary: { type: String, trim: true, default: '' },
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: {
      type: String,
      enum: ['draft', 'submitted', 'completed'],
      default: 'draft',
    },
  },
  { timestamps: true }
);

performanceSchema.index({ employeeId: 1, reviewPeriod: 1 }, { unique: true });

module.exports = mongoose.model('Performance', performanceSchema);
