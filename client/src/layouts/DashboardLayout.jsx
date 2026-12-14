import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { formatRoleLabel, getRoleHomePath, useAuth } from '../context/AuthContext';
import {
  BuildingIcon,
  DashboardIcon,
  LogoutIcon,
  ShieldIcon,
  UserIcon,
  UsersIcon,
} from '../components/Icons';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const homePath = getRoleHomePath(user?.role);
  const isAdmin = user?.role === 'super_admin';
  const canManagePeople = ['super_admin', 'hr_manager', 'dept_manager'].includes(user?.role);

  const navItems = [
    { to: homePath, label: 'Dashboard', icon: DashboardIcon, show: true },
    { to: '/employees', label: 'Employees', icon: UsersIcon, show: canManagePeople },
    { to: '/departments', label: 'Departments', icon: BuildingIcon, show: true },
    { to: '/users', label: 'Users & Roles', icon: ShieldIcon, show: isAdmin },
    { to: '/profile', label: 'My Profile', icon: UserIcon, show: true },
  ].filter((item) => item.show);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 md:flex">
        <div className="border-b border-slate-800 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
              WS
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">WorkSphere AI</h1>
              <p className="text-xs text-slate-400">Smart HRMS</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === homePath}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 rounded-lg bg-slate-800/70 px-3 py-2.5">
            <p className="truncate text-sm font-medium text-white">{user?.name}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
            <span className="mt-1.5 inline-block rounded bg-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
              {formatRoleLabel(user?.role)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            <LogoutIcon className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {formatRoleLabel(user?.role)} Workspace
            </p>
            <h2 className="text-lg font-semibold text-slate-900">Welcome, {user?.name}</h2>
          </div>

          <div className="flex items-center gap-3 md:hidden">
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign Out
            </button>
          </div>
        </header>

        <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 md:hidden">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === homePath}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                  isActive ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
