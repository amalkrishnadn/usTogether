// Run: node backend/tests/finance.integration.mjs (requires a local mongod binary).
// This script provisions its own loopback-only MongoDB and synthetic data.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from '../models/userModel.js';
import Workspace from '../models/workspaceModel.js';
import Activity from '../models/activityModel.js';
import Notification from '../models/notificationModel.js';
import { FinanceBudget, FinanceExpense, FinanceSavingsGoal, PersonalFinanceBudget, PersonalFinanceExpense, PersonalFinanceSavingsGoal } from '../models/financeModels.js';
import financeRoutes from '../routes/financeRoutes.js';
import { sanitizeRequest } from '../middleware/sanitizeMiddleware.js';
import { errorHandler } from '../middleware/errorMiddleware.js';

const temp = await mkdtemp(path.join(tmpdir(), 'finance-only-'));
const reservation = net.createServer();
await new Promise(resolve => reservation.listen(0, '127.0.0.1', resolve));
const mongoPort = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const mongo = spawn('mongod', ['--bind_ip','127.0.0.1','--port',String(mongoPort),'--dbpath',temp,'--nounixsocket','--quiet'], { stdio: ['ignore','ignore','ignore'] });
let childError;
mongo.on('error', err => { childError = err; });
let server;
let passed = 0;
const check = (value, expected, label) => {
  assert.deepEqual(value, expected, label); passed++;
};
try {
  const uri = 'mongodb://127.0.0.1:' + mongoPort + '/finance_only_synthetic';
  let ready = false;
  for (let n = 0; n < 40 && !ready; n++) {
    if (childError || mongo.exitCode !== null) throw childError || new Error('Isolated mongod exited');
    try { await mongoose.connect(uri, { serverSelectionTimeoutMS: 500 }); ready = true; }
    catch { await new Promise(resolve => setTimeout(resolve, 250)); }
  }
  assert(ready, 'Isolated Mongo ready');
  // For standalone module testing before integration, extend the enum values without
  // modifying shared files. The integrated app defines the enum values directly.
  for (const model of [Activity, Notification]) {
    const field = model.schema.path('entityType');
    if (!field.enumValues.includes('finance')) field.enum('finance');
  }
  await Promise.all([FinanceBudget.init(), FinanceExpense.init(), FinanceSavingsGoal.init(), PersonalFinanceBudget.init(), PersonalFinanceExpense.init(), PersonalFinanceSavingsGoal.init(), Notification.init()]);
  const [a,b,c] = await Promise.all(['aaa','bbb','ccc'].map(x => User.create({ name: 'Synthetic ' + x, email: x + '@example.invalid', password: 'synthetic-password' })));
  const w1 = await Workspace.create({ name: 'Test Pair', members: [a._id,b._id], createdBy: a._id });
  const w2 = await Workspace.create({ name: 'Other Workspace', members: [c._id], createdBy: c._id });
  await Promise.all([User.updateMany({ _id: { $in: [a._id,b._id] } }, { workspaceId: w1._id }), User.updateOne({ _id: c._id }, { workspaceId: w2._id })]);
  process.env.JWT_SECRET = 'test-only-local-finance-key';
  const tokens = [a,b,c].map(u => jwt.sign({ id: u._id }, process.env.JWT_SECRET));
  const app = express();
  app.use(express.json(), cookieParser(), sanitizeRequest);
  app.use('/api/finance', financeRoutes);
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await once(server,'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/finance';
  const req = async (method, suffix, body, token = tokens[0]) => {
    const res = await fetch(base + suffix, { method, headers: { 'Content-Type':'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: res.status, ...(await res.json()) };
  };
  const data = { title:'Synthetic groceries', amountPaise:10001, category:'Food & groceries', paidBy:String(a._id), dateKey:'2026-12-31' };
  check((await req('GET','?month=2026-12',null,'')).status,401,'Unauthenticated');
  check((await req('GET','?month=2026-13')).status,400,'Invalid month');
  check((await req('GET','?month=2026-12&page=-2')).status,400,'Invalid page');
  check((await req('POST','/expenses',{...data,dateKey:'2026-02-31'})).status,400,'Invalid real date');
  check((await req('POST','/expenses',{...data,amountPaise:1.5})).status,400,'Fractional paise');
  check((await req('POST','/expenses',{...data,amountPaise:-40})).status,400,'Negative amount');
  check((await req('POST','/expenses',{...data,paidBy:String(c._id)})).status,400,'Outsider payer');
  check((await req('POST','/expenses',{...data,category:'Unsupported'})).status,400,'Invalid category');
  const add = await req('POST','/expenses',{...data,workspaceId:w2._id});
  check(add.status,201,'Create expense');
  const expenseId = add.expense._id;
  check(add.expense.workspaceId,String(w1._id),'Server-owned workspace');
  check((await req('GET','?month=2026-12',null,tokens[1])).spentPaise,10001,'Partner sees shared spending');
  check((await req('GET','?month=2026-11')).spentPaise,0,'Month filter');
  check((await req('GET','?month=2026-12',null,tokens[2])).expenses.length,0,'Other tenant list empty');
  check((await req('PUT','/expenses/'+expenseId,{...data,paidBy:String(c._id)},tokens[2])).status,404,'Other tenant cannot edit');
  check((await req('DELETE','/expenses/'+expenseId,null,tokens[2])).status,404,'Other tenant cannot delete');
  check((await req('PUT','/expenses/'+expenseId,{...data,amountPaise:12345},tokens[1])).status,200,'Partner can edit');
  const savedBudget = await req('PUT','/budgets/2026-12',{amountPaise:50000});
  check(savedBudget.status,200,'Set budget');
  check((await req('PUT','/budgets/2026-12',{amountPaise:60000},tokens[1])).status,200,'Partner edit budget');
  check(await FinanceBudget.countDocuments({ workspaceId:w1._id, month:'2026-12' }),1,'One budget');
  const overview = await req('GET','?month=2026-12');
  check(overview.budget.amountPaise,60000,'Budget persists');
  check(overview.categories,[{category:'Food & groceries',totalPaise:12345,count:1}],'Category totals');
  check(overview.expenseCount,1,'Count');
  check((await req('GET','?month=2026-12',null,tokens[2])).budget,null,'No budget leak');
  const goal = await req('POST','/goals',{title:'Synthetic savings',targetPaise:100000,savedPaise:1000,targetDate:'2027-01-31'});
  check(goal.status,201,'Goal create');
  const gid = goal.goal._id;
  check((await req('PUT','/goals/'+gid,{title:'New target',targetPaise:200000,targetDate:null},tokens[1])).status,200,'Goal edit');
  check((await req('GET','?month=2026-12')).goals[0].savedPaise,1000,'Metadata change retains savings');
  check((await req('POST','/goals/'+gid+'/contributions',{amountPaise:2000,direction:'add'},tokens[2])).status,404,'Other tenant cannot contribute');
  const contributions = await Promise.all([req('POST','/goals/'+gid+'/contributions',{amountPaise:2000,direction:'add'}),req('POST','/goals/'+gid+'/contributions',{amountPaise:3000,direction:'add'},tokens[1])]);
  check(contributions.every(r=>r.status===200),true,'Concurrent increments');
  check((await req('GET','?month=2026-12')).goals[0].savedPaise,6000,'No savings lost');
  check((await req('POST','/goals/'+gid+'/contributions',{amountPaise:6001,direction:'remove'})).status,400,'Cannot underflow savings');
  check((await req('POST','/goals/'+gid+'/contributions',{amountPaise:1000,direction:'remove'},tokens[1])).goal.savedPaise,5000,'Adjust savings');
  check((await req('DELETE','/goals/'+gid,null,tokens[2])).status,404,'Other tenant cannot delete goal');
  const notifications = await Notification.find({workspaceId:w1._id,entityType:'finance'}).lean();
  check(notifications.length>0,true,'Finance activity notifies partner');
  check(notifications.every(n=>!n.message.includes('Synthetic groceries')&&!n.message.includes('12345')&&String(n.recipient)!==String(n.actor)),true,'Generic partner-only notifications');
  check((await Notification.countDocuments({workspaceId:w2._id})),0,'No outsider notifications');
  // Individual ledgers: each member can see the other within the same workspace,
  // but every personal mutation is strictly authenticated-owner-only.
  const nBefore = await Notification.countDocuments({ workspaceId:w1._id });
  const aBefore = await Activity.countDocuments({ workspaceId:w1._id });
  const own = id => '?month=2026-12&ownerId=' + String(id);
  const personalExpense = { title:'Owner only expense', amountPaise:321, category:'Transport', dateKey:'2026-12-31' };
  check((await req('GET','/personal?month=2026-12',null,'')).status,401,'Personal auth required');
  check((await req('GET','/personal'+own(c._id))).status,403,'Cannot read outsider ledger');
  check((await req('GET','/personal'+own(a._id),null,tokens[2])).status,403,'Outsider cannot read personal ledger');
  check((await req('GET','/personal?month=2026-12&ownerId=bad')).status,400,'Invalid ledger selector rejected');
  check((await req('GET','/personal'+own(a._id)+'&workspaceId='+w2._id)).status,403,'Forged workspace rejected');
  check((await req('POST','/personal/expenses',{...personalExpense,ownerId:String(b._id)})).status,403,'Cannot create for partner');
  check((await req('POST','/personal/expenses?ownerId='+b._id,personalExpense)).status,403,'Cannot create for partner using query');
  check((await req('POST','/personal/expenses',{...personalExpense,workspaceId:String(w2._id)})).status,403,'Cannot create in other workspace');
  check((await req('POST','/personal/expenses',{...personalExpense,paidBy:String(b._id)})).status,400,'Cannot set a partner as payer of personal expense');
  check((await req('POST','/personal/expenses',{...personalExpense,amountPaise:0})).status,400,'Reject zero personal expense');
  const ownA = await req('POST','/personal/expenses',personalExpense);
  check(ownA.status,201,'Create own personal expense');
  check([ownA.expense.ownerId,ownA.expense.paidBy,ownA.expense.workspaceId],[String(a._id),String(a._id),String(w1._id)],'Personal ownership resolved from authenticated member');
  const ownB = await req('POST','/personal/expenses',{...personalExpense,title:'Second personal expense',amountPaise:789},tokens[1]);
  check(ownB.status,201,'Other member creates own expense');
  const ownAId = ownA.expense._id;
  const ownBId = ownB.expense._id;
  const viewOwn = await req('GET','/personal?month=2026-12');
  check([viewOwn.ownerId,viewOwn.canEdit,viewOwn.spentPaise,viewOwn.expenseCount],[String(a._id),true,321,1],'Self scoped and editable');
  const viewA = await req('GET','/personal'+own(a._id),null,tokens[1]);
  check([viewA.ownerId,viewA.canEdit,viewA.spentPaise,viewA.expenses[0]._id],[String(a._id),false,321,ownAId],'Partner can read owner ledger only');
  const viewB = await req('GET','/personal'+own(b._id));
  check([viewB.ownerId,viewB.canEdit,viewB.spentPaise,viewB.expenses[0]._id],[String(b._id),false,789,ownBId],'Other member read works both directions');
  check((await req('GET','?month=2026-12')).spentPaise,12345,'Shared totals NOT mixed with personal');
  check((await req('GET','/personal?month=2026-11')).spentPaise,0,'Personal month filter');
  check((await req('PUT','/personal/expenses/'+ownAId,{...personalExpense,amountPaise:999},tokens[1])).status,404,'Partner cannot edit owner expense by ID');
  check((await req('PUT','/personal/expenses/'+ownAId+'?ownerId='+a._id,{...personalExpense,amountPaise:999},tokens[1])).status,403,'Partner cannot forge owner query on expense edit');
  check((await req('DELETE','/personal/expenses/'+ownAId,null,tokens[1])).status,404,'Partner cannot delete owner expense');
  check((await req('DELETE','/personal/expenses/'+ownAId,null,tokens[2])).status,404,'Outsider cannot delete personal expense');
  check((await req('DELETE','/expenses/'+ownAId)).status,404,'Shared mutation cannot see personal record');
  check((await req('DELETE','/personal/expenses/'+expenseId)).status,404,'Personal mutation cannot see shared record');
  check((await req('PUT','/personal/expenses/'+ownAId,{...personalExpense,amountPaise:654})).status,200,'Owner edits personal expense');
  check((await req('PUT','/personal/budgets/2026-12',{amountPaise:10000})).status,200,'Owner sets own budget');
  check((await req('PUT','/personal/budgets/2026-12',{amountPaise:20000},tokens[1])).status,200,'Partner sets independent own budget in same month');
  check(await PersonalFinanceBudget.countDocuments({workspaceId:w1._id,month:'2026-12'}),2,'Unique budget per owner');
  check((await req('PUT','/personal/budgets/2026-12?ownerId='+a._id,{amountPaise:9},tokens[1])).status,403,'Partner cannot target owner budget via query');
  check((await req('PUT','/personal/budgets/2026-12',{ownerId:String(a._id),amountPaise:9},tokens[1])).status,403,'Partner cannot target owner budget via body');
  check((await req('DELETE','/personal/budgets/2026-12?ownerId='+a._id,null,tokens[1])).status,403,'Partner cannot remove owner budget');
  check((await req('GET','/personal'+own(a._id),null,tokens[1])).budget.amountPaise,10000,'Owner budget unchanged');
  const ownGoal = await req('POST','/personal/goals',{title:'Owner goal',targetPaise:10000,savedPaise:1000});
  check(ownGoal.status,201,'Owner creates savings goal');
  const ownGoalId = ownGoal.goal._id;
  check((await req('PUT','/personal/goals/'+ownGoalId,{title:'Forged',targetPaise:20000},tokens[1])).status,404,'Partner cannot edit owner goal');
  check((await req('POST','/personal/goals/'+ownGoalId+'/contributions',{amountPaise:2000,direction:'add'},tokens[1])).status,404,'Partner cannot adjust owner savings');
  check((await req('POST','/personal/goals/'+ownGoalId+'/contributions?ownerId='+a._id,{amountPaise:2000,direction:'add'},tokens[1])).status,403,'Forged savings owner rejected');
  check((await req('DELETE','/personal/goals/'+ownGoalId,null,tokens[1])).status,404,'Partner cannot delete owner goal');
  check((await req('PUT','/personal/goals/'+ownGoalId,{title:'Owner revised goal',targetPaise:20000})).status,200,'Owner edits own goal');
  const ownContributions = await Promise.all([req('POST','/personal/goals/'+ownGoalId+'/contributions',{amountPaise:2000,direction:'add'}),req('POST','/personal/goals/'+ownGoalId+'/contributions',{amountPaise:3000,direction:'add'})]);
  check(ownContributions.every(x=>x.status===200),true,'Concurrent personal progress records safe');
  const persisted = await req('GET','/personal'+own(a._id),null,tokens[1]);
  check([persisted.spentPaise,persisted.goals[0].savedPaise,persisted.goals[0].targetPaise,persisted.budget.amountPaise],[654,6000,20000,10000],'Partner sees persistent correct owner totals/progress');
  check(persisted.categories,[{category:'Transport',totalPaise:654,count:1}],'Personal category totals');
  check((await req('GET','?month=2026-12')).goals.length,1,'Shared goal count unchanged');
  check(await Notification.countDocuments({workspaceId:w1._id}),nBefore,'Personal updates do not create partner notifications');
  check(await Activity.countDocuments({workspaceId:w1._id}),aBefore,'Personal updates do not create activity log entries');
  check((await req('DELETE','/personal/expenses/'+ownAId)).status,200,'Owner deletes own expense');
  check((await req('DELETE','/personal/budgets/2026-12')).status,200,'Owner deletes own budget');
  check((await req('DELETE','/personal/goals/'+ownGoalId)).status,200,'Owner deletes own goal');
  const personalEmpty = await req('GET','/personal'+own(a._id),null,tokens[1]);
  check([personalEmpty.budget,personalEmpty.expenses,personalEmpty.goals],[null,[],[]],'Partner sees deleted owner records');
  const untouchedB = await req('GET','/personal'+own(b._id));
  check([untouchedB.budget.amountPaise,untouchedB.spentPaise],[20000,789],'Deleting owner records leaves partner ledger unchanged');
  check((await req('GET','?month=2026-12')).spentPaise,12345,'Deleting personal records leaves shared ledger unchanged');

  check((await req('DELETE','/expenses/'+expenseId,null,tokens[1])).status,200,'Partner delete expense');
  check((await req('DELETE','/budgets/2026-12')).status,200,'Budget delete');
  check((await req('DELETE','/goals/'+gid)).status,200,'Goal delete');
  const empty = await req('GET','?month=2026-12');
  check([empty.budget,empty.expenses,empty.spentPaise,empty.goals],[null,[],0,[]],'Delete results');
  console.log('Finance integration:',passed,'checks passed');
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongo.exitCode === null && !childError) { mongo.kill('SIGTERM'); await once(mongo, 'exit'); }
  await rm(temp, { recursive:true, force:true });
}
