const express = require('express');
const { auth } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Document = require('../models/Document');
const Project = require('../models/Project');
const router = express.Router();

// Set up multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Upload a document
router.post('/', auth, upload.single('file'), async (req, res) => {
  try {
    const { title, description, projectId, accessLevel } = req.body;

    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    // Check if user has access to the project
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      // Clean up the uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(401).json({ message: 'Not authorized to upload documents to this project' });
    }

    const document = new Document({
      title,
      description,
      project: projectId,
      uploadedBy: req.user.id,
      fileName: req.file.filename,
      filePath: req.file.path,
      fileSize: req.file.size,
      fileType: req.file.mimetype,
      accessLevel: accessLevel || 'team'
    });

    await document.save();

    // Add document to project's documents array
    await Project.findByIdAndUpdate(projectId, {
      $push: { documents: document._id }
    });

    res.status(201).json({ document });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all documents for a specific project
router.get('/project/:projectId', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to access documents in this project' });
    }

    const documents = await Document.find({ project: req.params.projectId })
      .populate('uploadedBy', 'name email')
      .populate('sharedWith', 'name email')
      .sort({ createdAt: -1 });

    res.json({ documents });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get a specific document
router.get('/:id', auth, async (req, res) => {
  try {
    const document = await Document.findById(req.params.id)
      .populate('uploadedBy', 'name email')
      .populate('project', 'title');

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Check if user has access to the project that contains this document
    const project = await Project.findById(document.project);
    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to access this document' });
    }

    res.json({ document });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Download a document
router.get('/download/:id', auth, async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Check if user has access to the project that contains this document
    const project = await Project.findById(document.project);
    const hasAccess = project.owner.toString() === req.user.id.toString() ||
      project.members.some(member => member.user.toString() === req.user.id.toString());

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to download this document' });
    }

    // Check if file exists
    if (!fs.existsSync(document.filePath)) {
      return res.status(404).json({ message: 'File not found' });
    }

    res.download(document.filePath, document.fileName);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Share document with users
router.post('/:id/share', auth, async (req, res) => {
  try {
    const { userIds } = req.body;
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Check if user has access to the project that contains this document
    const project = await Project.findById(document.project);
    const hasAccess = document.uploadedBy.toString() === req.user.id.toString() ||
      project.owner.toString() === req.user.id.toString();

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to share this document' });
    }

    // Add users to sharedWith array
    await Document.findByIdAndUpdate(req.params.id, {
      $addToSet: { sharedWith: { $each: userIds } }
    });

    const updatedDocument = await Document.findById(req.params.id)
      .populate('uploadedBy', 'name email')
      .populate('sharedWith', 'name email');

    res.json({ document: updatedDocument });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete a document
router.delete('/:id', auth, async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Check if user has access to the project that contains this document
    const project = await Project.findById(document.project);
    const hasAccess = document.uploadedBy.toString() === req.user.id.toString() ||
      project.owner.toString() === req.user.id.toString();

    if (!hasAccess) {
      return res.status(401).json({ message: 'Not authorized to delete this document' });
    }

    // Remove file from filesystem
    if (fs.existsSync(document.filePath)) {
      fs.unlinkSync(document.filePath);
    }

    // Remove document from project's documents array
    await Project.findByIdAndUpdate(document.project, {
      $pull: { documents: document._id }
    });

    await Document.findByIdAndDelete(req.params.id);

    res.json({ message: 'Document removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;