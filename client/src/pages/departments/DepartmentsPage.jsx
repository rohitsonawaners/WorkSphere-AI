import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { departmentService } from '../../services/departmentService';
import { employeeService } from '../../services/employeeService';

export default function DepartmentsPage() {
  const { user } = useAuth();
  const canManage = ['super_admin', 'hr_manager'].includes(user?.role);

  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [managerId, setManagerId] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const deptRes = await departmentService.list();
      setDepartments(deptRes.departments || []);

      if (canManage) {
        const empRes = await employeeService.list({ limit: 100 });
        setEmployees(empRes.employees || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load departments');
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setManagerId('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditingId(dept._id);
    setName(dept.name);
    setDescription(dept.description || '');
    setManagerId(dept.managerId?._id || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name,
        description,
        managerId: managerId || null,
      };
      if (editingId) {
        await departmentService.update(editingId, payload);
      } else {
        await departmentService.create(payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save department');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (dept) => {
    if (!window.confirm(`Deactivate department "${dept.name}"?`)) return;
    try {
      await departmentService.remove(dept._id);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Cannot deactivate department');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Departments</h1>
          <p className="text-sm text-slate-500">Organizational units, headcount, and manager assignments</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + New Department
          </button>
        )}
      </div>

      {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="text-sm text-slate-500">Loading departments...</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => (
            <div key={dept._id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold text-slate-900">{dept.name}</h2>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {dept.employeeCount || 0} staff
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{dept.description || 'No description provided.'}</p>
                <p className="mt-4 text-xs text-slate-500">
                  Manager:{' '}
                  <span className="font-medium text-slate-800">
                    {dept.managerId ? `${dept.managerId.name} (${dept.managerId.employeeCode})` : 'Unassigned'}
                  </span>
                </p>
              </div>

              {canManage && (
                <div className="mt-4 flex justify-end gap-3 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEdit(dept)}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeactivate(dept)}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    Deactivate
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? 'Edit Department' : 'Create Department'}
            </h2>
            {formError && (
              <div className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{formError}</div>
            )}
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Department Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Department Manager</label>
                <select
                  value={managerId}
                  onChange={(e) => setManagerId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
