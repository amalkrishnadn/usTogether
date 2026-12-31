import Activity from '../models/activityModel.js';
import User from '../models/userModel.js';
import { dateKeyInZone } from './relationshipCalendar.js';

export async function resolveRelationship(workspace, zone = 'UTC') {
  if (workspace.members.length < 2) return { ready: false };
  const confirmed = dateKeyInZone(workspace.anniversaryDate, 'UTC');
  if (confirmed) return { ready: true, dateKey: confirmed, confirmed: true, source: 'confirmed' };
  if (workspace.pairJoinedAt) return { ready: true, dateKey: dateKeyInZone(workspace.pairJoinedAt, zone), confirmed: false, source: 'workspace_joined' };
  // Historical workspaces already record the second member joining. Read it
  // without backfilling or modifying the existing production workspace.
  const join = await Activity.findOne({ workspaceId: workspace._id, entityType: 'workspace', action: 'joined', actor: { $in: workspace.members } })
    .sort({ createdAt: 1 }).select('createdAt').lean();
  if (join?.createdAt) return { ready: true, dateKey: dateKeyInZone(join.createdAt, zone), confirmed: false, source: 'workspace_joined' };
  // Old workspaces with missing join history: use the latest known creation
  // date as an estimate, clearly labelled and editable by either member.
  const users = await User.find({ _id: { $in: workspace.members } }).select('createdAt').lean();
  const timestamps = [workspace.createdAt, ...users.map(u => u.createdAt)].filter(Boolean).map(value => new Date(value).getTime()).filter(Number.isFinite);
  return { ready: true, dateKey: dateKeyInZone(timestamps.length ? new Date(Math.max(...timestamps)) : new Date(), zone), confirmed: false, source: 'estimated' };
}
