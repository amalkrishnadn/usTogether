import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';

import connectDB from './config/db.js';
import Workspace from './models/workspaceModel.js';
import Task from './models/taskModel.js';
import HabitLog from './models/habitLogModel.js';
import Notification from './models/notificationModel.js';
import Checkin from './models/checkinModel.js';
import Memory from './models/memoryModel.js';
import ShoppingItem from './models/shoppingItemModel.js';
import PushSubscription from './models/pushSubscriptionModel.js';
import TaskRepeatSeries from './models/taskRepeatSeriesModel.js';
import { FinanceBudget, FinanceExpense, FinanceSavingsGoal, PersonalFinanceBudget, PersonalFinanceExpense, PersonalFinanceSavingsGoal } from './models/financeModels.js';
import authRoutes from './routes/authRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import habitRoutes from './routes/habitRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import noteRoutes from './routes/noteRoutes.js';
import bucketRoutes from './routes/bucketRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import financeRoutes from './routes/financeRoutes.js';
import togetherRoutes from './routes/togetherRoutes.js';
import shoppingRoutes from './routes/shoppingRoutes.js';
import recapRoutes from './routes/recapRoutes.js';
import pushRoutes from './routes/pushRoutes.js';
import { initSocket } from './sockets/socket.js';
import { startPushBatchWorker } from './utils/pushBatch.js';
import { sanitizeRequest } from './middleware/sanitizeMiddleware.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

dotenv.config({ path: new URL('./.env', import.meta.url) });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5001;
const rawClientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
const allowedOrigins = rawClientUrl
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const CLIENT_URL =
  allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins;

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security & request parsing middleware
app.use(helmet());
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(sanitizeRequest);

// Rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 30 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 300 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', apiLimiter);
// Only credential attempts consume the tighter authentication budget.
// Session reads/profile/logout still use the general API limiter.
app.use(['/api/auth/login', '/api/auth/register', '/api/auth/password'], authLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    status: dbReady ? 'ok' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/bucket', bucketRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/together', togetherRoutes);
app.use('/api/shopping', shoppingRoutes);
app.use('/api/recap', recapRoutes);
app.use('/api/push', pushRoutes);

// Optional single-service production static frontend serving
if (process.env.SERVE_FRONTEND === 'true') {
  const distPath = path.resolve(__dirname, '../frontend/dist');
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Error handling
app.use(notFound);
app.use(errorHandler);

// Socket.IO initialization
initSocket(server, CLIENT_URL);

let stopPushWorker = () => {};
const startServer = async () => {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    console.error('Missing required MONGO_URI or JWT_SECRET in environment.');
    process.exit(1);
  }

  await connectDB();
  await Promise.all([
    Workspace.init(),
    Task.init(),
    HabitLog.init(),
    Notification.init(),
    // Initialize indexes on new collections before accepting writes. No
    // migrations or data backfills; existing record schemas stay compatible.
    Checkin.init(), Memory.init(), ShoppingItem.init(), PushSubscription.init(),
    TaskRepeatSeries.init(), FinanceBudget.init(), FinanceExpense.init(), FinanceSavingsGoal.init(),
    PersonalFinanceBudget.init(), PersonalFinanceExpense.init(), PersonalFinanceSavingsGoal.init(),
  ]);

  server.listen(PORT, () => {
    console.log(`UsTogether server listening on port ${PORT}`);
    stopPushWorker = startPushBatchWorker();
  });
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Closing server...`);
  stopPushWorker();
  server.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
