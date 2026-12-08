# StudyMate

StudyMate is a student study planner built with plain HTML, CSS and vanilla JavaScript, a Node.js built-in HTTP server, and MongoDB through the official MongoDB Node.js driver. It includes a dashboard, task CRUD, calendar, subject management, progress reports, account settings, and a protected session-based login.

## Requirements

- Node.js 20.6 or newer and npm
- MongoDB Community Server running locally, or a MongoDB connection string

Install the current Node.js LTS release from [nodejs.org](https://nodejs.org/) and MongoDB Community Server from [mongodb.com/try/download/community](https://www.mongodb.com/try/download/community). In the MongoDB installer, enable installation as a Windows service. Restart VS Code after installing Node.js, then verify the terminal can find both commands:

```powershell
node --version
npm.cmd --version
```

## Setup on Windows

1. Open this project folder in VS Code and open **Terminal - New Terminal**.
2. Install dependencies:

   ```powershell
   npm.cmd install
   ```

3. Configure MongoDB. For a local MongoDB installation, check and start its Windows service in an elevated PowerShell terminal:

   ```powershell
   Get-Service MongoDB
   Start-Service MongoDB
   ```

   If you installed MongoDB without a service, create a data directory with `New-Item -ItemType Directory -Force "$env:USERPROFILE\mongodb-data"` and start `mongod --dbpath "$env:USERPROFILE\mongodb-data"` in a separate terminal. Keep that terminal running. The default database URL is `mongodb://127.0.0.1:27017/studymate`. For MongoDB Atlas, use its connection string instead.
4. Create the local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

   Generate a private random secret in PowerShell with `$bytes = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes); [Convert]::ToBase64String($bytes)`, then set that value as `SESSION_SECRET` in `.env`. Keep `.env` private and do not commit it.
5. Start the server:

   ```powershell
   npm.cmd start
   ```

6. Open [http://localhost:3000](http://localhost:3000) in a browser. The Node.js server serves the frontend; Live Server is not needed.

If port 3000 is already in use, start the app on another port in the VS Code PowerShell terminal:

```powershell
$env:PORT = "3100"
npm.cmd start
```

Then open [http://localhost:3100](http://localhost:3100).

Passwords are stored as bcrypt hashes. Sessions are held server-side and use an HttpOnly, SameSite=Strict cookie. In production, set `NODE_ENV=production` and serve the app over HTTPS so the cookie's Secure flag is enabled.

The initial demo login is:

- Username: `student`
- Password: `study@123`

Default subjects are created for the student account on startup. Subjects can be added, renamed, and removed from the **Subjects** page; renaming a subject also updates its saved tasks.

## Features

- Dashboard metrics, upcoming deadlines, recent tasks, and weekly activity
- Create, edit, search, filter, sort, complete, and delete study tasks with due dates and times
- Manage the default and custom subjects used by your study plan
- Monthly calendar with selectable due dates and task details
- Overall and subject-level completion progress
- Username and password settings
- Protected APIs and user-scoped MongoDB records

## API

Authentication: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/profile`, `PUT /api/auth/profile`.

Tasks: `GET /api/tasks`, `POST /api/tasks`, `GET /api/tasks/:id`, `PUT /api/tasks/:id`, `PATCH /api/tasks/:id/status`, `DELETE /api/tasks/:id`. List filters include `search`, `subject`, `priority`, and `status`.

Subjects: `GET /api/subjects`, `POST /api/subjects`, `PUT /api/subjects/:id`, `DELETE /api/subjects/:id`.

Reports: `GET /api/dashboard` and `GET /api/progress`.
