import { useNavigate } from 'react-router-dom';
import { CalendarClock, FileText, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/formatters';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card, { CardHeader } from '../../components/Card';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';

export default function EmployeeDashboard() {
  const { user, employee } = useAuth();
  const navigate = useNavigate();

  const statusTone =
    employee?.status === 'active'
      ? 'success'
      : employee?.status === 'exited'
        ? 'danger'
        : 'warning';

  return (
    <div className="space-y-6">
      <PageHeader
        title="My workspace"
        subtitle="Your employment record, contact details and upcoming self-service tools."
        action={<Button onClick={() => navigate('/profile')}>Update profile</Button>}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Employee ID"
          value={employee?.employeeCode || 'Unlinked'}
          secondaryText={user?.email}
        />
        <StatCard
          label="Department"
          value={employee?.departmentId?.name || 'Unassigned'}
          secondaryText={employee?.designation || 'Staff member'}
        />
        <StatCard
          label="Joined on"
          value={employee?.joiningDate ? formatDate(employee.joiningDate) : '—'}
          secondaryText="Standard shift: 9:30 AM – 6:30 PM"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card padding="p-0" className="lg:col-span-2">
          <CardHeader
            title="Employment summary"
            action={
              <Badge tone={statusTone}>
                {employee?.status === 'on_leave'
                  ? 'On leave'
                  : employee?.status === 'exited'
                    ? 'Exited'
                    : 'Active'}
              </Badge>
            }
          />
          <dl className="divide-y divide-slate-100 px-5 text-sm">
            <div className="flex justify-between py-3">
              <dt className="text-slate-500">Full name</dt>
              <dd className="font-medium text-slate-900">{user?.name}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500">Work email</dt>
              <dd className="text-slate-900">{user?.email}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500">Phone</dt>
              <dd className="text-slate-900">{employee?.phone || 'Not added'}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-500">Address</dt>
              <dd className="text-right text-slate-900">{employee?.address || 'Not added'}</dd>
            </div>
          </dl>
        </Card>

        <Card padding="p-0">
          <CardHeader title="Self-service roadmap" subtitle="Rolling out next" />
          <ul className="divide-y divide-slate-100 px-5 py-2 text-sm">
            <li className="flex items-start gap-3 py-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <p className="font-medium text-slate-800">GPS & face attendance</p>
                <p className="text-xs text-slate-500">Check in from office or approved site.</p>
              </div>
            </li>
            <li className="flex items-start gap-3 py-3">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <p className="font-medium text-slate-800">Leave applications</p>
                <p className="text-xs text-slate-500">Check balances and apply for time off.</p>
              </div>
            </li>
            <li className="flex items-start gap-3 py-3">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <p className="font-medium text-slate-800">Monthly payslips</p>
                <p className="text-xs text-slate-500">Download verified PDF salary slips.</p>
              </div>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
