import mongoose from 'mongoose';
import { getIO } from '../sockets/socket.js';

export const validateWorkspaceMembers = (
  memberIdsInput,
  workspace,
  fallbackUserId,
  emptyErrorMessage = 'Please select at least one workspace member.'
) => {
  if (memberIdsInput === undefined) {
    return { valid: true, members: [fallbackUserId] };
  }

  if (!Array.isArray(memberIdsInput) || memberIdsInput.length === 0) {
    return { valid: false, message: emptyErrorMessage };
  }

  const memberSet = new Set(workspace.members.map((id) => id.toString()));
  const uniqueIds = [];

  for (const rawId of memberIdsInput) {
    const idStr = rawId?.toString();
    if (!idStr || !mongoose.Types.ObjectId.isValid(idStr) || !memberSet.has(idStr)) {
      return {
        valid: false,
        message: 'Selected members must belong to your active workspace.',
      };
    }
    if (!uniqueIds.includes(idStr)) {
      uniqueIds.push(idStr);
    }
  }

  return { valid: true, members: uniqueIds };
};

export const emitWorkspaceEvent = (workspaceId, eventName, payload) => {
  const io = getIO();
  if (io && workspaceId) {
    io.to(`workspace:${workspaceId.toString()}`).emit(eventName, payload);
  }
};

export const getTodayDateKey = (date = new Date()) => {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const isValidDateKey = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
