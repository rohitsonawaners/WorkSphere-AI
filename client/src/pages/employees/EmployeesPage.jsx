import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, UserMinus, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { employeeService } from '../../services/employeeService';
import { departmentService } from '../../services/departmentService';
import {
  extractErrorMessage,
  extractFieldErrors,
  formatDate,
  formatInrFromPaise,
} from '../../utils/formatters';
import ActionMenu from '../../components/ActionMenu';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import Select from '../../components/Select';
import Table from '../../components/Table';

const EMPTY_FORM = {
  employeeCode: '',
  name: '',
  email: '',
  departmentId: '',
  designation: '',
  joiningDate: new Date().toISOString().slice(0, 10),
  baseSalaryRupees: '',
  phone: '',
  address: '',
  status: 'active',
  createUser: true,
  password: '',
  role: 'employee',
};

function statusBadge(status) {
  if (status === 'active') return <Badge tone="success">Active</Badge>;
  if (status === 'on_leave') return <Badge tone="warning">On leave</Badge>;
  return <Badge tone="danger">Exited</Badge>;
}

export default function EmployeesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canEdit = ['super_admin', 'hr_manager'].includes(user?.role);

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusTab, setStatusTab] = useState('active'); // 'all' | 'active' | 'exited'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [exitTarget, setExitTarget] = useState(null);
  const [exiting, setExiting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [empRes, deptRes] = await Promise.all([
        employeeService.list({
          ...(search ? { search } : {}),
          ...(departmentFilter ? { departmentId: departmentFilter } : {}),
          limit: 100,
        }),
        departmentService.list(),
      ]);
      setEmployees(empRes.employees || []);
      setDepartments(deptRes.departments || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load employee directory.'));
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const counts = useMemo(() => {
    const active = employees.filter((e) => e.status !== 'exited').length;
    const exited = employees.filter((e) => e.status === 'exited').length;
    return { all: employees.length, active, exited };
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    if (statusTab === 'active') return employees.filter((e) => e.status !== 'exited');
    if (statusTab === 'exited') return employees.filter((e) => e.status === 'exited');
    return employees;
  }, [employees, statusTab]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      departmentId: departments[0]?._id || '',
    });
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEditModal = (emp) => {
    setEditingId(emp._id);
    setForm({
      employeeCode: emp.employeeCode || '',
      name: emp.name || '',
      email: emp.email || '',
      departmentId: emp.departmentId?._id || emp.departmentId || '',
      designation: emp.designation || '',
      joiningDate: emp.joiningDate ? emp.joiningDate.slice(0, 10) : '',
      baseSalaryRupees: emp.baseSalaryPaise ? String(Math.round(emp.baseSalaryPaise / 100)) : '0',
      phone: emp.phone || '',
      address: emp.address || '',
      status: emp.status || 'active',
      createUser: false,
      password: '',
      role: 'employee',
    });
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!editingId && !form.employeeCode.trim()) errs.employeeCode = 'Employee code is required.';
    if (!form.name.trim()) errs.name = 'Full name is required.';
    if (!form.email.trim()) errs.email = 'Work email is required.';
    if (!form.departmentId) errs.departmentId = 'Select a department.';
    if (!form.designation.trim()) errs.designation = 'Designation is required.';
    if (!editingId && form.createUser && form.password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFormError('');
    setFieldErrors({});
    setSaving(true);
    try {
      const baseSalaryPaise = Math.round(Number(form.baseSalaryRupees || 0) * 100);
      if (editingId) {
        await employeeService.update(editingId, {
          name: form.name,
          email: form.email,
          departmentId: form.departmentId,
          designation: form.designation,
          joiningDate: form.joiningDate,
          baseSalaryPaise,
          phone: form.phone,
          address: form.address,
          status: form.status,
        });
        showToast('Employee record updated.');
      } else {
        await employeeService.create({
          employeeCode: form.employeeCode,
          name: form.name,
          email: form.email,
          departmentId: form.departmentId,
          designation: form.designation,
          joiningDate: form.joiningDate,
          baseSalaryPaise,
          phone: form.phone,
          address: form.address,
          status: form.status,
          createUser: form.createUser,
          ...(form.createUser ? { password: form.password, role: form.role } : {}),
        });
        showToast('Employee onboarded.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, 'Could not save employee record.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeactivate = async () => {
    if (!exitTarget) return;
    setExiting(true);
    try {
      await employeeService.deactivate(exitTarget._id, { exitReason: 'Offboarded by HR' });
      showToast(`${exitTarget.name} marked as exited.`);
      setExitTarget(null);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not mark employee as exited.'));
      setExitTarget(null);
    } finally {
      setExiting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Employee',
      render: (emp) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={emp.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{emp.name}</p>
            <p className="truncate text-xs text-slate-500">
              {emp.employeeCode} · {emp.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (emp) => <span className="text-slate-600">{emp.departmentId?.name || '—'}</span>,
    },
    {
      key: 'designation',
      header: 'Designation',
      render: (emp) => <span className="text-slate-600">{emp.designation}</span>,
    },
    {
      key: 'joiningDate',
      header: 'Joined',
      render: (emp) => <span className="whitespace-nowrap text-slate-500">{formatDate(emp.joiningDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (emp) => statusBadge(emp.status),
    },
    {
      key: 'salary',
      header: 'Monthly basic',
      align: 'right',
      render: (emp) => (
        <span className="font-medium text-slate-700">
          {formatInrFromPaise(emp.baseSalaryPaise)}
        </span>
      ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (emp) => (
              <ActionMenu
                label={`Actions for ${emp.name}`}
                items={[
                  {
                    label: 'Edit details',
                    icon: Pencil,
                    onClick: () => openEditModal(emp),
                  },
                  {
                    label: 'Mark as exited',
                    icon: UserMinus,
                    danger: true,
                    show: emp.status !== 'exited',
                    onClick: () => setExitTarget(emp),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  const tabs = [
    { id: 'active', label: 'Active', count: counts.active },
    { id: 'exited', label: 'Inactive / Exited', count: counts.exited },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Employees"
        subtitle="Manage employee profiles, department assignments and exit records."
        action={
          canEdit && (
            <Button icon={Plus} onClick={openCreateModal}>
              Add employee
            </Button>
          )
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      {/* Single toolbar row: tabs + search + department filter */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                statusTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                  statusTab === tab.id ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code or email"
              aria-label="Search employees"
              className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
            className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Table
        columns={columns}
        data={filteredEmployees}
        loading={loading}
        skeletonRows={5}
        emptyState={
          <EmptyState
            icon={Users}
            title="No employees found"
            description="No employees match the current view. Add the first one to get started."
            actionLabel={canEdit ? 'Add employee' : undefined}
            onAction={canEdit ? openCreateModal : undefined}
          />
        }
        renderMobileRow={(emp) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Avatar name={emp.name} size="sm" />
                <div>
                  <p className="font-medium text-slate-900">{emp.name}</p>
                  <p className="text-xs text-slate-500">
                    {emp.employeeCode} · {emp.designation}
                  </p>
                </div>
              </div>
              {canEdit && (
                <ActionMenu
                  label={`Actions for ${emp.name}`}
                  items={[
                    { label: 'Edit details', icon: Pencil, onClick: () => openEditModal(emp) },
                    {
                      label: 'Mark as exited',
                      icon: UserMinus,
                      danger: true,
                      show: emp.status !== 'exited',
                      onClick: () => setExitTarget(emp),
                    },
                  ]}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>{emp.departmentId?.name || 'Unassigned'} · Joined {formatDate(emp.joiningDate)}</span>
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-700">{formatInrFromPaise(emp.baseSalaryPaise)}</span>
                {statusBadge(emp.status)}
              </div>
            </div>
          </div>
        )}
      />

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit employee' : 'Add employee'}
        subtitle={
          editingId
            ? 'Update job assignment, compensation or status.'
            : 'Create an employee record and optional portal login.'
        }
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="employee-form" loading={saving}>
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create employee'}
            </Button>
          </>
        }
      >
        <form id="employee-form" onSubmit={handleSave} noValidate className="grid gap-4 sm:grid-cols-2">
          {formError && (
            <div className="sm:col-span-2">
              <Alert>{formError}</Alert>
            </div>
          )}

          {!editingId && (
            <Input
              label="Employee code"
              required
              value={form.employeeCode}
              error={fieldErrors.employeeCode}
              onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
              placeholder="WS-1004"
            />
          )}

          <Input
            label="Full name"
            required
            value={form.name}
            error={fieldErrors.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Priya Sharma"
          />

          <Input
            label="Work email"
            type="email"
            required
            value={form.email}
            error={fieldErrors.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="priya.sharma@company.in"
          />

          <Select
            label="Department"
            required
            value={form.departmentId}
            error={fieldErrors.departmentId}
            onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
          >
            <option value="">Select department</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </Select>

          <Input
            label="Designation"
            required
            value={form.designation}
            error={fieldErrors.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })}
            placeholder="Sales Executive"
          />

          <Input
            label="Joining date"
            type="date"
            required
            value={form.joiningDate}
            error={fieldErrors.joiningDate}
            onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
          />

          <Input
            label="Monthly basic salary (INR)"
            type="number"
            min="0"
            helperText="Stored internally in paise for payroll accuracy."
            value={form.baseSalaryRupees}
            onChange={(e) => setForm({ ...form, baseSalaryRupees: e.target.value })}
            placeholder="45000"
          />

          <Input
            label="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+91 98201 45678"
          />

          <div className="sm:col-span-2">
            <Input
              label="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Andheri East, Mumbai 400069"
            />
          </div>

          {!editingId && (
            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.createUser}
                  onChange={(e) => setForm({ ...form, createUser: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Create login account for this employee
              </label>

              {form.createUser && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Role"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                  >
                    <option value="employee">Employee</option>
                    <option value="dept_manager">Department Manager</option>
                    <option value="hr_manager">HR Manager</option>
                  </Select>
                  <Input
                    label="Initial password"
                    type="password"
                    required
                    minLength={8}
                    value={form.password}
                    error={fieldErrors.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Minimum 8 characters"
                  />
                </div>
              )}
            </div>
          )}
        </form>
      </Modal>

      {/* Exit confirmation modal */}
      <ConfirmModal
        open={Boolean(exitTarget)}
        onClose={() => setExitTarget(null)}
        onConfirm={confirmDeactivate}
        loading={exiting}
        title="Mark employee as exited"
        message={
          exitTarget
            ? `Are you sure you want to mark ${exitTarget.name} (${exitTarget.employeeCode}) as exited? Their login account will also be deactivated.`
            : ''
        }
        confirmLabel="Mark as exited"
      />
    </div>
  );
}
