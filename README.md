# Taskflow

A task management app with **real authentication** (signup/login, hashed
passwords, JWT sessions), roles (Admin / Manager / Member), task CRUD,
status + priority board, and team collaboration (comments, assignment).

This is a genuine full-stack app now: a small Express API (`backend/`) handles
auth and data, and the React app (`src/`) talks to it over HTTP.

## Run locally (VS Code) — two terminals needed

**Terminal 1 — start the backend API**
```
cd backend
npm install
npm run start
```
You should see: `Taskflow API running on http://localhost:4000`
(This also creates a `backend/db.json` file — your local database.)

**Terminal 2 — start the frontend**
```
npm install
npm run dev
```
Open the URL it prints (usually `http://localhost:5173`).

Both must be running at the same time for the app to work.

## Using it

- Click **Sign up**, enter a name, email, and password (6+ characters).
- The **first person to ever sign up becomes Admin** automatically. Everyone
  who signs up after that starts as a Member — the Admin can promote people
  to Manager/Admin from the Team page.
- Passwords are hashed with bcrypt before being stored; sessions use JWTs
  stored in your browser's localStorage.

## Notes on the database

`backend/db.json` is a plain JSON file acting as the database — good for
learning/demo purposes. To reset everything, stop the backend and delete
`backend/db.json`, then restart it (a fresh empty one is created automatically).

For a production app you'd swap this for a real database (PostgreSQL, MySQL,
MongoDB, or a BaaS like Supabase/Firebase) — ask Claude if you'd like that
upgrade.

## Deploy for free (get a real public link)

You now need to deploy **two things**: the backend and the frontend.

**Backend** — deploy `backend/` to a Node host, e.g. [Render](https://render.com)
(free tier) or [Railway](https://railway.app):
1. Push this project to a GitHub repo.
2. On Render: New → Web Service → point at the repo, root directory `backend`,
   build command `npm install`, start command `npm run start`.
3. Note the public URL it gives you, e.g. `https://taskflow-api.onrender.com`.

**Frontend** — deploy to [Vercel](https://vercel.com) or [Netlify](https://netlify.com):
1. Before deploying, update `BASE_URL` in `src/api.js` to your backend's
   public URL instead of `http://localhost:4000/api`.
2. Import the repo on Vercel (Vite preset) or drag the `dist/` folder
   (after `npm run build`) onto Netlify.

Ask Claude if you'd like help wiring up either deploy step.
