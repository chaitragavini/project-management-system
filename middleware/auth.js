const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Project = require('../models/Project');

// In-memory mock users for when MongoDB is not available
const mockUsers = [
  {
    _id: 'mock_admin_id',
    name: 'Admin User',
    email: 'admin@example.com',
    password: 'admin123',
    role: 'admin',
    createdAt: new Date().toISOString(),
    avatar: ''
  },
  {
    _id: 'mock_manager_id',
    name: 'Manager User',
    email: 'manager@example.com',
    password: 'manager123',
    role: 'manager',
    createdAt: new Date().toISOString(),
    avatar: ''
  }
];

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key');
    
    let user;
    try {
      user = await User.findById(decoded.userId).select('-password');
    } catch (dbErr) {
      // If database is not available, use mock users
      user = mockUsers.find(u => u._id === decoded.userId);
      if (!user) {
        return res.status(401).json({ message: 'Token is not valid' });
      }
    }
    
    if (!user) {
      return res.status(401).json({ message: 'Token is not valid' });
    }

    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

const ownerOnly = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key');
    
    let user;
    try {
      user = await User.findById(decoded.userId).select('-password');
    } catch (dbErr) {
      // If database is not available, use mock users
      user = mockUsers.find(u => u._id === decoded.userId);
      if (!user) {
        return res.status(401).json({ message: 'Token is not valid' });
      }
    }
    
    if (!user) {
      return res.status(401).json({ message: 'Token is not valid' });
    }

    req.user = user;
    
    // Check if user is the owner of the project
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    if (project.owner.toString() !== user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. You must be the project owner.' });
    }
    
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

const teamMemberOnly = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key');
    
    let user;
    try {
      user = await User.findById(decoded.userId).select('-password');
    } catch (dbErr) {
      // If database is not available, use mock users
      user = mockUsers.find(u => u._id === decoded.userId);
      if (!user) {
        return res.status(401).json({ message: 'Token is not valid' });
      }
    }
    
    if (!user) {
      return res.status(401).json({ message: 'Token is not valid' });
    }

    req.user = user;
    
    // Check if user is the owner or a team member
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }
    
    const isOwner = project.owner.toString() === user._id.toString();
    const isMember = project.members.some(member => member.user.toString() === user._id.toString());
    
    if (!isOwner && !isMember) {
      return res.status(403).json({ message: 'Access denied. You must be a project owner or team member.' });
    }
    
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

module.exports = {
  auth,
  ownerOnly,
  teamMemberOnly
};