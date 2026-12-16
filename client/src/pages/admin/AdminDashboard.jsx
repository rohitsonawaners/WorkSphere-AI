import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { reportService } from '../../services/reportService';
import { extractErrorMessage, formatDate, formatTime12h } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card, { CardHeader } from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import Table from '../../components/Table';

function statusTone(status) {
  if (status === 'active') return 'success';
  if (status === 'on_leave') return 'warning';
  if (status === 'exited') return 'danger';
  return 'neutral';
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await reportService.getOverview();
      setOverview(data);
      setLastSyncedAt(new Date());
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const { stats, departmentBreakdown = [], recentEmployees = [] } = overview || {};
  const maxDeptCount = Math.max(1, ...departmentBreakdown.map((d) => d.count || 0));

  const columns = [
    {
      key: 'name',
      header: 'Employee',
      render: (emp) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={emp.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{emp.name}</p>
            <p className="truncate text-xs text-slate-500">{emp.employeeCode}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (emp) => <span className="text-slate-600">{emp.departmentId?.name || 'Unassigned'}</span>,
    },
    {
      key: 'designation',
      header: 'Role',
      render: (emp) => <span className="text-slate-600">{emp.designation}</span>,
    },
    {
      key: 'joiningDate',
      header: 'Joined',
      render: (emp) => <span className="text-slate-500">{formatDate(emp.joiningDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (emp) => (
        <Badge tone={statusTone(emp.status)}>
          {emp.status === 'on_leave' ? 'On leave' : emp.status === 'exited' ? 'Exited' : 'Active'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin overview"
        subtitle={
          lastSyncedAt
            ? `Headcount, departments and user access · Updated ${formatTime12h(lastSyncedAt)}`
            : 'Headcount, departments and user access across the organization.'
        }
        action={
          <>
            <Button variant="secondary" onClick={() => navigate('/users')}>
              Users & roles
            </Button>
            <Button onClick={() => navigate('/employees')}>View employees</Button>
          </>
        }
      />

      {error && <Alert onRetry={loadOverview}>{error}</Alert>}

      <Card padding="p-0">
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Total staff</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : stats?.totalEmployees ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">All employee records</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Active employees</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : stats?.activeEmployees ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Currently on payroll</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Departments</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : stats?.totalDepartments ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Active teams</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">User accounts</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : stats?.totalUsers ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Portal credentials</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-medium text-slate-900">Recent onboarding</h2>
            <Link to="/employees" className="text-xs font-medium text-blue-600 hover:underline">
              See all employees
            </Link>
          </div>

          <Table
            columns={columns}
            data={recentEmployees}
            loading={loading}
            skeletonRows={4}
            emptyState={
              <EmptyState
                icon={Users}
                title="No employees yet"
                description="Add the first employee such as Priya Sharma or Rahul Verma to get started."
                actionLabel="Open employees"
                onAction={() => navigate('/employees')}
              />
            }
            renderMobileRow={(emp) => (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={emp.name} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{emp.name}</p>
                    <p className="text-xs text-slate-500">
                      {emp.designation} · {emp.departmentId?.name || 'Unassigned'}
                    </p>
                  </div>
                </div>
                <Badge tone={statusTone(emp.status)}>{emp.status}</Badge>
              </div>
            )}
          />
        </div>

        <div className="space-y-4">
          <Card padding="p-0">
            <CardHeader
              title="By department"
              subtitle="Active headcount"
              action={
                <Link to="/departments" className="text-xs font-medium text-blue-600 hover:underline">
                  Manage
                </Link>
              }
            />
            <div className="space-y-3 p-5">
              {loading ? (
                <div className="space-y-3">
                  <div className="h-4 w-3/4 rounded bg-slate-100" />
                  <div className="h-4 w-1/2 rounded bg-slate-100" />
                  <div className="h-4 w-2/3 rounded bg-slate-100" />
                </div>
              ) : departmentBreakdown.length === 0 ? (
                <p className="text-sm text-slate-500">No active department headcount yet.</p>
              ) : (
                departmentBreakdown.map((dept) => (
                  <div key={dept.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{dept.name}</span>
                      <span className="tabular-nums text-slate-500">{dept.count}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
                      <div
                        className="h-full rounded-sm bg-blue-600"
                        style={{ width: `${Math.round(((dept.count || 0) / maxDeptCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <h3 className="text-sm font-medium text-slate-900">HR operations & roadmap</h3>
            <p className="mt-1 text-xs text-slate-500">
              Active Phase 2 modules and upcoming rollouts:
            </p>
            <ul className="mt-3 divide-y divide-slate-100 text-xs text-slate-600">
              <li className="flex items-center justify-between py-2">
                <Link to="/attendance" className="font-medium text-blue-600 hover:underline">
                  Attendance & exceptions
                </Link>
                <Badge tone="success" showDot={false}>Active</Badge>
              </li>
              <li className="flex items-center justify-between py-2">
                <Link to="/leaves" className="font-medium text-blue-600 hover:underline">
                  Leave requests & balances
                </Link>
                <Badge tone="success" showDot={false}>Active</Badge>
              </li>
              <li className="flex items-center justify-between py-2">
                <Link to="/payroll" className="font-medium text-blue-600 hover:underline">
                  Payroll & PDF payslips
                </Link>
                <Badge tone="success" showDot={false}>Active</Badge>
              </li>
              <li className="flex items-center justify-between py-2">
                <Link to="/recruitment" className="font-medium text-blue-600 hover:underline">
                  Recruitment & candidate pipeline
                </Link>
                <Badge tone="success" showDot={false}>Active</Badge>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
