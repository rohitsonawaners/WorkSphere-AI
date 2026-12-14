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

export default function HrDashboard() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    reportService
      .getOverview()
      .then(setOverview)
      .catch((err) => setError(err.response?.data?.message || 'Failed to load HR overview'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading HR dashboard...</div>;
  if (error) return <div className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{error}</div>;

  const { stats, departmentBreakdown = [], recentEmployees = [] } = overview || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">HR Manager Dashboard</h1>
          <p className="text-sm text-slate-500">Workforce directory, departments, and onboarding summary</p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/departments"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Departments
          </Link>
          <Link
            to="/employees"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Onboard Employee
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Active Workforce" value={stats?.activeEmployees} subtitle="Active employees" accent="emerald" />
        <StatCard title="Total Records" value={stats?.totalEmployees} subtitle="Including exited records" accent="indigo" />
        <StatCard title="Exited Staff" value={stats?.exitedEmployees} subtitle="Historical exits" accent="slate" />
        <StatCard title="Departments" value={stats?.totalDepartments} subtitle="Active departments" accent="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Headcount Distribution</h2>
          {departmentBreakdown.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No active employee distribution yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Recent Onboarding</h2>
          <div className="divide-y divide-slate-100">
            {recentEmployees.map((emp) => (
              <div key={emp._id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{emp.name}</p>
                  <p className="text-xs text-slate-500">
                    {emp.designation} • {emp.email}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  {emp.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
