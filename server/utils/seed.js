const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Employee = require('../models/Employee');

async function seedInitialData() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@worksphere.ai';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@1234';

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await User.create({
      name: 'Super Admin',
      email: adminEmail,
      passwordHash,
      role: 'super_admin',
      isActive: true,
    });
    console.log(`Seeded Super Admin: ${adminEmail}`);
  } else {
    console.log(`Super Admin already exists: ${adminEmail}`);
  }

  // Seed default departments & sample users for the 4 roles if none exist yet
  const deptCount = await Department.countDocuments();
  if (deptCount === 0) {
    const [engDept, hrDept] = await Department.insertMany([
      { name: 'Engineering', description: 'Product engineering and platform architecture' },
      { name: 'Human Resources', description: 'People operations, talent, and payroll' },
    ]);

    const demoAccounts = [
      {
        employeeCode: 'WS-1001',
        name: 'Aarav Sharma',
        email: 'hr@worksphere.ai',
        departmentId: hrDept._id,
        designation: 'HR Manager',
        role: 'hr_manager',
        baseSalaryPaise: 9500000,
      },
      {
        employeeCode: 'WS-1002',
        name: 'Priya Verma',
        email: 'manager@worksphere.ai',
        departmentId: engDept._id,
        designation: 'Engineering Manager',
        role: 'dept_manager',
        baseSalaryPaise: 12000000,
      },
      {
        employeeCode: 'WS-1003',
        name: 'Rohan Patel',
        email: 'employee@worksphere.ai',
        departmentId: engDept._id,
        designation: 'Software Engineer',
        role: 'employee',
        baseSalaryPaise: 7500000,
      },
    ];

    const demoPasswordHash = await bcrypt.hash(
      process.env.SEED_DEMO_PASSWORD || 'Demo@1234',
      10
    );

    for (const acc of demoAccounts) {
      const emp = await Employee.create({
        employeeCode: acc.employeeCode,
        name: acc.name,
        email: acc.email,
        departmentId: acc.departmentId,
        designation: acc.designation,
        joiningDate: new Date('2025-01-15'),
        baseSalaryPaise: acc.baseSalaryPaise,
      });

      const user = await User.create({
        name: acc.name,
        email: acc.email,
        passwordHash: demoPasswordHash,
        role: acc.role,
        employeeId: emp._id,
      });

      emp.userId = user._id;
      await emp.save();

      if (acc.role === 'dept_manager') {
        await Department.findByIdAndUpdate(engDept._id, { managerId: emp._id });
      }
      if (acc.role === 'hr_manager') {
        await Department.findByIdAndUpdate(hrDept._id, { managerId: emp._id });
      }
    }
    console.log('Seeded default departments and demo role accounts.');
  }
}

if (require.main === module) {
  connectDB()
    .then(seedInitialData)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedInitialData };
