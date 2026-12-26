import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Copy, Download, FileBarChart2, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { aiService } from '../../services/aiService';
import { reportService } from '../../services/reportService';
import { extractErrorMessage } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import Card, { CardHeader } from '../../components/Card';
import PageHeader from '../../components/PageHeader';

export default function ReportsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isHrOrAdmin = ['super_admin', 'hr_manager'].includes(user?.role);

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');

  const [aiDraft, setAiDraft] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [draftingAi, setDraftingAi] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await reportService.getAnalytics();
      setAnalytics(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load analytics reports.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExport = async (type) => {
    setExporting(type);
    try {
      await reportService.exportCsv(type);
      showToast(`Exported ${type} CSV.`);
    } catch (err) {
      setError(extractErrorMessage(err, `Failed to export ${type} report.`));
    } finally {
      setExporting('');
    }
  };

  const handleGenerateAiSummary = async () => {
    setDraftingAi(true);
    try {
      const res = await aiService.summarizeReport({ focus: 'overview' });
      setAiDraft(res);
      const bulletText = (res.highlights || []).map((h) => `- ${h}`).join('\n');
      setDraftText(`${res.title}\n\n${res.summary}\n\nHighlights:\n${bulletText}`);
      showToast('AI draft summary ready for review.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not generate AI report summary.'));
    } finally {
      setDraftingAi(false);
    }
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(draftText);
      showToast('Summary copied to clipboard.');
    } catch {
      showToast('Select and copy the text manually.', 'error');
    }
  };

  const {
    attendanceSummary = [],
    leaveByType = [],
    payrollTrend = [],
    taskSummary = {},
    performanceSummary = {},
    recruitmentFunnel = [],
  } = analytics || {};

  const exportButtons = [
    { type: 'employees', label: 'Employees CSV', show: true },
    { type: 'attendance', label: 'Attendance CSV', show: true },
    { type: 'leaves', label: 'Leaves CSV', show: true },
    { type: 'payroll', label: 'Payroll CSV', show: isHrOrAdmin },
  ].filter((b) => b.show);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & analytics"
        subtitle="Cross-module workforce insights and CSV data exports."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              icon={Sparkles}
              loading={draftingAi}
              onClick={handleGenerateAiSummary}
            >
              {draftingAi ? 'Drafting...' : 'Draft AI summary'}
            </Button>
            {exportButtons.map((btn) => (
              <Button
                key={btn.type}
                variant="secondary"
                size="sm"
                icon={Download}
                loading={exporting === btn.type}
                onClick={() => handleExport(btn.type)}
              >
                {btn.label}
              </Button>
            ))}
          </div>
        }
      />

      {error && <Alert onRetry={loadAnalytics}>{error}</Alert>}

      {aiDraft && (
        <Card padding="p-0">
          <CardHeader
            title="AI Report Summary Draft"
            subtitle={aiDraft.disclaimer}
            action={
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" icon={Copy} onClick={handleCopySummary}>
                  Copy text
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setAiDraft(null)}>
                  Dismiss
                </Button>
              </div>
            }
          />
          <div className="p-5">
            <textarea
              rows={7}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              aria-label="Editable AI report summary draft"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </Card>
      )}

      {/* Summary metrics */}
      <Card padding="p-0">
        <div className="grid divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Tasks completed</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : taskSummary.completed ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {taskSummary.in_progress ?? 0} in progress · {taskSummary.todo ?? 0} to do
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Performance reviews</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : performanceSummary.completedReviews ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Avg rating: {performanceSummary.averageRating ?? '—'} / 5
            </p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Leave categories</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : leaveByType.reduce((s, l) => s + (l.approved || 0), 0)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Approved leave requests</p>
          </div>

          <div className="px-5 py-4">
            <p className="text-xs font-medium text-slate-500">Candidate pipeline</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {loading ? '—' : recruitmentFunnel.reduce((s, r) => s + (r.count || 0), 0)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {isHrOrAdmin ? 'Total applications' : 'HR / Admin scope'}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card padding="p-0">
          <CardHeader title="Attendance distribution" subtitle="Records grouped by status" />
          <div className="p-5">
            {loading ? (
              <div className="h-60 rounded bg-slate-100" />
            ) : attendanceSummary.length === 0 ? (
              <div className="flex h-60 flex-col items-center justify-center text-sm text-slate-500">
                <FileBarChart2 className="mb-2 h-5 w-5 text-slate-400" />
                No attendance records logged yet.
              </div>
            ) : (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceSummary}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                    <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Card>

        {isHrOrAdmin ? (
          <Card padding="p-0">
            <CardHeader title="Monthly net payroll outlay" subtitle="INR across processed periods" />
            <div className="p-5">
              {loading ? (
                <div className="h-60 rounded bg-slate-100" />
              ) : payrollTrend.length === 0 ? (
                <div className="flex h-60 flex-col items-center justify-center text-sm text-slate-500">
                  <FileBarChart2 className="mb-2 h-5 w-5 text-slate-400" />
                  Run payroll to visualize monthly payout trends.
                </div>
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={payrollTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                      <Bar dataKey="netRupees" name="Net Pay (INR)" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </Card>
        ) : (
          <Card padding="p-0">
            <CardHeader title="Leave summary by type" subtitle="Approved days & pending counts" />
            <div className="divide-y divide-slate-100 p-5 text-sm">
              {leaveByType.length === 0 ? (
                <p className="py-12 text-center text-slate-500">No leave activity recorded yet.</p>
              ) : (
                leaveByType.map((item) => (
                  <div key={item.leaveType} className="flex items-center justify-between py-3">
                    <span className="capitalize font-medium text-slate-800">{item.leaveType}</span>
                    <span className="text-xs text-slate-500">
                      {item.days} approved day(s) · {item.pending} pending
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Leave & Recruitment Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card padding="p-0">
          <CardHeader title="Leave breakdown" subtitle="Requests across leave categories" />
          <div className="divide-y divide-slate-100 px-5 py-2 text-sm">
            {leaveByType.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No leave records yet.</p>
            ) : (
              leaveByType.map((row) => (
                <div key={row.leaveType} className="flex items-center justify-between py-3">
                  <span className="capitalize font-medium text-slate-800">{row.leaveType} leave</span>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>{row.approved} approved ({row.days}d)</span>
                    <span>{row.pending} pending</span>
                    <span>{row.rejected} rejected</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {isHrOrAdmin && (
          <Card padding="p-0">
            <CardHeader title="Hiring funnel" subtitle="Candidates across stages" />
            <div className="divide-y divide-slate-100 px-5 py-2 text-sm">
              {recruitmentFunnel.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No applications submitted yet.</p>
              ) : (
                recruitmentFunnel.map((item) => (
                  <div key={item.stage} className="flex items-center justify-between py-3">
                    <span className="capitalize font-medium text-slate-800">{item.stage}</span>
                    <span className="font-semibold tabular-nums text-slate-700">{item.count}</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
