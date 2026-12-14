import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Power, PowerOff, Search, Shield } from 'lucide-react';
import { formatRoleLabel } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { userService } from '../../services/userService';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';
import ActionMenu from '../../components/ActionMenu';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import Select from '../../components/Select';
import Table from '../../components/Table';

export default function UsersPage() {
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [statusTab, setStatusTab] = useState('all'); // 'all' | 'active' | 'inactive'
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('employee');
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.list({
        ...(search ? { search } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      });
      setUsers(res.users || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load user accounts.'));
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const counts = useMemo(() => {
    const active = users.filter((u) => u.isActive).length;
    const inactive = users.filter((u) => !u.isActive).length;
    return { all: users.length, active, inactive };
  }, [users]);

  const filteredUsers = useMemo(() => {
    if (statusTab === 'active') return users.filter((u) => u.isActive);
    if (statusTab === 'inactive') return users.filter((u) => !u.isActive);
    return users;
  }, [users, statusTab]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!name.trim()) errs.name = 'Full name is required.';
    if (!email.trim()) errs.email = 'Work email is required.';
    if (password.length < 8) errs.password = 'Password must be at least 8 characters.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    setFormError('');
    setFieldErrors({});
    try {
      await userService.create({ name, email, password, role });
      setModalOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      setRole('employee');
      showToast('User account created.');
      await loadUsers();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, 'Could not create user account.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (u, nextRole) => {
    try {
      await userService.update(u._id, { role: nextRole });
      showToast(`Role updated for ${u.name}.`);
      await loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update role.'));
    }
  };

  const confirmToggleStatus = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      if (toggleTarget.isActive) {
        await userService.deactivate(toggleTarget._id);
        showToast(`${toggleTarget.name} deactivated.`);
      } else {
        await userService.update(toggleTarget._id, { isActive: true });
        showToast(`${toggleTarget.name} activated.`);
      }
      setToggleTarget(null);
      await loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Status update failed.'));
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  };

  const columns = [
    {
      key: 'user',
      header: 'User',
      render: (u) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={u.name} size="sm" />
          <div>
            <p className="font-medium text-slate-900">{u.name}</p>
            <p className="text-xs text-slate-500">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => (
        <select
          aria-label={`Role for ${u.name}`}
          value={u.role}
          onChange={(e) => handleRoleChange(u, e.target.value)}
          className="min-h-[34px] rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        >
          <option value="super_admin">Super Admin</option>
          <option value="hr_manager">HR Manager</option>
          <option value="dept_manager">Department Manager</option>
          <option value="employee">Employee</option>
        </select>
      ),
    },
    {
      key: 'employee',
      header: 'Linked profile',
      render: (u) => (
        <span className="text-xs text-slate-600">
          {u.employeeId ? `${u.employeeId.employeeCode} · ${u.employeeId.name}` : formatRoleLabel(u.role)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <Badge tone={u.isActive ? 'success' : 'danger'}>
          {u.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (u) => (
        <ActionMenu
          label={`Actions for ${u.name}`}
          items={[
            {
              label: u.isActive ? 'Deactivate user' : 'Activate user',
              icon: u.isActive ? PowerOff : Power,
              danger: u.isActive,
              onClick: () => setToggleTarget(u),
            },
          ]}
        />
      ),
    },
  ];

  const tabs = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'active', label: 'Active', count: counts.active },
    { id: 'inactive', label: 'Inactive', count: counts.inactive },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users & roles"
        subtitle="Manage login accounts and role-based access permissions."
        action={
          <Button
            icon={Plus}
            onClick={() => {
              setFormError('');
              setModalOpen(true);
            }}
          >
            Create user
          </Button>
        }
      />

      {error && <Alert onRetry={loadUsers}>{error}</Alert>}

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1">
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

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email"
              aria-label="Search users"
              className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="">All roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="hr_manager">HR Manager</option>
            <option value="dept_manager">Department Manager</option>
            <option value="employee">Employee</option>
          </select>
        </div>
      </div>

      <Table
        columns={columns}
        data={filteredUsers}
        loading={loading}
        skeletonRows={4}
        emptyState={
          <EmptyState
            icon={Shield}
            title="No users found"
            description="Create a user account or clear your current filters."
            actionLabel="Create user"
            onAction={() => setModalOpen(true)}
          />
        }
        renderMobileRow={(u) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Avatar name={u.name} size="sm" />
                <div>
                  <p className="font-medium text-slate-900">{u.name}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </div>
              </div>
              <ActionMenu
                label={`Actions for ${u.name}`}
                items={[
                  {
                    label: u.isActive ? 'Deactivate user' : 'Activate user',
                    icon: u.isActive ? PowerOff : Power,
                    danger: u.isActive,
                    onClick: () => setToggleTarget(u),
                  },
                ]}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                aria-label={`Role for ${u.name}`}
                value={u.role}
                onChange={(e) => handleRoleChange(u, e.target.value)}
                className="min-h-[36px] rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700"
              >
                <option value="super_admin">Super Admin</option>
                <option value="hr_manager">HR Manager</option>
                <option value="dept_manager">Department Manager</option>
                <option value="employee">Employee</option>
              </select>
              <Badge tone={u.isActive ? 'success' : 'danger'}>
                {u.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          </div>
        )}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create user account"
        subtitle="Issue login access and assign an initial role."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="create-user-form" loading={saving}>
              {saving ? 'Creating...' : 'Create user'}
            </Button>
          </>
        }
      >
        <form id="create-user-form" onSubmit={handleCreate} noValidate className="space-y-4">
          {formError && <Alert>{formError}</Alert>}
          <Input
            label="Full name"
            required
            value={name}
            error={fieldErrors.name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Rahul Verma"
          />
          <Input
            label="Work email"
            type="email"
            required
            value={email}
            error={fieldErrors.email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="rahul.verma@company.in"
          />
          <Input
            label="Password"
            type="password"
            required
            minLength={8}
            helperText="Minimum 8 characters."
            value={password}
            error={fieldErrors.password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Select label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="employee">Employee</option>
            <option value="dept_manager">Department Manager</option>
            <option value="hr_manager">HR Manager</option>
            <option value="super_admin">Super Admin</option>
          </Select>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={confirmToggleStatus}
        loading={toggling}
        destructive={Boolean(toggleTarget?.isActive)}
        title={toggleTarget?.isActive ? 'Deactivate user account' : 'Activate user account'}
        message={
          toggleTarget
            ? toggleTarget.isActive
              ? `Deactivate ${toggleTarget.name} (${toggleTarget.email})? They will no longer be able to sign in.`
              : `Re-activate ${toggleTarget.name} (${toggleTarget.email}) so they can sign in again?`
            : ''
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
