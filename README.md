# UsTogether — Private Couple Productivity & Planning Platform

UsTogether is a private, two-person MERN stack productivity and planning workspace where both partners share equal permissions to manage tasks, events, goals, habits, notes, bucket lists, wishlists, activity timelines, and weekly progress.

## Architecture

- **Frontend**: React (Vite), Tailwind CSS, React Router DOM, Axios, Lucide React, Socket.IO Client, React Hot Toast, date-fns, Recharts.
- **Backend**: Node.js, Express.js (MVC), MongoDB & Mongoose, JWT in HTTP-only cookies, bcryptjs, Socket.IO, Express Validator, Helmet, Express Rate Limit.

## Local Development

1. Configure environment variables:
   - Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` and a strong `JWT_SECRET`.
   - Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_URL=/api`).
2. Install dependencies:
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```
3. Run both backend (`http://localhost:5001`) and frontend (`http://localhost:5173`) together from the project root:
   ```bash
   npm run dev
   ```

## Onboarding Flow

1. User 1 registers at `/register` and creates a private workspace on `/workspace-setup`.
2. A single-use, 24-hour invitation code (and `/register?invite=CODE` link) is generated.
3. User 2 registers with that invitation code (or joins after signing in). Once 2 members are active, the workspace locks to those two members.

## Production Deployment

### Option A: Single Full-Stack Service (Render, Railway, Fly.io)
1. Build the frontend:
   ```bash
   npm run build
   ```
2. Set environment variables on the backend host:
   - `NODE_ENV=production`
   - `SERVE_FRONTEND=true`
   - `MONGO_URI=<your_mongodb_atlas_uri>`
   - `JWT_SECRET=<strong_random_secret>`
   - `CLIENT_URL=https://your-app-domain.com`
3. Start the server:
   ```bash
   npm start
   ```

### Option B: Split Frontend (Vercel/Netlify) + Backend (Render/Railway)
- **Backend**: Set `NODE_ENV=production`, `CLIENT_URL=https://your-frontend.vercel.app`, `COOKIE_SAME_SITE=none`, `MONGO_URI`, `JWT_SECRET`.
- **Frontend**: Set `VITE_API_URL=https://your-backend.onrender.com/api` and `VITE_SOCKET_URL=https://your-backend.onrender.com`, then run `npm --prefix frontend run build`.
