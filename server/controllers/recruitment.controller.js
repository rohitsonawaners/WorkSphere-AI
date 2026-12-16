const fs = require('node:fs');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Department = require('../models/Department');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const { recordAudit } = require('../services/auditService');
const { notifyRoles } = require('../services/notificationService');
const { resolveLocalResumePath, storeResumeFile } = require('../services/storageService');
const { getManagedDepartmentIds, isAdminOrHr } = require('../utils/scopeHelper');

exports.listJobs = asyncHandler(async (req, res) => {
  const { status, departmentId } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (departmentId) filter.departmentId = departmentId;

  const [jobs, appCounts] = await Promise.all([
    Job.find(filter)
      .populate('departmentId', 'name')
      .sort({ createdAt: -1 })
      .lean(),
    Application.aggregate([
      { $group: { _id: '$jobId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(appCounts.map((c) => [String(c._id), c.count]));
  const enriched = jobs.map((job) => ({
    ...job,
    applicationCount: countMap.get(String(job._id)) || 0,
  }));

  return res.json({ jobs: enriched });
});

exports.createJob = asyncHandler(async (req, res) => {
  const dept = await Department.findById(req.body.departmentId);
  if (!dept || !dept.isActive) {
    return res.status(404).json({ message: 'Active department not found' });
  }

  const job = await Job.create({
    ...req.body,
    createdBy: req.user._id,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'JOB_CREATE',
    entityType: 'Job',
    entityId: job._id,
    details: { title: job.title },
  });

  const populated = await Job.findById(job._id).populate('departmentId', 'name');
  return res.status(201).json({ job: populated });
});

exports.updateJob = asyncHandler(async (req, res) => {
  if (req.body.departmentId) {
    const dept = await Department.findById(req.body.departmentId);
    if (!dept || !dept.isActive) {
      return res.status(404).json({ message: 'Active department not found' });
    }
  }

  const job = await Job.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('departmentId', 'name');

  if (!job) {
    return res.status(404).json({ message: 'Job posting not found' });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'JOB_UPDATE',
    entityType: 'Job',
    entityId: job._id,
    details: req.body,
  });

  return res.json({ job });
});

exports.closeJob = asyncHandler(async (req, res) => {
  const job = await Job.findByIdAndUpdate(
    req.params.id,
    { status: 'closed' },
    { new: true }
  ).populate('departmentId', 'name');

  if (!job) {
    return res.status(404).json({ message: 'Job posting not found' });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'JOB_CLOSE',
    entityType: 'Job',
    entityId: job._id,
  });

  return res.json({ job });
});

exports.listApplications = asyncHandler(async (req, res) => {
  const { jobId, stage, search } = req.query;
  const filter = {};

  if (!isAdminOrHr(req.user)) {
    const deptIds = await getManagedDepartmentIds(req.user);
    if (!deptIds.length) {
      return res.json({ applications: [] });
    }
    const scopedJobs = await Job.find({ departmentId: { $in: deptIds } }).select('_id');
    const scopedJobIds = scopedJobs.map((j) => j._id);
    if (!scopedJobIds.length) {
      return res.json({ applications: [] });
    }
    if (jobId) {
      if (!scopedJobIds.some((id) => String(id) === String(jobId))) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      filter.jobId = jobId;
    } else {
      filter.jobId = { $in: scopedJobIds };
    }
  } else if (jobId) {
    filter.jobId = jobId;
  }

  if (stage) filter.stage = stage;
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ candidateName: rx }, { candidateEmail: rx }];
  }

  const applications = await Application.find(filter)
    .populate({
      path: 'jobId',
      select: 'title departmentId status',
      populate: { path: 'departmentId', select: 'name' },
    })
    .populate('reviewedBy', 'name role')
    .sort({ createdAt: -1 });

  return res.json({ applications });
});

exports.applyToJob = asyncHandler(async (req, res) => {
  const { jobId, candidateName, candidateEmail, phone, coverNote } = req.body;
  const job = await Job.findById(jobId);

  if (!job || job.status !== 'open') {
    return res.status(404).json({ message: 'Open job posting not found' });
  }

  const stored = await storeResumeFile(req.file);

  const application = await Application.create({
    jobId,
    candidateName,
    candidateEmail,
    phone,
    coverNote,
    ...stored,
    stage: 'applied',
  });

  if (req.user?._id) {
    await recordAudit({
      userId: req.user._id,
      action: 'APPLICATION_SUBMIT',
      entityType: 'Application',
      entityId: application._id,
      details: { jobId, candidateEmail },
    });
  }

  await notifyRoles({
    roles: ['hr_manager'],
    title: 'New job application',
    message: `${candidateName} applied for ${job.title}.`,
    type: 'hr',
    link: '/recruitment',
  });

  const populated = await Application.findById(application._id).populate({
    path: 'jobId',
    select: 'title departmentId status',
    populate: { path: 'departmentId', select: 'name' },
  });

  return res.status(201).json({ application: populated });
});

exports.updateStage = asyncHandler(async (req, res) => {
  const { stage, notes } = req.body;
  const application = await Application.findById(req.params.id);

  if (!application) {
    return res.status(404).json({ message: 'Application not found' });
  }

  application.stage = stage;
  if (notes !== undefined) application.notes = notes;
  application.reviewedBy = req.user._id;
  await application.save();

  await recordAudit({
    userId: req.user._id,
    action: 'APPLICATION_STAGE_UPDATE',
    entityType: 'Application',
    entityId: application._id,
    details: { stage },
  });

  const populated = await Application.findById(application._id)
    .populate({
      path: 'jobId',
      select: 'title departmentId status',
      populate: { path: 'departmentId', select: 'name' },
    })
    .populate('reviewedBy', 'name role');

  return res.json({ application: populated });
});

exports.downloadResume = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).populate('jobId', 'departmentId');
  if (!application) {
    return res.status(404).json({ message: 'Application not found' });
  }

  if (!isAdminOrHr(req.user)) {
    const deptIds = await getManagedDepartmentIds(req.user);
    const jobDeptId = application.jobId?.departmentId;
    if (!jobDeptId || !deptIds.some((id) => String(id) === String(jobDeptId))) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  if (application.resumeUrl) {
    return res.redirect(application.resumeUrl);
  }

  const localPath = resolveLocalResumePath(application.resumeFileKey);
  if (!localPath || !fs.existsSync(localPath)) {
    return res.status(404).json({ message: 'Resume file not found' });
  }

  return res.download(localPath, application.resumeOriginalName || 'resume.pdf');
});
