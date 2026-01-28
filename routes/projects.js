const express = require('express');
const auth = require('../middleware/auth');
const Project = require('../models/Project');
const User = require('../models/User');
const router = express.Router();

// Create a new project
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, startDate, endDate, priority } = req.body;

    const project = new Project({
      title,
      description,
      owner: req.user.id,
      startDate,
      endDate,
      priority
    });

    // Add project to owner's projects array
    await User.findByIdAndUpdate(req.user.id, {
      $push: { projects: project._id }
    });

    await project.save();
    res.status(201).json({ project });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all projects for the logged in user
router.get('/', auth, async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { owner: req.user.id },
        { 'members.user': req.user.id }
      ]
    })
    .populate('owner', 'name email')
    .populate('members.user', 'name email')
    .sort({ createdAt: -1 });

    res.json({ projects });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get a specific project by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .populate('tasks', 'title status priority dueDate')
      .populate('documents', 'title fileName uploadedBy createdAt');

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user has access to this project
    const hasAccess = project.owner._id.toString() === req.user.id.toString() ||
      project.members.some(member => member.user._id.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to access this project' });
    }

    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update a project
router.put('/:id', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the owner
    if (project.owner.toString() !== req.user.id.toString()) {
      return res.status(401).json({ message: 'Not authorized to update this project' });
    }

    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    )
    .populate('owner', 'name email')
    .populate('members.user', 'name email');

    res.json({ project: updatedProject });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete a project
router.delete('/:id', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the owner
    if (project.owner.toString() !== req.user.id.toString()) {
      return res.status(401).json({ message: 'Not authorized to delete this project' });
    }

    // Remove project from all users' projects arrays
    await User.updateMany(
      { projects: project._id },
      { $pull: { projects: project._id } }
    );

    await Project.findByIdAndDelete(req.params.id);

    res.json({ message: 'Project removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Add a member to a project
router.post('/:id/members', auth, async (req, res) => {
  try {
    const { userId, role } = req.body;
    const projectId = req.params.id;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the owner or manager
    if (project.owner.toString() !== req.user.id.toString()) {
      return res.status(401).json({ message: 'Not authorized to add members to this project' });
    }

    // Check if user already exists in the project
    const existingMember = project.members.find(
      member => member.user.toString() === userId
    );

    if (existingMember) {
      return res.status(400).json({ message: 'User is already a member of this project' });
    }

    // Add member to project
    project.members.push({ user: userId, role: role || 'member' });
    await project.save();

    // Add project to user's projects array
    await User.findByIdAndUpdate(userId, {
      $push: { projects: projectId }
    });

    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;