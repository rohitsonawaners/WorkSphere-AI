const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number },
    lng: { type: Number },
    label: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    // Normalized local date string YYYY-MM-DD for reliable daily uniqueness
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    checkIn: { type: Date, default: null },
    checkOut: { type: Date, default: null },
    status: {
      type: String,
      enum: ['present', 'late', 'half_day', 'absent', 'on_leave'],
      default: 'present',
    },
    workMinutes: { type: Number, default: 0, min: 0 },
    verificationMethod: {
      type: String,
      enum: ['web', 'gps', 'face'],
      default: 'web',
    },
    location: { type: locationSchema, default: null },
    notes: { type: String, trim: true, default: '' },
    exceptionNote: { type: String, trim: true, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: -1, status: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
