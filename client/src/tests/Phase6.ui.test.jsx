import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import ProtectedRoute from '../routes/ProtectedRoute';
import LoginPage from '../pages/auth/LoginPage';
import AssistantPage from '../pages/ai/AssistantPage';
import AiChatDrawer from '../components/AiChatDrawer';
import { authService } from '../services/authService';
import { aiService } from '../services/aiService';

vi.mock('../services/authService', () => ({
  authService: {
    me: vi.fn(),
    login: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

vi.mock('../services/aiService', () => ({
  aiService: {
    getHistory: vi.fn(),
    chat: vi.fn(),
    clearHistory: vi.fn(),
    analyzeResume: vi.fn(),
    summarizeReport: vi.fn(),
    draftFeedback: vi.fn(),
  },
}));

function renderWithProviders(ui, initialEntries = ['/login']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('WorkSphere UI & Route Guard Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates login inputs and redirects to role dashboard on valid sign-in', async () => {
    authService.login.mockResolvedValue({
      token: 'jwt-token-hr',
      user: { _id: 'u1', name: 'Priya Sharma', email: 'hr@worksphere.ai', role: 'hr_manager' },
      employee: null,
    });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/hr" element={<div>HR Dashboard View</div>} />
      </Routes>,
      ['/login']
    );

    expect(screen.getByText('Welcome Back!')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText('Work email is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: 'hr@worksphere.ai' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'Demo@1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith({
        email: 'hr@worksphere.ai',
        password: 'Demo@1234',
      });
      expect(screen.getByText('HR Dashboard View')).toBeInTheDocument();
    });
  });

  it('blocks unauthorized role routes via ProtectedRoute', async () => {
    localStorage.setItem('token', 'valid-token');
    authService.me.mockResolvedValue({
      user: { _id: 'u2', name: 'Rahul Verma', role: 'employee' },
      employee: null,
    });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/employee" element={<div>Employee Home</div>} />
        <Route element={<ProtectedRoute roles={['super_admin']} />}>
          <Route path="/admin" element={<div>Admin Only</div>} />
        </Route>
      </Routes>,
      ['/admin']
    );

    await waitFor(() => {
      expect(screen.getByText('Employee Home')).toBeInTheDocument();
      expect(screen.queryByText('Admin Only')).not.toBeInTheDocument();
    });
  });

  it('renders AssistantPage prompt flow and hides overlapping AiChatDrawer on /assistant', async () => {
    localStorage.setItem('token', 'valid-token');
    authService.me.mockResolvedValue({
      user: { _id: 'u3', name: 'Ananya Nair', role: 'employee' },
      employee: null,
    });
    aiService.getHistory.mockResolvedValue({ messages: [] });
    aiService.chat.mockResolvedValue({
      reply: 'You have 12 casual leaves remaining for 2026.',
      sources: ['Leave balances'],
      mode: 'grounded_assistant',
    });

    renderWithProviders(
      <>
        <AiChatDrawer />
        <Routes>
          <Route path="/assistant" element={<AssistantPage />} />
        </Routes>
      </>,
      ['/assistant']
    );

    await waitFor(() => {
      expect(screen.getByText('Ask a question to get started')).toBeInTheDocument();
    });

    expect(screen.queryByLabelText('Open AI HR Assistant')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'What is my leave balance?' }));

    await waitFor(() => {
      expect(aiService.chat).toHaveBeenCalledWith('What is my leave balance?');
      expect(
        screen.getByText('You have 12 casual leaves remaining for 2026.')
      ).toBeInTheDocument();
      expect(screen.getByText('Leave balances')).toBeInTheDocument();
    });
  });
});
