import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getRoleHomePath, useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import Input from '../../components/Input';
import logoImg from '../../assets/worksphere-logo.jpg';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devResetToken, setDevResetToken] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!email.trim()) errs.email = 'Work email is required.';
    if (!password) errs.password = 'Password is required.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setError('');
    setFieldErrors({});
    setMessage('');
    setSubmitting(true);
    try {
      const signedInUser = await login(email, password);
      navigate(getRoleHomePath(signedInUser.role), { replace: true });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setFieldErrors({ email: 'Account email is required.' });
      return;
    }
    setError('');
    setFieldErrors({});
    setMessage('');
    setSubmitting(true);
    try {
      const res = await authService.forgotPassword(email);
      setMessage(res.message);
      if (res.resetToken) {
        setDevResetToken(res.resetToken);
        setResetToken(res.resetToken);
      }
      setMode('reset');
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(extractErrorMessage(err, 'Unable to generate reset token.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!resetToken.trim()) errs.token = 'Reset token is required.';
    if (newPassword.length < 8) errs.newPassword = 'Password must be at least 8 characters.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setError('');
    setFieldErrors({});
    setMessage('');
    setSubmitting(true);
    try {
      const res = await authService.resetPassword({ token: resetToken, newPassword });
      setMessage(res.message);
      setDevResetToken('');
      setPassword('');
      setMode('login');
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(extractErrorMessage(err, 'Could not reset password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-white md:grid-cols-2">
      {/* Left plain neutral product panel */}
      <div className="hidden flex-col justify-between border-r border-slate-200 bg-slate-50 p-10 md:flex lg:p-14">
        <div className="flex items-center gap-2.5">
          <img
            src={logoImg}
            alt="WorkSphere logo"
            className="h-8 w-8 rounded-md border border-slate-200 object-cover"
          />
          <span className="text-base font-semibold text-slate-900">WorkSphere</span>
        </div>

        <div className="max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            WorkSphere
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Employee records, attendance tracking, leave approvals and payroll operations in one place.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Role-based access for Admin, HR, Department Managers and Staff.
        </p>
      </div>

      {/* Right sign-in form */}
      <div className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 md:hidden">
            <img
              src={logoImg}
              alt="WorkSphere logo"
              className="h-7 w-7 rounded-md border border-slate-200 object-cover"
            />
            <span className="text-base font-semibold text-slate-900">WorkSphere</span>
          </div>

          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900">
              {mode === 'login'
                ? 'Sign in to your account'
                : mode === 'forgot'
                  ? 'Reset password'
                  : 'Set a new password'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === 'login'
                ? 'Enter your work email and password to continue.'
                : mode === 'forgot'
                  ? 'Enter your registered work email address.'
                  : 'Enter the reset token and choose a new password.'}
            </p>
          </div>

          <div className="space-y-4">
            <Alert type="error">{error}</Alert>
            <Alert type="success">
              {message}
              {devResetToken && (
                <span className="mt-1 block break-all font-mono text-xs text-emerald-900">
                  Reset token: {devResetToken}
                </span>
              )}
            </Alert>
          </div>

          {mode === 'login' && (
            <form onSubmit={handleLogin} noValidate className="mt-5 space-y-4">
              <Input
                label="Work email"
                type="email"
                required
                autoFocus
                value={email}
                error={fieldErrors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                }}
                placeholder="priya.sharma@company.in"
              />

              <Input
                label="Password"
                type="password"
                required
                value={password}
                error={fieldErrors.password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                }}
                placeholder="Enter your password"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setFieldErrors({});
                    setMessage('');
                    setMode('forgot');
                  }}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <Button type="submit" loading={submitting} className="w-full">
                {submitting ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} noValidate className="mt-5 space-y-4">
              <Input
                label="Account email"
                type="email"
                required
                value={email}
                error={fieldErrors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                }}
                placeholder="rahul.verma@company.in"
              />

              <Button type="submit" loading={submitting} className="w-full">
                {submitting ? 'Generating...' : 'Generate reset token'}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setFieldErrors({});
                  setError('');
                  setMode('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} noValidate className="mt-5 space-y-4">
              <Input
                label="Reset token"
                type="text"
                required
                value={resetToken}
                error={fieldErrors.token}
                onChange={(e) => {
                  setResetToken(e.target.value);
                  if (fieldErrors.token) setFieldErrors((p) => ({ ...p, token: '' }));
                }}
              />

              <Input
                label="New password"
                type="password"
                required
                minLength={8}
                helperText="Minimum 8 characters."
                value={newPassword}
                error={fieldErrors.newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: '' }));
                }}
              />

              <Button type="submit" loading={submitting} className="w-full">
                {submitting ? 'Updating...' : 'Update password'}
              </Button>

              <button
                type="button"
                onClick={() => {
                  setFieldErrors({});
                  setError('');
                  setMode('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
