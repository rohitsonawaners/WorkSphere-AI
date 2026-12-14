import { useEffect, useState } from 'react';
import { formatRoleLabel, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { employeeService } from '../../services/employeeService';
import { extractErrorMessage, extractFieldErrors, formatDate } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card, { CardHeader } from '../../components/Card';
import Input from '../../components/Input';
import PageHeader from '../../components/PageHeader';

export default function ProfilePage() {
  const { user, employee, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [contactErr, setContactErr] = useState('');
  const [contactFields, setContactFields] = useState({});
  const [savingContact, setSavingContact] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwFields, setPwFields] = useState({});
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    setPhone(employee?.phone || '');
    setAddress(employee?.address || '');
  }, [employee]);

  const handleSaveContact = async (e) => {
    e.preventDefault();
    if (!employee?._id) return;
    setSavingContact(true);
    setContactErr('');
    setContactFields({});
    try {
      await employeeService.update(employee._id, { phone, address });
      await refreshProfile();
      showToast('Contact details updated.');
    } catch (err) {
      setContactFields(extractFieldErrors(err));
      setContactErr(extractErrorMessage(err, 'Failed to update contact details.'));
    } finally {
      setSavingContact(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!currentPassword) errs.currentPassword = 'Current password is required.';
    if (newPassword.length < 8) errs.newPassword = 'New password must be at least 8 characters.';
    if (Object.keys(errs).length > 0) {
      setPwFields(errs);
      return;
    }

    setSavingPw(true);
    setPwErr('');
    setPwFields({});
    try {
      const res = await authService.changePassword({ currentPassword, newPassword });
      showToast(res.message || 'Password updated.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwFields(extractFieldErrors(err));
      setPwErr(extractErrorMessage(err, 'Password update failed.'));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & security"
        subtitle="Manage your personal contact information and account password."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card padding="p-0" className="lg:col-span-3">
          <CardHeader
            title="Account & employment details"
            action={
              <Badge tone={user?.isActive === false ? 'danger' : 'success'}>
                {user?.isActive === false ? 'Inactive' : 'Active'}
              </Badge>
            }
          />
          <div className="p-5">
            <div className="mb-5 flex items-center gap-3">
              <Avatar name={user?.name} size="lg" />
              <div>
                <p className="text-base font-semibold text-slate-900">{user?.name}</p>
                <p className="text-xs text-slate-500">
                  {formatRoleLabel(user?.role)} · {user?.email}
                </p>
              </div>
            </div>

            {employee ? (
              <dl className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Employee code</dt>
                  <dd className="font-mono text-xs font-medium text-slate-900">
                    {employee.employeeCode}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-900">
                    {employee.departmentId?.name || '—'}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Designation</dt>
                  <dd className="font-medium text-slate-900">{employee.designation}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-slate-500">Joined</dt>
                  <dd className="text-slate-700">{formatDate(employee.joiningDate)}</dd>
                </div>
              </dl>
            ) : (
              <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                This login account is not linked to an employee directory profile.
              </p>
            )}

            {employee && (
              <form
                onSubmit={handleSaveContact}
                noValidate
                className="mt-5 space-y-4 border-t border-slate-200 pt-5"
              >
                <h3 className="text-sm font-medium text-slate-900">Contact details</h3>
                {contactErr && <Alert>{contactErr}</Alert>}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Phone number"
                    value={phone}
                    error={contactFields.phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98201 45678"
                  />
                  <Input
                    label="Address"
                    value={address}
                    error={contactFields.address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Flat 402, Baner Road, Pune"
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" loading={savingContact}>
                    {savingContact ? 'Saving...' : 'Save contact'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Card>

        <Card padding="p-0" className="lg:col-span-2">
          <CardHeader title="Change password" subtitle="Use at least 8 characters." />
          <form onSubmit={handleChangePassword} noValidate className="space-y-4 p-5">
            {pwErr && <Alert>{pwErr}</Alert>}

            <Input
              label="Current password"
              type="password"
              required
              value={currentPassword}
              error={pwFields.currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (pwFields.currentPassword) setPwFields((p) => ({ ...p, currentPassword: '' }));
              }}
            />

            <Input
              label="New password"
              type="password"
              required
              minLength={8}
              helperText="Avoid reusing passwords from other services."
              value={newPassword}
              error={pwFields.newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (pwFields.newPassword) setPwFields((p) => ({ ...p, newPassword: '' }));
              }}
            />

            <Button type="submit" variant="secondary" loading={savingPw} className="w-full">
              {savingPw ? 'Updating...' : 'Update password'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
