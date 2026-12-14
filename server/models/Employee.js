const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const employeeSchema = new mongoose.Schema(
  {
    employeeCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    designation: { type: String, required: true, trim: true },
    joiningDate: { type: Date, required: true },
    exitDate: { type: Date, default: null },
    exitReason: { type: String, trim: true, default: '' },
    salaryStructureId: { type: mongoose.Schema.Types.ObjectId, ref: 'SalaryStructure', default: null },
    baseSalaryPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'baseSalaryPaise must be an integer (paise)',
      },
    },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['active', 'on_leave', 'exited'],
      default: 'active',
    },
    documents: { type: [documentSchema], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

employeeSchema.index({ departmentId: 1, status: 1 });

module.exports = mongoose.model('Employee', employeeSchema);
