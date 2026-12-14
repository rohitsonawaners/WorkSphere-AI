import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { employeeService } from '../../services/employeeService';
import { departmentService } from '../../services/departmentService';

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

export default function EmployeesPage() {
  const { user } = useAuth();
  const canEdit = ['super_admin', 'hr_manager'].includes(user?.role);

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [empRes, deptRes] = await Promise.all([
        employeeService.list({
          ...(search ? { search } : {}),
          ...(departmentFilter ? { departmentId: departmentFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          limit: 50,
        }),
        departmentService.list(),
      ]);
      setEmployees(empRes.employees || []);
      setDepartments(deptRes.departments || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      departmentId: departments[0]?._id || '',
    });
    setFormError('');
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
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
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
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Could not save employee');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (emp) => {
    if (!window.confirm(`Mark ${emp.name} (${emp.employeeCode}) as exited and deactivate login?`)) {
      return;
    }
    try {
      await employeeService.deactivate(emp._id, { exitReason: 'Offboarded by HR' });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not deactivate employee');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employee Directory</h1>
          <p className="text-sm text-slate-500">Manage employee profiles, job details, and onboarding status</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + Add Employee
          </button>
        )}
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, code, email, title..."
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="on_leave">On Leave</option>
          <option value="exited">Exited</option>
        </select>
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Designation</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Salary (INR)</th>
              {canEdit && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={canEdit ? 7 : 6} className="px-4 py-8 text-center text-slate-400">
                  Loading employees...
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td colSpan={canEdit ? 7 : 6} className="px-4 py-8 text-center text-slate-400">
                  No employees found.
                </td>
              </tr>
            ) : (
              employees.map((emp) => (
                <tr key={emp._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                    {emp.employeeCode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{emp.name}</p>
                    <p className="text-xs text-slate-500">{emp.email}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{emp.departmentId?.name || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{emp.designation}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        emp.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : emp.status === 'exited'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {emp.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">
                    ₹{((emp.baseSalaryPaise || 0) / 100).toLocaleString('en-IN')}
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditModal(emp)}
                        className="mr-3 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Edit
                      </button>
                      {emp.status !== 'exited' && (
                        <button
                          type="button"
                          onClick={() => handleDeactivate(emp)}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Exit
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? 'Edit Employee' : 'Onboard New Employee'}
            </h2>
            {formError && (
              <div className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{formError}</div>
            )}

            <form onSubmit={handleSave} className="mt-4 grid gap-4 sm:grid-cols-2">
              {!editingId && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Employee Code</label>
                  <input
                    required
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                    placeholder="WS-1004"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Full Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Work Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Department</label>
                <select
                  required
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select department</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Designation</label>
                <input
                  required
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Joining Date</label>
                <input
                  type="date"
                  required
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Monthly Basic Salary (INR)</label>
                <input
                  type="number"
                  min="0"
                  value={form.baseSalaryRupees}
                  onChange={(e) => setForm({ ...form, baseSalaryRupees: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Phone</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {!editingId && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={form.createUser}
                      onChange={(e) => setForm({ ...form, createUser: e.target.checked })}
                    />
                    Also create login account for this employee
                  </label>

                  {form.createUser && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">Role</label>
                        <select
                          value={form.role}
                          onChange={(e) => setForm({ ...form, role: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="employee">Employee</option>
                          <option value="dept_manager">Department Manager</option>
                          <option value="hr_manager">HR Manager</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">Initial Password</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={form.password}
                          onChange={(e) => setForm({ ...form, password: e.target.value })}
                          placeholder="Min 8 chars"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
