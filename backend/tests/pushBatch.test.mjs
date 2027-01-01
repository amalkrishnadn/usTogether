import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Notification from '../models/notificationModel.js';
import { BATCH_WINDOW_MS, flushPushBatch, summarizePush } from '../utils/pushBatch.js';
import { createNotification } from '../utils/createNotification.js';

test('grouped content contains only allowlisted categories and counts', () => {
  assert.equal(BATCH_WINDOW_MS, 60000);
  assert.deepEqual(summarizePush([{entityType:'task'}, {entityType:'task'}, {entityType:'habit'}, {entityType:'private name'}]), { task:2, habit:1, other:1 });
});

const uri = process.env.NOTIFICATION_TEST_MONGO;
test('durable batches use first-event window, recipient and workspace isolation, and prevent duplicate workers', {skip: !uri}, async () => {
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+\/ustogether_notification_batch_test$/);
  await mongoose.connect(uri);
  try {
    await Notification.init();
    const id = () => new mongoose.Types.ObjectId();
    const a=id(), b=id(), c=id(), w=id(), other=id();
    const start=Date.now()-180000;
    const row=(offset, workspaceId=w, recipient=b, actor=a, entityType='task') => ({
      _id:id(), workspaceId,recipient,actor,entityType, type:'workspace_activity',title:'Synthetic',message:'Synthetic',isRead:false,pushPending:true,createdAt:new Date(start+offset),updatedAt:new Date(start+offset)
    });
    // First batch: 0, 20 and 59 seconds. 60 seconds is a separate batch.
    const first=row(0), second=row(20000), third=row(59000,w,b,a,'habit'), next=row(60000);
    const reverse=row(1000,w,a,b), separate=row(2000,other,c,a), self=row(3000,w,b,b);
    await Notification.collection.insertMany([first,second,third,next,reverse,separate,self]);
    const sent=[];
    const deps={config:{publicKey:'synthetic'},deliver: async job => {sent.push(job)}};
    assert.equal(await flushPushBatch({...deps,now:new Date(start+59999)}),false);
    const results=await Promise.all([flushPushBatch({...deps,now:new Date(start+60000)}),flushPushBatch({...deps,now:new Date(start+60000)})]);
    assert.equal(results.filter(Boolean).length,1);
    assert.equal(sent.length,1);
    assert.equal(String(sent[0].recipient),String(b));
    assert.equal(String(sent[0].workspaceId),String(w));
    assert.deepEqual(sent[0].counts,{task:2,habit:1});
    assert.equal(await Notification.countDocuments({pushPending:true}),3);
    await flushPushBatch({...deps,now:new Date(start+62000)});
    await flushPushBatch({...deps,now:new Date(start+62000)});
    assert.equal(sent.length,3);
    assert.deepEqual(new Set(sent.slice(1).map(x=>String(x.recipient))),new Set([String(a),String(c)]));
    assert.equal(await flushPushBatch({...deps,now:new Date(start+119999)}),false);
    assert.equal(await flushPushBatch({...deps,now:new Date(start+120000)}),true);
    assert.equal(sent.length,4);
    assert.deepEqual(sent[3].counts,{task:1});
    assert.equal(await Notification.countDocuments({pushPending:true}),0);
    assert.equal(await createNotification({workspaceId:w,recipient:a,actor:a,type:'workspace_activity',title:'self',message:'self'}),null);
    assert.equal(await Notification.countDocuments({message:'self'}),0);
  } finally {
    await mongoose.disconnect();
  }
});
