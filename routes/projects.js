const express = require('express');
const router = express.Router();
const Project = require('../models/Project');
const Task = require('../models/Task');
const Document = require('../models/Document');
const { auth, ownerOnly, teamMemberOnly } = require('../middleware/auth');

// In-memory storage for projects when MongoDB is not available
let mockProjects = [
  {
    _id: 'mock1',
    title: 'Welcome to Project Manager',
    description: 'This is a sample project to demonstrate the application. You can create your own projects!',
    owner: { _id: 'mock_admin_id', name: 'Admin User', email: 'admin@example.com' },
    members: [],
    status: 'pending',
    priority: 'medium',
    tasks: [],
    documents: [],
    createdAt: new Date().toISOString(),
    startDate: new Date().toISOString(),
    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    __mock__: true
  }
];

// Create Project
router.post('/', auth, async (req, res) => {
  // Check if user is admin
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Admin only.' });
  }
  try {
    const projectData = {
      ...req.body,
      owner: req.user.userId,
      status: 'pending'  // Set initial status as pending for approval
    };
    
    let project;
    try {
      project = new Project(projectData);
      await project.save();
      
      // Populate owner details
      await project.populate('owner', 'name email');
    } catch (dbErr) {
      console.error('Database error during project creation:', dbErr);
      // In memory-only mode, create a mock project with a generated ID
      project = {
        _id: `mock_project_${Date.now()}`,
        ...projectData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        __mock__: true
      };
      // Add basic mock owner data
      if (req.user.__mock__) {
        project.owner = { name: req.user.name, email: req.user.email };
      } else {
        project.owner = { name: req.user.name, email: req.user.email };
      }
      // Store the mock project in our in-memory store
      mockProjects.push(project);
    }
    
    res.status(201).json({ project });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get all projects for user
router.get('/', auth, async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { owner: req.user.userId },
        { 'members.user': req.user.userId }
      ]
    })
    .populate('owner', 'name email')
    .populate('members.user', 'name email')
    .sort({ createdAt: -1 });
    
    res.json({ projects });
  } catch (err) {
    console.error('Database error fetching projects:', err);
    // Return mock projects when database is unavailable
    // Filter projects by the current user (either as owner or member)
    const userProjects = mockProjects.filter(project => 
      project.owner._id === req.user._id || 
      project.members?.some(member => member.user === req.user._id)
    );
    res.json({ 
      projects: userProjects.length > 0 ? userProjects : [{
        _id: 'mock1',
        title: 'Welcome to Project Manager',
        description: 'This is a sample project to demonstrate the application. You can create your own projects!',
        status: 'pending',
        priority: 'medium',
        owner: { name: req.user.name || 'Demo User', email: req.user.email || 'demo@example.com' },
        members: [],
        tasks: [],
        createdAt: new Date().toISOString(),
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        __mock__: true
      }]
    });
  }
});

// Get single project
router.get('/:id', teamMemberOnly, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .populate({
        path: 'tasks',
        populate: {
          path: 'assignedTo',
          select: 'name email'
        }
      })
      .populate({
        path: 'documents',
        populate: {
          path: 'uploadedBy',
          select: 'name email'
        }
      });
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    res.json({ project });
  } catch (err) {
    console.error('Database error fetching project:', err);
    // Return mock project when database is unavailable
    res.json({ 
      project: {
        _id: req.params.id,
        title: 'Sample Project',
        description: 'This is a sample project for demonstration purposes.',
        status: 'not-started',
        priority: 'medium',
        owner: { name: 'Demo User', email: 'demo@example.com' },
        members: [],
        tasks: [],
        documents: [],
        createdAt: new Date().toISOString(),
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        __mock__: true
      }
    });
  }
});

