const express = require('express');
const { auth } = require('../middleware/auth');
const Task = require('../models/Task');
const Project = require('../models/Project');
const router = express.Router();

// Create a new task
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, project: projectId, assignedTo, priority, dueDate } = req.body;

    // Check if user has access to the project
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to create tasks in this project' });
    }

    const task = new Task({
      title,
      description,
      project: projectId,
      assignedTo,
      createdBy: req.user.id,
      priority,
      dueDate
    });

    await task.save();

    // Add task to project's tasks array
    await Project.findByIdAndUpdate(projectId, {
      $push: { tasks: task._id }
    });

    res.status(201).json({ task });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all tasks for a specific project
router.get('/project/:projectId', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to access tasks in this project' });
    }

    const tasks = await Task.find({ project: req.params.projectId })
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get a specific task
router.get('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .populate('project', 'title');

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Check if user has access to the project that contains this task
    const project = await Project.findById(task.project);
    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to access this task' });
    }

    res.json({ task });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update a task
router.put('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Check if user has access to the project that contains this task
    const project = await Project.findById(task.project);
    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to update this task' });
    }

    // Only allow the creator, assignee, or project owner to update the task
    const canUpdate = task.createdBy.toString() === req.user.id.toString() ||
      (task.assignedTo && task.assignedTo.toString() === req.user.id.toString()) ||
      project.owner.toString() === req.user.id.toString();

    if (!canUpdate) {
      return res.status(401).json({ message: 'Not authorized to update this task' });
    }

    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    )
    .populate('assignedTo', 'name email')
    .populate('createdBy', 'name email');

    res.json({ task: updatedTask });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete a task
router.delete('/:id', auth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Check if user has access to the project that contains this task
    const project = await Project.findById(task.project);
    const hasAccess = project.owner.toString() === req.user.id.toString();

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to delete this task' });
    }

    // Remove task from project's tasks array
    await Project.findByIdAndUpdate(task.project, {
      $pull: { tasks: task._id }
    });

    await Task.findByIdAndDelete(req.params.id);

    res.json({ message: 'Task removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update task status
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body;
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Check if user has access to the project that contains this task
    const project = await Project.findById(task.project);
    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to update this task' });
    }

    // Only allow the assignee or project owner to update status
    const canUpdateStatus = (task.assignedTo && task.assignedTo.toString() === req.user.id.toString()) ||
      project.owner.toString() === req.user.id.toString();

    if (!canUpdateStatus) {
      return res.status(401).json({ message: 'Not authorized to update task status' });
    }

    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      { 
        status,
        ...(status === 'completed' ? { completedAt: new Date() } : {})
      },
      { new: true }
    )
    .populate('assignedTo', 'name email')
    .populate('createdBy', 'name email');

    res.json({ task: updatedTask });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;