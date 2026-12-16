const PDFDocument = require('pdfkit');

function getDaysInMonth(period) {
  const [yearStr, monthStr] = String(period).split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month || month < 1 || month > 12) {
    throw new Error('Invalid payroll period (expected YYYY-MM)');
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function buildDefaultComponents(baseSalaryPaise = 0) {
  const basicPaise = Math.max(0, Math.round(Number(baseSalaryPaise) || 0));
  const hraPaise = Math.round(basicPaise * 0.4);
  const conveyancePaise = basicPaise > 0 ? 160000 : 0; // INR 1,600
  const specialAllowancePaise = 0;
  const pfDeductionPaise = Math.round(basicPaise * 0.12);
  const grossPaise = basicPaise + hraPaise + conveyancePaise + specialAllowancePaise;
  const professionalTaxPaise = grossPaise >= 1500000 ? 20000 : 0; // INR 200 when gross >= INR 15,000

  return {
    basicPaise,
    hraPaise,
    conveyancePaise,
    specialAllowancePaise,
    pfDeductionPaise,
    professionalTaxPaise,
    otherDeductionsPaise: 0,
  };
}

/**
 * Pure integer-paise payroll calculator. Never uses float currency results.
 */
function calculatePayrollBreakdown(components, unpaidLeaveDays = 0, daysInMonth = 30) {
  const basicPaise = Math.max(0, Math.round(components.basicPaise || 0));
  const hraPaise = Math.max(0, Math.round(components.hraPaise || 0));
  const conveyancePaise = Math.max(0, Math.round(components.conveyancePaise || 0));
  const specialAllowancePaise = Math.max(0, Math.round(components.specialAllowancePaise || 0));
  const pfDeductionPaise = Math.max(0, Math.round(components.pfDeductionPaise || 0));
  const professionalTaxPaise = Math.max(0, Math.round(components.professionalTaxPaise || 0));
  const otherDeductionsPaise = Math.max(0, Math.round(components.otherDeductionsPaise || 0));

  const allowances = hraPaise + conveyancePaise + specialAllowancePaise;
  const grossPaise = basicPaise + allowances;

  const clampedUnpaidDays = Math.max(0, Math.min(daysInMonth, Number(unpaidLeaveDays) || 0));
  const unpaidLeaveDeductionPaise =
    clampedUnpaidDays > 0 && daysInMonth > 0
      ? Math.round((grossPaise / daysInMonth) * clampedUnpaidDays)
      : 0;

  const deductions =
    pfDeductionPaise + professionalTaxPaise + otherDeductionsPaise + unpaidLeaveDeductionPaise;
  const netSalary = Math.max(0, grossPaise - deductions);

  return {
    basicSalary: basicPaise,
    allowances,
    deductions,
    netSalary,
    grossPaise,
    breakdown: {
      hraPaise,
      conveyancePaise,
      specialAllowancePaise,
      pfDeductionPaise,
      professionalTaxPaise,
      otherDeductionsPaise,
      unpaidLeaveDays: clampedUnpaidDays,
      unpaidLeaveDeductionPaise,
      daysInMonth,
    },
  };
}

function formatInrAscii(paise = 0) {
  const rupees = (Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `INR ${rupees}`;
}

function formatPeriodLabel(period) {
  const [year, month] = String(period).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function generatePayslipPdf(payroll, employee) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const b = payroll.breakdown || {};
    const grossPaise = (payroll.basicSalary || 0) + (payroll.allowances || 0);

    // Header
    doc.fontSize(18).font('Helvetica-Bold').fillColor('#0F172A').text('WorkSphere AI');
    doc.fontSize(10).font('Helvetica').fillColor('#475569').text('Salary Payslip');
    doc.moveUp(1.4);
    doc
      .fontSize(11)
      .font('Helvetica-Bold')
      .fillColor('#2563EB')
      .text(formatPeriodLabel(payroll.period), { align: 'right' });
    doc.moveDown(1.2);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#CBD5E1').stroke();
    doc.moveDown(0.8);

    // Employee metadata
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#0F172A').text('Employee Details');
    doc.moveDown(0.4);
    const metaRows = [
      ['Employee Name', employee?.name || '—', 'Employee Code', employee?.employeeCode || '—'],
      ['Department', employee?.departmentId?.name || '—', 'Designation', employee?.designation || '—'],
      ['Pay Period', payroll.period, 'Status', String(payroll.status || 'processed').toUpperCase()],
    ];

    metaRows.forEach(([l1, v1, l2, v2]) => {
      const y = doc.y;
      doc.font('Helvetica').fillColor('#64748B').text(l1, 48, y, { width: 95 });
      doc.font('Helvetica-Bold').fillColor('#0F172A').text(v1, 145, y, { width: 145 });
      doc.font('Helvetica').fillColor('#64748B').text(l2, 305, y, { width: 95 });
      doc.font('Helvetica-Bold').fillColor('#0F172A').text(v2, 405, y, { width: 142 });
      doc.moveDown(0.6);
    });

    doc.moveDown(0.5);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#E2E8F0').stroke();
    doc.moveDown(0.8);

    // Earnings vs Deductions table
    const earnings = [
      ['Basic Salary', payroll.basicSalary || 0],
      ['House Rent Allowance (HRA)', b.hraPaise || 0],
      ['Conveyance Allowance', b.conveyancePaise || 0],
      ['Special Allowance', b.specialAllowancePaise || 0],
    ];
    const deductions = [
      ['Provident Fund (PF)', b.pfDeductionPaise || 0],
      ['Professional Tax', b.professionalTaxPaise || 0],
      ['Unpaid Leave Deduction', b.unpaidLeaveDeductionPaise || 0],
      ['Other Deductions', b.otherDeductionsPaise || 0],
    ];

    const tableTop = doc.y;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F172A');
    doc.text('Earnings', 48, tableTop);
    doc.text('Amount', 210, tableTop, { width: 75, align: 'right' });
    doc.text('Deductions', 310, tableTop);
    doc.text('Amount', 470, tableTop, { width: 77, align: 'right' });
    doc.moveDown(0.5);
    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#CBD5E1').stroke();
    doc.moveDown(0.5);

    const rowCount = Math.max(earnings.length, deductions.length);
    for (let i = 0; i < rowCount; i += 1) {
      const y = doc.y;
      const eRow = earnings[i];
      const dRow = deductions[i];
      doc.font('Helvetica').fontSize(9.5).fillColor('#334155');
      if (eRow) {
        doc.text(eRow[0], 48, y, { width: 155 });
        doc.text(formatInrAscii(eRow[1]), 205, y, { width: 80, align: 'right' });
      }
      if (dRow) {
        doc.text(dRow[0], 310, y, { width: 155 });
        doc.text(formatInrAscii(dRow[1]), 465, y, { width: 82, align: 'right' });
      }
      doc.moveDown(0.75);
    }

    doc.moveTo(48, doc.y).lineTo(547, doc.y).strokeColor('#CBD5E1').stroke();
    doc.moveDown(0.6);

    const totalsY = doc.y;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F172A');
    doc.text('Gross Earnings', 48, totalsY);
    doc.text(formatInrAscii(grossPaise), 205, totalsY, { width: 80, align: 'right' });
    doc.text('Total Deductions', 310, totalsY);
    doc.text(formatInrAscii(payroll.deductions || 0), 465, totalsY, { width: 82, align: 'right' });

    doc.moveDown(1.4);
    doc
      .rect(48, doc.y, 499, 44)
      .fillAndStroke('#F8FAFC', '#CBD5E1');
    const netY = doc.y + 14;
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#0F172A');
    doc.text('Net Payable Salary', 64, netY);
    doc.fillColor('#2563EB').text(formatInrAscii(payroll.netSalary || 0), 340, netY, {
      width: 190,
      align: 'right',
    });

    doc.moveDown(3);
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#64748B')
      .text(
        'This is a system-generated payslip from WorkSphere AI. Contact HR for payroll queries.',
        48,
        doc.y
      );

    doc.end();
  });
}

module.exports = {
  getDaysInMonth,
  buildDefaultComponents,
  calculatePayrollBreakdown,
  generatePayslipPdf,
};
