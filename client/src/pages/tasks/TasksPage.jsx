import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { taskService } from '../../services/taskService';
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

function priorityTone(p) {
  if (p === 'high') return 'danger';
  if (p === 'medium') return 'warning';
  return 'neutral';
}

function statusTone(s) {
  if (s === 'completed') return 'success';
  if (s === 'in_progress') return 'info';
  if (s === 'review') return 'warning';
  return 'neutral';
}

export default function TasksPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canAssign = ['super_admin', 'hr_manager', 'dept_manager'].includes(user?.role);

  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [statusTab, setStatusTab] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState({
    title: '',
    assignedTo: '',
    deadline: new Date().toISOString().slice(0, 10),
    priority: 'medium',
    description: '',
  });
  const [formErr, setFormErr] = useState('');
  const [fieldErrs, setFieldErrs] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [taskRes, empRes] = await Promise.all([
        taskService.list({
          ...(priorityFilter ? { priority: priorityFilter } : {}),
          ...(search ? { search } : {}),
        }),
        canAssign ? employeeService.list({ limit: 100 }) : Promise.resolve({ employees: [] }),
      ]);
      setTasks(taskRes.tasks || []);
      setEmployees(empRes.employees || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [priorityFilter, search, canAssign]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const counts = useMemo(() => {
    return {
      all: tasks.length,
      todo: tasks.filter((t) => t.status === 'todo').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      review: tasks.filter((t) => t.status === 'review').length,
      completed: tasks.filter((t) => t.status === 'completed').length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    if (statusTab === 'all') return tasks;
    return tasks.filter((t) => t.status === statusTab);
  }, [tasks, statusTab]);

  const openCreate = () => {
    setEditingTask(null);
    setForm({
      title: '',
      assignedTo: employees[0]?._id || '',
      deadline: new Date().toISOString().slice(0, 10),
      priority: 'medium',
      description: '',
    });
    setFormErr('');
    setFieldErrs({});
    setModalOpen(true);
  };

  const openEdit = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title || '',
      assignedTo: task.assignedTo?._id || task.assignedTo || '',
      deadline: task.deadline ? task.deadline.slice(0, 10) : '',
      priority: task.priority || 'medium',
      description: task.description || '',
    });
    setFormErr('');
    setFieldErrs({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.title.trim().length < 2) errs.title = 'Task title is required.';
    if (!form.assignedTo) errs.assignedTo = 'Select an assignee.';
    if (!form.deadline) errs.deadline = 'Deadline is required.';
    if (Object.keys(errs).length > 0) {
      setFieldErrs(errs);
      return;
    }

    setSaving(true);
    setFormErr('');
    setFieldErrs({});
    try {
      const payload = {
        title: form.title.trim(),
        assignedTo: form.assignedTo,
        deadline: form.deadline,
        priority: form.priority,
        description: form.description.trim(),
      };
      if (editingTask) {
        await taskService.update(editingTask._id, payload);
        showToast('Task updated.');
      } else {
        await taskService.create(payload);
        showToast('Task assigned.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFieldErrs(extractFieldErrors(err));
      setFormErr(extractErrorMessage(err, 'Could not save task.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (task, nextStatus) => {
    const nextProgress =
      nextStatus === 'completed' ? 100 : nextStatus === 'review' ? 80 : nextStatus === 'in_progress' ? 50 : 0;
    try {
      await taskService.update(task._id, { status: nextStatus, progress: nextProgress });
      showToast(`Task moved to ${nextStatus.replace('_', ' ')}.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update task status.'));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await taskService.remove(deleteTarget._id);
      showToast('Task deleted.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not delete task.'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'title',
      header: 'Task',
      render: (t) => (
        <div className="max-w-xs">
          <p className="truncate font-medium text-slate-900">{t.title}</p>
          {t.description && (
            <p className="truncate text-xs text-slate-500">{t.description}</p>
          )}
        </div>
      ),
    },
    {
      key: 'assignee',
      header: 'Assignee',
      render: (t) => (
        <div className="flex items-center gap-2">
          <Avatar name={t.assignedTo?.name || user?.name} size="sm" />
          <span className="text-sm text-slate-700">{t.assignedTo?.name || '—'}</span>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => (
        <Badge tone={priorityTone(t.priority)}>
          {t.priority.charAt(0).toUpperCase() + t.priority.slice(1)}
        </Badge>
      ),
    },
    {
      key: 'deadline',
      header: 'Due date',
      render: (t) => <span className="whitespace-nowrap text-slate-600">{formatDate(t.deadline)}</span>,
    },
    {
      key: 'progress',
      header: 'Progress',
      align: 'right',
      render: (t) => <span className="font-medium text-slate-700">{t.progress ?? 0}%</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <select
          aria-label={`Status for ${t.title}`}
          value={t.status}
          onChange={(e) => handleStatusChange(t, e.target.value)}
          className="min-h-[34px] rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="review">In review</option>
          <option value="completed">Completed</option>
        </select>
      ),
    },
    ...(canAssign
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (t) => (
              <ActionMenu
                label={`Actions for ${t.title}`}
                items={[
                  { label: 'Edit task', icon: Pencil, onClick: () => openEdit(t) },
                  {
                    label: 'Delete task',
                    icon: Trash2,
                    danger: true,
                    onClick: () => setDeleteTarget(t),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  const tabs = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'todo', label: 'To do', count: counts.todo },
    { id: 'in_progress', label: 'In progress', count: counts.in_progress },
    { id: 'review', label: 'In review', count: counts.review },
    { id: 'completed', label: 'Completed', count: counts.completed },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks"
        subtitle="Assign deliverables, track deadlines and monitor work progress."
        action={
          canAssign && (
            <Button icon={Plus} onClick={openCreate}>
              Assign task
            </Button>
          )
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      <Card padding="p-0">
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Total tasks</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : counts.all}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">In your workspace scope</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">To do</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : counts.todo}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Queued work</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Active / Review</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : counts.in_progress + counts.review}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Currently in motion</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Completed</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-700">
              {loading ? '—' : counts.completed}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Finished deliverables</p>
          </div>
        </div>
      </Card>

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatusTab(t.id)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                statusTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                  statusTab === t.id ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks"
              aria-label="Search tasks"
              className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      <Table
        columns={columns}
        data={filteredTasks}
        loading={loading}
        skeletonRows={4}
        emptyState={
          <EmptyState
            icon={CheckSquare}
            title="No tasks found"
            description="Assign a task or clear your current filters."
            actionLabel={canAssign ? 'Assign task' : undefined}
            onAction={canAssign ? openCreate : undefined}
          />
        }
        renderMobileRow={(t) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-slate-900">{t.title}</p>
                <p className="text-xs text-slate-500">
                  {t.assignedTo?.name || '—'} · Due {formatDate(t.deadline)}
                </p>
              </div>
              <Badge tone={statusTone(t.status)}>{t.status.replace('_', ' ')}</Badge>
            </div>
            <div className="flex items-center justify-between text-xs">
              <Badge tone={priorityTone(t.priority)}>{t.priority}</Badge>
              <span className="font-medium text-slate-700">{t.progress ?? 0}%</span>
            </div>
          </div>
        )}
      />

      {/* Create / Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit task' : 'Assign new task'}
        subtitle="Set deliverable details, assignee and deadline."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="task-form" loading={saving}>
              {saving ? 'Saving...' : editingTask ? 'Save changes' : 'Assign task'}
            </Button>
          </>
        }
      >
        <form id="task-form" onSubmit={handleSave} noValidate className="space-y-4">
          {formErr && <Alert>{formErr}</Alert>}

          <Input
            label="Task title"
            required
            value={form.title}
            error={fieldErrs.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Prepare monthly attendance reconciliation"
          />

          <Select
            label="Assign to"
            required
            value={form.assignedTo}
            error={fieldErrs.assignedTo}
            onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
          >
            <option value="">Select employee</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} ({emp.employeeCode})
              </option>
            ))}
          </Select>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Deadline"
              type="date"
              required
              value={form.deadline}
              error={fieldErrs.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />

            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="task-desc" className="block text-[13px] font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional instructions or deliverables"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete task"
        message={
          deleteTarget
            ? `Delete task "${deleteTarget.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
