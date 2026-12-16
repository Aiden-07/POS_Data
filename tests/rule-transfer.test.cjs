const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
let allowed=true,db={rules:[],logs:[]};
const ctx=vm.createContext({crypto:require('node:crypto').webcrypto,localStorage:{setItem(){}},SettingsView:{hasCurrentPermission:()=>allowed,logs:[],appendCompetitorProductLog(){this.logs.unshift({id:'test'});},getCompetitorProductLogs(){return this.logs;}},MatchingRules:{read:()=>structuredClone(db),write:d=>db=d,sourceKey:r=>r.sourceCode,actor:()=> 'test'},HeaderMatching:{identityFields:[['customerStoreNo','客户门店号'],['customerTradeCode','客户交易处编码'],['customerTradeName','客户交易处名称']],fields:[['storeCode','客户交易处编码'],['amount','销售金额（元）']],read:()=>structuredClone(db),write:d=>db=d},IngestionView:{getIngestionTradeMasterRecords:()=>[{code:'001',name:'交易处'}]},QAView:{getQaProductMasterRecord:c=>c==='A001'?{code:c,name:'产品',barcode:'069123'}:null}});
vm.runInContext(fs.readFileSync('js/views/rule-transfer.js','utf8')+';this.r=RuleTransfer',ctx);
const r=ctx.r,head=r.fields('product').map(f=>f[1]);
const rows=[head,['','0001','069123','客户产品','A001','产品'],['','0001','069123','客户产品','A001','产品']];
assert.equal(r.validate('product',rows)[1].status,'重复');
assert.equal(r.commit('product',rows,'test.xlsx').filter(x=>x.status==='可导入').length,1);assert.equal(db.rules[0].enabled,false);assert.equal(db.rules[0].sourceCode,'0001');
assert.equal(r.commit('product',rows,'test.xlsx').filter(x=>x.status==='可导入').length,0);
assert.equal(r.commit('product',[head,['','','','客户产品','A001','产品']],'bad')[0].status,'错误');
assert.equal(db.rules.length,1);
assert.ok(r.validate('product',[head,['','','069','客户','A001','错误名称']])[0].error);
allowed=false;assert.throws(()=>r.commit('product',rows,'test'),/权限/);allowed=true;
const hh=r.fields('header').map(f=>f[1]);assert.ok(r.validate('header',[hh,['001','C1','门店甲','重复','重复']])[0].error);
assert.equal(r.validate('header',[hh,['','']]).length,0);
vm.runInContext(fs.readFileSync('js/vendor/sheet-reader.js','utf8'),ctx);
vm.runInContext("var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['编码'],['0001']]),'导入数据');var out=XLSX.write(wb,{type:'array',bookType:'xlsx'});var back=XLSX.read(out,{type:'array'});this.roundtrip=XLSX.utils.sheet_to_json(back.Sheets['导入数据'],{header:1,raw:false})[1][0];",ctx);
assert.equal(ctx.roundtrip,'0001');
console.log('PASS: import required fields, master correspondence, duplicates, atomic validation, permissions, optional headers and Excel leading-zero roundtrip');

const sh=r.fields('store').map(f=>f[1]);
for(const identity of [['0001',''],['','客户门店'],['0001','客户门店']]){
  assert.equal(r.validate('store',[sh,['','',...identity,'001','交易处']])[0].error,'');
}
assert.match(r.validate('store',[sh,['','','  ','  ','001','交易处']])[0].error,/至少填写一项/);
assert.ok(r.validate('store',[sh,['','','0001','','','交易处']])[0].error);
console.log('PASS: store code or name required, whitespace rejected, target code still required');

const mixed=r.commit('product',[head,['','0002','069124','客户二','A001','产品'],['','','','无条码','A001','产品'],['','0002','069124','客户二','A001','产品']],'mixed.xlsx');
assert.equal(mixed.filter(x=>x.status==='可导入').length,1);
assert.equal(mixed.filter(x=>x.error).length,1);
assert.match(mixed[2].reason,/第2行/);
assert.equal(r.validate('product',[head,['','0002','069124','客户二','A001','产品']])[0].reason.includes('规则库已存在'),true);
console.log('PASS: partial success persists only valid records and identifies duplicate sources');
