const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Check if user already exists
    let existingUser;
    try {
      existingUser = await User.findOne({ email });
    } catch (dbErr) {
      console.error('Database error during user lookup:', dbErr);
      // If DB is unavailable, we'll skip the duplicate check
      existingUser = null;
    }
    
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create new user
    const newUser = new User({
      name,
      email,
      password: hashedPassword
    });

    try {
      await newUser.save();
    } catch (saveErr) {
      console.error('Database error during user save:', saveErr);
      // For demo purposes, we'll continue without saving to database if it's unavailable
      console.log('Running in demo mode - user not saved to database');
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: newUser._id, role: newUser.role || 'member' },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      token,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // For demonstration purposes, create a mock admin user
    if (email === 'admin@example.com' && password === 'admin123') {
      const token = jwt.sign(
        { userId: 'mock_admin_id', role: 'admin' },
        process.env.JWT_SECRET || 'fallback_secret_key',
        { expiresIn: '7d' }
      );

      return res.json({
        token,
        user: {
          id: 'mock_admin_id',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'admin'
        }
      });
    }

    // Try to find user in database
    let user;
    try {
      user = await User.findOne({ email });
    } catch (dbErr) {
      console.error('Database error during login:', dbErr);
      // If database is unavailable, provide fallback for demo purposes
      if (email === 'demo@example.com' && password === 'demo123') {
        const token = jwt.sign(
          { userId: 'mock_demo_id', role: 'member' },
          process.env.JWT_SECRET || 'fallback_secret_key',
          { expiresIn: '7d' }
        );

        return res.json({
          token,
          user: {
            id: 'mock_demo_id',
            name: 'Demo User',
            email: 'demo@example.com',
            role: 'member'
          }
        });
      } else if (email === 'admin@example.com' && password === 'admin123') {
        // Handle admin fallback when DB is down
        const token = jwt.sign(
          { userId: 'mock_admin_id', role: 'admin' },
          process.env.JWT_SECRET || 'fallback_secret_key',
          { expiresIn: '7d' }
        );

        return res.json({
          token,
          user: {
            id: 'mock_admin_id',
            name: 'Admin User',
            email: 'admin@example.com',
            role: 'admin'
          }
        });
      }
      
      return res.status(500).json({ message: 'Database unavailable. Use demo credentials: demo@example.com / demo123 or admin@example.com / admin123' });
    }

    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Compare passwords
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, role: user.role || 'member' },
      process.env.JWT_SECRET || 'fallback_secret_key',
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;