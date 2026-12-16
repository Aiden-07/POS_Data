/* Local demonstration workflow. Backend integrations must call commit only after durable posting. */
const MatchingRules = {
  key: 'pos_matching_rules_v1',
  read() { try { return JSON.parse(localStorage.getItem(this.key)) || {pending:[],rules:[],postings:[],logs:[]}; } catch { throw new Error('匹配规则数据读取失败，请勿覆盖原记录'); } },
  write(data) { localStorage.setItem(this.key, JSON.stringify(data)); },
  ensureDemoStores() {
    const data=this.read();
    if(data.demoStoresVersion===1) return;
    const now=new Date().toISOString();
    const samples=[
      ['F0901274','吉万家金源路','吉万家超市(金源路)'],
      ['S0508930','马金华联','世纪华联购物中心(开化马金)'],
      ['F0777016','横店九州汇','横店九州汇（济慈路）']
    ];
    samples.forEach(([code,sourceName,targetName])=>{
      const id=`demo-store-${code}`;
      if(data.rules.some(r=>r.id===id)) return;
      const rule={id,type:'store',system:'演示客户（未指定）',sourceCode:code,sourceName,targetCode:code,targetName,isDemo:true,status:'演示数据',enabled:false,hits:0,lastHit:'',modifiedBy:'演示导入',modifiedAt:now,createdAt:now,documentId:`演示记录-${code}`};
      rule.key=this.sourceKey(rule);data.rules.push(rule);
      data.logs.push({ruleId:id,at:now,actor:'演示导入',action:'根据用户提供的门店对应关系添加演示记录，默认停用'});
    });
    data.demoStoresVersion=1;this.write(data);
  },
  ensureConflictDemo() {
    const data=this.read();
    if(data.storeConflictDemoVersion===1) return;
    const now=new Date().toISOString();
    [
      {id:'demo-store-conflict-a',targetCode:'DEMO-T001',targetName:'金源路交易处（演示A）',enabled:true},
      {id:'demo-store-conflict-b',targetCode:'DEMO-T002',targetName:'金源路交易处（演示B）',enabled:false}
    ].forEach(target=>{
      if(data.rules.some(r=>r.id===target.id))return;
      const rule={...target,type:'store',customerId:'demo-conflict-customer',system:'',sourceCode:'DEMO0001',sourceName:'吉万家金源路（冲突演示）',isDemo:true,status:'正常',hits:0,lastHit:'',modifiedBy:'演示导入',modifiedAt:now,createdAt:now,documentId:'门店启用冲突演示'};
      rule.key=this.sourceKey(rule);data.rules.push(rule);
      data.logs.push({ruleId:rule.id,at:now,actor:'演示导入',action:'添加门店冲突演示，一条启用、一条停用'});
    });
    data.storeConflictDemoVersion=1;this.write(data);
  },
  ensureDemoProducts() {
    const data=this.read();
    if(data.demoProductsVersion===3)return;
    // Legacy demonstration rows have no verified master product code.
    ['6920907808537','6920907823622','6920907825565'].forEach((barcode,i)=>{
      const rule=data.rules.find(r=>r.id==='demo-product-'+barcode && r.isDemo);
      if(rule && !String(rule.targetCode||'').trim()){
        rule.targetCode='A-DEMO-'+String(i+1).padStart(4,'0');
        rule.targetCodeIsSimulated=true;
        data.logs.push({ruleId:rule.id,at:new Date().toISOString(),actor:'演示导入',action:'补齐旧样例模拟A码（非真实主数据编码）'});
      }
    });
    const now=new Date().toISOString();
    const samples=[
      ['A0174201','6920907837759','呀!土豆 芥末味38g高原装-零食店','好丽友呀土豆芥末38克高原装'],
      ['A0174200','6920907837759','呀!土豆 芥末味38g-零食店','呀土豆38G芥末味'],
      ['A0130600','6920907822106','果滋果心荔枝味33g5连包-专供装-CVS','果滋果心 荔枝糖33克×5'],
      ['A0130500','6920907822083','果滋果心紫葡萄味33g5连包-专供装-CVS','紫葡萄果滋果心5连包33g'],
      ['A0174100','6920907839524','扭扭大王 橙子味/桃子味23.1g-散装','好丽友扭扭大王橙桃味23.1克'],
      ['A0174000','6920907839548','扭扭大头 橙子味/草莓味30.1g-散装','扭扭大头30.1G橙子草莓散糖'],
      ['A0173900','6920907839562','好丽友派橙子草莓味4P-零食店','好丽友派 橙子草莓4枚装']
    ];
    samples.forEach(([targetCode,barcode,targetName,sourceName],i)=>{
      const id='demo-product-reference-'+targetCode;
      if(data.rules.some(r=>r.id===id))return;
      const rule={id,type:'product',system:'演示零售系统',customerId:'demo-reference-retail',sourceCode:'SKU'+String(i+1).padStart(4,'0'),sourceBarcode:barcode,sourceName,targetCode,targetBarcode:barcode,targetName,storeId:'DEMO-REFERENCE-001',storeName:'演示零售门店',isDemo:true,status:'演示数据',enabled:false,hits:0,lastHit:'',modifiedBy:'演示导入',modifiedAt:now,createdAt:now,documentId:id};
      rule.key=this.sourceKey(rule);data.rules.push(rule);
      data.logs.push({ruleId:id,at:now,actor:'演示导入',action:'依据用户产品资料新增名称变种演示规则，默认停用'});
    });
    data.demoProductsVersion=3;this.write(data);
  },
  norm(v) { return String(v || '').trim().toLowerCase().replace(/\s+/g,' '); },
  identity(row) { return String(row.documentId || row.sourceDocumentId || row.id || row.storeCode || row.storeName || ''); },
  scope(row = {}) {
    return {customerStoreNo:row.customerStoreNo || '',customerId:row.customerId || row.clientId || '',system:row.systemName || String(row.partnerErp || '').replace(/ ERP$/, ''),storeId:row.customerStoreId || row.rawTradeCode || row.rawStoreCode || row.customerStoreCode || row.storeCode || '',storeName:row.rawStoreName || row.customerStoreName || row.storeName || ''};
  },
  hasScope(r) {
    if(r.importedTemplate)return true;
    const known=v=>Boolean(this.norm(v) && !['-','—','演示客户（未指定）'].includes(this.norm(v)));
    return (known(r.customerId) || known(r.system)) && (r.type!=='product' || known(r.storeId));
  },
  sourceKey(r) { return JSON.stringify([r.type,this.norm(r.customerId),this.norm(r.system==='演示客户（未指定）'?'':r.system),r.type==='product'?this.norm(r.storeId):'',this.norm(r.type === 'product' ? r.sourceBarcode : r.sourceCode),this.norm(r.sourceName)]); },
  actor() { return Store.getState().userName || '当前用户'; },
  canManage() { const s=Store.getState(); return s.isAdmin === true || s.userRole === 'POS担当'; },
  stage(row, entries) {
    const data=this.read(), documentId=this.identity(row); if(!documentId) return;
    entries.map(r=>({...this.scope(row),...r})).filter(r=>r.changed && r.targetCode && r.sourceName && r.sourceName !== '-' && this.hasScope(r) && (r.type === 'product' ? r.sourceBarcode && r.sourceBarcode !== '-' : r.sourceCode && r.sourceCode !== '-')).forEach(r=>{
      const item={...r,documentId,modifiedBy:this.actor(),modifiedAt:new Date().toISOString(),enabled:false};
      item.key=this.sourceKey(item);
      data.pending=data.pending.filter(p=>!(p.documentId===documentId && p.key===item.key));data.pending.push(item);
    }); this.write(data);
  },
  commit(row, ledgerRows) {
    if (typeof HeaderMatching !== 'undefined') HeaderMatching.commit(row, ledgerRows);
    const data=this.read(), documentId=this.identity(row), pending=data.pending.filter(p=>p.documentId===documentId);
    if(!pending.length || !ledgerRows.length) return;
    const now=new Date().toISOString();
    // Both the posted rows and derived rules are committed in one local storage write.
    data.postings=data.postings.filter(p=>p.documentId!==documentId);
    data.postings.push({documentId,at:now,rows:ledgerRows});
    pending.forEach(p=>{
      const targetValid=ledgerRows.some(r=>p.type==='store' ? r.storeCode===p.targetCode : r.productCode===p.targetCode && this.norm(r.customerBarcode)===this.norm(p.sourceBarcode) && this.norm(r.customerProductName)===this.norm(p.sourceName));
      if(!targetValid || !this.valid(p)) return;
      const same=data.rules.find(r=>this.sourceKey(r)===p.key && r.targetCode===p.targetCode);
      if(same){same.modifiedBy=p.modifiedBy;same.modifiedAt=p.modifiedAt;same.confirmations=(same.confirmations||1)+1;same.lastConfirmedAt=now;return;}
      const conflicts=data.rules.filter(r=>this.sourceKey(r)===p.key && r.targetCode!==p.targetCode);
      conflicts.forEach(r=>{r.enabled=false;r.status='冲突';});
      data.rules.push({...p,id:crypto.randomUUID(),status:conflicts.length?'冲突':'正常',enabled:false,hits:0,lastHit:'',createdAt:now});
    });
    data.pending=data.pending.filter(p=>p.documentId!==documentId);
    data.logs.push({at:now,actor:this.actor(),action:'审核入账，生成停用规则',documentId});this.write(data);
  },
  transfer(from, to) {
    if (typeof HeaderMatching !== 'undefined') HeaderMatching.transfer(from, to);
    const data=this.read(), fromId=this.identity(from), toId=this.identity(to);
    if (!fromId || !toId || fromId===toId) return;
    data.pending.filter(p=>p.documentId===fromId).forEach(p=>{
      data.pending=data.pending.filter(other=>!(other.documentId===toId && this.sourceKey(other)===p.key));
      data.pending.push({...p,documentId:toId,sourceDocumentId:p.sourceDocumentId||fromId});
    });
    data.pending=data.pending.filter(p=>p.documentId!==fromId);this.write(data);
  },
  capture(row, trade, product) {
    const system=String(row.partnerErp || row.systemName || '').replace(/ ERP$/, '');
    this.stage(row,[...(trade?[{type:'store',system,sourceCode:row.rawTradeCode||row.rawStoreCode||row.customerStoreCode||row.storeCode||row.rawTransactionCode,sourceName:row.rawStoreName||row.customerStoreName||row.storeName,targetCode:trade.code,targetName:trade.name,changed:trade.code !== (row.orionTradeCode||row.orionStoreCode||row.storeCode)}]:[]),...(product?[{type:'product',system,sourceCode:row.customerProductCode,sourceBarcode:row.customerBarcode||row.barcode,sourceName:row.customerProductName||row.productName,targetCode:product.code,targetName:product.name,targetBarcode:product.barcode,changed:product.code !== (row.orionProductCode||row.productCode)}]:[])]);
  },
  apply(row) {
    const system=String(row.partnerErp||row.systemName||'').replace(/ ERP$/, '');
    const sources=[{...this.scope(row),type:'store',system,sourceCode:row.rawTradeCode||row.rawStoreCode||row.customerStoreCode||row.storeCode,sourceName:row.rawStoreName||row.customerStoreName||row.storeName},{...this.scope(row),type:'product',system,sourceCode:row.customerProductCode,sourceBarcode:row.customerBarcode||row.barcode,sourceName:row.customerProductName||row.productName}];
    sources.forEach(source=>{const rule=this.lookup(source);if(!rule)return;
      if(rule.type==='store'){const master=IngestionView.getIngestionTradeMasterRecords().find(r=>r.code===rule.targetCode);Object.assign(row,IngestionView.getTradeMasterEdits(master),{orionTradeCode:master.code,orionTradeName:master.name});}
      else Object.assign(row,{orionProductCode:rule.targetCode,orionProductName:rule.targetName,orionBarcode:rule.targetBarcode});
      const data=this.read(),saved=data.rules.find(r=>r.id===rule.id);saved.hits++;saved.lastHit=new Date().toISOString();data.logs.push({ruleId:rule.id,documentId:this.identity(row),at:saved.lastHit,actor:'系统',action:'规则匹配命中'});this.write(data);
    });return row;
  },
  lookup(source) {
    if(!this.hasScope(source)) return null;
    const data=this.read(), key=this.sourceKey(source), matches=data.rules.filter(r=>(r.importedTemplate ? r.type===source.type && (!r.system || this.norm(r.system)===this.norm(source.system)) && this.norm(r.sourceName)===this.norm(source.sourceName) && this.norm(r.type==='product'?r.sourceBarcode:r.sourceCode)===this.norm(r.type==='product'?source.sourceBarcode:source.sourceCode) && (!r.sourceCode || r.type!=='product' || this.norm(r.sourceCode)===this.norm(source.sourceCode)) : this.sourceKey(r)===key) && this.hasScope(r) && !r.isDemo && r.enabled && r.status==='正常');
    if(matches.length!==1 || !this.valid(matches[0])) return null;
    return matches[0];
  },
  valid(rule) {
    if(rule.isDemo) return true;
    if(rule.type==='store') return Boolean(IngestionView.getIngestionTradeMasterRecords().find(r=>r.code===rule.targetCode));
    return Boolean(QAView.getQaProductMasterRecord(rule.targetCode));
  },
  peers(rule, data=this.read()) {
    return data.rules.filter(r=>r.type==='store' && this.norm(r.customerId)===this.norm(rule.customerId) && this.norm(r.system==='演示客户（未指定）'?'':r.system)===this.norm(rule.system==='演示客户（未指定）'?'':rule.system) && this.norm(r.sourceCode)===this.norm(rule.sourceCode) && this.norm(r.sourceName)===this.norm(rule.sourceName));
  },
  enableSelected(id) {
    if(!this.canManage()) throw new Error('当前账号无操作权限');
    const data=this.read(),r=data.rules.find(x=>x.id===id);
    if(!r || !this.valid(r) || (!r.isDemo && !this.hasScope(r))) throw new Error('目标失效或来源范围不完整');
    this.peers(r,data).forEach(x=>{x.enabled=x.id===id;x.status='正常';});
    data.logs.push({ruleId:id,at:new Date().toISOString(),actor:this.actor(),action:'确认唯一启用关系，停用同组其他规则'});this.write(data);
  },
  saveManual(value,id) {
    if(!this.canManage()) throw new Error('当前账号无操作权限');
    const data=this.read(),old=id?data.rules.find(r=>r.id===id):null;
    if(id&&!old) throw new Error('记录已删除，请刷新');
    const item={...old,...value};
    if(item.type==='product' && !String(item.targetCode||'').trim()) throw new Error('好丽友产品编码（A 码）不能为空');
    if(!item.sourceName || !(item.type==='store'?item.sourceCode:item.sourceBarcode) || !item.targetCode || (item.type==='product'&&!item.storeId)) throw new Error('请完整填写必填信息');
    if(!this.valid(item)) throw new Error('请选择有效的好丽友主数据');
    if(data.rules.some(r=>r.id!==id && this.sourceKey(r)===this.sourceKey(item) && r.targetCode===item.targetCode)) throw new Error('该匹配规则已存在');
    const fields=['system','sourceCode','sourceBarcode','sourceName','targetCode','targetName','targetBarcode','storeId','storeName','customerId'];
    if(old && fields.every(k=>(k==='system'&&old[k]==='演示客户（未指定）'?'':old[k]||'')===(item[k]||''))) return false;
    const now=new Date().toISOString();
    Object.assign(item,{id:id||crypto.randomUUID(),key:this.sourceKey(item),enabled:false,status:'正常',createdAt:old?.createdAt||now,modifiedAt:now,modifiedBy:this.actor(),hits:old?.hits||0,lastHit:old?.lastHit||'',documentId:old?.documentId||'手工新增'});
    if(item.type==='product'){const conflicts=data.rules.filter(r=>r.id!==id && this.sourceKey(r)===item.key && r.targetCode!==item.targetCode);if(conflicts.length){item.status='冲突';conflicts.forEach(r=>{r.enabled=false;r.status='冲突';});}}
    if(old)data.rules[data.rules.indexOf(old)]=item;else data.rules.push(item);
    data.logs.push({ruleId:item.id,at:now,actor:this.actor(),action:old?'编辑规则并停用':'手工新增停用规则'});this.write(data);return true;
  },
  remove(id) {
    if(!this.canManage()) return Dialog.toast('当前账号无规则删除权限','warning');
    const data=this.read(),rule=data.rules.find(r=>r.id===id);
    if(!rule) return;
    data.rules=data.rules.filter(r=>r.id!==id);
    data.logs.push({at:new Date().toISOString(),actor:this.actor(),action:'删除规则',ruleId:id});
    this.write(data);
  },
  change(id,enabled) {
    if(!this.canManage()) return Dialog.toast('当前账号无规则启停权限','warning');
    const data=this.read(),r=data.rules.find(r=>r.id===id);if(!r)return;
    if(enabled && r.type==='store' && ((!r.isDemo && (r.status!=='正常' || !this.hasScope(r)))||!this.valid(r))) return Dialog.toast('规则冲突或目标失效，无法启用','warning');
    if(enabled && r.type==='store' && new Set(this.peers(r,data).map(x=>x.targetCode)).size>1) return Dialog.toast('存在不同交易处，请先选择唯一启用关系','warning');
    r.enabled=enabled;data.logs.push({at:new Date().toISOString(),actor:this.actor(),action:enabled?'启用':'停用',ruleId:id});this.write(data);
  }
};
const MatchingRulesView = {
  keyword:'', state:'all',
  get type(){return location.hash==='#matching-products'?'product':'store';},
  esc(v){return DataModificationSelect.escapeHtml(v || '—');},
  render(){
    MatchingRules.ensureDemoStores();
    MatchingRules.ensureConflictDemo();
    MatchingRules.ensureDemoProducts();
    const product=this.type==='product';const rows=MatchingRules.read().rules.filter(r=>r.type===this.type && (this.state==='all'||String(r.enabled)===this.state) && [r.system,r.customerStoreNo,r.storeName,r.storeId,r.sourceCode,r.sourceBarcode,r.sourceName,r.targetCode,r.targetBarcode,r.targetName].join(' ').toLowerCase().includes(this.keyword.toLowerCase()));
    const headers=product?['系统名称','客户产品号','客户条形码','客户产品名称','好丽友产品编码（A 码）','好丽友产品名称']:['系统名称','客户门店号','客户门店编码','客户门店名称','好丽友交易处编码','好丽友交易处名称'];
    return `<section class="rule-workspace"><h2>${product?'产品匹配':'门店匹配'}</h2><div class="rule-filters"><input id="rule-search" aria-label="搜索编码或名称" placeholder="搜索编码或名称" value="${DataModificationSelect.escapeHtml(this.keyword)}"><select id="rule-state" aria-label="启用状态"><option value="all">全部状态</option><option value="false" ${this.state==='false'?'selected':''}>停用</option><option value="true" ${this.state==='true'?'selected':''}>启用</option></select><button id="rule-query">搜索</button><button id="rule-reset">重置</button>${RuleTransfer.toolbar(this.type)}${MatchingRules.canManage()?'<button id="rule-add" class="rule-primary">新增</button>':''}</div><div class="rule-table-scroll"><table><thead><tr>${[...headers,'启用／停用','命中次数','入库时间','操作'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${(product?[r.system==='演示客户（未指定）'?'':r.system,r.sourceCode,r.sourceBarcode,r.sourceName,r.targetCode,r.targetName]:[r.system==='演示客户（未指定）'?'':r.system,r.customerStoreNo,r.sourceCode,r.sourceName,r.targetCode,r.targetName]).map(v=>`<td>${this.esc(v)}</td>`).join('')}<td><button type="button" role="switch" aria-label="${this.esc(r.sourceName)}：启用或停用" aria-checked="${r.enabled}" data-rule-toggle="${r.id}" ${MatchingRules.canManage()?'':'disabled'} class="rule-switch ${r.enabled?'on':''}"><span class="rule-switch-track" aria-hidden="true"><span class="rule-switch-thumb"></span></span><span class="rule-switch-label">${r.enabled?'启用':'停用'}</span></button></td><td>${r.hits}</td><td>${this.esc(r.createdAt.slice(0,10))}</td><td><button data-rule-edit="${r.id}" ${MatchingRules.canManage()?'':'disabled'}>编辑</button><button data-rule-delete="${r.id}" ${MatchingRules.canManage()?'':'disabled'} class="rule-delete">删除</button></td></tr>`).join('')||`<tr><td colspan="${headers.length+4}" class="rule-empty">暂无匹配规则。人工修正关系审核入账后将在这里显示，默认停用。</td></tr>`}</tbody></table></div><p class="rule-subtitle">共 ${rows.length} 条规则</p></section>`;
  },
  refresh(){document.getElementById('main-content').innerHTML=this.render();this.bindEvents();},
  bindEvents(){
    RuleTransfer.bind(this);
    document.getElementById('rule-add')?.addEventListener('click',()=>this.openEditor());
    document.querySelectorAll('[data-rule-edit]').forEach(b=>b.onclick=()=>this.openEditor(b.dataset.ruleEdit));
    document.getElementById('rule-query').onclick=()=>{this.keyword=document.getElementById('rule-search').value.trim();this.state=document.getElementById('rule-state').value;this.refresh();};
    document.getElementById('rule-search').onkeydown=e=>{if(e.key==='Enter')document.getElementById('rule-query').click();};
    document.getElementById('rule-reset').onclick=()=>{this.keyword='';this.state='all';this.refresh();};
    document.querySelectorAll('[data-rule-toggle]').forEach(b=>b.onclick=()=>{
      const r=MatchingRules.read().rules.find(r=>r.id===b.dataset.ruleToggle);
      if(!r) return;
      if(!r.enabled && r.type==='store' && new Set(MatchingRules.peers(r).map(x=>x.targetCode)).size>1) return this.openConflict(r);
      try { MatchingRules.change(r.id,!r.enabled);this.refresh(); }
      catch { Dialog.toast('状态保存失败，请重试','error'); }
    });
    document.querySelectorAll('[data-rule-delete]').forEach(b=>b.onclick=()=>{
      const r=MatchingRules.read().rules.find(r=>r.id===b.dataset.ruleDelete);
      if(!r) return;
      Dialog.show({title:'删除匹配规则',content:`<p>确认删除“${this.esc(r.sourceName)} → ${this.esc(r.targetName)}”这条规则？</p><p>删除后不再用于后续匹配，历史台账不受影响。</p>`,confirmText:'确认删除',onConfirm:()=>{MatchingRules.remove(r.id);this.refresh();}});
    });
  }
};

Object.assign(MatchingRulesView, {
  modal(title,content,saveLabel,onSave) {
    const dialog=document.createElement('dialog');dialog.className='rule-dialog';
    dialog.innerHTML=`<form><header><h3>${this.esc(title)}</h3><button type="button" data-close aria-label="关闭">×</button></header><div class="rule-dialog-body">${content}<p class="rule-error" role="alert"></p></div><footer><button type="button" data-close>取消</button><button class="rule-primary" type="submit">${saveLabel}</button></footer></form>`;
    document.body.append(dialog);const previous=document.activeElement;
    const close=()=>dialog.close();dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);
    dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus();});
    dialog.querySelector('form').onsubmit=e=>{e.preventDefault();try{onSave(dialog);close();this.refresh();}catch(error){dialog.querySelector('.rule-error').textContent=error.message;}};
    dialog.showModal();return dialog;
  },
  openConflict(rule) {
    const candidates=MatchingRules.peers(rule);
    const dialog=this.modal('选择要启用的门店匹配关系',`<p>客户门店：${this.esc(rule.sourceCode)} · ${this.esc(rule.sourceName)}</p><p>检测到多个对应交易处，请选择一条启用；同组其他规则将停用。</p><div class="rule-conflict-list">${candidates.map(r=>`<label><input type="radio" name="selectedRule" value="${this.esc(r.id)}" required><span><strong>${this.esc(r.targetCode)}</strong> ${this.esc(r.targetName)}</span><small>${r.enabled?'已启用':'停用'}</small></label>`).join('')}</div>`,'确认启用',d=>{
      const id=d.querySelector('[name=selectedRule]:checked')?.value;
      const fresh=MatchingRules.read().rules.find(r=>r.id===rule.id);
      if(!fresh || !MatchingRules.peers(fresh).some(r=>r.id===id))throw new Error('记录已变化，请重新选择');
      MatchingRules.enableSelected(id);
    });
    const confirm=dialog.querySelector('[type=submit]');confirm.disabled=true;
    dialog.querySelectorAll('[name=selectedRule]').forEach(input=>input.onchange=()=>confirm.disabled=false);
  },
  openEditor(id) {
    const old=MatchingRules.read().rules.find(r=>r.id===id),product=(old?.type||this.type)==='product';
    if(!MatchingRules.canManage())return;
    const escape=v=>DataModificationSelect.escapeHtml(v??'');
    const rules=MatchingRules.read().rules;
    let targets=product?QAView.getStandardPreviewRows(QAView.standardData[0]||{}).map((r,i)=>{const p=QAView.getQaProductFields(r,QAView.standardData[0]||{},i);return {code:p.orionProductCode,name:p.orionProductName,barcode:p.orionBarcode};}):IngestionView.getIngestionTradeMasterRecords();
    targets=[...targets];
    // Demo mappings remain selectable without inventing production product IDs.
    rules.filter(r=>r.type===(product?'product':'store')&&r.isDemo).forEach(r=>{
      const code=r.targetCode||`demo:${r.id}`;
      if(!targets.some(t=>t.code===code))targets.push({code,name:r.targetName,barcode:r.targetBarcode,isDemo:true});
    });
    const selectedTarget=old?.targetCode||(old?`demo:${old.id}`:'');
    const stores=[...new Map([...rules.filter(r=>r.type==='store').map(r=>({code:JSON.stringify([r.customerId||'',r.system||'',r.sourceCode]),storeId:r.sourceCode,name:r.sourceName,system:r.system==='演示客户（未指定）'?'':r.system,customerId:r.customerId||''})),...QAView.standardData.map(r=>{const scope=MatchingRules.scope(r);return {...scope,code:JSON.stringify([scope.customerId,scope.system,scope.storeId]),name:scope.storeName};})].filter(r=>r.storeId).map(r=>[r.code,r])).values()];
    if(old?.storeId&&!stores.some(r=>r.storeId===old.storeId&&r.system===(old.system||'')))stores.push({code:'current',storeId:old.storeId,name:old.storeName,system:old.system||'',customerId:old.customerId||''});
    const selectedStore=stores.find(r=>r.storeId===old?.storeId && r.system===(old?.system||''))?.code||'';
    const text=(name,label,value,required=true)=>`<label>${label}${required?' *':''}<input name="${name}" value="${escape(value)}" ${required?'required':''} maxlength="150"></label>`;
    const select=(name,label,items,selected)=>this.comboMarkup(name,label,items,selected);
    const targetOptions=targets.map(t=>({code:t.code,label:`${product?t.barcode||'—':t.code} · ${t.name}${product&&!t.isDemo?' · '+t.code:''}`,display:product?t.barcode||'':t.code}));
    const nameOptions=targetOptions.map(t=>({...t,display:targets.find(r=>r.code===t.code).name}));
    const storeOptions=stores.map(t=>({...t,display:`${t.name} · ${t.storeId}`,label:`${t.name} · ${t.storeId} · ${t.system||'无系统'}`}));
    const dialog=this.modal(`${id?'编辑':'新增'}${product?'产品':'门店'}匹配`, `<div class="rule-editor-grid"><section><h4>客户信息</h4>${text('source','客户'+(product?'条形码':'门店编码'),product?old?.sourceBarcode:old?.sourceCode)}${text('sourceName','客户'+(product?'产品':'门店')+'名称',old?.sourceName)}</section><section><h4>好丽友对应信息</h4>${select('target',product?'好丽友条形码':'好丽友交易处编码',targetOptions,selectedTarget)}${select('targetName',product?'好丽友产品名称':'好丽友交易处名称',nameOptions,selectedTarget)}${product?select('store','适用门店',storeOptions,selectedStore):''}</section></div><p class="rule-save-hint">新增或修改后默认停用，请确认后手动启用。</p>`, '保存', d=>{
      const form=new FormData(d.querySelector('form')),target=targets.find(t=>t.code===form.get('target')),store=stores.find(t=>t.code===form.get('store'));
      if(!target || (product&&!store))throw new Error('请选择有效的主数据及适用门店');
      const value={type:product?'product':'store',system:product?store.system:old?.system||'',customerId:product?store.customerId:old?.customerId||'',sourceName:String(form.get('sourceName')).trim(),targetCode:target.code,targetName:target.name,targetBarcode:target.barcode||'',isDemo:old?.isDemo??true};
      if(product)Object.assign(value,{sourceBarcode:String(form.get('source')).trim(),storeId:store.storeId,storeName:store.name});else value.sourceCode=String(form.get('source')).trim();
      MatchingRules.saveManual(value,id);
    });
    const targetControl=this.bindCombo(dialog,'target',targetOptions,selectedTarget,code=>nameControl.set(code));
    const nameControl=this.bindCombo(dialog,'targetName',nameOptions,selectedTarget,code=>targetControl.set(code));
    if(product)this.bindCombo(dialog,'store',storeOptions,selectedStore);
  },
  comboMarkup(name,label,items,selected) {
    const e=v=>DataModificationSelect.escapeHtml(v??'');
    const item=items.find(r=>r.code===selected);
    return `<div class="rule-combo" data-combo="${name}"><label for="rule-combo-${name}">${label} *</label><input type="hidden" name="${name}" value="${e(item?.code)}"><div class="rule-combo-box"><input id="rule-combo-${name}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="rule-options-${name}" autocomplete="off" placeholder="请选择或输入搜索" value="${e(item?.display)}" title="${e(item?.display)}" required><button type="button" aria-label="展开${label}" tabindex="-1">⌄</button></div><div class="rule-combo-options" id="rule-options-${name}" role="listbox" aria-label="${label}选项" hidden></div></div>`;
  },
  bindCombo(dialog,name,items,selected,onChange=()=>{}) {
    const root=dialog.querySelector(`[data-combo="${name}"]`),input=root.querySelector('[role=combobox]'),hidden=root.querySelector('[type=hidden]'),list=root.querySelector('[role=listbox]'),arrow=root.querySelector('button');
    let chosen=selected,filtered=items,index=-1;
    const set=code=>{chosen=code;const r=items.find(x=>x.code===code);hidden.value=r?.code||'';input.value=r?.display||'';input.title=input.value;};
    const close=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');set(chosen);};
    const choose=code=>{set(code);onChange(code);close();input.focus();};
    const draw=()=>{
      list.innerHTML=filtered.length?filtered.map((r,i)=>`<div role="option" id="rule-option-${name}-${i}" aria-selected="${r.code===chosen}" class="${i===index?'is-active':''}"><span>${DataModificationSelect.escapeHtml(r.label)}</span><b>${r.code===chosen?'✓':''}</b></div>`).join(''):'<p>未找到匹配项</p>';
      list.querySelectorAll('[role=option]').forEach((el,i)=>{el.onmousedown=e=>e.preventDefault();el.onclick=()=>choose(filtered[i].code);});
      if(index>=0){input.setAttribute('aria-activedescendant',`rule-option-${name}-${index}`);list.children[index]?.scrollIntoView({block:'nearest'});}else input.removeAttribute('aria-activedescendant');
    };
    const open=(query='')=>{filtered=items.filter(r=>r.label.toLowerCase().includes(query.toLowerCase()));index=-1;list.hidden=false;input.setAttribute('aria-expanded','true');draw();};
    input.onclick=()=>{if(list.hidden)open();};
    arrow.onmousedown=e=>e.preventDefault();arrow.onclick=()=>{if(list.hidden){input.focus();open();}else close();};
    input.oninput=()=>open(input.value.trim());
    input.onblur=()=>close();
    input.onkeydown=e=>{
      if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();}
      if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(list.hidden)open();if(filtered.length){index=(index+(e.key==='ArrowDown'?1:-1)+filtered.length)%filtered.length;draw();}}
      if(e.key==='Enter'&&!list.hidden){e.preventDefault();if(index>=0&&filtered[index])choose(filtered[index].code);}
    };
    set(selected);return {set};
  }
});
