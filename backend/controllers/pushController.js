import PushSubscription from '../models/pushSubscriptionModel.js';
import { getVapidConfig, MAX_DEVICES, validatePushEndpoint, validatePushSubscription } from '../utils/webPush.js';

const ownDevice = (req, endpoint) => ({
  workspaceId: req.workspaceId, userId: req.user._id, endpoint,
});
const invalid = (res) => res.status(400).json({ success: false, message: 'Invalid or unsupported browser push subscription.' });
const failed = (res) => res.status(500).json({ success: false, message: 'Unable to update device notifications.' });

export const getPushConfig = (_req, res) => {
  const config = getVapidConfig();
  return res.json({ success: true, configured: Boolean(config), publicKey: config?.publicKey || null });
};

export const getPushStatus = async (req, res) => {
  try {
    const endpoint = validatePushEndpoint(req.body?.endpoint);
    if (!endpoint) return invalid(res);
    const config = getVapidConfig();
    const registered = config ? Boolean(await PushSubscription.exists({
      ...ownDevice(req, endpoint), vapidPublicKey: config.publicKey,
    })) : false;
    return res.json({ success: true, configured: Boolean(config), registered });
  } catch { return failed(res); }
};

export const subscribePush = async (req, res) => {
  try {
    const config = getVapidConfig();
    if (!config) return res.status(503).json({ success: false, message: 'Phone notifications are not configured.' });
    const subscription = validatePushSubscription(req.body);
    if (!subscription) return invalid(res);

    // The unique endpoint index must exist before the first upsert.
    await PushSubscription.init();
    const filter = ownDevice(req, subscription.endpoint);
    const existing = await PushSubscription.exists(filter);
    if (!existing && await PushSubscription.countDocuments({
      workspaceId: req.workspaceId, userId: req.user._id,
    }) >= MAX_DEVICES) {
      return res.status(409).json({ success: false, message: 'Device limit reached. Disable notifications on an old device first.' });
    }
    // Upsert only the requesting member's own device; a unique endpoint prevents
    // another member/account from silently claiming or reading a registration.
    try {
      await PushSubscription.findOneAndUpdate(filter, {
        $set: { ...subscription, vapidPublicKey: config.publicKey },
        $setOnInsert: { workspaceId: req.workspaceId, userId: req.user._id },
      }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({
        success: false, message: 'Refresh your device subscription by disabling then re-enabling notifications.',
      });
      throw error;
    }
    return res.json({ success: true, registered: true });
  } catch { return failed(res); }
};

export const unsubscribePush = async (req, res) => {
  try {
    const endpoint = validatePushEndpoint(req.body?.endpoint);
    if (!endpoint) return invalid(res);
    await PushSubscription.deleteOne(ownDevice(req, endpoint));
    // Do not reveal whether a different member owns this endpoint.
    return res.json({ success: true, registered: false });
  } catch { return failed(res); }
};
