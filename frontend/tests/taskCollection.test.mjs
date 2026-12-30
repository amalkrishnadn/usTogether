import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTaskChange, filterTasks, summarizeTasks, optimisticTask } from '../src/utils/taskCollection.js';

const base = { view:'all', search:'', status:'All', priority:'All', category:'All', assignedTo:'All', sort:'newest', overdue:false };
const tasks = [
  { _id:'a', title:'Buy groceries', description:'Milk', assignedTo:[{_id:'me'}], status:'Pending', priority:'High', category:'Personal', dueDate:'2000-01-01', createdAt:'2026-12-01', updatedAt:'2026-12-01' },
  { _id:'b', title:'Read', assignedTo:[{_id:'partner'}], status:'Completed', priority:'Low', category:'Study', createdAt:'2026-12-02', updatedAt:'2026-12-02', completedAt:'2026-12-02' },
  { _id:'c', title:'Shared plan', assignedTo:[{_id:'me'},{_id:'partner'}], status:'In Progress', priority:'Medium', category:'Work', createdAt:'2026-12-03', updatedAt:'2026-12-03' },
];
const ids = (patch={}) => filterTasks(tasks,{...base,...patch},'me','partner').map(t=>t._id);
test('default puts incomplete before complete, newest first',()=>assert.deepEqual(ids(),['c','a','b']));
test('local filters preserve equivalent API rules',()=>{
 assert.deepEqual(ids({view:'mine'}),['c','a']);
 assert.deepEqual(ids({view:'partner'}),['c','b']);
 assert.deepEqual(ids({assignedTo:'both'}),['c']);
 assert.deepEqual(ids({view:'mine',assignedTo:'partner'}),['c','b']);
 assert.deepEqual(ids({search:'MILK'}),['a']);
 assert.deepEqual(ids({status:'Completed',overdue:true}),['a']);
 assert.deepEqual(ids({sort:'priority'}),['a','c','b']);
});
test('summary remains workspace-wide',()=>assert.deepEqual(summarizeTasks(tasks),{total:3,pending:1,inProgress:1,completed:1,overdue:1}));
test('latest server event wins, delete removes item',()=>{
 const latest={...tasks[0],status:'Completed',updatedAt:'2026-12-04'};
 const updated=applyTaskChange(tasks,latest);
 assert.equal(applyTaskChange(updated,tasks[0])[0].status,'Completed');
 assert.equal(applyTaskChange(updated,latest,true).length,2);
 assert.equal(applyTaskChange(tasks,{...tasks[0],_id:'d'}).length,4);
});
test('optimistic completion is reversible without mutating server snapshot',()=>{
 const pending=optimisticTask(tasks[0],{status:'Completed'},{_id:'me'});
 assert.equal(pending.status,'Completed');assert(pending.completedAt);
 assert.equal(tasks[0].status,'Pending');
});
