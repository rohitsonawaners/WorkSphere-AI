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

const salaryStructureSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      unique: true,
    },
    basicPaise: { ...intPaiseField(0), required: true },
    hraPaise: intPaiseField(0),
    conveyancePaise: intPaiseField(0),
    specialAllowancePaise: intPaiseField(0),
    pfDeductionPaise: intPaiseField(0),
    professionalTaxPaise: intPaiseField(0),
    otherDeductionsPaise: intPaiseField(0),
    effectiveFrom: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SalaryStructure', salaryStructureSchema);
