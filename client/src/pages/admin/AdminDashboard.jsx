import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatCard from '../../components/StatCard';
import { reportService } from '../../services/reportService';

export default function AdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    reportService
      .getOverview()
      .then(setOverview)
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard overview'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading admin dashboard...</div>;
  if (error) return <div className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{error}</div>;

  const { stats, departmentBreakdown = [], recentEmployees = [] } = overview || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Super Admin Dashboard</h1>
          <p className="text-sm text-slate-500">Organization-wide employee, department, and user overview</p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/users"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Manage Users
          </Link>
          <Link
            to="/employees"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Manage Employees
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Employees" value={stats?.totalEmployees} subtitle="All recorded employees" accent="indigo" />
        <StatCard title="Active Employees" value={stats?.activeEmployees} subtitle="Currently active staff" accent="emerald" />
        <StatCard title="Departments" value={stats?.totalDepartments} subtitle="Active organizational units" accent="amber" />
        <StatCard title="User Accounts" value={stats?.totalUsers} subtitle="RBAC login accounts" accent="slate" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Employees by Department</h2>
          {departmentBreakdown.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No department data available yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent Employees</h2>
            <Link to="/employees" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          {recentEmployees.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No employees onboarded yet.</p>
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
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {emp.departmentId?.name || 'Unassigned'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
