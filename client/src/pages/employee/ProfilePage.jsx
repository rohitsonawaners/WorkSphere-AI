import { useEffect, useState } from 'react';
import { formatRoleLabel, useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { employeeService } from '../../services/employeeService';

export default function ProfilePage() {
  const { user, employee, refreshProfile } = useAuth();

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactErr, setContactErr] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    setPhone(employee?.phone || '');
    setAddress(employee?.address || '');
  }, [employee]);

  const handleSaveContact = async (e) => {
    e.preventDefault();
    if (!employee?._id) return;
    setSavingContact(true);
    setContactMsg('');
    setContactErr('');
    try {
      await employeeService.update(employee._id, { phone, address });
      await refreshProfile();
      setContactMsg('Contact details updated.');
    } catch (err) {
      setContactErr(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSavingContact(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPw(true);
    setPwMsg('');
    setPwErr('');
    try {
      const res = await authService.changePassword({ currentPassword, newPassword });
      setPwMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwErr(err.response?.data?.message || 'Password update failed');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Profile & Security</h1>
        <p className="text-sm text-slate-500">Account details, contact info, and password management</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Account & Employment Info</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Name</dt>
              <dd className="font-medium text-slate-900">{user?.name}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{user?.email}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Role</dt>
              <dd className="font-medium text-indigo-700">{formatRoleLabel(user?.role)}</dd>
            </div>
            {employee && (
              <>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Employee Code</dt>
                  <dd className="font-mono font-medium text-slate-900">{employee.employeeCode}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Department</dt>
                  <dd className="font-medium text-slate-900">{employee.departmentId?.name || '—'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Designation</dt>
                  <dd className="font-medium text-slate-900">{employee.designation}</dd>
                </div>
              </>
            )}
          </dl>

          {employee && (
            <form onSubmit={handleSaveContact} className="mt-6 space-y-3 border-t border-slate-200 pt-5">
              <h3 className="text-sm font-semibold text-slate-800">Update Contact Details</h3>
              {contactMsg && <div className="rounded bg-emerald-50 p-2 text-xs text-emerald-700">{contactMsg}</div>}
              {contactErr && <div className="rounded bg-rose-50 p-2 text-xs text-rose-700">{contactErr}</div>}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingContact}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingContact ? 'Saving...' : 'Save Contact'}
              </button>
            </form>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
          <p className="mt-1 text-xs text-slate-500">Keep your WorkSphere AI account secure.</p>
          {pwMsg && <div className="mt-3 rounded bg-emerald-50 p-2.5 text-xs text-emerald-700">{pwMsg}</div>}
          {pwErr && <div className="mt-3 rounded bg-rose-50 p-2.5 text-xs text-rose-700">{pwErr}</div>}
          <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPw ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
