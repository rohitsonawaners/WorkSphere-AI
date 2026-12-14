import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Users } from 'lucide-react';
import { reportService } from '../../services/reportService';
import { extractErrorMessage, formatDate } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card, { CardHeader } from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import Table from '../../components/Table';

export default function HrDashboard() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await reportService.getOverview();
      setOverview(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load HR dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const { stats, departmentBreakdown = [], recentEmployees = [] } = overview || {};

  const columns = [
    {
      key: 'name',
      header: 'Employee',
      render: (emp) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={emp.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{emp.name}</p>
            <p className="text-xs text-slate-500">{emp.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'designation',
      header: 'Designation',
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
        <Badge tone={emp.status === 'active' ? 'success' : emp.status === 'exited' ? 'danger' : 'warning'}>
          {emp.status === 'on_leave' ? 'On leave' : emp.status === 'exited' ? 'Exited' : 'Active'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR operations"
        subtitle="Workforce roster, departments and recent onboarding."
        action={
          <>
            <Button variant="secondary" onClick={() => navigate('/departments')}>
              Departments
            </Button>
            <Button onClick={() => navigate('/employees')}>Manage employees</Button>
          </>
        }
      />

      {error && <Alert onRetry={loadOverview}>{error}</Alert>}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Active workforce"
          value={loading ? '—' : stats?.activeEmployees}
          secondaryText={`${stats?.totalEmployees ?? 0} total records`}
        />
        <StatCard
          label="Exited staff"
          value={loading ? '—' : stats?.exitedEmployees}
          secondaryText="Archived exit records"
        />
        <StatCard
          label="Departments"
          value={loading ? '—' : stats?.totalDepartments}
          secondaryText="Active company teams"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card padding="p-0" className="lg:col-span-3">
          <CardHeader
            title="Recent onboarding"
            action={
              <Link to="/employees" className="text-xs font-medium text-blue-600 hover:underline">
                Open directory
              </Link>
            }
          />
          <div className="p-0">
            <Table
              columns={columns}
              data={recentEmployees}
              loading={loading}
              skeletonRows={4}
              emptyState={
                <div className="p-4">
                  <EmptyState
                    icon={Users}
                    title="No onboarding records"
                    description="Add employees to start tracking departments and attendance."
                  />
                </div>
              }
            />
          </div>
        </Card>

        <Card padding="p-0" className="lg:col-span-2">
          <CardHeader title="Headcount by department" subtitle="Active staff distribution" />
          <div className="p-5">
            {loading ? (
              <div className="h-56 rounded bg-slate-100" />
            ) : departmentBreakdown.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                No active employees assigned to departments yet.
              </p>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={departmentBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
