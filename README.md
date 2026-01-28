# Project Management System

A full-stack project management application built with Node.js, Express, MongoDB, and React. This system enables organized project planning, execution, and collaboration through a centralized platform for efficient project management and team coordination.

## Features

- **User Authentication**: Secure registration and login system with JWT tokens
- **Project Management**: Create, update, and manage projects with deadlines and priorities
- **Task Management**: Assign, track, and update tasks with status tracking
- **Document Sharing**: Upload, share, and download project documents
- **Team Collaboration**: Add members to projects and assign roles
- **Real-time Updates**: Live status updates for tasks and projects

## Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Frontend**: React.js with React Router
- **Authentication**: JSON Web Tokens (JWT)
- **File Upload**: Multer
- **Styling**: CSS

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd project-management-system
```

2. Install backend dependencies:
```bash
npm install
```

3. Install frontend dependencies:
```bash
cd client
npm install
```

4. Go back to the main directory:
```bash
cd ..
```

5. Create a `.env` file in the root directory with the following content:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/project_management
JWT_SECRET=your_jwt_secret_key_here
NODE_ENV=development
```

## Running the Application

1. Make sure MongoDB is running on your system

2. Start the backend server:
```bash
npm run dev
```

3. In a new terminal, start the frontend development server:
```bash
cd client
npm start
```

The application will be available at `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login a user

### Users
- `GET /api/users/profile` - Get current user profile
- `PUT /api/users/profile` - Update user profile
- `GET /api/users` - Get all users

### Projects
- `POST /api/projects` - Create a new project
- `GET /api/projects` - Get all projects for the authenticated user
- `GET /api/projects/:id` - Get a specific project
- `PUT /api/projects/:id` - Update a project
- `DELETE /api/projects/:id` - Delete a project
- `POST /api/projects/:id/members` - Add a member to a project

### Tasks
- `POST /api/tasks` - Create a new task
- `GET /api/tasks/project/:projectId` - Get all tasks for a project
- `GET /api/tasks/:id` - Get a specific task
- `PUT /api/tasks/:id` - Update a task
- `DELETE /api/tasks/:id` - Delete a task
- `PUT /api/tasks/:id/status` - Update task status

### Documents
- `POST /api/documents` - Upload a document
- `GET /api/documents/project/:projectId` - Get all documents for a project
- `GET /api/documents/:id` - Get a specific document
- `GET /api/documents/download/:id` - Download a document
- `POST /api/documents/:id/share` - Share document with users
- `DELETE /api/documents/:id` - Delete a document

## Project Structure

```
project-management-system/
├── models/
│   ├── User.js
│   ├── Project.js
│   ├── Task.js
│   └── Document.js
├── routes/
│   ├── auth.js
│   ├── users.js
│   ├── projects.js
│   ├── tasks.js
│   └── documents.js
├── middleware/
│   └── auth.js
├── uploads/ (created automatically for document storage)
├── client/ (React frontend)
├── server.js
├── package.json
└── .env
```

## Database Schema

### User Model
- `_id`: ObjectId
- `name`: String (required)
- `email`: String (required, unique)
- `password`: String (required)
- `avatar`: String (optional)
- `role`: String (enum: admin, manager, member)
- `projects`: [ObjectId] (references Project)
- `createdAt`: Date

### Project Model
- `_id`: ObjectId
- `title`: String (required)
- `description`: String (required)
- `owner`: ObjectId (reference to User, required)
- `members`: Array of objects with user and role
- `status`: String (enum: not-started, in-progress, completed)
- `startDate`: Date
- `endDate`: Date
- `priority`: String (enum: low, medium, high)
- `tasks`: [ObjectId] (references Task)
- `documents`: [ObjectId] (references Document)
- `createdAt`: Date
- `updatedAt`: Date

### Task Model
- `_id`: ObjectId
- `title`: String (required)
- `description`: String
- `project`: ObjectId (reference to Project, required)
- `assignedTo`: ObjectId (reference to User)
- `createdBy`: ObjectId (reference to User, required)
- `status`: String (enum: todo, in-progress, review, completed)
- `priority`: String (enum: low, medium, high)
- `dueDate`: Date
- `completedAt`: Date
- `attachments`: Array of attachment objects
- `comments`: Array of comment objects
- `createdAt`: Date
- `updatedAt`: Date

### Document Model
- `_id`: ObjectId
- `title`: String (required)
- `description`: String
- `project`: ObjectId (reference to Project, required)
- `uploadedBy`: ObjectId (reference to User, required)
- `fileName`: String (required)
- `filePath`: String (required)
- `fileSize`: Number
- `fileType`: String
- `sharedWith`: [ObjectId] (references User)
- `version`: String
- `accessLevel`: String (enum: public, private, team)
- `createdAt`: Date
- `updatedAt`: Date

## Contributing

1. Fork the repository
2. Create a new branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Commit your changes (`git commit -m 'Add some amazing feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

## License

This project is licensed under the MIT License.