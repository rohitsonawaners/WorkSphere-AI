import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function getRoleHomePath(role) {
  switch (role) {
    case 'super_admin':
      return '/admin';
    case 'hr_manager':
      return '/hr';
    case 'dept_manager':
      return '/manager';
    case 'employee':
    default:
      return '/employee';
  }
}

export function formatRoleLabel(role) {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'hr_manager':
      return 'HR Manager';
    case 'dept_manager':
      return 'Department Manager';
    case 'employee':
      return 'Employee';
    default:
      return role || 'User';
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      setEmployee(null);
      setLoading(false);
      return;
    }

    try {
      const data = await authService.me();
      setUser(data.user);
      setEmployee(data.employee || null);
    } catch {
      localStorage.removeItem('token');
      setUser(null);
      setEmployee(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email, password) => {
    const data = await authService.login({ email, password });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    try {
      const meData = await authService.me();
      setUser(meData.user);
      setEmployee(meData.employee || null);
      return meData.user;
    } catch {
      return data.user;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore network error on sign out
    }
    localStorage.removeItem('token');
    setUser(null);
    setEmployee(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, employee, loading, login, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
