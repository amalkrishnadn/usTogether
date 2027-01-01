import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import Notification from '../models/notificationModel.js';
import { deliverPushNotification, getVapidConfig } from './webPush.js';

export const BATCH_WINDOW_MS = 60_000;
const POLL_MS = 3_000;
const LEASE_MS = 120_000;
const schema = new mongoose.Schema({ _id: String, owner: String, expiresAt: Date }, { versionKey: false });
const PushLease = mongoose.models.PushDeliveryLease || mongoose.model('PushDeliveryLease', schema);

export function summarizePush(items) {
  const counts = {};
  for (const item of items) {
    const type = ['task','event','goal','habit','note','bucket','wishlist','workspace','checkin','memory','finance','shopping'].includes(item.entityType) ? item.entityType : 'other';
    counts[type] = (counts[type] || 0) + 1;
  }
  return counts;
}

// Pending state lives on the newly created notification, so a restart cannot lose
// the timer and existing records are never backfilled. Each window is anchored to
// the first event; later events never extend it. A database lease prevents
// overlapping workers (including during a rolling deploy) from sending twice.
export async function flushPushBatch({ now = new Date(), config = getVapidConfig(), store = Notification, lease = PushLease, deliver = deliverPushNotification } = {}) {
  if (!config) return false;
  const due = { pushPending: true, createdAt: { $lte: new Date(now.getTime() - BATCH_WINDOW_MS) } };
  if (!await store.exists(due)) return false;
  const owner = randomUUID();
  let lock;
  try {
    lock = await lease.findOneAndUpdate({ _id: 'push-delivery', expiresAt: { $lte: now } },
      { $set: { owner, expiresAt: new Date(now.getTime() + LEASE_MS) } },
      { upsert: true, returnDocument: 'after' });
  } catch (error) { if (error.code === 11000) return false; throw error; }
  if (!lock || lock.owner !== owner) return false;
  try {
    const pending = { pushPending: true };
    const first = await store.findOne(due)
      .sort({ createdAt: 1, _id: 1 }).select('_id workspaceId recipient actor entityType createdAt').lean();
    if (!first) return false;
    const end = new Date(first.createdAt.getTime() + BATCH_WINDOW_MS);
    const entries = await store.find({ ...pending, workspaceId: first.workspaceId, recipient: first.recipient,
      createdAt: { $gte: first.createdAt, $lt: end } }).sort({ createdAt: 1, _id: 1 }).select('_id actor recipient entityType').lean();
    const valid = entries.filter(n => !n.actor || String(n.actor) !== String(n.recipient));
    if (valid.length) {
      await deliver({ workspaceId: first.workspaceId, recipient: first.recipient,
        notificationId: first._id, counts: summarizePush(valid) }, { config });
    }
    // A stable notification id lets the worker replace any duplicate display if a
    // process dies after provider acceptance but before this acknowledgement.
    await store.updateMany({ _id: { $in: entries.map(n => n._id) }, pushPending: true }, { $unset: { pushPending: 1 } });
    return true;
  } finally {
    await lease.updateOne({ _id: 'push-delivery', owner }, { $set: { expiresAt: new Date(0) } });
  }
}
export function startPushBatchWorker() {
  if (!getVapidConfig()) return () => {};
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      // Bound work per pass; old windows after a cold start remain durable.
      for (let i = 0; i < 20; i++) if (!await flushPushBatch()) break;
    } catch (error) { console.error('Push batch processing failed:', error.name); }
    finally { running = false; }
  };
  const timer = setInterval(tick, POLL_MS);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
