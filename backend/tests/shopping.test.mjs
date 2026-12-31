import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import ShoppingItem from '../models/shoppingItemModel.js';
import User from '../models/userModel.js';
import Workspace from '../models/workspaceModel.js';
import Activity from '../models/activityModel.js';
import Notification from '../models/notificationModel.js';
import shoppingRoutes from '../routes/shoppingRoutes.js';
import { parseShoppingPatch } from '../controllers/shoppingController.js';
import { sanitizeRequest } from '../middleware/sanitizeMiddleware.js';
import { errorHandler } from '../middleware/errorMiddleware.js';
import { initSocket } from '../sockets/socket.js';

test('shopping validation normalizes duplicates and rejects foreign fields/types', () => {
  const item = parseShoppingPatch({ title: '  MILK　 1 L ' }, true);
  assert.equal(item.titleKey, 'milk 1 l');
  assert.equal(item.quantity, '1');
  for (const payload of [{ title: {} }, { title: ' ' }, { title: 'a', quantity: 3 }, { title: 'a', category: [] }, { title: 'a', workspaceId: 'fake' }]) {
    assert.throws(() => parseShoppingPatch(payload, true));
  }
  assert.throws(() => parseShoppingPatch({ checked: 'false' }));
  assert.throws(() => parseShoppingPatch({}));
});

