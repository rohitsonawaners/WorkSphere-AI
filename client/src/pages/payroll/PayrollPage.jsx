import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileDown, IndianRupee, Play, Settings2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { payrollService } from '../../services/payrollService';
import { employeeService } from '../../services/employeeService';
import {
  extractErrorMessage,
  extractFieldErrors,
  formatInrFromPaise,
} from '../../utils/formatters';
import ActionMenu from '../../components/ActionMenu';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import Select from '../../components/Select';
import Table from '../../components/Table';

function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function toRupeesString(paise = 0) {
  return String(Math.round(Number(paise || 0) / 100));
}

function toPaiseInt(rupeesStr) {
  return Math.max(0, Math.round(Number(rupeesStr || 0) * 100));
}

export default function PayrollPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isHrOrAdmin = ['super_admin', 'hr_manager'].includes(user?.role);

  const [payrolls, setPayrolls] = useState([]);
  const [summary, setSummary] = useState(null);
  const [structures, setStructures] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [activeTab, setActiveTab] = useState('runs'); // 'runs' | 'structures'
  const [statusFilter, setStatusFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Generate payroll modal
  const [runOpen, setRunOpen] = useState(false);
  const [runPeriod, setRunPeriod] = useState(currentMonthValue);
  const [runEmployeeId, setRunEmployeeId] = useState('');
  const [runErr, setRunErr] = useState('');
  const [running, setRunning] = useState(false);

  // Salary structure modal
  const [structOpen, setStructOpen] = useState(false);
  const [structEmpId, setStructEmpId] = useState('');
  const [structForm, setStructForm] = useState({
    basic: '50000',
    hra: '20000',
    conveyance: '1600',
    specialAllowance: '0',
    pfDeduction: '6000',
    professionalTax: '200',
    otherDeductions: '0',
  });
  const [structErr, setStructErr] = useState('');
  const [structFieldErrs, setStructFieldErrs] = useState({});
  const [savingStruct, setSavingStruct] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payRes, structRes, empRes] = await Promise.all([
        payrollService.list({
          ...(periodFilter ? { period: periodFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        isHrOrAdmin ? payrollService.listStructures() : Promise.resolve({ structures: [] }),
        isHrOrAdmin ? employeeService.list({ limit: 100 }) : Promise.resolve({ employees: [] }),
      ]);
      setPayrolls(payRes.payrolls || []);
      setSummary(payRes.summary || null);
      setStructures(structRes.structures || []);
      setEmployees(empRes.employees || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load payroll records.'));
    } finally {
      setLoading(false);
    }
  }, [periodFilter, statusFilter, isHrOrAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const structMap = useMemo(
    () => new Map(structures.map((s) => [String(s.employeeId?._id || s.employeeId), s])),
    [structures]
  );

  const openStructureModal = (emp) => {
    const existing = structMap.get(String(emp._id));
    setStructEmpId(emp._id);
    if (existing) {
      setStructForm({
        basic: toRupeesString(existing.basicPaise),
        hra: toRupeesString(existing.hraPaise),
        conveyance: toRupeesString(existing.conveyancePaise),
        specialAllowance: toRupeesString(existing.specialAllowancePaise),
        pfDeduction: toRupeesString(existing.pfDeductionPaise),
        professionalTax: toRupeesString(existing.professionalTaxPaise),
        otherDeductions: toRupeesString(existing.otherDeductionsPaise),
      });
    } else {
      const basic = Math.round(Number(emp.baseSalaryPaise || 0) / 100);
      setStructForm({
        basic: String(basic),
        hra: String(Math.round(basic * 0.4)),
        conveyance: basic > 0 ? '1600' : '0',
        specialAllowance: '0',
        pfDeduction: String(Math.round(basic * 0.12)),
        professionalTax: basic >= 15000 ? '200' : '0',
        otherDeductions: '0',
      });
    }
    setStructErr('');
    setStructFieldErrs({});
    setStructOpen(true);
  };

  const handleSaveStructure = async (e) => {
    e.preventDefault();
    if (!structEmpId) {
      setStructFieldErrs({ employeeId: 'Select an employee.' });
      return;
    }

    setSavingStruct(true);
    setStructErr('');
    setStructFieldErrs({});
    try {
      await payrollService.upsertStructure(structEmpId, {
        basicPaise: toPaiseInt(structForm.basic),
        hraPaise: toPaiseInt(structForm.hra),
        conveyancePaise: toPaiseInt(structForm.conveyance),
        specialAllowancePaise: toPaiseInt(structForm.specialAllowance),
        pfDeductionPaise: toPaiseInt(structForm.pfDeduction),
        professionalTaxPaise: toPaiseInt(structForm.professionalTax),
        otherDeductionsPaise: toPaiseInt(structForm.otherDeductions),
      });
      showToast('Salary structure saved.');
      setStructOpen(false);
      await loadData();
    } catch (err) {
      setStructFieldErrs(extractFieldErrors(err));
      setStructErr(extractErrorMessage(err, 'Could not save salary structure.'));
    } finally {
      setSavingStruct(false);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(runPeriod)) {
      setRunErr('Select a valid month (YYYY-MM).');
      return;
    }
    setRunning(true);
    setRunErr('');
    try {
      const res = await payrollService.generate({
        period: runPeriod,
        ...(runEmployeeId ? { employeeId: runEmployeeId } : {}),
      });
      showToast(`Generated ${res.generatedCount} payroll record(s) for ${runPeriod}.`);
      setRunOpen(false);
      await loadData();
    } catch (err) {
      setRunErr(extractErrorMessage(err, 'Payroll generation failed.'));
    } finally {
      setRunning(false);
    }
  };

  const handleMarkPaid = async (p) => {
    try {
      await payrollService.updateStatus(p._id, 'paid');
      showToast(`Marked ${p.employeeId?.name || 'payroll'} as paid.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update payroll status.'));
    }
  };

  const handleDownloadPdf = async (p) => {
    try {
      const code = p.employeeId?.employeeCode || p._id;
      await payrollService.downloadPayslip(p._id, `payslip-${code}-${p.period}.pdf`);
      showToast('Payslip PDF downloaded.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to download payslip PDF.'));
    }
  };

  const payrollColumns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (p) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={p.employeeId?.name || user?.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{p.employeeId?.name || '—'}</p>
            <p className="text-xs text-slate-500">
              {p.employeeId?.employeeCode || ''}
              {p.employeeId?.departmentId?.name ? ` · ${p.employeeId.departmentId.name}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Period',
      render: (p) => <span className="font-mono text-xs font-medium text-slate-700">{p.period}</span>,
    },
    {
      key: 'basic',
      header: 'Basic',
      align: 'right',
      render: (p) => <span className="text-slate-600">{formatInrFromPaise(p.basicSalary)}</span>,
    },
    {
      key: 'allowances',
      header: 'Allowances',
      align: 'right',
      render: (p) => <span className="text-slate-600">{formatInrFromPaise(p.allowances)}</span>,
    },
    {
      key: 'deductions',
      header: 'Deductions',
      align: 'right',
      render: (p) => <span className="text-slate-600">{formatInrFromPaise(p.deductions)}</span>,
    },
    {
      key: 'netSalary',
      header: 'Net pay',
      align: 'right',
      render: (p) => <span className="font-semibold text-slate-900">{formatInrFromPaise(p.netSalary)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <Badge tone={p.status === 'paid' ? 'success' : 'info'}>
          {p.status === 'paid' ? 'Paid' : 'Processed'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <ActionMenu
          label={`Actions for ${p.employeeId?.name || p.period}`}
          items={[
            {
              label: 'Download PDF',
              icon: FileDown,
              onClick: () => handleDownloadPdf(p),
            },
            {
              label: 'Mark as paid',
              icon: CheckCircle2,
              show: isHrOrAdmin && p.status !== 'paid',
              onClick: () => handleMarkPaid(p),
            },
          ]}
        />
      ),
    },
  ];

  const structureColumns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (emp) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={emp.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{emp.name}</p>
            <p className="text-xs text-slate-500">
              {emp.employeeCode} · {emp.departmentId?.name || '—'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'basic',
      header: 'Basic',
      align: 'right',
      render: (emp) => {
        const s = structMap.get(String(emp._id));
        return formatInrFromPaise(s ? s.basicPaise : emp.baseSalaryPaise);
      },
    },
    {
      key: 'hra',
      header: 'HRA',
      align: 'right',
      render: (emp) => {
        const s = structMap.get(String(emp._id));
        return s ? formatInrFromPaise(s.hraPaise) : 'Default (40%)';
      },
    },
    {
      key: 'deductions',
      header: 'PF + Tax',
      align: 'right',
      render: (emp) => {
        const s = structMap.get(String(emp._id));
        return s
          ? formatInrFromPaise((s.pfDeductionPaise || 0) + (s.professionalTaxPaise || 0))
          : 'Default';
      },
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (emp) => (
        <Button variant="secondary" size="sm" icon={Settings2} onClick={() => openStructureModal(emp)}>
          Configure
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payroll & payslips"
        subtitle={
          isHrOrAdmin
            ? 'Configure salary structures, process monthly payroll and export PDF payslips.'
            : 'View your monthly salary breakdown and download verified PDF payslips.'
        }
        action={
          isHrOrAdmin && (
            <Button
              icon={Play}
              onClick={() => {
                setRunErr('');
                setRunOpen(true);
              }}
            >
              Generate payroll
            </Button>
          )
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      <Card padding="p-0">
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Payslips</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : summary?.count ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Filtered records</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Gross earnings</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : formatInrFromPaise(summary?.totalGrossPaise)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Basic + allowances</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Total deductions</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : formatInrFromPaise(summary?.totalDeductionsPaise)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">PF, tax & unpaid leave</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Net payable</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-blue-600">
              {loading ? '—' : formatInrFromPaise(summary?.totalNetPaise)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Integer paise precision</p>
          </div>
        </div>
      </Card>

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('runs')}
            className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium ${
              activeTab === 'runs'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Payroll runs
          </button>
          {isHrOrAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('structures')}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium ${
                activeTab === 'structures'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Salary structures
            </button>
          )}
        </div>

        {activeTab === 'runs' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              aria-label="Filter by payroll period"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by payroll status"
              className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="">All statuses</option>
              <option value="processed">Processed</option>
              <option value="paid">Paid</option>
            </select>
          </div>
        )}
      </div>

      {activeTab === 'runs' ? (
        <Table
          columns={payrollColumns}
          data={payrolls}
          loading={loading}
          skeletonRows={4}
          emptyState={
            <EmptyState
              icon={IndianRupee}
              title="No payroll records yet"
              description={
                isHrOrAdmin
                  ? 'Run monthly payroll to calculate salaries and generate PDF payslips.'
                  : 'Your monthly payslips will appear here once HR processes payroll.'
              }
              actionLabel={isHrOrAdmin ? 'Generate payroll' : undefined}
              onAction={isHrOrAdmin ? () => setRunOpen(true) : undefined}
            />
          }
          renderMobileRow={(p) => (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Avatar name={p.employeeId?.name || user?.name} size="sm" />
                  <div>
                    <p className="font-medium text-slate-900">{p.employeeId?.name || '—'}</p>
                    <p className="text-xs text-slate-500">Period: {p.period}</p>
                  </div>
                </div>
                <Badge tone={p.status === 'paid' ? 'success' : 'info'}>
                  {p.status === 'paid' ? 'Paid' : 'Processed'}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{formatInrFromPaise(p.netSalary)}</span>
                <Button variant="secondary" size="sm" icon={FileDown} onClick={() => handleDownloadPdf(p)}>
                  PDF
                </Button>
              </div>
            </div>
          )}
        />
      ) : (
        <Table
          columns={structureColumns}
          data={employees}
          loading={loading}
          skeletonRows={4}
          emptyState={
            <EmptyState
              icon={Settings2}
              title="No active employees"
              description="Add employees first before configuring salary structures."
            />
          }
        />
      )}

      {/* Generate Payroll Modal */}
      <Modal
        open={runOpen}
        onClose={() => setRunOpen(false)}
        title="Generate monthly payroll"
        subtitle="Automatically includes configured allowances, deductions and approved unpaid leaves."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRunOpen(false)} disabled={running}>
              Cancel
            </Button>
            <Button type="submit" form="run-payroll-form" loading={running}>
              {running ? 'Processing...' : 'Run payroll'}
            </Button>
          </>
        }
      >
        <form id="run-payroll-form" onSubmit={handleGenerate} noValidate className="space-y-4">
          {runErr && <Alert>{runErr}</Alert>}

          <Input
            label="Pay period (YYYY-MM)"
            type="month"
            required
            value={runPeriod}
            onChange={(e) => setRunPeriod(e.target.value)}
          />

          <Select
            label="Employee scope"
            value={runEmployeeId}
            onChange={(e) => setRunEmployeeId(e.target.value)}
            helperText="Leave blank to process all active employees."
          >
            <option value="">All active employees</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} ({emp.employeeCode})
              </option>
            ))}
          </Select>
        </form>
      </Modal>

      {/* Salary Structure Modal */}
      <Modal
        open={structOpen}
        onClose={() => setStructOpen(false)}
        title="Configure salary structure"
        subtitle="Enter monthly amounts in INR (stored as integer paise)."
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setStructOpen(false)} disabled={savingStruct}>
              Cancel
            </Button>
            <Button type="submit" form="structure-form" loading={savingStruct}>
              {savingStruct ? 'Saving...' : 'Save structure'}
            </Button>
          </>
        }
      >
        <form id="structure-form" onSubmit={handleSaveStructure} noValidate className="grid gap-4 sm:grid-cols-2">
          {structErr && (
            <div className="sm:col-span-2">
              <Alert>{structErr}</Alert>
            </div>
          )}

          <Input
            label="Basic salary (INR)"
            type="number"
            min="0"
            required
            value={structForm.basic}
            error={structFieldErrs.basicPaise}
            onChange={(e) => setStructForm({ ...structForm, basic: e.target.value })}
          />
          <Input
            label="HRA (INR)"
            type="number"
            min="0"
            value={structForm.hra}
            onChange={(e) => setStructForm({ ...structForm, hra: e.target.value })}
          />
          <Input
            label="Conveyance (INR)"
            type="number"
            min="0"
            value={structForm.conveyance}
            onChange={(e) => setStructForm({ ...structForm, conveyance: e.target.value })}
          />
          <Input
            label="Special allowance (INR)"
            type="number"
            min="0"
            value={structForm.specialAllowance}
            onChange={(e) => setStructForm({ ...structForm, specialAllowance: e.target.value })}
          />
          <Input
            label="PF deduction (INR)"
            type="number"
            min="0"
            value={structForm.pfDeduction}
            onChange={(e) => setStructForm({ ...structForm, pfDeduction: e.target.value })}
          />
          <Input
            label="Professional tax (INR)"
            type="number"
            min="0"
            value={structForm.professionalTax}
            onChange={(e) => setStructForm({ ...structForm, professionalTax: e.target.value })}
          />
          <div className="sm:col-span-2">
            <Input
              label="Other deductions (INR)"
              type="number"
              min="0"
              value={structForm.otherDeductions}
              onChange={(e) => setStructForm({ ...structForm, otherDeductions: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
