import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatCard from '../../components/StatCard';
import { reportService } from '../../services/reportService';

export default function ManagerDashboard() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    reportService
      .getOverview()
      .then(setOverview)
      .catch((err) => setError(err.response?.data?.message || 'Failed to load team overview'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading manager dashboard...</div>;
  if (error) return <div className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{error}</div>;

  const { stats, recentEmployees = [] } = overview || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Department Manager Dashboard</h1>
          <p className="text-sm text-slate-500">View your department team members and organizational units</p>
        </div>
        <Link
          to="/employees"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          View Team Roster
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard title="Team Members" value={stats?.activeEmployees} subtitle="In your department scope" accent="indigo" />
        <StatCard title="Departments" value={stats?.totalDepartments} subtitle="Organization departments" accent="amber" />
        <StatCard title="Phase 2–4 Modules" value="Planned" subtitle="Attendance, Leave & Tasks next" accent="slate" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Team Members</h2>
        {recentEmployees.length === 0 ? (
          <p className="text-sm text-slate-500">No team members linked to your department yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentEmployees.map((emp) => (
              <div key={emp._id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{emp.name}</p>
                  <p className="text-xs text-slate-500">
                    {emp.employeeCode} • {emp.designation}
                  </p>
                </div>
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  {emp.departmentId?.name || 'Department'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