// This test requires a fresh local Mongo instance and an explicit synthetic test-only database.
// It never accepts a remote URI or connects using a project .env.
const uri = process.env.SHOPPING_TEST_MONGO_URI;
test('shopping API: authenticated two-partner CRUD, race dedupe, scope, sockets and notifications', { skip: !uri }, async () => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+\/shopping_test_[a-zA-Z0-9_]+$/);
  const secret = 'shopping-synthetic-test-only-secret';
  process.env.JWT_SECRET = secret;
  await mongoose.connect(uri);
  // The parent integrator wires these entity enums into the main app. This keeps
  // this isolated module test usable even before that commit is combined.
  for (const model of [Activity, Notification]) {
    const path = model.schema.path('entityType');
    if (!path.enumValues.includes('shopping')) path.enum('shopping');
  }
  const app = express();
  app.use(express.json(), sanitizeRequest);
  app.use('/api/shopping', shoppingRoutes);
  app.use(errorHandler);
  const server = http.createServer(app);
  const ioServer = initSocket(server, '*');
  const sockets = [];
  try {
    await Promise.all([ShoppingItem.init(), Activity.init(), Notification.init()]);
    const [alice, bob, outsider] = await User.create([
      { name: 'QA Alice', email: 'alice@shopping.invalid', password: 'test123456' },
      { name: 'QA Bob', email: 'bob@shopping.invalid', password: 'test123456' },
      { name: 'QA Outsider', email: 'outsider@shopping.invalid', password: 'test123456' }
    ]);
    const w = await Workspace.create({ name: 'Synthetic pair', members: [alice._id,bob._id], createdBy: alice._id });
    const other = await Workspace.create({ name: 'Synthetic outside', members:[outsider._id], createdBy: outsider._id });
    await User.updateMany({ _id: { $in: [alice._id,bob._id] } }, { workspaceId: w._id });
    await User.updateOne({ _id: outsider._id }, { workspaceId: other._id });
    await new Promise((resolve) => server.listen(0,'127.0.0.1',resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const token = (user) => jwt.sign({ id: user._id.toString() }, secret);
    const call = async (user, method = 'GET', path = '', payload = undefined) => {
      const response = await fetch(base + '/api/shopping' + path, {
        method, headers: { ...(user ? { Authorization: 'Bearer ' + token(user) } : {}), ...(payload !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
      });
      return { status: response.status, ...(await response.json()) };
    };
    const requireFrontend = createRequire(new URL('../../frontend/package.json', import.meta.url));
    const { io } = requireFrontend('socket.io-client');
    const open = (user) => new Promise((resolve, reject) => {
      const client = io(base, { autoConnect:false, transports:['polling'], addTrailingSlash:false, extraHeaders:{ Cookie:'token=' + token(user) }, reconnection:false });
      sockets.push(client);
      client.once('connect_error',reject);
      client.once('connect', () => { resolve(client); });
      client.connect();
    });
    const partner = await open(bob);
    const outsideSocket = await open(outsider);
    partner.emit('join-workspace', w._id.toString());
    outsideSocket.emit('join-workspace', other._id.toString());
    let tries = 0;
    while (ioServer.sockets.adapter.rooms.get('workspace:' + w._id)?.size !== 1 && tries++ < 35) await new Promise(r => setTimeout(r,30));
    assert.equal(ioServer.sockets.adapter.rooms.get('workspace:' + w._id)?.size, 1);
    let events = [], outsideEvents = [];
    partner.on('shopping:changed', (p) => events.push(p));
    outsideSocket.on('shopping:changed', (p) => outsideEvents.push(p));

    assert.equal((await call(null)).status,401);
    assert.equal((await call(alice, 'POST', '', { title:'', quantity:'1' })).status,400);
    assert.equal((await call(alice, 'POST', '', { title:'Milk', workspaceId:other._id.toString() })).status,400);
    const race = await Promise.all([
      call(alice,'POST','',{title:'Milk',quantity:'1 L',category:'Groceries'}),
      call(bob,'POST','',{title:' ＭＩＬＫ ',quantity:'2 L',category:'Groceries'})
    ]);
    assert.deepEqual(race.map(x=>x.status).sort(),[201,409]);
    const item = race.find(x=>x.status===201).item;
    assert.equal((await call(alice)).items.length,1);
    assert.equal((await call(bob)).items[0]._id,item._id);
    assert.equal((await call(outsider)).items.length,0);
    assert.equal((await call(outsider,'PUT','/'+item._id,{checked:true})).status,404);
    assert.equal((await call(outsider,'DELETE','/'+item._id)).status,404);
    assert.equal((await call(outsider,'POST','',{title:'Milk'})).status,201);
    assert.equal((await call(alice,'PUT','/invalid',{checked:true})).status,400);
    assert.equal((await call(alice,'PUT','/'+item._id,{checked:'false'})).status,400);
    const checked = await call(alice,'PUT','/'+item._id,{checked:true});
    assert.equal(checked.item.checked,true);
    assert.equal(checked.item.revision,2);
    assert.equal(checked.item.checkedBy,alice._id.toString());
    const repeat = await call(alice,'PUT','/'+item._id,{checked:true});
    assert.equal(repeat.item.revision,2);
    const parallel = await Promise.all([
      call(bob,'PUT','/'+item._id,{quantity:'3 L'}),
      call(alice,'PUT','/'+item._id,{checked:false})
    ]);
    assert.equal(parallel.every(x=>x.status===200),true);
    const edited = (await call(bob)).items[0];
    assert.equal(edited.quantity,'3 L');
    assert.equal(edited.checked,false);
    assert.equal(edited.revision,4);
    assert.equal(edited.checkedAt,null);
    assert.equal((await call(bob,'POST','',{title:'Soap',category:'Household'})).status,201);
    assert.equal((await call(alice,'PUT','/'+item._id,{title:'soap'})).status,409);
    assert.equal((await call(bob,'PUT','/'+item._id,{title:'Oat milk',category:'Other'})).item.title,'Oat milk');
    assert.equal((await call(bob,'DELETE','/'+item._id)).status,200);
    assert.equal((await call(alice)).items.length,1);
    assert.equal((await call(alice,'DELETE','/'+item._id)).status,404);

    await new Promise(r => setTimeout(r,200));
    assert.equal(events.filter(p => p.item._id === item._id && p.action === 'upsert').length,5);
    assert.equal(events.filter(p => p.item._id === item._id && p.action === 'delete').length,1);
    assert.equal(outsideEvents.some(p => p.item._id === item._id),false);
    const notices = await Notification.find({ workspaceId:w._id, entityType:'shopping',entityId:item._id }).lean();
    assert.equal(notices.length,6); // Create, check, edit quantity, uncheck, rename, delete (not repeated no-op).
    assert(notices.every(n=>!String(n.actor).includes(String(n.recipient))));
    assert(notices.every(n=>!n.message.includes('Milk')&&!n.message.includes('Oat milk')));
  } finally {
    for (const s of sockets) s.disconnect();
    await new Promise((resolve) => ioServer.close(resolve));
    await mongoose.disconnect();
  }
});
