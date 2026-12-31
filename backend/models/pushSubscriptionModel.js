import mongoose from 'mongoose';

// These records are device credentials, not notification content. Never return them in the API.
const subscriptionSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  endpoint: { type: String, required: true, unique: true, maxlength: 2048 },
  p256dh: { type: String, required: true, maxlength: 128 },
  auth: { type: String, required: true, maxlength: 64 },
  vapidPublicKey: { type: String, required: true, maxlength: 128 },
}, { timestamps: true });
subscriptionSchema.index({ workspaceId: 1, userId: 1 });

export default mongoose.model('PushSubscription', subscriptionSchema);
