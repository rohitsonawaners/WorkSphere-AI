import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { reportService } from '../../services/reportService';
import { extractErrorMessage, formatDate } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import Table from '../../components/Table';

export default function ManagerDashboard() {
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
      setError(extractErrorMessage(err, 'Failed to load team overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const { stats, recentEmployees = [] } = overview || {};

  const columns = [
    {
      key: 'name',
      header: 'Team member',
      render: (emp) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={emp.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{emp.name}</p>
            <p className="text-xs text-slate-500">{emp.employeeCode}</p>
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
      key: 'department',
      header: 'Department',
      render: (emp) => <span className="text-slate-600">{emp.departmentId?.name || '—'}</span>,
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
        <Badge tone={emp.status === 'active' ? 'success' : 'warning'}>
          {emp.status === 'on_leave' ? 'On leave' : 'Active'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team overview"
        subtitle="Members reporting within your department scope."
        action={<Button onClick={() => navigate('/employees')}>View full roster</Button>}
      />

      {error && <Alert onRetry={loadOverview}>{error}</Alert>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Team members"
          value={loading ? '—' : stats?.activeEmployees}
          secondaryText="Assigned to your department"
        />
        <StatCard
          label="Company departments"
          value={loading ? '—' : stats?.totalDepartments}
          secondaryText="Active organizational teams"
        />
        <Card className="flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500">Attendance & leave approvals</p>
          <p className="mt-1.5 text-sm font-medium text-slate-900">Active operations</p>
          <div className="mt-2 flex items-center gap-3 text-xs font-medium text-blue-600">
            <Link to="/attendance" className="hover:underline">Review attendance</Link>
            <Link to="/leaves" className="hover:underline">Approve leaves</Link>
          </div>
        </Card>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-medium text-slate-900">Department roster</h2>
        <Table
          columns={columns}
          data={recentEmployees}
          loading={loading}
          skeletonRows={4}
          emptyState={
            <EmptyState
              icon={Users}
              title="No team members assigned"
              description="Employees assigned to your department will appear here."
            />
          }
          renderMobileRow={(emp) => (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Avatar name={emp.name} size="sm" />
                <div>
                  <p className="text-sm font-medium text-slate-900">{emp.name}</p>
                  <p className="text-xs text-slate-500">{emp.designation}</p>
                </div>
              </div>
              <Badge tone="success">{emp.status}</Badge>
            </div>
          )}
        />
      </div>
    </div>
  );
}
