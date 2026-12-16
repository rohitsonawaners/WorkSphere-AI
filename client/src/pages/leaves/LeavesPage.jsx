import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Check, Plus, X, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { leaveService } from '../../services/leaveService';
import {
  extractErrorMessage,
  extractFieldErrors,
  formatDate,
} from '../../utils/formatters';
import ActionMenu from '../../components/ActionMenu';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card from '../../components/Card';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import Select from '../../components/Select';
import Table from '../../components/Table';

const LEAVE_LABELS = {
  casual: 'Casual leave',
  sick: 'Sick leave',
  earned: 'Earned leave',
  unpaid: 'Unpaid leave',
};

function leaveStatusTone(status) {
  if (status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'danger';
  return 'neutral';
}

export default function LeavesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canApprove = ['super_admin', 'hr_manager', 'dept_manager'].includes(user?.role);
  const hasEmployeeProfile = Boolean(user?.employeeId);

  const [leaves, setLeaves] = useState([]);
  const [balances, setBalances] = useState({});
  const [statusTab, setStatusTab] = useState('all');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveType, setLeaveType] = useState('casual');
  const [fromDate, setFromDate] = useState(new Date().toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [applyErr, setApplyErr] = useState('');
  const [applyFieldErrs, setApplyFieldErrs] = useState({});
  const [applying, setApplying] = useState(false);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectErr, setRejectErr] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [leavesRes, balRes] = await Promise.all([
        leaveService.list({
          ...(typeFilter ? { leaveType: typeFilter } : {}),
          limit: 50,
        }),
        leaveService.balances(),
      ]);
      setLeaves(leavesRes.leaves || []);
      setBalances(balRes.balances || {});
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load leave records.'));
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const counts = useMemo(() => {
    return {
      all: leaves.length,
      pending: leaves.filter((l) => l.approvalStatus === 'pending').length,
      approved: leaves.filter((l) => l.approvalStatus === 'approved').length,
      rejected: leaves.filter((l) => l.approvalStatus === 'rejected').length,
    };
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    if (statusTab === 'all') return leaves;
    return leaves.filter((l) => l.approvalStatus === statusTab);
  }, [leaves, statusTab]);

  const computedDays = useMemo(() => {
    if (!fromDate || !toDate) return 0;
    const start = new Date(fromDate);
    const end = new Date(toDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
    return Math.round((end - start) / 86400000) + 1;
  }, [fromDate, toDate]);

  const handleApply = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!fromDate) errs.fromDate = 'Start date is required.';
    if (!toDate) errs.toDate = 'End date is required.';
    if (computedDays < 1) errs.toDate = 'End date must be on or after start date.';
    if (reason.trim().length < 5) errs.reason = 'Enter at least 5 characters.';
    if (Object.keys(errs).length > 0) {
      setApplyFieldErrs(errs);
      return;
    }

    setApplying(true);
    setApplyErr('');
    setApplyFieldErrs({});
    try {
      await leaveService.apply({ leaveType, fromDate, toDate, reason: reason.trim() });
      showToast('Leave request submitted.');
      setApplyOpen(false);
      setReason('');
      await loadData();
    } catch (err) {
      setApplyFieldErrs(extractFieldErrors(err));
      setApplyErr(extractErrorMessage(err, 'Could not submit leave request.'));
    } finally {
      setApplying(false);
    }
  };

  const handleApprove = async (leave) => {
    try {
      await leaveService.review(leave._id, { action: 'approve' });
      showToast(`Approved leave for ${leave.employeeId?.name || 'employee'}.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not approve leave request.'));
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (rejectionReason.trim().length < 3) {
      setRejectErr('Please provide a brief rejection reason.');
      return;
    }
    setReviewing(true);
    setRejectErr('');
    try {
      await leaveService.review(rejectTarget._id, {
        action: 'reject',
        rejectionReason: rejectionReason.trim(),
      });
      showToast('Leave request rejected.');
      setRejectTarget(null);
      setRejectionReason('');
      await loadData();
    } catch (err) {
      setRejectErr(extractErrorMessage(err, 'Could not reject leave request.'));
    } finally {
      setReviewing(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await leaveService.cancel(cancelTarget._id);
      showToast('Leave request cancelled.');
      setCancelTarget(null);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not cancel leave request.'));
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const columns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (l) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={l.employeeId?.name || user?.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{l.employeeId?.name || '—'}</p>
            <p className="text-xs text-slate-500">
              {l.employeeId?.employeeCode || ''}
              {l.employeeId?.departmentId?.name ? ` · ${l.employeeId.departmentId.name}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (l) => <span className="text-slate-700">{LEAVE_LABELS[l.leaveType] || l.leaveType}</span>,
    },
    {
      key: 'dates',
      header: 'Dates',
      render: (l) => (
        <span className="whitespace-nowrap text-slate-600">
          {formatDate(l.fromDate)}
          {l.days > 1 ? ` – ${formatDate(l.toDate)}` : ''}
        </span>
      ),
    },
    {
      key: 'days',
      header: 'Days',
      align: 'right',
      render: (l) => <span className="font-medium text-slate-800">{l.days}</span>,
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (l) => (
        <div className="max-w-xs truncate text-xs text-slate-600" title={l.reason}>
          {l.reason}
          {l.rejectionReason && (
            <span className="block text-red-600">Note: {l.rejectionReason}</span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (l) => (
        <Badge tone={leaveStatusTone(l.approvalStatus)}>
          {l.approvalStatus.charAt(0).toUpperCase() + l.approvalStatus.slice(1)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (l) => {
        const isOwner =
          user?.employeeId && String(l.employeeId?._id || l.employeeId) === String(user.employeeId);
        const canDecide =
          canApprove &&
          l.approvalStatus === 'pending' &&
          (!isOwner || user?.role === 'super_admin' || user?.role === 'hr_manager');

        return (
          <ActionMenu
            label={`Actions for ${l.employeeId?.name || 'leave'}`}
            items={[
              {
                label: 'Approve',
                icon: Check,
                show: canDecide,
                onClick: () => handleApprove(l),
              },
              {
                label: 'Reject',
                icon: XCircle,
                danger: true,
                show: canDecide,
                onClick: () => {
                  setRejectTarget(l);
                  setRejectionReason('');
                  setRejectErr('');
                },
              },
              {
                label: 'Cancel request',
                icon: X,
                danger: true,
                show: Boolean(isOwner && l.approvalStatus === 'pending'),
                onClick: () => setCancelTarget(l),
              },
            ]}
          />
        );
      },
    },
  ];

  const tabs = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'pending', label: 'Pending', count: counts.pending },
    { id: 'approved', label: 'Approved', count: counts.approved },
    { id: 'rejected', label: 'Rejected', count: counts.rejected },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leave management"
        subtitle="Annual balances, leave requests and manager approvals."
        action={
          hasEmployeeProfile && (
            <Button
              icon={Plus}
              onClick={() => {
                setApplyErr('');
                setApplyFieldErrs({});
                setApplyOpen(true);
              }}
            >
              Apply for leave
            </Button>
          )
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      {/* Leave balances strip */}
      <Card padding="p-0">
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {(['casual', 'sick', 'earned', 'unpaid']).map((type) => {
            const b = balances[type];
            return (
              <div key={type} className="px-5 py-4">
                <p className="text-xs font-medium text-slate-500">{LEAVE_LABELS[type]}</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                  {loading
                    ? '—'
                    : b?.remaining === null
                      ? b?.used ?? 0
                      : `${b?.remaining ?? 0} / ${b?.total ?? 0}`}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {b?.remaining === null
                    ? `${b?.pending ?? 0} pending`
                    : `${b?.used ?? 0} used · ${b?.pending ?? 0} pending`}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Tabs + type filter */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                statusTab === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                  statusTab === tab.id ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by leave type"
          className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        >
          <option value="">All leave types</option>
          <option value="casual">Casual leave</option>
          <option value="sick">Sick leave</option>
          <option value="earned">Earned leave</option>
          <option value="unpaid">Unpaid leave</option>
        </select>
      </div>

      <Table
        columns={columns}
        data={filteredLeaves}
        loading={loading}
        skeletonRows={4}
        emptyState={
          <EmptyState
            icon={CalendarCheck}
            title="No leave requests"
            description="No leave requests match this view."
            actionLabel={hasEmployeeProfile ? 'Apply for leave' : undefined}
            onAction={hasEmployeeProfile ? () => setApplyOpen(true) : undefined}
          />
        }
        renderMobileRow={(l) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Avatar name={l.employeeId?.name || user?.name} size="sm" />
                <div>
                  <p className="font-medium text-slate-900">{l.employeeId?.name || '—'}</p>
                  <p className="text-xs text-slate-500">
                    {LEAVE_LABELS[l.leaveType]} · {l.days} day(s)
                  </p>
                </div>
              </div>
              <Badge tone={leaveStatusTone(l.approvalStatus)}>{l.approvalStatus}</Badge>
            </div>
            <p className="text-xs text-slate-600">
              {formatDate(l.fromDate)}
              {l.days > 1 ? ` – ${formatDate(l.toDate)}` : ''}
            </p>
          </div>
        )}
      />

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for leave"
        subtitle="Select dates and provide a brief reason for your manager."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)} disabled={applying}>
              Cancel
            </Button>
            <Button type="submit" form="leave-apply-form" loading={applying}>
              {applying ? 'Submitting...' : 'Submit request'}
            </Button>
          </>
        }
      >
        <form id="leave-apply-form" onSubmit={handleApply} noValidate className="space-y-4">
          {applyErr && <Alert>{applyErr}</Alert>}

          <Select
            label="Leave type"
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value)}
          >
            <option value="casual">Casual leave</option>
            <option value="sick">Sick leave</option>
            <option value="earned">Earned leave</option>
            <option value="unpaid">Unpaid leave</option>
          </Select>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="From date"
              type="date"
              required
              value={fromDate}
              error={applyFieldErrs.fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                if (e.target.value > toDate) setToDate(e.target.value);
                if (applyFieldErrs.fromDate) setApplyFieldErrs((p) => ({ ...p, fromDate: '' }));
              }}
            />
            <Input
              label="To date"
              type="date"
              required
              value={toDate}
              error={applyFieldErrs.toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                if (applyFieldErrs.toDate) setApplyFieldErrs((p) => ({ ...p, toDate: '' }));
              }}
            />
          </div>

          <p className="text-xs text-slate-500">
            Duration: <span className="font-medium text-slate-700">{computedDays} day(s)</span>
          </p>

          <div className="space-y-1.5">
            <label htmlFor="leave-reason" className="block text-[13px] font-medium text-slate-700">
              Reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id="leave-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (applyFieldErrs.reason) setApplyFieldErrs((p) => ({ ...p, reason: '' }));
              }}
              placeholder="Attending sister's wedding in Jaipur"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {applyFieldErrs.reason && (
              <p className="text-xs text-red-600">{applyFieldErrs.reason}</p>
            )}
          </div>
        </form>
      </Modal>

      {/* Reject Leave Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject leave request"
        subtitle={
          rejectTarget
            ? `${rejectTarget.employeeId?.name || 'Employee'} · ${rejectTarget.days} day(s)`
            : ''
        }
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectTarget(null)} disabled={reviewing}>
              Cancel
            </Button>
            <Button type="submit" form="reject-leave-form" variant="danger" loading={reviewing}>
              {reviewing ? 'Rejecting...' : 'Reject leave'}
            </Button>
          </>
        }
      >
        <form id="reject-leave-form" onSubmit={handleRejectSubmit} noValidate className="space-y-4">
          {rejectErr && <Alert>{rejectErr}</Alert>}
          <div className="space-y-1.5">
            <label htmlFor="rejection-reason" className="block text-[13px] font-medium text-slate-700">
              Rejection reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id="rejection-reason"
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Sprint release scheduled during these dates"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        loading={cancelling}
        title="Cancel leave request"
        message={
          cancelTarget
            ? `Cancel your ${LEAVE_LABELS[cancelTarget.leaveType]} request for ${formatDate(cancelTarget.fromDate)}?`
            : ''
        }
        confirmLabel="Cancel request"
      />
    </div>
  );
}
