import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';

let ioInstance = null;

const parseCookies = (cookieHeader = '') => {
  const cookies = {};
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      cookies[key] = val;
    }
  });
  return cookies;
};

export const initSocket = (httpServer, clientUrl) => {
  ioInstance = new Server(httpServer, {
    addTrailingSlash: false,
    cors: {
      origin: clientUrl,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token = cookies.token;
      if (!token) {
        return next(new Error('Unauthorized'));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id workspaceId name');
      if (!user) {
        return next(new Error('Unauthorized'));
      }
      socket.user = user;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user?._id) {
      socket.join(`user:${socket.user._id.toString()}`);
    }

    socket.on('join-workspace', (workspaceId) => {
      if (
        workspaceId &&
        socket.user?.workspaceId &&
        socket.user.workspaceId.toString() === workspaceId.toString()
      ) {
        socket.join(`workspace:${workspaceId}`);
      }
    });

    socket.on('leave-workspace', (workspaceId) => {
      if (workspaceId) {
        socket.leave(`workspace:${workspaceId}`);
      }
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;
