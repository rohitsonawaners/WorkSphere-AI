const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    requiredSkills: { type: [String], default: [] },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    location: { type: String, trim: true, default: 'Mumbai / Hybrid' },
    employmentType: {
      type: String,
      enum: ['full_time', 'part_time', 'internship', 'contract'],
      default: 'full_time',
    },
    openings: { type: Number, default: 1, min: 1 },
    status: {
      type: String,
      enum: ['open', 'closed', 'draft'],
      default: 'open',
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, departmentId: 1, createdAt: -1 });

module.exports = mongoose.model('Job', jobSchema);
