const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Project = require('./models/Project');

// Mock database store
let mockUsers = [];
let mockProjects = [];

const initMockData = () => {
  // Create a mock admin user if not exists
  const existingAdmin = mockUsers.find(user => user.email === 'admin@example.com');
  
  if (!existingAdmin) {
    const hashedPassword = 'admin123'; // Plain text since bcrypt won't work without DB
    
    const adminUser = {
      _id: 'mock_admin_id',
      name: 'Admin User',
      email: 'admin@example.com',
      password: hashedPassword,
      role: 'admin',
      createdAt: new Date().toISOString(),
      avatar: ''
    };
    
    mockUsers.push(adminUser);
    console.log('Mock admin user created: admin@example.com / admin123');
  } else {
    console.log('Mock admin user already exists');
  }

  // Create a mock manager user if not exists
  const existingManager = mockUsers.find(user => user.email === 'manager@example.com');
  
  if (!existingManager) {
    const hashedPassword = 'manager123';
    
    const managerUser = {
      _id: 'mock_manager_id',
      name: 'Manager User',
      email: 'manager@example.com',
      password: hashedPassword,
      role: 'manager',
      createdAt: new Date().toISOString(),
      avatar: ''
    };
    
    mockUsers.push(managerUser);
    console.log('Mock manager user created: manager@example.com / manager123');
  }

  return { mockUsers, mockProjects };
};

module.exports = { initMockData, mockUsers, mockProjects };