import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  KeyRound,
  Lock,
  Mail,
} from 'lucide-react';
import { getRoleHomePath, useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { extractErrorMessage, extractFieldErrors } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import Input from '../../components/Input';
import logoImg from '../../assets/worksphere-logo.jpg';

const SAVED_EMAIL_KEY = 'worksphere_saved_email';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState(() => localStorage.getItem(SAVED_EMAIL_KEY) || '');
  const [rememberEmail, setRememberEmail] = useState(() =>
    Boolean(localStorage.getItem(SAVED_EMAIL_KEY))
  );
  const [password, setPassword] = useState('');
  const [capsLockOn, setCapsLockOn] = useState(false);

  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devResetToken, setDevResetToken] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setCapsLockOn(false);
  }, [mode]);

  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const switchMode = (nextMode) => {
    setError('');
    setFieldErrors({});
    setMessage('');
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
    if (nextMode !== 'reset') {
      setResetToken('');
      setDevResetToken('');
    }
    setMode(nextMode);
  };

  const handleCapsLock = (e) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const validateEmail = (value) => {
    const trimmed = value.trim();
    if (!trimmed) return 'Work email is required.';
    if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid work email address.';
    return '';
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const errs = {};
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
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
      const cleanEmail = email.trim();
      const signedInUser = await login(cleanEmail, password);
      if (rememberEmail) {
        localStorage.setItem(SAVED_EMAIL_KEY, cleanEmail);
      } else {
        localStorage.removeItem(SAVED_EMAIL_KEY);
      }
      navigate(getRoleHomePath(signedInUser.role), { replace: true });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      if (err.response?.status === 429) {
        setError('Too many failed sign-in attempts. Wait 15 minutes and try again.');
      } else {
        setError(extractErrorMessage(err, 'Invalid email or password.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      return;
    }

    setError('');
    setFieldErrors({});
    setMessage('');
    setSubmitting(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setMessage(res.message);
      if (res.resetToken) {
        setDevResetToken(res.resetToken);
        setResetToken(res.resetToken);
      }
      setNewPassword('');
      setConfirmPassword('');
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
    if (newPassword !== confirmPassword) errs.confirmPassword = 'Passwords do not match.';
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setError('');
    setFieldErrors({});
    setMessage('');
    setSubmitting(true);
    try {
      const res = await authService.resetPassword({
        token: resetToken.trim(),
        newPassword,
      });
      switchMode('login');
      setMessage(res.message);
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(extractErrorMessage(err, 'Could not reset password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const passwordRules = [
    { label: 'At least 8 characters', met: newPassword.length >= 8 },
    {
      label: 'Uppercase and lowercase letters',
      met: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword),
    },
    { label: 'At least one number or symbol', met: /[\d\W]/.test(newPassword) },
  ];

  const leftFeatures = [
    'Employee management',
    'Attendance tracking',
    'Leave and payroll',
  ];

  return (
    <div className="grid min-h-screen overflow-x-hidden bg-white lg:grid-cols-12">
      {/* Left enterprise branding column */}
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-gradient-to-b from-[#0B1530] to-[#1E3A8A] px-12 py-10 text-white lg:col-span-6 lg:flex xl:px-16 xl:py-12">
        {/* Subtle low-opacity abstract circles and waves on the right side */}
        <svg
          viewBox="0 0 600 900"
          preserveAspectRatio="xMaxYMid slice"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 h-full w-full select-none"
        >
          <circle cx="540" cy="180" r="240" fill="#60A5FA" fillOpacity="0.06" />
          <circle cx="560" cy="180" r="320" stroke="#93C5FD" strokeOpacity="0.1" strokeWidth="1.5" />
          <circle cx="520" cy="680" r="260" fill="#38BDF8" fillOpacity="0.05" />
          <circle cx="520" cy="680" r="350" stroke="#BFDBFE" strokeOpacity="0.09" strokeWidth="1.5" />
          <path
            d="M260 900C340 720 460 660 600 540V900H260Z"
            fill="#93C5FD"
            fillOpacity="0.05"
          />
          <path
            d="M320 0C390 190 500 280 600 410"
            stroke="#93C5FD"
            strokeOpacity="0.12"
            strokeWidth="1.5"
          />
        </svg>

        {/* Top-left brand mark */}
        <div className="relative z-10 flex items-center gap-3">
          <img
            src={logoImg}
            alt="WorkSphere AI logo"
            className="h-9 w-9 rounded-md border border-white/20 bg-white object-cover shadow-sm"
          />
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">WorkSphere AI</p>
            <p className="text-xs font-medium text-blue-100/90">Enterprise HRMS Platform</p>
          </div>
        </div>

        {/* Vertically centered headline and feature checklist */}
        <div className="relative z-10 my-auto max-w-xl py-10">
          <h1 className="text-3xl font-semibold leading-[1.2] tracking-tight text-white xl:text-4xl">
            Manage your workforce.
            <br />
            Empower your business.
          </h1>

          <ul className="mt-8 space-y-3.5">
            {leftFeatures.map((feature) => (
              <li key={feature} className="flex items-center gap-3 text-sm font-medium text-blue-50/95">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10">
                  <Check className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                </span>
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer */}
        <p className="relative z-10 border-t border-white/15 pt-4 text-xs text-blue-100/85">
          &copy; 2026 WorkSphere AI. All rights reserved.
        </p>
      </section>

      {/* Right authentication column */}
      <section className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10 lg:col-span-6 lg:px-14">
        <div className="mx-auto w-full max-w-sm">
          {/* Logo shown above form below 1024px */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img
              src={logoImg}
              alt="WorkSphere AI logo"
              className="h-9 w-9 rounded-md border border-slate-200 bg-white object-cover shadow-sm"
            />
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900">WorkSphere AI</p>
              <p className="text-xs text-slate-500">Enterprise HRMS Platform</p>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              {mode === 'login'
                ? 'Welcome Back!'
                : mode === 'forgot'
                  ? 'Reset password'
                  : 'Set a new password'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'login'
                ? 'Sign in to manage your workspace.'
                : mode === 'forgot'
                  ? 'Enter your registered work email to generate a reset token.'
                  : 'Enter your reset token and choose a new password.'}
            </p>
          </div>

          {(error || message) && (
            <div className="mb-5 space-y-3">
              {error && <Alert type="error">{error}</Alert>}
              {message && (
                <Alert type="success">
                  <span>{message}</span>
                  {devResetToken && (
                    <span className="mt-1 block break-all font-mono text-xs text-emerald-900">
                      Reset token: {devResetToken}
                    </span>
                  )}
                </Alert>
              )}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <Input
                label="Work Email"
                type="email"
                name="email"
                leftIcon={Mail}
                autoComplete="email"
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
                name="password"
                leftIcon={Lock}
                autoComplete="current-password"
                required
                value={password}
                error={fieldErrors.password}
                warningText={capsLockOn ? 'Caps Lock is on.' : ''}
                onKeyDown={handleCapsLock}
                onKeyUp={handleCapsLock}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                }}
                placeholder="Enter your password"
              />

              <div className="flex items-center justify-between pt-0.5">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 select-none">
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(e) => setRememberEmail(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 transition-colors duration-150 focus:ring-blue-600"
                  />
                  Remember Email
                </label>

                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-blue-600 transition-colors duration-150 hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
                >
                  Forgot Password?
                </button>
              </div>

              <Button
                type="submit"
                loading={submitting}
                className="w-full min-h-[42px] transition-colors duration-150 active:bg-blue-800"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} noValidate className="space-y-4">
              <Input
                label="Work Email"
                type="email"
                name="email"
                leftIcon={Mail}
                autoComplete="email"
                required
                value={email}
                error={fieldErrors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                }}
                placeholder="rahul.verma@company.in"
              />

              <Button type="submit" loading={submitting} className="w-full min-h-[42px]">
                {submitting ? 'Generating...' : 'Generate Reset Token'}
              </Button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} noValidate className="space-y-4">
              <Input
                label="Reset Token"
                type="text"
                name="token"
                leftIcon={KeyRound}
                autoComplete="one-time-code"
                required
                value={resetToken}
                error={fieldErrors.token}
                onChange={(e) => {
                  setResetToken(e.target.value);
                  if (fieldErrors.token) setFieldErrors((p) => ({ ...p, token: '' }));
                }}
              />

              <Input
                label="New Password"
                type="password"
                name="newPassword"
                leftIcon={Lock}
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                error={fieldErrors.newPassword}
                warningText={capsLockOn ? 'Caps Lock is on.' : ''}
                onKeyDown={handleCapsLock}
                onKeyUp={handleCapsLock}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) setFieldErrors((p) => ({ ...p, newPassword: '' }));
                }}
              />

              <ul className="space-y-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
                {passwordRules.map((rule) => (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-2 text-xs ${
                      rule.met ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 ${
                        rule.met ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>

              <Input
                label="Confirm New Password"
                type="password"
                name="confirmPassword"
                leftIcon={Lock}
                autoComplete="new-password"
                required
                value={confirmPassword}
                error={fieldErrors.confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                  }
                }}
              />

              <Button type="submit" loading={submitting} className="w-full min-h-[42px]">
                {submitting ? 'Updating...' : 'Update Password'}
              </Button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </button>
            </form>
          )}

          <p className="mt-8 border-t border-slate-100 pt-4 text-center text-xs text-slate-400 lg:hidden">
            &copy; 2026 WorkSphere AI. All rights reserved.
          </p>
        </div>
      </section>
    </div>
  );
}
