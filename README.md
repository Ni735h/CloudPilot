# CloudPilot – Cloud-Based Document Management System

A full-stack document management system built with **FastAPI, PostgreSQL, React, and AWS S3-compatible storage**. CloudPilot provides secure document uploads, downloads, previews, user authentication, role-based access control, and administrative document management.

The project demonstrates practical Python backend development, cloud storage integration, database management, authentication, and Linux-based deployment concepts.

## Project Overview

CloudPilot allows users to securely manage their documents through a web dashboard.

Users can:
- Register and log in securely.
- Upload and manage documents.
- Preview supported documents.
- Download and delete their own documents.
- View their document storage dashboard.

Administrators can:
- View documents belonging to regular users.
- Download and delete user documents.
- Manage users and their account access.

## Tech Stack

| Category | Technologies |
|---|---|
| Backend | Python, FastAPI |
| Frontend | React, JavaScript |
| Database | PostgreSQL, SQLAlchemy |
| Authentication | JWT |
| Password Security | pwdlib password hashing |
| Cloud Storage | AWS S3-compatible storage |
| Local AWS Simulation | Moto |
| Authorization | Role-Based Access Control |
| Infrastructure | Docker |
| Server Management | Linux, Nginx, systemd |
| API Documentation | Swagger UI |

## Architecture

```text
                  ┌──────────────────────┐
                  │    React Frontend    │
                  │    Dashboard UI      │
                  └──────────┬───────────┘
                             │
                         REST API
                             │
                  ┌──────────▼───────────┐
                  │    FastAPI Backend  │
                  │                      │
                  │  Authentication      │
                  │  Authorization       │
                  │  Document Management │
                  └───────┬───────┬──────┘
                          │       │
                 ┌────────▼──┐ ┌──▼────────────┐
                 │ PostgreSQL│ │ S3-Compatible  │
                 │ Database  │ │ Object Storage │
                 └───────────┘ └───────────────┘
```

## Key Features

### 1. Authentication and Security
- User registration and login.
- JWT-based authentication.
- Secure password hashing.
- Protected API endpoints.
- Role-based authorization.
- Active account validation.

### 2. Document Management
- Upload multiple documents.
- Download documents.
- Delete documents.
- Preview supported files.
- Store document metadata in PostgreSQL.
- Store document objects in S3-compatible storage.

### 3. User-Based Access Control
- Users can access their own documents.
- Administrators can access regular users' documents.
- Administrative endpoints are protected by role checks.
- Users cannot access another user's documents through normal document endpoints.

### 4. Cloud Storage Integration
- S3-compatible object storage integration.
- Upload, download and delete operations.
- Local S3 testing using Moto.
- Configurable storage endpoint.

### 5. Dashboard
- Document listing.
- Search and filtering.
- Document categories.
- Storage overview.
- Document preview and download actions.
- Administrative document management.

## Project Structure

```text
CloudPilot/
│
├── app/
│   ├── models/
│   │   ├── user.py
│   │   └── document.py
│   │
│   ├── routes/
│   │   ├── auth.py
│   │   ├── documents.py
│   │   └── admin.py
│   │
│   ├── services/
│   │   ├── iam_service.py
│   │   └── s3_service.py
│   │
│   ├── database.py
│   ├── dependencies.py
│   ├── security.py
│   └── main.py
│
├── frontend/
│   └── React application
│
├── iam/
│   ├── s3_policy.json
│   └── admin_s3_policy.json
│
├── .github/
├── Dockerfile
├── .dockerignore
├── .gitignore
├── requirements.txt
├── test_s3.py
└── README.md
```

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register a new user |
| POST | `/auth/login` | Authenticate user |
| GET | `/auth/me` | Get current user |

### Documents

| Method | Endpoint | Description |
|---|---|---|
| GET | `/documents/` | List own documents |
| POST | `/documents/upload` | Upload a document |
| GET | `/documents/{id}/download` | Download a document |
| DELETE | `/documents/{id}` | Delete a document |

### Administration

| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/documents` | List regular users' documents |
| GET | `/admin/documents/{id}/download` | Download a user's document |
| DELETE | `/admin/documents/{id}` | Delete a user's document |
| GET | `/admin/users` | Manage user accounts |

For the complete interactive API documentation, open `/docs` after starting the backend.

## AWS Concepts Demonstrated

CloudPilot is designed around AWS cloud architecture concepts.

| AWS Service | Project Use |
|---|---|
| Amazon EC2 | Backend hosting concept |
| Amazon S3 | Document and object storage |
| Amazon RDS | Managed PostgreSQL concept |
| AWS IAM | Access policy concepts |
| Amazon CloudWatch | Monitoring concept |

**Note:** Local development uses Moto to simulate S3-compatible storage. The project is not claiming a production AWS deployment of these services.

## Local Development Setup

### Prerequisites

- Python 3.11+
- Node.js and npm
- PostgreSQL
- Docker Desktop
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Ni735h/CloudPilot.git
cd CloudPilot
```

### 2. Backend setup

Create and activate a virtual environment:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```powershell
pip install -r requirements.txt
```

### 3. Environment configuration

Create a `.env` file in the project root.

Configure the following variables with your own local credentials:

```env
DATABASE_URL=your_postgresql_connection_string
S3_ENDPOINT_URL=http://127.0.0.1:5000
JWT_SECRET_KEY=your_secure_random_secret
```

Never commit your `.env` file or expose real credentials.

Ensure PostgreSQL and your S3-compatible storage service are running before starting the backend.

### 4. Start the backend

```powershell
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 5. Start the frontend

Open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the frontend at:

```text
http://localhost:5173
```

### 6. API documentation

```text
http://localhost:8000/docs
```

The backend and frontend ports may need adjustment depending on your local Docker and environment configuration.

## Security Considerations

- Passwords are stored as hashes, not plaintext.
- JWT secrets are loaded from environment variables.
- API endpoints use authentication and authorization checks.
- User documents are isolated by ownership.
- Sensitive environment files are excluded from Git.
- Administrative operations require appropriate privileges.

## Future Improvements

- Production AWS S3 integration.
- AWS EC2 deployment.
- Amazon RDS integration.
- CloudWatch monitoring and logging.
- Automated CI/CD pipeline.
- Document sharing with permission controls.
- Improved automated backend test coverage.

## Learning Outcomes

This project helped me gain practical experience with:

- Building REST APIs using FastAPI.
- Designing backend application architecture.
- Working with PostgreSQL and SQLAlchemy.
- Implementing JWT authentication.
- Building role-based access control.
- Integrating S3-compatible object storage.
- Working with Docker and Linux services.
- Connecting a React frontend to a Python backend.

## Author

**Nitesh Kanojiya**

GitHub: [Ni735h](https://github.com/Ni735h)

---

*CloudPilot is a learning and portfolio project demonstrating backend development and cloud integration concepts.*