import { useCallback, useEffect, useState } from 'react';
import { Building2, Pencil, Plus, PowerOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { departmentService } from '../../services/departmentService';
import { employeeService } from '../../services/employeeService';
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

export default function DepartmentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = ['super_admin', 'hr_manager'].includes(user?.role);

  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [managerId, setManagerId] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const deptRes = await departmentService.list();
      setDepartments(deptRes.departments || []);

      if (canManage) {
        const empRes = await employeeService.list({ limit: 100 });
        setEmployees(empRes.employees || []);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load departments.'));
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setManagerId('');
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (dept) => {
    setEditingId(dept._id);
    setName(dept.name);
    setDescription(dept.description || '');
    setManagerId(dept.managerId?._id || '');
    setFormError('');
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setFieldErrors({ name: 'Department name is required.' });
      return;
    }
    setSaving(true);
    setFormError('');
    setFieldErrors({});
    try {
      const payload = {
        name,
        description,
        managerId: managerId || null,
      };
      if (editingId) {
        await departmentService.update(editingId, payload);
        showToast('Department updated.');
      } else {
        await departmentService.create(payload);
        showToast('Department created.');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setFormError(extractErrorMessage(err, 'Failed to save department.'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await departmentService.remove(deactivateTarget._id);
      showToast(`${deactivateTarget.name} deactivated.`);
      setDeactivateTarget(null);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Cannot deactivate department.'));
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Department',
      render: (dept) => (
        <div>
          <p className="font-medium text-slate-900">{dept.name}</p>
          <p className="text-xs text-slate-500">{dept.description || 'No description added'}</p>
        </div>
      ),
    },
    {
      key: 'manager',
      header: 'Department lead',
      render: (dept) =>
        dept.managerId ? (
          <div className="flex items-center gap-2">
            <Avatar name={dept.managerId.name} size="sm" />
            <div>
              <p className="text-sm text-slate-800">{dept.managerId.name}</p>
              <p className="text-xs text-slate-500">{dept.managerId.employeeCode}</p>
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (dept) => (
        <Badge tone={dept.isActive !== false ? 'success' : 'neutral'}>
          {dept.isActive !== false ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'employeeCount',
      header: 'Headcount',
      align: 'right',
      render: (dept) => <span className="font-medium text-slate-700">{dept.employeeCount || 0}</span>,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (dept) => (
              <ActionMenu
                label={`Actions for ${dept.name}`}
                items={[
                  { label: 'Edit department', icon: Pencil, onClick: () => openEdit(dept) },
                  {
                    label: 'Deactivate',
                    icon: PowerOff,
                    danger: true,
                    onClick: () => setDeactivateTarget(dept),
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
        title="Departments"
        subtitle="Organizational teams, reporting managers and staff headcount."
        action={
          canManage && (
            <Button icon={Plus} onClick={openCreate}>
              New department
            </Button>
          )
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      <Table
        columns={columns}
        data={departments}
        loading={loading}
        skeletonRows={4}
        emptyState={
          <EmptyState
            icon={Building2}
            title="No departments yet"
            description="Create teams such as Engineering, Accounts or Sales to organize staff."
            actionLabel={canManage ? 'New department' : undefined}
            onAction={canManage ? openCreate : undefined}
          />
        }
        renderMobileRow={(dept) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium text-slate-900">{dept.name}</p>
                <p className="text-xs text-slate-500">{dept.description || 'No description'}</p>
              </div>
              {canManage && (
                <ActionMenu
                  label={`Actions for ${dept.name}`}
                  items={[
                    { label: 'Edit department', icon: Pencil, onClick: () => openEdit(dept) },
                    {
                      label: 'Deactivate',
                      icon: PowerOff,
                      danger: true,
                      onClick: () => setDeactivateTarget(dept),
                    },
                  ]}
                />
              )}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Lead: {dept.managerId ? dept.managerId.name : 'Unassigned'}</span>
              <span className="font-medium text-slate-700">{dept.employeeCount || 0} staff</span>
            </div>
          </div>
        )}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit department' : 'Create department'}
        subtitle="Set department details and assign a reporting manager."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="department-form" loading={saving}>
              {saving ? 'Saving...' : 'Save department'}
            </Button>
          </>
        }
      >
        <form id="department-form" onSubmit={handleSave} noValidate className="space-y-4">
          {formError && <Alert>{formError}</Alert>}

          <Input
            label="Department name"
            required
            value={name}
            error={fieldErrors.name}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) setFieldErrors({});
            }}
            placeholder="Accounts"
          />

          <div className="space-y-1.5">
            <label htmlFor="dept-description" className="block text-[13px] font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="dept-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Payroll, invoicing and vendor compliance"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <Select
            label="Department manager"
            value={managerId}
            onChange={(e) => setManagerId(e.target.value)}
            helperText="Optional. You can assign a manager later."
          >
            <option value="">Unassigned</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} ({emp.employeeCode})
              </option>
            ))}
          </Select>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={confirmDeactivate}
        loading={deactivating}
        title="Deactivate department"
        message={
          deactivateTarget
            ? `Deactivate "${deactivateTarget.name}"? Active employees must be reassigned before deactivating.`
            : ''
        }
        confirmLabel="Deactivate"
      />
    </div>
  );
}
