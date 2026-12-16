const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let permitted=true,store={};
const row=(id,doc='file1',month='2026-08')=>({id,documentId:doc,storeCode:'S1',yearMonth:month,workflowStatus:'待处理',customerProductCode:'P1',customerBarcode:'6920907837759',productName:'产品',quantity:2,amount:10,retailPrice:5,cost:4});
const q={data:[row('a'),row('b'),row('c','file2'),row('d','file1','2026-09')],standardData:[],isPosActor:()=>true,hasQaPermission:()=>permitted,hasFullDataScope:()=>true,getExceptionStatus:r=>r.workflowStatus,getRejectTeam:()=> 'Team',getRejectAssignee:()=>({user:'营业担当',team:'Team'}),saveWorkflowState(){},saveRejectedStandardRows(){}};
const c=vm.createContext({QAView:q,Store:{getState:()=>({userName:'测试'})},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},crypto:require('node:crypto').webcrypto});
vm.runInContext(fs.readFileSync('js/qa-batch-actions.js','utf8')+';this.actions=QABatchActions',c);const a=c.actions;
const event=a.commit('delete',['a'],false);
assert.equal(q.data.some(r=>r.id==='a'),false);assert.equal(q.data.find(r=>r.id==='b').workflowStatus,'已解决');assert.equal(q.data.find(r=>r.id==='c').workflowStatus,'待处理');assert.equal(q.data.find(r=>r.id==='d').workflowStatus,'待处理');assert.equal(event.standardRows.length,1);
q.data.push(row('a'));a.restore();assert.equal(q.data.some(r=>r.id==='a'),false);
a.commit('reject',['c'],true,'核实');assert.equal(q.data.find(r=>r.id==='c').rejectNote,'核实');assert.equal(q.data.find(r=>r.id==='d').workflowStatus,'待处理');
permitted=false;assert.throws(()=>a.commit('delete',['d'],true),/权限/);permitted=true;
assert.ok(a.issues({...row('x'),amount:'',quantity:'bad',customerBarcode:'12'}).length>=3);
a.commit('delete',['d'],true);assert.equal(q.data.some(r=>r.id==='d'),false);
console.log('PASS: exact file/store/month isolation, recheck, replay, reject note, permissions, invalid fields and final-row deletion');

// Rows already assigned to sales remain actionable for an authorized POS actor.
q.data.push({...row('rejected','file3'),workflowStatus:'营业担当处理中'},row('pending','file4'));
assert.equal(a.eligible(q.data.find(r=>r.id==='rejected')),true);
a.commit('reject',['rejected','pending'],true,'再次核实');
assert.equal(q.data.find(r=>r.id==='rejected').rejectNote,'再次核实');
a.commit('delete',['rejected'],true);
assert.equal(q.data.some(r=>r.id==='rejected'),false);
// Toolbar availability follows selection, including rejected rows.
const buttons={'qa-btn-export':{}};
for(const action of ['delete','reject'])buttons['qa-batch-'+action]={};
c.document={getElementById:id=>buttons[id],addEventListener(){}};
q.activeQaTab='exception';q.activeQaStatusTab={exception:''};
a.selected=()=>[];a.sync();
assert.equal(buttons['qa-batch-delete'].disabled,true);
assert.equal(buttons['qa-batch-reject'].disabled,true);
a.selected=()=>[q.data.find(r=>r.id==='pending')];a.sync();
assert.equal(buttons['qa-batch-delete'].disabled,false);
assert.equal(buttons['qa-batch-reject'].disabled,false);
permitted=false;a.sync();assert.equal(buttons['qa-batch-delete'].hidden,true);
console.log('PASS: rejected/mixed selections, repeat rejection, deletion and toolbar selection states');
