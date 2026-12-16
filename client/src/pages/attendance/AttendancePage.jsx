import { useCallback, useEffect, useState } from 'react';
import { Clock, LogIn, LogOut, MapPin, Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { attendanceService } from '../../services/attendanceService';
import { departmentService } from '../../services/departmentService';
import {
  extractErrorMessage,
  extractFieldErrors,
  formatDate,
  formatTime12h,
} from '../../utils/formatters';
import ActionMenu from '../../components/ActionMenu';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import Select from '../../components/Select';
import Table from '../../components/Table';

function formatDuration(minutes = 0) {
  if (!minutes) return '0h 00m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

function attendanceTone(status) {
  if (status === 'present') return 'success';
  if (status === 'late' || status === 'half_day') return 'warning';
  if (status === 'absent') return 'danger';
  return 'neutral';
}

function attendanceLabel(status) {
  if (status === 'half_day') return 'Half day';
  if (status === 'on_leave') return 'On leave';
  if (!status) return 'Not marked';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export default function AttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canReview = ['super_admin', 'hr_manager', 'dept_manager'].includes(user?.role);
  const isHrOrAdmin = ['super_admin', 'hr_manager'].includes(user?.role);
  const hasEmployeeProfile = Boolean(user?.employeeId);

  const [records, setRecords] = useState([]);
  const [todayRecord, setTodayRecord] = useState(null);
  const [summary, setSummary] = useState(null);
  const [departments, setDepartments] = useState([]);

  const [statusFilter, setStatusFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [punchBusy, setPunchBusy] = useState(false);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewStatus, setReviewStatus] = useState('present');
  const [reviewMinutes, setReviewMinutes] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewErr, setReviewErr] = useState('');
  const [reviewFieldErrs, setReviewFieldErrs] = useState({});
  const [reviewSaving, setReviewSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [attRes, deptRes] = await Promise.all([
        attendanceService.list({
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(departmentFilter ? { departmentId: departmentFilter } : {}),
          ...(fromDate ? { from: fromDate } : {}),
          ...(toDate ? { to: toDate } : {}),
          limit: 50,
        }),
        isHrOrAdmin ? departmentService.list() : Promise.resolve({ departments: [] }),
      ]);
      setRecords(attRes.records || []);
      setTodayRecord(attRes.todayRecord || null);
      setSummary(attRes.summary || null);
      setDepartments(deptRes.departments || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load attendance history.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, departmentFilter, fromDate, toDate, isHrOrAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getOptionalLocation = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            label: 'Browser GPS',
          }),
        () => resolve(null),
        { timeout: 3000 }
      );
    });

  const handleCheckIn = async () => {
    setPunchBusy(true);
    try {
      const location = await getOptionalLocation();
      await attendanceService.checkIn({
        ...(location ? { location, verificationMethod: 'gps' } : { verificationMethod: 'web' }),
      });
      showToast('Checked in for today.');
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not record check-in.'));
    } finally {
      setPunchBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setPunchBusy(true);
    try {
      await attendanceService.checkOut({});
      showToast('Checked out for today.');
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not record check-out.'));
    } finally {
      setPunchBusy(false);
    }
  };

  const openReviewModal = (rec) => {
    setReviewTarget(rec);
    setReviewStatus(rec.status || 'present');
    setReviewMinutes(rec.workMinutes !== undefined ? String(rec.workMinutes) : '');
    setReviewNote(rec.exceptionNote || '');
    setReviewErr('');
    setReviewFieldErrs({});
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (reviewNote.trim().length < 3) {
      setReviewFieldErrs({ exceptionNote: 'Please enter a short exception note.' });
      return;
    }

    setReviewSaving(true);
    setReviewErr('');
    setReviewFieldErrs({});
    try {
      await attendanceService.reviewException(reviewTarget._id, {
        status: reviewStatus,
        exceptionNote: reviewNote.trim(),
        ...(reviewMinutes !== '' ? { workMinutes: Number(reviewMinutes) } : {}),
      });
      showToast('Attendance exception updated.');
      setReviewTarget(null);
      await loadData();
    } catch (err) {
      setReviewFieldErrs(extractFieldErrors(err));
      setReviewErr(extractErrorMessage(err, 'Could not update attendance record.'));
    } finally {
      setReviewSaving(false);
    }
  };

  const isCheckedIn = Boolean(todayRecord?.checkIn);
  const isCheckedOut = Boolean(todayRecord?.checkOut);

  const columns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (rec) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={rec.employeeId?.name || user?.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{rec.employeeId?.name || '—'}</p>
            <p className="text-xs text-slate-500">
              {rec.employeeId?.employeeCode || ''}
              {rec.employeeId?.departmentId?.name ? ` · ${rec.employeeId.departmentId.name}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (rec) => <span className="whitespace-nowrap text-slate-700">{formatDate(rec.date)}</span>,
    },
    {
      key: 'checkIn',
      header: 'Check in',
      render: (rec) => (
        <div className="whitespace-nowrap">
          <span className="text-slate-700">{formatTime12h(rec.checkIn)}</span>
          {rec.verificationMethod === 'gps' && (
            <MapPin className="ml-1.5 inline h-3.5 w-3.5 text-slate-400" title="GPS captured" />
          )}
        </div>
      ),
    },
    {
      key: 'checkOut',
      header: 'Check out',
      render: (rec) => <span className="whitespace-nowrap text-slate-700">{formatTime12h(rec.checkOut)}</span>,
    },
    {
      key: 'workMinutes',
      header: 'Hours',
      align: 'right',
      render: (rec) => (
        <span className="font-medium text-slate-800">{formatDuration(rec.workMinutes)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (rec) => (
        <Badge tone={attendanceTone(rec.status)}>{attendanceLabel(rec.status)}</Badge>
      ),
    },
    ...(canReview
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (rec) => (
              <ActionMenu
                label={`Actions for ${rec.employeeId?.name || rec.date}`}
                items={[
                  {
                    label: 'Review exception',
                    icon: Pencil,
                    onClick: () => openReviewModal(rec),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance"
        subtitle="Daily check-in, work hours and exception tracking. Shift starts 9:30 AM."
        action={
          hasEmployeeProfile && !isCheckedOut ? (
            isCheckedIn ? (
              <Button icon={LogOut} loading={punchBusy} onClick={handleCheckOut}>
                {punchBusy ? 'Checking out...' : 'Check out'}
              </Button>
            ) : (
              <Button icon={LogIn} loading={punchBusy} onClick={handleCheckIn}>
                {punchBusy ? 'Checking in...' : 'Check in'}
              </Button>
            )
          ) : null
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      {/* Today & summary strip */}
      <Card padding="p-0">
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Today</p>
            <div className="mt-1.5 flex items-center gap-2">
              <Badge tone={todayRecord ? attendanceTone(todayRecord.status) : 'neutral'}>
                {todayRecord ? attendanceLabel(todayRecord.status) : 'Not checked in'}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {todayRecord?.checkIn
                ? `In ${formatTime12h(todayRecord.checkIn)}${
                    todayRecord.checkOut ? ` · Out ${formatTime12h(todayRecord.checkOut)}` : ''
                  }`
                : hasEmployeeProfile
                  ? 'Tap Check in to start today'
                  : 'Admin account (no employee ID)'}
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Present days</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : summary?.present ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">On-time check-ins</p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Late / Half day</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : (summary?.late ?? 0) + (summary?.halfDay ?? 0)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {summary?.late ?? 0} late · {summary?.halfDay ?? 0} half day
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Hours logged</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : formatDuration(summary?.totalWorkMinutes || 0)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Across {summary?.totalRecords ?? 0} record(s)
            </p>
          </div>
        </div>
      </Card>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by attendance status"
            className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="">All statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="half_day">Half day</option>
            <option value="absent">Absent</option>
          </select>

          {isHrOrAdmin && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      <Table
        columns={columns}
        data={records}
        loading={loading}
        skeletonRows={5}
        emptyState={
          <EmptyState
            icon={Clock}
            title="No attendance records yet"
            description="Daily check-ins and check-outs will appear here."
            actionLabel={hasEmployeeProfile && !isCheckedIn ? 'Check in now' : undefined}
            onAction={hasEmployeeProfile && !isCheckedIn ? handleCheckIn : undefined}
          />
        }
        renderMobileRow={(rec) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Avatar name={rec.employeeId?.name || user?.name} size="sm" />
                <div>
                  <p className="font-medium text-slate-900">{rec.employeeId?.name || '—'}</p>
                  <p className="text-xs text-slate-500">{formatDate(rec.date)}</p>
                </div>
              </div>
              <Badge tone={attendanceTone(rec.status)}>{attendanceLabel(rec.status)}</Badge>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                In {formatTime12h(rec.checkIn)} · Out {formatTime12h(rec.checkOut)}
              </span>
              <span className="font-medium text-slate-900">{formatDuration(rec.workMinutes)}</span>
            </div>
          </div>
        )}
      />

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Review attendance exception"
        subtitle={
          reviewTarget
            ? `${reviewTarget.employeeId?.name || 'Employee'} · ${formatDate(reviewTarget.date)}`
            : ''
        }
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewTarget(null)} disabled={reviewSaving}>
              Cancel
            </Button>
            <Button type="submit" form="exception-form" loading={reviewSaving}>
              {reviewSaving ? 'Saving...' : 'Save update'}
            </Button>
          </>
        }
      >
        <form id="exception-form" onSubmit={handleReviewSubmit} noValidate className="space-y-4">
          {reviewErr && <Alert>{reviewErr}</Alert>}

          <Select
            label="Attendance status"
            value={reviewStatus}
            onChange={(e) => setReviewStatus(e.target.value)}
          >
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="half_day">Half day</option>
            <option value="absent">Absent</option>
          </Select>

          <Input
            label="Work minutes"
            type="number"
            min="0"
            max="1440"
            helperText="Optional override (e.g. 480 for 8 hours)."
            value={reviewMinutes}
            onChange={(e) => setReviewMinutes(e.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="exception-note" className="block text-[13px] font-medium text-slate-700">
              Exception note <span className="text-red-600">*</span>
            </label>
            <textarea
              id="exception-note"
              rows={3}
              required
              value={reviewNote}
              onChange={(e) => {
                setReviewNote(e.target.value);
                if (reviewFieldErrs.exceptionNote) setReviewFieldErrs({});
              }}
              placeholder="Client meeting in Mumbai; regularized by manager"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {reviewFieldErrs.exceptionNote && (
              <p className="text-xs text-red-600">{reviewFieldErrs.exceptionNote}</p>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
