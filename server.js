const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files from the public folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Import Routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const projectRoutes = require('./routes/projects');
const taskRoutes = require('./routes/tasks');
const documentRoutes = require('./routes/documents');
const eventRoutes = require('./routes/events');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/events', eventRoutes);

// Connect to MongoDB with optimized timeout
const connectDB = async () => {
  try {
    // Attempt to connect with faster timeout and optimized options
    const options = {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 1000, // 1 second timeout
      socketTimeoutMS: 1000, // 1 second timeout
      connectTimeoutMS: 1000, // 1 second connect timeout
      maxPoolSize: 5, // Maintain up to 5 socket connections
      bufferCommands: false, // Disable mongoose buffering
      family: 4 // Use IPv4 only
    };
    
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/project_management', options);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection error:', err);
    console.log('Running in memory-only mode');
    // Continue without database connection
  }
};

connectDB();

// Handle MongoDB connection events
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});