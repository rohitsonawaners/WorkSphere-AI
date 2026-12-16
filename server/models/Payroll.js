const mongoose = require('mongoose');

const intPaiseField = (defaultVal = 0) => ({
  type: Number,
  default: defaultVal,
  min: 0,
  validate: {
    validator: Number.isInteger,
    message: 'Monetary values must be integers in paise',
  },
});

const breakdownSchema = new mongoose.Schema(
  {
    hraPaise: intPaiseField(0),
    conveyancePaise: intPaiseField(0),
    specialAllowancePaise: intPaiseField(0),
    pfDeductionPaise: intPaiseField(0),
    professionalTaxPaise: intPaiseField(0),
    otherDeductionsPaise: intPaiseField(0),
    unpaidLeaveDays: { type: Number, default: 0, min: 0 },
    unpaidLeaveDeductionPaise: intPaiseField(0),
    daysInMonth: { type: Number, default: 30, min: 28, max: 31 },
  },
  { _id: false }
);

const payrollSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    period: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    basicSalary: { ...intPaiseField(0), required: true },
    allowances: intPaiseField(0),
    deductions: intPaiseField(0),
    netSalary: { ...intPaiseField(0), required: true },
    status: {
      type: String,
      enum: ['draft', 'processed', 'paid'],
      default: 'processed',
    },
    breakdown: { type: breakdownSchema, default: () => ({}) },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

payrollSchema.index({ employeeId: 1, period: 1 }, { unique: true });
payrollSchema.index({ period: -1, status: 1 });

module.exports = mongoose.model('Payroll', payrollSchema);
