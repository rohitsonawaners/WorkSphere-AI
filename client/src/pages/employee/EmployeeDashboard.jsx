import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function EmployeeDashboard() {
  const { user, employee } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employee Workspace</h1>
          <p className="text-sm text-slate-500">Your personal employment summary and self-service profile</p>
        </div>
        <Link
          to="/profile"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Update Contact & Password
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-400">Employee Code</p>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {employee?.employeeCode || 'Not Linked'}
          </p>
          <p className="mt-1 text-xs text-slate-500">{user?.email}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-400">Department</p>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {employee?.departmentId?.name || 'Unassigned'}
          </p>
          <p className="mt-1 text-xs text-slate-500">{employee?.designation || 'Staff Member'}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase text-slate-400">Status</p>
          <p className="mt-2 text-xl font-bold capitalize text-emerald-700">
            {employee?.status || 'active'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Joined:{' '}
            {employee?.joiningDate
              ? new Date(employee.joiningDate).toLocaleDateString()
              : '—'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Upcoming HR Self-Service Modules</h2>
        <p className="mt-1 text-sm text-slate-500">
          Phase 1 authentication and employee records are live. Upcoming phases will unlock:
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {['Attendance Check-In/Out', 'Leave Requests & Balances', 'PDF Payslips', 'AI HR Assistant'].map(
            (mod) => (
              <div
                key={mod}
                className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-600"
              >
                {mod}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
