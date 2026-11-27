# Daymark — Task Manager

A full-stack task management application built for a CRUD/database project.

## Features

- Create, read, update and delete tasks
- Task title, description, due date, priority and status
- Mark tasks as completed or move them back to To do
- Search tasks and filter by status
- Sort by due date, recently added or priority
- Backend validation for required fields and input lengths
- Persistent SQLite database stored locally in `data/tasks.sqlite`
- Responsive dashboard UI

## Tech stack

- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Node.js and Express
- Database: SQLite using `sql.js`

## Requirements

Install Node.js (LTS version recommended).

## Run locally

1. Open this folder in VS Code.
2. Open the integrated terminal in this folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the server:

   ```bash
   npm start
   ```

5. Open `http://localhost:3000` in your browser.

The SQLite database is created automatically at `data/tasks.sqlite` the first time the server starts. Changes are saved to this file.

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/tasks` | Get all tasks |
| POST | `/api/tasks` | Create a task |
| PUT | `/api/tasks/:id` | Update a task |
| DELETE | `/api/tasks/:id` | Delete a task |
| GET | `/api/health` | Check server status |

### Example request body

```json
{
  "title": "Finish internship task",
  "description": "Build and test the CRUD task manager.",
  "dueDate": "2026-11-30",
  "priority": "high",
  "status": "pending"
}
```

## Validation

- Title is required and limited to 100 characters.
- Description is limited to 1,000 characters.
- Priority must be `low`, `medium` or `high`.
- Status must be `pending`, `in-progress` or `completed`.
- Invalid requests receive an HTTP 400 response.

## Database schema

The `tasks` table contains:

- `id` — integer primary key, auto-increment
- `title` — required task title
- `description` — task details
- `due_date` — optional due date (`YYYY-MM-DD`)
- `priority` — low, medium or high
- `status` — pending, in-progress or completed
- `created_at` — creation timestamp
- `updated_at` — last update timestamp