// Update project
router.put('/:id', ownerOnly, async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    )
    .populate('owner', 'name email')
    .populate('members.user', 'name email');
    
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    res.json({ project });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Complete project
router.put('/:id/complete', ownerOnly, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if project has tasks and all tasks are completed
    const tasks = await Task.find({ project: req.params.id });
    if (tasks.length === 0) {
      return res.status(400).json({ message: 'Project must have at least one task before completion' });
    }

    const allTasksCompleted = tasks.every(task => task.status === 'completed');
    if (!allTasksCompleted) {
      return res.status(400).json({ message: 'All tasks must be completed before project can be marked as completed' });
    }

    project.status = 'completed';
    project.completedAt = new Date();
    await project.save();

    // Populate for response
    await project.populate('owner', 'name email')
                  .populate('members.user', 'name email');

    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Reopen project
router.put('/:id/reopen', ownerOnly, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    project.status = 'in-progress';
    project.completedAt = null;
    await project.save();

    // Populate for response
    await project.populate('owner', 'name email')
                  .populate('members.user', 'name email');

    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete project
router.delete('/:id', ownerOnly, async (req, res) => {
  try {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    // Delete associated tasks and documents
    await Task.deleteMany({ project: req.params.id });
    await Document.deleteMany({ project: req.params.id });
    
    res.json({ message: 'Project deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Add member to project
router.post('/:id/members', ownerOnly, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    // Check if user is already a member
    const existingMember = project.members.find(m => m.user.toString() === req.body.userId);
    if (existingMember) {
      return res.status(400).json({ message: 'User is already a member of this project' });
    }
    
    project.members.push({
      user: req.body.userId,
      role: req.body.role || 'member'
    });
    
    await project.save();
    
    // Populate for response
    await project.populate('owner', 'name email')
                  .populate('members.user', 'name email');
    
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Remove member from project
router.delete('/:id/members/:memberId', ownerOnly, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    project.members = project.members.filter(m => m.user.toString() !== req.params.memberId);
    await project.save();
    
    // Populate for response
    await project.populate('owner', 'name email')
                  .populate('members.user', 'name email');
    
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all projects for admin (complete system view)
router.get('/all/projects', auth, async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin only.' });
    }

    const projects = await Project.find()
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .sort({ createdAt: -1 });
    
    res.json({ projects });
  } catch (err) {
    console.error('Database error fetching all projects:', err);
    // Return all mock projects when database is unavailable
    res.json({ 
      projects: mockProjects 
    });
  }
});

// Get pending projects for managers
router.get('/pending', auth, async (req, res) => {
  try {
    // Check if user is manager or admin
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Managers and admins only.' });
    }

    const projects = await Project.find({ status: 'pending' })
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });
    
    res.json({ projects });
  } catch (err) {
    console.error('Database error fetching pending projects:', err);
    // Return mock pending projects when database is unavailable
    res.json({ 
      projects: mockProjects.filter(project => project.status === 'pending')
    });
  }
});

// Get approved projects for managers
router.get('/approved', auth, async (req, res) => {
  try {
    // Check if user is manager or admin
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Managers and admins only.' });
    }

    const projects = await Project.find({ status: 'approved' })
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });
    
    res.json({ projects });
  } catch (err) {
    console.error('Database error fetching approved projects:', err);
    // Return mock approved projects when database is unavailable
    res.json({ 
      projects: mockProjects.filter(project => project.status === 'approved')
    });
  }
});

// Get rejected projects for managers
router.get('/rejected', auth, async (req, res) => {
  try {
    // Check if user is manager or admin
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Managers and admins only.' });
    }

    const projects = await Project.find({ status: 'rejected' })
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });
    
    res.json({ projects });
  } catch (err) {
    console.error('Database error fetching rejected projects:', err);
    // Return mock rejected projects when database is unavailable
    res.json({ 
      projects: mockProjects.filter(project => project.status === 'rejected')
    });
  }
});

// Approve or reject project (for managers/admins)
router.put('/:id/:action', auth, async (req, res) => {
  try {
    // Check if user is manager or admin
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Managers and admins only.' });
    }

    let project;
    try {
      project = await Project.findById(req.params.id);
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }

      if (req.params.action === 'approve') {
        project.status = 'approved';
      } else if (req.params.action === 'reject') {
        project.status = 'rejected';
      } else {
        return res.status(400).json({ message: 'Invalid action. Use "approve" or "reject".' });
      }

      project.reviewedBy = req.user.userId;
      project.reviewedAt = new Date();
      
      await project.save();

      // Populate for response
      await project.populate('owner', 'name email')
                    .populate('members.user', 'name email')
                    .populate('reviewedBy', 'name email');
    } catch (dbErr) {
      console.error('Database error during project approval/rejection:', dbErr);
      // In memory-only mode, handle mock project
      // First, find and update the project in our mock storage
      const projectIndex = mockProjects.findIndex(p => p._id === req.params.id);
      if (projectIndex !== -1) {
        mockProjects[projectIndex].status = req.params.action === 'approve' ? 'approved' : 'rejected';
        mockProjects[projectIndex].reviewedBy = { name: req.user.name, email: req.user.email };
        mockProjects[projectIndex].reviewedAt = new Date().toISOString();
        project = mockProjects[projectIndex];
      } else {
        // If not found in mock storage, create a new mock project
        project = {
          _id: req.params.id,
          title: 'Mock Project',
          description: 'Mock project for memory-only mode',
          status: req.params.action === 'approve' ? 'approved' : 'rejected',
          reviewedBy: { name: req.user.name, email: req.user.email },
          reviewedAt: new Date().toISOString(),
          owner: { name: 'Mock Owner', email: 'mock@example.com' },
          __mock__: true
        };
        mockProjects.push(project);
      }
    }

    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Review project with feedback (for managers)
router.put('/:id/review', auth, async (req, res) => {
  try {
    // Check if user is manager or admin
    if (req.user.role !== 'manager' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Managers and admins only.' });
    }

    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    if (req.body.status) {
      project.status = req.body.status;
    }
    if (req.body.feedback) {
      project.feedback = req.body.feedback;
    }
    
    project.reviewedBy = req.user.userId;
    project.reviewedAt = new Date();
    
    await project.save();

    // Populate for response
    await project.populate('owner', 'name email')
                  .populate('members.user', 'name email')
                  .populate('reviewedBy', 'name email');

    res.json({ project });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;