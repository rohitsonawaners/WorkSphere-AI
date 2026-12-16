import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  Clock,
  FileBarChart2,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { formatRoleLabel, getRoleHomePath, useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import NotificationBell from '../components/NotificationBell';
import logoImg from '../assets/worksphere-logo.jpg';

function getBreadcrumbs(pathname) {
  const map = {
    '/admin': ['Overview', 'Admin Dashboard'],
    '/hr': ['Overview', 'HR Dashboard'],
    '/manager': ['Overview', 'Team Dashboard'],
    '/employee': ['Overview', 'My Workspace'],
    '/attendance': ['Operations', 'Attendance'],
    '/leaves': ['Operations', 'Leave'],
    '/payroll': ['Operations', 'Payroll'],
    '/employees': ['People', 'Employees'],
    '/departments': ['People', 'Departments'],
    '/recruitment': ['People', 'Recruitment'],
    '/users': ['Settings', 'Users & Roles'],
    '/profile': ['Settings', 'Profile'],
  };
  return map[pathname] || ['Overview'];
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const homePath = getRoleHomePath(user?.role);
  const isAdmin = user?.role === 'super_admin';
  const canManagePeople = ['super_admin', 'hr_manager', 'dept_manager'].includes(user?.role);

  const breadcrumbs = getBreadcrumbs(location.pathname);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setUserMenuOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const navGroups = [
    {
      heading: 'Overview',
      items: [{ to: homePath, label: 'Dashboard', icon: LayoutDashboard, end: true, show: true }],
    },
    {
      heading: 'Operations',
      items: [
        { to: '/attendance', label: 'Attendance', icon: Clock, show: true },
        { to: '/leaves', label: 'Leave', icon: CalendarCheck, show: true },
        { to: '/payroll', label: 'Payroll', icon: IndianRupee, show: true },
      ],
    },
    {
      heading: 'People',
      items: [
        { to: '/employees', label: 'Employees', icon: Users, show: canManagePeople },
        { to: '/departments', label: 'Departments', icon: Building2, show: true },
        { to: '/recruitment', label: 'Recruitment', icon: Briefcase, show: canManagePeople },
      ],
    },
    {
      heading: 'Settings',
      items: [
        { to: '/users', label: 'Users & Roles', icon: Shield, show: isAdmin },
        { to: '/profile', label: 'Profile', icon: UserCog, show: true },
      ],
    },
  ];

  const upcomingItems = [
    { label: 'Reports', icon: FileBarChart2 },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
        <Link to={homePath} className="flex items-center gap-2.5">
          <img
            src={logoImg}
            alt="WorkSphere logo"
            className="h-7 w-7 rounded-md border border-slate-200 object-cover"
          />
          <span className="text-[15px] font-semibold tracking-tight text-slate-900">
            WorkSphere
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((i) => i.show);
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.heading}>
              <p className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-400">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex min-h-[40px] items-center gap-2.5 rounded-md border-l-2 px-2.5 py-2 text-sm ${
                          isActive
                            ? 'border-blue-600 bg-blue-50/70 font-medium text-blue-700'
                            : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div>
          <p className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-400">
            Upcoming modules
          </p>
          <div className="space-y-0.5">
            {upcomingItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex min-h-[36px] items-center justify-between rounded-md px-3 py-1.5 text-[13px] text-slate-400"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                    Soon
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <Avatar name={user?.name} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
            <p className="truncate text-xs text-slate-500">{formatRoleLabel(user?.role)}</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-in drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 border-r border-slate-200 bg-white shadow-sm">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
              <span className="hidden text-slate-400 sm:inline">WorkSphere</span>
              {breadcrumbs.map((crumb, idx) => (
                <span key={crumb} className="flex items-center gap-1.5">
                  {(idx > 0 || breadcrumbs.length > 0) && (
                    <ChevronRight className="hidden h-3.5 w-3.5 text-slate-300 sm:inline" />
                  )}
                  <span
                    className={
                      idx === breadcrumbs.length - 1
                        ? 'font-medium text-slate-900'
                        : 'text-slate-500'
                    }
                  >
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell />

            <div ref={userMenuRef} className="relative">
              <button
                type="button"
                aria-label="Open user menu"
                aria-expanded={userMenuOpen}
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex min-h-[40px] items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
              >
                <Avatar name={user?.name} size="sm" />
                <span className="hidden text-sm font-medium text-slate-700 sm:inline">
                  {user?.name}
                </span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-30 mt-1.5 w-52 rounded-md border border-slate-200 bg-white py-1 shadow-sm"
                >
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                  <Link
                    to="/profile"
                    role="menuitem"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex min-h-[38px] items-center gap-2 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <UserCog className="h-4 w-4 text-slate-400" />
                    Profile
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex min-h-[38px] w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
