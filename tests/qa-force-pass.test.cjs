const fs=require('fs'),vm=require('vm'),assert=require('assert');
const context={Store:{getState:()=>({team:'华北',userName:'test'})},QAView:{isPosActor:()=>true,hasQaPermission:()=>true,hasFullDataScope:()=>true,getRejectTeam:r=>r.team,getExceptionStatus:r=>r.exceptionResolutionStatus==='已解决'?'已解决':r.workflowStatus,standardData:[],data:[]}};
vm.createContext(context);vm.runInContext(fs.readFileSync('js/qa-force-pass.js','utf8')+';this.f=QAForcePass',context);
const q=context.QAView,f=context.f;
q.data=[{id:'1',documentId:'a',storeCode:'s',yearMonth:'2026-08',workflowStatus:'待处理'},{id:'2',documentId:'a',storeCode:'s',yearMonth:'2026-08',workflowStatus:'待处理'},{id:'3',documentId:'b',storeCode:'s',yearMonth:'2026-08',workflowStatus:'待处理'},{id:'4',documentId:'a',storeCode:'s',yearMonth:'2026-09',workflowStatus:'待处理'}];
assert.equal(f.expand([q.data[0]],true).length,2);assert.equal(f.expand([q.data[0]],false).length,1);
f.apply({id:'event1',rows:[{...q.data[0]}],actor:'test',at:'now'});assert.equal(q.data[1].workflowStatus,'待处理');assert.equal(q.standardData.length,0);
f.apply({id:'event2',rows:[{...q.data[1]}],actor:'test',at:'now'});assert.equal(q.standardData.length,1);assert.equal(q.standardData[0].forcePassRows.length,2);assert.equal(q.data[2].workflowStatus,'待处理');assert.equal(q.data[3].workflowStatus,'待处理');
f.apply({id:'event2',rows:[{...q.data[1]}],actor:'test',at:'now'});assert.equal(q.standardData.length,1);
q.hasQaPermission=()=>false;assert.equal(f.allowed(q.data[2]),false);
q.hasQaPermission=()=>true;q.hasFullDataScope=()=>false;assert.equal(f.allowed({...q.data[2],team:'华南'}),false);
console.log('PASS: exact document/store/month scope, partial completion, standard flow, replay idempotency, permission and data scope');
// Forced approval preserves missing/invalid business values instead of repairing them.
const abnormal={id:'missing',storeCode:'',yearMonth:'2026-08',orionProductCode:'-',quantity:null,amount:'异常金额',workflowStatus:'待处理',remark:'缺少匹配信息'};
q.data.push(abnormal);f.apply({id:'forced-missing',rows:[{...abnormal}],actor:'test',at:'now'});
assert.equal(abnormal.workflowStatus,'已通过');assert.equal(abnormal.quantity,null);assert.equal(abnormal.amount,'异常金额');assert.equal(abnormal.orionProductCode,'-');assert.equal(abnormal.remark,'缺少匹配信息');
console.log('PASS: forced approval accepts missing business fields and preserves original anomalies');
