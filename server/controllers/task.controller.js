const Task = require('../models/Task');
const Employee = require('../models/Employee');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const { recordAudit } = require('../services/auditService');
const { notifyUser } = require('../services/notificationService');
const { getScopedEmployeeIds, isAdminOrHr } = require('../utils/scopeHelper');

const POPULATE_ASSIGNEE = {
  path: 'assignedTo',
  select: 'employeeCode name designation departmentId',
  populate: { path: 'departmentId', select: 'name' },
};

exports.listTasks = asyncHandler(async (req, res) => {
  const { status, priority, assignedTo, search, departmentId } = req.query;
  const scopedIds = await getScopedEmployeeIds(req.user, departmentId);
  const filter = {};

  if (scopedIds !== null) {
    if (req.user.role === 'dept_manager') {
      filter.$or = [
        ...(scopedIds.length ? [{ assignedTo: { $in: scopedIds } }] : []),
        { assignedBy: req.user._id },
      ];
    } else if (scopedIds.length === 0) {
      return res.json({ tasks: [] });
    } else {
      filter.assignedTo = { $in: scopedIds };
    }

    if (assignedTo) {
      if (!scopedIds.some((id) => String(id) === String(assignedTo))) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      delete filter.$or;
      filter.assignedTo = assignedTo;
    }
  } else if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    const searchCond = [{ title: rx }, { description: rx }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  const tasks = await Task.find(filter)
    .populate(POPULATE_ASSIGNEE)
    .populate('assignedBy', 'name role')
    .sort({ deadline: 1, createdAt: -1 });

  return res.json({ tasks });
});

exports.createTask = asyncHandler(async (req, res) => {
  const { title, description, assignedTo, deadline, priority, status, progress } = req.body;

  const assignee = await Employee.findById(assignedTo).select('userId email name');
  if (!assignee) {
    return res.status(404).json({ message: 'Assigned employee not found' });
  }

  if (!isAdminOrHr(req.user)) {
    const scopedIds = await getScopedEmployeeIds(req.user);
    if (!scopedIds.some((id) => String(id) === String(assignedTo))) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const resolvedProgress = status === 'completed' ? 100 : progress ?? 0;

  const task = await Task.create({
    title,
    description,
    assignedTo,
    assignedBy: req.user._id,
    deadline,
    priority,
    status,
    progress: resolvedProgress,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'TASK_CREATE',
    entityType: 'Task',
    entityId: task._id,
    details: { title, assignedTo },
  });

  if (assignee.userId) {
    await notifyUser({
      userId: assignee.userId,
      email: assignee.email,
      title: 'New task assigned',
      message: `You have been assigned "${title}".`,
      type: 'hr',
      link: '/tasks',
    });
  }

  const populated = await Task.findById(task._id)
    .populate(POPULATE_ASSIGNEE)
    .populate('assignedBy', 'name role');

  return res.status(201).json({ task: populated });
});

exports.updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    return res.status(404).json({ message: 'Task not found' });
  }

  const isPrivileged = isAdminOrHr(req.user);
  const isCreator = String(task.assignedBy) === String(req.user._id);
  const isAssignee =
    req.user.employeeId && String(task.assignedTo) === String(req.user.employeeId);

  let isManagerScoped = false;
  if (req.user.role === 'dept_manager') {
    const scopedIds = await getScopedEmployeeIds(req.user);
    isManagerScoped = isCreator || scopedIds.some((id) => String(id) === String(task.assignedTo));
  }

  if (!isPrivileged && !isManagerScoped && !isAssignee) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const incoming = req.body;
  if (!isPrivileged && !isManagerScoped) {
    const allowed = new Set(['status', 'progress']);
    if (Object.keys(incoming).some((k) => !allowed.has(k))) {
      return res.status(403).json({
        message: 'Assignees may only update task status and progress.',
      });
    }
  }

  Object.assign(task, incoming);
  if (task.status === 'completed' && incoming.progress === undefined) {
    task.progress = 100;
  } else if (task.status === 'todo' && incoming.progress === undefined && incoming.status === 'todo') {
    task.progress = 0;
  }

  await task.save();

  await recordAudit({
    userId: req.user._id,
    action: 'TASK_UPDATE',
    entityType: 'Task',
    entityId: task._id,
    details: { status: task.status, progress: task.progress },
  });

  const populated = await Task.findById(task._id)
    .populate(POPULATE_ASSIGNEE)
    .populate('assignedBy', 'name role');

  return res.json({ task: populated });
});

exports.deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    return res.status(404).json({ message: 'Task not found' });
  }

  const isPrivileged = isAdminOrHr(req.user);
  const isCreator = String(task.assignedBy) === String(req.user._id);
  let isManagerScoped = false;
  if (req.user.role === 'dept_manager') {
    const scopedIds = await getScopedEmployeeIds(req.user);
    isManagerScoped = isCreator || scopedIds.some((id) => String(id) === String(task.assignedTo));
  }

  if (!isPrivileged && !isManagerScoped) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  await task.deleteOne();

  await recordAudit({
    userId: req.user._id,
    action: 'TASK_DELETE',
    entityType: 'Task',
    entityId: task._id,
  });

  return res.json({ message: 'Task deleted' });
});
