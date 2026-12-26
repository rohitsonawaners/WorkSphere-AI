import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  FileDown,
  Pencil,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { aiService } from '../../services/aiService';
import { recruitmentService } from '../../services/recruitmentService';
import { departmentService } from '../../services/departmentService';
import {
  extractErrorMessage,
  extractFieldErrors,
  formatDate,
} from '../../utils/formatters';
import ActionMenu from '../../components/ActionMenu';
import Alert from '../../components/Alert';
import Avatar from '../../components/Avatar';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import Input from '../../components/Input';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import Select from '../../components/Select';
import Table from '../../components/Table';

const STAGES = [
  { id: 'applied', label: 'Applied', tone: 'neutral' },
  { id: 'screening', label: 'Screening', tone: 'info' },
  { id: 'interview', label: 'Interview', tone: 'warning' },
  { id: 'offer', label: 'Offer', tone: 'info' },
  { id: 'hired', label: 'Hired', tone: 'success' },
  { id: 'rejected', label: 'Rejected', tone: 'danger' },
];

const EMPTY_JOB = {
  title: '',
  description: '',
  requiredSkillsText: '',
  departmentId: '',
  location: 'Mumbai / Hybrid',
  employmentType: 'full_time',
  openings: '1',
  status: 'open',
};

export default function RecruitmentPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = ['super_admin', 'hr_manager'].includes(user?.role);

  const [tab, setTab] = useState('pipeline'); // 'pipeline' | 'jobs'
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [jobFilter, setJobFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Job Modal
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [jobForm, setJobForm] = useState(EMPTY_JOB);
  const [jobErr, setJobErr] = useState('');
  const [jobFieldErrs, setJobFieldErrs] = useState({});
  const [savingJob, setSavingJob] = useState(false);

  const [closeTarget, setCloseTarget] = useState(null);
  const [closingJob, setClosingJob] = useState(false);

  // Apply / Add Candidate Modal
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    jobId: '',
    candidateName: '',
    candidateEmail: '',
    phone: '',
    coverNote: '',
  });
  const [resumeFile, setResumeFile] = useState(null);
  const [applyErr, setApplyErr] = useState('');
  const [applyFieldErrs, setApplyFieldErrs] = useState({});
  const [applying, setApplying] = useState(false);

  // AI Resume Analysis Modal
  const [analyzeTarget, setAnalyzeTarget] = useState(null);
  const [pastedResumeText, setPastedResumeText] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeErr, setAnalyzeErr] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [jobsRes, appsRes, deptRes] = await Promise.all([
        recruitmentService.listJobs(),
        recruitmentService.listApplications({
          ...(jobFilter ? { jobId: jobFilter } : {}),
          ...(search ? { search } : {}),
        }),
        departmentService.list(),
      ]);
      setJobs(jobsRes.jobs || []);
      setApplications(appsRes.applications || []);
      setDepartments(deptRes.departments || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load recruitment data.'));
    } finally {
      setLoading(false);
    }
  }, [jobFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openJobs = useMemo(() => jobs.filter((j) => j.status === 'open'), [jobs]);

  const openCreateJob = () => {
    setEditingJobId(null);
    setJobForm({
      ...EMPTY_JOB,
      departmentId: departments[0]?._id || '',
    });
    setJobErr('');
    setJobFieldErrs({});
    setJobModalOpen(true);
  };

  const openEditJob = (job) => {
    setEditingJobId(job._id);
    setJobForm({
      title: job.title || '',
      description: job.description || '',
      requiredSkillsText: (job.requiredSkills || []).join(', '),
      departmentId: job.departmentId?._id || job.departmentId || '',
      location: job.location || '',
      employmentType: job.employmentType || 'full_time',
      openings: String(job.openings || 1),
      status: job.status || 'open',
    });
    setJobErr('');
    setJobFieldErrs({});
    setJobModalOpen(true);
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    const errs = {};
    if (jobForm.title.trim().length < 2) errs.title = 'Job title is required.';
    if (jobForm.description.trim().length < 10) errs.description = 'Enter at least 10 characters.';
    if (!jobForm.departmentId) errs.departmentId = 'Select a department.';
    if (Object.keys(errs).length > 0) {
      setJobFieldErrs(errs);
      return;
    }

    setSavingJob(true);
    setJobErr('');
    setJobFieldErrs({});
    try {
      const payload = {
        title: jobForm.title.trim(),
        description: jobForm.description.trim(),
        requiredSkills: jobForm.requiredSkillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        departmentId: jobForm.departmentId,
        location: jobForm.location.trim(),
        employmentType: jobForm.employmentType,
        openings: Math.max(1, Number(jobForm.openings) || 1),
        status: jobForm.status,
      };
      if (editingJobId) {
        await recruitmentService.updateJob(editingJobId, payload);
        showToast('Job posting updated.');
      } else {
        await recruitmentService.createJob(payload);
        showToast('Job posting created.');
      }
      setJobModalOpen(false);
      await loadData();
    } catch (err) {
      setJobFieldErrs(extractFieldErrors(err));
      setJobErr(extractErrorMessage(err, 'Could not save job posting.'));
    } finally {
      setSavingJob(false);
    }
  };

  const confirmCloseJob = async () => {
    if (!closeTarget) return;
    setClosingJob(true);
    try {
      await recruitmentService.closeJob(closeTarget._id);
      showToast(`Closed "${closeTarget.title}".`);
      setCloseTarget(null);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not close job posting.'));
      setCloseTarget(null);
    } finally {
      setClosingJob(false);
    }
  };

  const openApplyModal = () => {
    setApplyForm({
      jobId: openJobs[0]?._id || '',
      candidateName: '',
      candidateEmail: '',
      phone: '',
      coverNote: '',
    });
    setResumeFile(null);
    setApplyErr('');
    setApplyFieldErrs({});
    setApplyOpen(true);
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!applyForm.jobId) errs.jobId = 'Select an open job posting.';
    if (applyForm.candidateName.trim().length < 2) errs.candidateName = 'Candidate name is required.';
    if (!applyForm.candidateEmail.trim()) errs.candidateEmail = 'Candidate email is required.';
    if (Object.keys(errs).length > 0) {
      setApplyFieldErrs(errs);
      return;
    }

    setApplying(true);
    setApplyErr('');
    setApplyFieldErrs({});
    try {
      const fd = new FormData();
      fd.append('jobId', applyForm.jobId);
      fd.append('candidateName', applyForm.candidateName.trim());
      fd.append('candidateEmail', applyForm.candidateEmail.trim());
      fd.append('phone', applyForm.phone.trim());
      fd.append('coverNote', applyForm.coverNote.trim());
      if (resumeFile) fd.append('resume', resumeFile);

      await recruitmentService.apply(fd);
      showToast('Candidate application submitted.');
      setApplyOpen(false);
      await loadData();
    } catch (err) {
      setApplyFieldErrs(extractFieldErrors(err));
      setApplyErr(extractErrorMessage(err, 'Failed to submit application.'));
    } finally {
      setApplying(false);
    }
  };

  const handleStageChange = async (app, nextStage) => {
    try {
      await recruitmentService.updateStage(app._id, { stage: nextStage });
      showToast(`${app.candidateName} moved to ${nextStage}.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update candidate stage.'));
    }
  };

  const handleDownloadResume = async (app) => {
    try {
      await recruitmentService.downloadResume(app._id, app.resumeOriginalName || `${app.candidateName}-resume.pdf`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not download resume.'));
    }
  };

  const openAnalyzeModal = (app) => {
    setAnalyzeTarget(app);
    setPastedResumeText('');
    setAnalysisResult(null);
    setAnalyzeErr('');
  };

  const runResumeAnalysis = async () => {
    if (!analyzeTarget) return;
    setAnalyzing(true);
    setAnalyzeErr('');
    try {
      const res = await aiService.analyzeResume({
        applicationId: analyzeTarget._id,
        resumeText: pastedResumeText,
      });
      setAnalysisResult(res.analysis);
      showToast('Resume screening analysis ready.');
      await loadData();
    } catch (err) {
      setAnalyzeErr(extractErrorMessage(err, 'Could not analyze resume.'));
    } finally {
      setAnalyzing(false);
    }
  };

  const jobColumns = [
    {
      key: 'title',
      header: 'Position',
      render: (job) => (
        <div>
          <p className="font-medium text-slate-900">{job.title}</p>
          <p className="text-xs text-slate-500">
            {job.location || 'Remote'} · {String(job.employmentType || 'full_time').replace('_', ' ')}
          </p>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (job) => <span className="text-slate-600">{job.departmentId?.name || '—'}</span>,
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (job) => (
        <div className="flex flex-wrap gap-1">
          {(job.requiredSkills || []).slice(0, 3).map((sk) => (
            <span
              key={sk}
              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-600"
            >
              {sk}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'openings',
      header: 'Openings',
      align: 'right',
      render: (job) => <span className="text-slate-700">{job.openings || 1}</span>,
    },
    {
      key: 'applicants',
      header: 'Applicants',
      align: 'right',
      render: (job) => <span className="font-medium text-slate-800">{job.applicationCount || 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (job) => (
        <Badge tone={job.status === 'open' ? 'success' : job.status === 'draft' ? 'warning' : 'neutral'}>
          {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
        </Badge>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (job) => (
              <ActionMenu
                label={`Actions for ${job.title}`}
                items={[
                  { label: 'Edit job', icon: Pencil, onClick: () => openEditJob(job) },
                  {
                    label: 'Close posting',
                    icon: XCircle,
                    danger: true,
                    show: job.status !== 'closed',
                    onClick: () => setCloseTarget(job),
                  },
                ]}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Recruitment"
        subtitle="Job postings, resume uploads and hiring pipeline."
        action={
          <>
            <Button variant="secondary" icon={UserPlus} onClick={openApplyModal}>
              Add candidate
            </Button>
            {canManage && (
              <Button icon={Plus} onClick={openCreateJob}>
                Post job
              </Button>
            )}
          </>
        }
      />

      {error && <Alert onRetry={loadData}>{error}</Alert>}

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('pipeline')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === 'pipeline'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Candidate pipeline</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                tab === 'pipeline' ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {applications.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('jobs')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              tab === 'jobs'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Job postings</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                tab === 'jobs' ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {jobs.length}
            </span>
          </button>
        </div>

        {tab === 'pipeline' && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search candidate"
                aria-label="Search candidates"
                className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <select
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              aria-label="Filter by job"
              className="min-h-[40px] rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="">All job postings</option>
              {jobs.map((j) => (
                <option key={j._id} value={j._id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === 'pipeline' ? (
        loading ? (
          <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
            {STAGES.map((st) => (
              <div key={st.id} className="h-64 rounded-md border border-slate-200 bg-white p-3">
                <div className="h-4 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : applications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No candidate applications yet"
            description="Post an open role or add a candidate with their resume to start the hiring pipeline."
            actionLabel="Add candidate"
            onAction={openApplyModal}
          />
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="grid min-w-[960px] grid-cols-6 gap-3">
              {STAGES.map((stage) => {
                const items = applications.filter((a) => a.stage === stage.id);
                return (
                  <div
                    key={stage.id}
                    className="flex min-h-[340px] flex-col rounded-md border border-slate-200 bg-slate-100/70"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5">
                      <Badge tone={stage.tone}>{stage.label}</Badge>
                      <span className="text-xs font-medium tabular-nums text-slate-500">
                        {items.length}
                      </span>
                    </div>

                    <div className="flex-1 space-y-2.5 p-2.5">
                      {items.map((app) => (
                        <div
                          key={app._id}
                          className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3 shadow-sm"
                        >
                          <div className="flex items-start gap-2">
                            <Avatar name={app.candidateName} size="sm" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-slate-900">
                                {app.candidateName}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {app.jobId?.title || 'Job role'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>{formatDate(app.createdAt)}</span>
                            <div className="flex items-center gap-2">
                              {(app.resumeUrl || app.resumeFileKey) && (
                                <button
                                  type="button"
                                  onClick={() => handleDownloadResume(app)}
                                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                                >
                                  <FileDown className="h-3 w-3" />
                                  Resume
                                </button>
                              )}
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => openAnalyzeModal(app)}
                                  className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-blue-600"
                                >
                                  <Sparkles className="h-3 w-3 text-blue-600" />
                                  Match
                                </button>
                              )}
                            </div>
                          </div>

                          {canManage && (
                            <select
                              aria-label={`Stage for ${app.candidateName}`}
                              value={app.stage}
                              onChange={(e) => handleStageChange(app, e.target.value)}
                              className="min-h-[32px] w-full rounded border border-slate-200 bg-slate-50 px-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                            >
                              {STAGES.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  Move to: {opt.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : (
        <Table
          columns={jobColumns}
          data={jobs}
          loading={loading}
          skeletonRows={4}
          emptyState={
            <EmptyState
              icon={Briefcase}
              title="No job postings yet"
              description="Create your first job opening to start receiving candidate resumes."
              actionLabel={canManage ? 'Post job' : undefined}
              onAction={canManage ? openCreateJob : undefined}
            />
          }
          renderMobileRow={(job) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-900">{job.title}</p>
                  <p className="text-xs text-slate-500">
                    {job.departmentId?.name || '—'} · {job.location}
                  </p>
                </div>
                <Badge tone={job.status === 'open' ? 'success' : 'neutral'}>{job.status}</Badge>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{job.openings} opening(s)</span>
                <span className="font-medium text-slate-700">{job.applicationCount || 0} applicants</span>
              </div>
            </div>
          )}
        />
      )}

      {/* Post / Edit Job Modal */}
      <Modal
        open={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        title={editingJobId ? 'Edit job posting' : 'Post a new job'}
        subtitle="Specify role requirements and department."
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setJobModalOpen(false)} disabled={savingJob}>
              Cancel
            </Button>
            <Button type="submit" form="job-form" loading={savingJob}>
              {savingJob ? 'Saving...' : editingJobId ? 'Save changes' : 'Publish job'}
            </Button>
          </>
        }
      >
        <form id="job-form" onSubmit={handleSaveJob} noValidate className="grid gap-4 sm:grid-cols-2">
          {jobErr && (
            <div className="sm:col-span-2">
              <Alert>{jobErr}</Alert>
            </div>
          )}

          <div className="sm:col-span-2">
            <Input
              label="Job title"
              required
              value={jobForm.title}
              error={jobFieldErrs.title}
              onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
              placeholder="Frontend Engineer (React)"
            />
          </div>

          <Select
            label="Department"
            required
            value={jobForm.departmentId}
            error={jobFieldErrs.departmentId}
            onChange={(e) => setJobForm({ ...jobForm, departmentId: e.target.value })}
          >
            <option value="">Select department</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </Select>

          <Select
            label="Employment type"
            value={jobForm.employmentType}
            onChange={(e) => setJobForm({ ...jobForm, employmentType: e.target.value })}
          >
            <option value="full_time">Full time</option>
            <option value="part_time">Part time</option>
            <option value="internship">Internship</option>
            <option value="contract">Contract</option>
          </Select>

          <Input
            label="Location"
            value={jobForm.location}
            onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
            placeholder="Pune / Hybrid"
          />

          <Input
            label="Openings"
            type="number"
            min="1"
            value={jobForm.openings}
            onChange={(e) => setJobForm({ ...jobForm, openings: e.target.value })}
          />

          <div className="sm:col-span-2">
            <Input
              label="Required skills"
              helperText="Comma-separated (e.g. React, Node.js, MongoDB)."
              value={jobForm.requiredSkillsText}
              onChange={(e) => setJobForm({ ...jobForm, requiredSkillsText: e.target.value })}
              placeholder="React, Tailwind CSS, REST APIs"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="job-desc" className="block text-[13px] font-medium text-slate-700">
              Job description <span className="text-red-600">*</span>
            </label>
            <textarea
              id="job-desc"
              rows={3}
              required
              value={jobForm.description}
              onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              placeholder="Describe key responsibilities and experience required."
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
            {jobFieldErrs.description && (
              <p className="text-xs text-red-600">{jobFieldErrs.description}</p>
            )}
          </div>
        </form>
      </Modal>

      {/* Apply / Add Candidate Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Add candidate application"
        subtitle="Upload PDF, DOC or DOCX resume (max 5 MB)."
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)} disabled={applying}>
              Cancel
            </Button>
            <Button type="submit" form="apply-form" loading={applying}>
              {applying ? 'Uploading...' : 'Submit application'}
            </Button>
          </>
        }
      >
        <form id="apply-form" onSubmit={handleApplySubmit} noValidate className="space-y-4">
          {applyErr && <Alert>{applyErr}</Alert>}

          <Select
            label="Open position"
            required
            value={applyForm.jobId}
            error={applyFieldErrs.jobId}
            onChange={(e) => setApplyForm({ ...applyForm, jobId: e.target.value })}
          >
            <option value="">Select open job</option>
            {openJobs.map((j) => (
              <option key={j._id} value={j._id}>
                {j.title}
              </option>
            ))}
          </Select>

          <Input
            label="Candidate name"
            required
            value={applyForm.candidateName}
            error={applyFieldErrs.candidateName}
            onChange={(e) => setApplyForm({ ...applyForm, candidateName: e.target.value })}
            placeholder="Ananya Nair"
          />

          <Input
            label="Email address"
            type="email"
            required
            value={applyForm.candidateEmail}
            error={applyFieldErrs.candidateEmail}
            onChange={(e) => setApplyForm({ ...applyForm, candidateEmail: e.target.value })}
            placeholder="ananya.nair@example.in"
          />

          <Input
            label="Phone"
            value={applyForm.phone}
            onChange={(e) => setApplyForm({ ...applyForm, phone: e.target.value })}
            placeholder="+91 98201 45678"
          />

          <div className="space-y-1.5">
            <label htmlFor="resume-file" className="block text-[13px] font-medium text-slate-700">
              Resume (PDF, DOC, DOCX)
            </label>
            <input
              id="resume-file"
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-50"
            />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(closeTarget)}
        onClose={() => setCloseTarget(null)}
        onConfirm={confirmCloseJob}
        loading={closingJob}
        title="Close job posting"
        message={
          closeTarget
            ? `Close "${closeTarget.title}"? New candidates will no longer be able to apply.`
            : ''
        }
        confirmLabel="Close job"
      />

      {/* AI Resume Match Modal */}
      <Modal
        open={Boolean(analyzeTarget)}
        onClose={() => setAnalyzeTarget(null)}
        title={`Resume screening · ${analyzeTarget?.candidateName || ''}`}
        subtitle={`Role: ${analyzeTarget?.jobId?.title || 'Position'} (Advisory only)`}
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAnalyzeTarget(null)} disabled={analyzing}>
              Close
            </Button>
            <Button icon={Sparkles} loading={analyzing} onClick={runResumeAnalysis}>
              {analyzing ? 'Analyzing...' : 'Run AI match'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {analyzeErr && <Alert>{analyzeErr}</Alert>}

          <div className="rounded-md border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
            Responsible AI: Analysis shows skill evidence and rationale only. HR staff make all hiring decisions.
          </div>

          <div className="space-y-1.5">
            <label htmlFor="paste-resume" className="block text-[13px] font-medium text-slate-700">
              Resume text (optional override)
            </label>
            <textarea
              id="paste-resume"
              rows={3}
              value={pastedResumeText}
              onChange={(e) => setPastedResumeText(e.target.value)}
              placeholder="Paste resume highlights if the uploaded PDF is scanned or compressed"
              className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {analysisResult ? (
            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <p className="font-semibold text-slate-900">Rationale</p>
                <p className="mt-1 text-slate-700">{analysisResult.rationale}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="font-medium text-slate-700">Matched skills</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {(analysisResult.matchedSkills || []).length === 0 ? (
                      <span className="text-slate-400">None detected</span>
                    ) : (
                      analysisResult.matchedSkills.map((sk) => (
                        <Badge key={sk} tone="success">{sk}</Badge>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <p className="font-medium text-slate-700">Missing required skills</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {(analysisResult.missingSkills || []).length === 0 ? (
                      <span className="text-slate-400">None</span>
                    ) : (
                      analysisResult.missingSkills.map((sk) => (
                        <Badge key={sk} tone="warning">{sk}</Badge>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {analysisResult.evidence?.length > 0 && (
                <div>
                  <p className="font-medium text-slate-700">Evidence</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-600">
                    {analysisResult.evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : analyzeTarget?.matchSummary ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <p className="font-medium text-slate-900">Saved summary</p>
              <p className="mt-1">{analyzeTarget.matchSummary}</p>
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
