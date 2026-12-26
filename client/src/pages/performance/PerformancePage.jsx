import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Pencil, Plus, Sparkles, Star, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { aiService } from '../../services/aiService';
import { performanceService } from '../../services/performanceService';
import { employeeService } from '../../services/employeeService';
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

function reviewTone(status) {
  if (status === 'completed') return 'success';
  if (status === 'submitted') return 'info';
  return 'warning';
}

export default function PerformancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = ['super_admin', 'hr_manager', 'dept_manager'].includes(user?.role);
  const canDelete = ['super_admin', 'hr_manager'].includes(user?.role);

  const [reviews, setReviews] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create review modal
  const [createOpen, setCreateOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [reviewPeriod, setReviewPeriod] = useState('Q4 2026');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [createErr, setCreateErr] = useState('');
  const [createFieldErrs, setCreateFieldErrs] = useState({});
  const [creating, setCreating] = useState(false);

  // Edit / Self-summary / Feedback modal
  const [activeReview, setActiveReview] = useState(null);
  const [editGoals, setEditGoals] = useState([]);
  const [rating, setRating] = useState('');
  const [feedback, setFeedback] = useState('');
  const [selfSummary, setSelfSummary] = useState('');
  const [reviewStatus, setReviewStatus] = useState('draft');
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [editErr, setEditErr] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [draftingFeedback, setDraftingFeedback] = useState(false);
  const [draftNote, setDraftNote] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [perfRes, empRes] = await Promise.all([
        performanceService.list({
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        canManage ? employeeService.list({ limit: 100 }) : Promise.resolve({ employees: [] }),
      ]);
      setReviews(perfRes.performances || []);
      setEmployees(empRes.employees || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load performance reviews.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, canManage]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const completed = reviews.filter((r) => r.status === 'completed');
    const rated = completed.filter((r) => typeof r.rating === 'number');
    const avgRating = rated.length
      ? (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1)
      : '—';
    const totalGoals = reviews.reduce((s, r) => s + (r.goals?.length || 0), 0);
    const doneGoals = reviews.reduce(
      (s, r) => s + (r.goals || []).filter((g) => g.status === 'completed').length,
      0
    );
    return { total: reviews.length, completed: completed.length, avgRating, totalGoals, doneGoals };
  }, [reviews]);

  const openCreateModal = () => {
    const selectableEmployees = employees.filter(
      (e) => String(e._id) !== String(user?.employeeId)
    );
    setEmployeeId(selectableEmployees[0]?._id || employees[0]?._id || '');
    setReviewPeriod('Q4 2026');
    setGoalTitle('');
    setGoalTargetDate('');
    setCreateErr('');
    setCreateFieldErrs({});
    setCreateOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!employeeId) errs.employeeId = 'Select an employee.';
    if (!reviewPeriod.trim()) errs.reviewPeriod = 'Review period is required.';
    if (Object.keys(errs).length > 0) {
      setCreateFieldErrs(errs);
      return;
    }

    setCreating(true);
    setCreateErr('');
    setCreateFieldErrs({});
    try {
      await performanceService.create({
        employeeId,
        reviewPeriod: reviewPeriod.trim(),
        goals: goalTitle.trim()
          ? [
              {
                title: goalTitle.trim(),
                ...(goalTargetDate ? { targetDate: goalTargetDate } : {}),
                status: 'not_started',
              },
            ]
          : [],
      });
      showToast('Performance review created.');
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setCreateFieldErrs(extractFieldErrors(err));
      setCreateErr(extractErrorMessage(err, 'Could not create performance review.'));
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (rev) => {
    setActiveReview(rev);
    setEditGoals((rev.goals || []).map((g) => ({ ...g })));
    setRating(rev.rating ? String(rev.rating) : '');
    setFeedback(rev.feedback || '');
    setSelfSummary(rev.selfSummary || '');
    setReviewStatus(rev.status || 'draft');
    setNewGoalTitle('');
    setEditErr('');
    setDraftNote('');
  };

  const handleDraftFeedback = async () => {
    if (!activeReview) return;
    setDraftingFeedback(true);
    setEditErr('');
    try {
      const res = await aiService.draftFeedback({
        performanceId: activeReview._id,
        tone: 'balanced',
      });
      setFeedback(res.draftFeedback);
      setDraftNote(
        `Drafted from ${res.groundedFacts?.completedGoals ?? 0}/${res.groundedFacts?.goalCount ?? 0} goals and ${res.groundedFacts?.completedTasks ?? 0}/${res.groundedFacts?.taskCount ?? 0} tasks. ${res.disclaimer}`
      );
      showToast('Feedback draft inserted for your review.');
    } catch (err) {
      setEditErr(extractErrorMessage(err, 'Could not draft feedback.'));
    } finally {
      setDraftingFeedback(false);
    }
  };

  const isOwnerOfActive = useMemo(() => {
    if (!activeReview || !user?.employeeId) return false;
    const empId = activeReview.employeeId?._id || activeReview.employeeId;
    return String(empId) === String(user.employeeId);
  }, [activeReview, user]);

  const canReviewActive =
    ['super_admin', 'hr_manager'].includes(user?.role) ||
    (user?.role === 'dept_manager' && !isOwnerOfActive);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!activeReview) return;
    setSavingEdit(true);
    setEditErr('');
    try {
      const cleanedGoals = editGoals.map((g) => ({
        title: g.title,
        description: g.description || '',
        ...(g.targetDate ? { targetDate: g.targetDate } : {}),
        status: g.status || 'not_started',
      }));

      const payload = canReviewActive
        ? {
            goals: cleanedGoals,
            rating: rating ? Number(rating) : null,
            feedback: feedback.trim(),
            status: reviewStatus,
          }
        : {
            goals: cleanedGoals,
            selfSummary: selfSummary.trim(),
          };

      await performanceService.update(activeReview._id, payload);
      showToast('Performance review updated.');
      setActiveReview(null);
      await loadData();
    } catch (err) {
      setEditErr(extractErrorMessage(err, 'Could not update performance review.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddGoalRow = () => {
    if (!newGoalTitle.trim()) return;
    setEditGoals((prev) => [
      ...prev,
      { title: newGoalTitle.trim(), description: '', status: 'not_started' },
    ]);
    setNewGoalTitle('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await performanceService.remove(deleteTarget._id);
      showToast('Performance review deleted.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete review.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (rev) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={rev.employeeId?.name || user?.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{rev.employeeId?.name || '—'}</p>
            <p className="text-xs text-slate-500">
              {rev.employeeId?.employeeCode || ''}
              {rev.employeeId?.departmentId?.name ? ` · ${rev.employeeId.departmentId.name}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Period',
      render: (rev) => <span className="font-medium text-slate-700">{rev.reviewPeriod}</span>,
    },
    {
      key: 'goals',
      header: 'Goals',
      render: (rev) => {
        const total = rev.goals?.length || 0;
        const done = (rev.goals || []).filter((g) => g.status === 'completed').length;
        return (
          <span className="text-xs text-slate-600">
            {done} / {total} completed
          </span>
        );
      },
    },
    {
      key: 'rating',
      header: 'Rating',
      align: 'right',
      render: (rev) =>
        rev.rating ? (
          <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
            <Star className="h-3.5 w-3.5 text-amber-500" />
            {rev.rating} / 5
          </span>
        ) : (
          <span className="text-xs text-slate-400">Pending</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (rev) => (
        <Badge tone={reviewTone(rev.status)}>
          {rev.status.charAt(0).toUpperCase() + rev.status.slice(1)}
        </Badge>
      ),
    },
    {
      key: 'updated',
      header: 'Updated',
      render: (rev) => <span className="text-xs text-slate-500">{formatDate(rev.updatedAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (rev) => (
        <ActionMenu
          label={`Actions for ${rev.employeeId?.name || rev.reviewPeriod}`}
          items={[
            {
              label: canManage ? 'Review & goals' : 'Update goals / self-review',
              icon: Pencil,
              onClick: () => openEditModal(rev),
            },
            {
              label: 'Delete review',
              icon: Trash2,
              danger: true,
              show: canDelete,
              onClick: () => setDeleteTarget(rev),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Performance & goals"
        subtitle="Track goal progress, self-appraisals and manager feedback cycles."
        action={
          canManage && (
            <Button icon={Plus} onClick={openCreateModal}>
              New review
            </Button>
          )
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      <Card padding="p-0">
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Review cycles</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : stats.total}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Active & archived</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Completed reviews</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : stats.completed}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Finalized evaluations</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Average rating</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : stats.avgRating}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Out of 5.0</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Goals completed</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : `${stats.doneGoals} / ${stats.totalGoals}`}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Across review periods</p>
          </div>
        </div>
      </Card>

      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by review status"
          className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        >
          <option value="">All review statuses</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <Table
        columns={columns}
        data={reviews}
        loading={loading}
        skeletonRows={4}
        emptyState={
          <EmptyState
            icon={Award}
            title="No performance reviews yet"
            description="Create a goal-setting and review cycle for an employee to get started."
            actionLabel={canManage ? 'New review' : undefined}
            onAction={canManage ? openCreateModal : undefined}
          />
        }
        renderMobileRow={(rev) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Avatar name={rev.employeeId?.name || user?.name} size="sm" />
                <div>
                  <p className="font-medium text-slate-900">{rev.employeeId?.name || '—'}</p>
                  <p className="text-xs text-slate-500">{rev.reviewPeriod}</p>
                </div>
              </div>
              <Badge tone={reviewTone(rev.status)}>{rev.status}</Badge>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>{rev.rating ? `Rating: ${rev.rating}/5` : 'Rating pending'}</span>
              <Button variant="secondary" size="sm" onClick={() => openEditModal(rev)}>
                Open
              </Button>
            </div>
          </div>
        )}
      />

      {/* Create Review Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create performance review"
        subtitle="Set the review period and optional initial goal."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" form="create-perf-form" loading={creating}>
              {creating ? 'Creating...' : 'Create review'}
            </Button>
          </>
        }
      >
        <form id="create-perf-form" onSubmit={handleCreate} noValidate className="space-y-4">
          {createErr && <Alert>{createErr}</Alert>}

          <Select
            label="Employee"
            required
            value={employeeId}
            error={createFieldErrs.employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
          >
            <option value="">Select employee</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} ({emp.employeeCode})
              </option>
            ))}
          </Select>

          <Input
            label="Review period"
            required
            value={reviewPeriod}
            error={createFieldErrs.reviewPeriod}
            onChange={(e) => setReviewPeriod(e.target.value)}
            placeholder="Q4 2026"
          />

          <Input
            label="Initial goal (optional)"
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Complete quarterly client onboarding targets"
          />

          <Input
            label="Goal target date"
            type="date"
            value={goalTargetDate}
            onChange={(e) => setGoalTargetDate(e.target.value)}
          />
        </form>
      </Modal>

      {/* Edit / Review Modal */}
      <Modal
        open={Boolean(activeReview)}
        onClose={() => setActiveReview(null)}
        title={
          activeReview
            ? `${activeReview.employeeId?.name || 'Employee'} · ${activeReview.reviewPeriod}`
            : 'Review'
        }
        subtitle={
          canReviewActive
            ? 'Manage goals, rating and manager feedback.'
            : 'Update your goal progress and self-summary.'
        }
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setActiveReview(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button type="submit" form="edit-perf-form" loading={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <form id="edit-perf-form" onSubmit={handleSaveEdit} noValidate className="space-y-5">
          {editErr && <Alert>{editErr}</Alert>}

          {/* Goals list */}
          <div className="space-y-2.5">
            <p className="text-[13px] font-medium text-slate-700">Goals</p>
            {editGoals.length === 0 ? (
              <p className="text-xs text-slate-500">No goals added yet.</p>
            ) : (
              <div className="space-y-2">
                {editGoals.map((goal, idx) => (
                  <div
                    key={goal._id || idx}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 text-sm text-slate-800">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          goal.status === 'completed' ? 'text-emerald-600' : 'text-slate-300'
                        }`}
                      />
                      <span>{goal.title}</span>
                    </div>
                    <select
                      aria-label={`Goal status for ${goal.title}`}
                      value={goal.status}
                      onChange={(e) => {
                        const next = [...editGoals];
                        next[idx] = { ...next[idx], status: e.target.value };
                        setEditGoals(next);
                      }}
                      className="min-h-[32px] rounded border border-slate-300 bg-white px-2 text-xs text-slate-700"
                    >
                      <option value="not_started">Not started</option>
                      <option value="in_progress">In progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                ))}
              </div>
            )}

            {canReviewActive && (
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                  placeholder="Add another goal..."
                  className="min-h-[38px] flex-1 rounded-md border border-slate-300 px-3 text-sm focus:border-blue-600 focus:outline-none"
                />
                <Button variant="secondary" size="sm" onClick={handleAddGoalRow}>
                  Add goal
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="self-summary" className="block text-[13px] font-medium text-slate-700">
              Employee self-summary
            </label>
            <textarea
              id="self-summary"
              rows={2}
              disabled={canReviewActive && !isOwnerOfActive}
              value={selfSummary}
              onChange={(e) => setSelfSummary(e.target.value)}
              placeholder="Key deliverables and highlights for this period"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>

          {canReviewActive ? (
            <div className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
              <Select
                label="Rating (1 to 5)"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
              >
                <option value="">Not rated yet</option>
                <option value="5">5 - Exceeds expectations</option>
                <option value="4">4 - Strong performance</option>
                <option value="3">3 - Meets expectations</option>
                <option value="2">2 - Needs improvement</option>
                <option value="1">1 - Unsatisfactory</option>
              </Select>

              <Select
                label="Review status"
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value)}
              >
                <option value="draft">Draft</option>
                <option value="submitted">Submitted</option>
                <option value="completed">Completed</option>
              </Select>

              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="mgr-feedback" className="block text-[13px] font-medium text-slate-700">
                    Manager feedback
                  </label>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Sparkles}
                    loading={draftingFeedback}
                    onClick={handleDraftFeedback}
                  >
                    {draftingFeedback ? 'Drafting...' : 'Draft from goals & tasks'}
                  </Button>
                </div>
                <textarea
                  id="mgr-feedback"
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Provide objective feedback on goals and collaboration"
                  className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                {draftNote && <p className="text-xs text-blue-700">{draftNote}</p>}
              </div>
            </div>
          ) : (
            activeReview?.feedback && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">Manager feedback</p>
                <p className="mt-1">{activeReview.feedback}</p>
              </div>
            )
          )}
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete performance review"
        message={
          deleteTarget
            ? `Delete the ${deleteTarget.reviewPeriod} review for ${deleteTarget.employeeId?.name || 'this employee'}?`
            : ''
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
