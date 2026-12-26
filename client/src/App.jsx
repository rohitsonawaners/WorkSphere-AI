import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, getRoleHomePath, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import LoginPage from './pages/auth/LoginPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import UsersPage from './pages/admin/UsersPage';
import HrDashboard from './pages/hr/HrDashboard';
import ManagerDashboard from './pages/manager/ManagerDashboard';
import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import ProfilePage from './pages/employee/ProfilePage';
import EmployeesPage from './pages/employees/EmployeesPage';
import DepartmentsPage from './pages/departments/DepartmentsPage';
import AttendancePage from './pages/attendance/AttendancePage';
import LeavesPage from './pages/leaves/LeavesPage';
import PayrollPage from './pages/payroll/PayrollPage';
import RecruitmentPage from './pages/recruitment/RecruitmentPage';
import PerformancePage from './pages/performance/PerformancePage';
import TasksPage from './pages/tasks/TasksPage';
import ReportsPage from './pages/reports/ReportsPage';
import AssistantPage from './pages/ai/AssistantPage';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }
  return <Navigate to={user ? getRoleHomePath(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route element={<ProtectedRoute roles={['super_admin']} />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/users" element={<UsersPage />} />
              </Route>

              <Route element={<ProtectedRoute roles={['hr_manager']} />}>
                <Route path="/hr" element={<HrDashboard />} />
              </Route>

              <Route element={<ProtectedRoute roles={['dept_manager']} />}>
                <Route path="/manager" element={<ManagerDashboard />} />
              </Route>

              <Route element={<ProtectedRoute roles={['employee']} />}>
                <Route path="/employee" element={<EmployeeDashboard />} />
              </Route>

              <Route element={<ProtectedRoute roles={['super_admin', 'hr_manager', 'dept_manager']} />}>
                <Route path="/employees" element={<EmployeesPage />} />
                <Route path="/recruitment" element={<RecruitmentPage />} />
                <Route path="/reports" element={<ReportsPage />} />
              </Route>

              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/leaves" element={<LeavesPage />} />
              <Route path="/payroll" element={<PayrollPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/performance" element={<PerformancePage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/departments" element={<DepartmentsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
