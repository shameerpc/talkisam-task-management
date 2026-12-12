import Task from '../models/Task.js';
import User from '../models/User.js';
import {
  getCachedStats,
  setCachedStats,
  invalidateStatsCache
} from '../config/redis.js';

// @desc    Create and assign a new task to an employee
// @route   POST /api/tasks
// @access  Private (Admin only)
export const createTask = async (req, res, next) => {
  try {
    const { title, description, department, priority, dueDate, assignedTo } = req.body;

    if (!title || !dueDate || !assignedTo) {
      return res.status(400).json({ message: 'Title, due date, and assigned user are required' });
    }

    const assignee = await User.findOne({ _id: assignedTo, role: 'user' });
    if (!assignee) {
      return res.status(404).json({ message: 'Assigned employee not found' });
    }

    const task = await Task.create({
      title,
      description,
      department,
      priority,
      dueDate,
      assignedTo,
      createdBy: req.user.id
    });

    await invalidateStatsCache();

    const populatedTask = await Task.findById(task._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(201).json(populatedTask);
  } catch (err) {
    next(err);
  }
};

// @desc    Get tasks (Admin sees all + filters; User sees only their assigned tasks)
// @route   GET /api/tasks?search=&status=&priority=&department=&assignedTo=&overdue=&page=1&limit=6
// @access  Private
export const getTasks = async (req, res, next) => {
  try {
    const {
      search = '',
      status,
      priority,
      department,
      assignedTo,
      overdue,
      page = 1,
      limit = 6
    } = req.query;

    const query = {};

    if (req.user.role === 'user') {
      query.assignedTo = req.user.id;
    } else if (assignedTo) {
      query.assignedTo = assignedTo;
    }

    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (department) query.department = department;

    if (overdue === 'true') {
      query.dueDate = { $lt: new Date() };
      query.status = { $ne: 'completed' };
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ title: regex }, { description: regex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 6);
    const skip = (pageNum - 1) * limitNum;

    const [tasks, total] = await Promise.all([
      Task.find(query)
        .populate('assignedTo', 'name email')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Task.countDocuments(query)
    ]);

    res.status(200).json({
      tasks,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1
      }
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update task status & employee remarks (Ownership-enforced for 'user')
// @route   PATCH /api/tasks/:id/status
// @access  Private
export const updateTaskStatus = async (req, res, next) => {
  try {
    const { status, userRemarks } = req.body;
    const allowedStatuses = ['pending', 'in-progress', 'under-review', 'completed'];

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    if (req.user.role === 'user' && task.assignedTo.toString() !== req.user.id) {
      return res.status(403).json({ message: 'You can only update your own assigned tasks' });
    }

    if (status) {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid status value' });
      }
      task.status = status;
      task.completedAt = status === 'completed' ? new Date() : null;
    }

    if (typeof userRemarks === 'string') {
      task.userRemarks = userRemarks.trim();
    }

    await task.save();
    await invalidateStatsCache();

    const updatedTask = await Task.findById(task._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(200).json(updatedTask);
  } catch (err) {
    next(err);
  }
};

// @desc    Full task edit / reassignment (Admin only)
// @route   PUT /api/tasks/:id
// @access  Private (Admin only)
export const updateTask = async (req, res, next) => {
  try {
    const { title, description, department, priority, status, dueDate, assignedTo } = req.body;

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (department !== undefined) task.department = department;
    if (priority !== undefined) task.priority = priority;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (assignedTo !== undefined) task.assignedTo = assignedTo;
    if (status !== undefined) {
      task.status = status;
      task.completedAt = status === 'completed' ? new Date() : null;
    }

    await task.save();
    await invalidateStatsCache();

    const updatedTask = await Task.findById(task._id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    res.status(200).json(updatedTask);
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a task (Admin only)
// @route   DELETE /api/tasks/:id
// @access  Private (Admin only)
export const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    await invalidateStatsCache();

    res.status(200).json({ message: 'Task deleted successfully', id: req.params.id });
  } catch (err) {
    next(err);
  }
};

// @desc    ERP Dashboard Analytics via MongoDB Aggregation ($facet + $group + $lookup) + Redis Cache
// @route   GET /api/tasks/stats
// @access  Private (Admin only)
export const getTaskStats = async (req, res, next) => {
  try {
    const cached = await getCachedStats();
    if (cached) {
      return res.status(200).json({ ...cached, source: 'redis-cache' });
    }

    const now = new Date();

    const [result] = await Task.aggregate([
      {
        $facet: {
          byStatus: [
            { $group: { _id: '$status', count: { $sum: 1 } } }
          ],
          byPriority: [
            { $group: { _id: '$priority', count: { $sum: 1 } } }
          ],
          overdueCount: [
            {
              $match: {
                dueDate: { $lt: now },
                status: { $ne: 'completed' }
              }
            },
            { $count: 'count' }
          ],
          employeeWorkload: [
            {
              $group: {
                _id: '$assignedTo',
                totalTasks: { $sum: 1 },
                completedTasks: {
                  $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
                },
                activeTasks: {
                  $sum: { $cond: [{ $ne: ['$status', 'completed'] }, 1, 0] }
                }
              }
            },
            {
              $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'employee'
              }
            },
            { $unwind: { path: '$employee', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 1,
                name: { $ifNull: ['$employee.name', 'Unknown'] },
                email: { $ifNull: ['$employee.email', ''] },
                totalTasks: 1,
                completedTasks: 1,
                activeTasks: 1
              }
            },
            { $sort: { activeTasks: -1 } }
          ]
        }
      }
    ]);

    const statusSummary = {
      total: 0,
      pending: 0,
      'in-progress': 0,
      'under-review': 0,
      completed: 0
    };

    result.byStatus.forEach((item) => {
      statusSummary[item._id] = item.count;
      statusSummary.total += item.count;
    });

    const payload = {
      statusSummary,
      byPriority: result.byPriority,
      overdue: result.overdueCount[0]?.count || 0,
      employeeWorkload: result.employeeWorkload
    };

    await setCachedStats(payload, 300);
    res.status(200).json({ ...payload, source: 'mongodb' });
  } catch (err) {
    next(err);
  }
};