/* Header mappings are staged with documents and published only after posting. */
const HeaderMatching = {
  key: 'pos_header_matching_v1',
  fields: [
    ['customerStoreNo','客户门店号',['原始门店号','门店号']],
    ['storeCode','客户交易处编码',['原始交易处编码','客户门店编码','门店编号','客户编码']],
    ['storeName','客户交易处名称',['原始交易处名称','客户门店名称','门店','门店名称']],
    ['customerProductCode','客户产品号',['原始产品号','商品编号']],
    ['barcode69','客户条形码',['原始条形码','Barcode','条形码','69码']],
    ['productName','客户产品名称',['原始产品名称','商品名称','品名']],
    ['quantity','销售数量（个）',['原始销售数量（个）','销量','销售数量','销售数']],
    ['amount','销售金额（元）',['原始销售金额（元）','销售小计','含税销售额','销售金额']],
    ['cost','销售成本（元）',['原始销售成本（元）','成本金额','销售成本','零售成本']],
    ['unitPrice','零售单价（元）',['原始零售单价（元）','零售价','零售单价']]
  ],
  read(){const d=JSON.parse(localStorage.getItem(this.key)||'null');return d||{rules:[],pending:{},posted:[],logs:[],hits:[]};},
  write(d){localStorage.setItem(this.key,JSON.stringify(d));},
  ensureDemo() {
    const d=this.read(); if(d.demoVersion===3)return;
    const full=this.normalize({customerStoreNo:'门店号',storeCode:'客户编码',storeName:'客户名称',customerProductCode:'商品编号',barcode69:'商品条码',productName:'商品名称',quantity:'实销数量',amount:'销售小计',cost:'销售成本',unitPrice:'零售价'});
    const samples=[
      ['complete','DEMO-001','DEMO-C001','吉万家金源路（演示）',full],
      ['partial','DEMO-002','DEMO-C002','马金华联（演示）',full],
      ['two-keys','DEMO-003','DEMO-C003','横店九州汇（演示）',full],
      ['one-key','DEMO-004','DEMO-C004','韩百商场（演示）',full],
      ['conflict-a','DEMO-005','DEMO-C005','多客隆（冲突演示）',full],
      ['conflict-b','DEMO-005','DEMO-C005','多客隆（冲突演示）',{...full,amount:'实收金额',quantity:'销售件数'}],
      ['no-keys','DEMO-006','DEMO-C006','旺鲜生八佰伴（演示）',full]
    ];
    const now=new Date().toISOString();
    samples.forEach(([key,customerStoreNo,customerTradeCode,customerTradeName,mapping])=>{
      const id=`demo-header-${key}`;
      const prefixes={complete:'门店',partial:'客户门店','two-keys':'网点','one-key':'销售网点','conflict-a':'交易处','conflict-b':'交易处','no-keys':'分店'};
      mapping={...mapping,customerStoreNo:prefixes[key]+'号',storeCode:prefixes[key]+'编码',storeName:prefixes[key]+'名称'};
      const existing=d.rules.find(r=>r.id===id);
      if(existing){
        if(existing.isDemo){
          Object.assign(existing,{customerStoreNo,customerTradeCode,customerTradeName,mapping:{...mapping}});
          d.logs.push({at:now,actor:'演示导入',ruleId:id,action:'补齐演示客户信息及10个映射字段'});
        }
        return;
      }
      const source=`表头映射演示-${key}.xlsx`;
      d.rules.push({id,customerStoreNo,customerTradeCode,customerTradeName,mapping,isDemo:true,enabled:false,hits:0,createdAt:now,updatedAt:now,source,sources:[{documentId:id,source,actor:'演示导入',at:now}]});
      d.logs.push({at:now,actor:'演示导入',ruleId:id,action:'添加表头匹配演示数据，默认停用'});
    });
    d.demoVersion=3;this.write(d);
  },
  clean(v){return ['-','—','null','undefined'].includes(String(v).trim())?'':String(v??'').trim();},
  identityFields:[['customerStoreNo','客户门店号'],['customerTradeCode','客户交易处编码'],['customerTradeName','客户交易处名称']],
  scope(r){return {customerStoreNo:this.clean(r.customerStoreNo),customerTradeCode:this.clean(r.customerTradeCode||r.rawTradeCode||r.rawStoreCode||r.customerStoreCode||r.storeCode),customerTradeName:this.clean(r.customerTradeName||r.rawStoreName||r.customerStoreName||r.storeName)};},
  identitySignature(r){return JSON.stringify(Object.values(this.scope(r)));},
  searchText(r){return [...Object.values(this.scope(r)),...Object.values(r.mapping)].join(' ');},
  same(a,b){a=this.scope(a);b=this.scope(b);let shared=0;for(const k of Object.keys(a)){if(a[k]&&b[k]){if(a[k]!==b[k])return false;shared++;}}return shared>0;},
  save(id,mapping,identity={}){
    if(!MatchingRules.canManage())throw Error('当前账号无操作权限');
    const d=this.read(),m=this.normalize(mapping),values=Object.values(m).filter(Boolean);
    if(new Set(values).size!==values.length)throw Error('一个原始表头只能对应一个标准字段');
    if(d.rules.some(r=>r.id!==id&&this.identitySignature(r)===this.identitySignature(identity)&&this.signature(r.mapping)===this.signature(m)))throw Error('已存在完全相同的表头匹配规则');
    let r=id?d.rules.find(r=>r.id===id):null;
    if(id&&!r)throw Error('规则已变化，请刷新');
    const now=new Date().toISOString();
    if(!r){r={id:crypto.randomUUID(),hits:0,createdAt:now,sources:[],source:'手动新增'};d.rules.push(r);}
    Object.assign(r,{...this.scope(identity),mapping:m,enabled:false,updatedAt:now});
    d.logs.push({at:now,actor:MatchingRules.actor(),ruleId:r.id,action:id?'编辑表头规则，停用待确认':'新增表头规则，默认停用'});
    this.write(d);return r;
  },
  remove(id){
    if(!MatchingRules.canManage())throw Error('当前账号无操作权限');
    const d=this.read();if(!d.rules.some(r=>r.id===id))throw Error('规则已变化，请刷新');
    d.rules=d.rules.filter(r=>r.id!==id);
    for(const key of Object.keys(d.bindings||{}))if(d.bindings[key]===id)delete d.bindings[key];
    d.logs.push({at:new Date().toISOString(),actor:MatchingRules.actor(),ruleId:id,action:'删除表头规则'});
    this.write(d);
  },
  signature(m){return JSON.stringify(this.fields.map(([k])=>this.clean(m?.[k])));},
  normalize(m){return Object.fromEntries(this.fields.map(([k])=>[k,this.clean(m?.[k])]));},
  doc(r){return MatchingRules.identity(r);},
  stage(row,mapping,source=''){
    const d=this.read(),id=this.doc(row);if(!id)return;
    d.pending[id]={...this.scope(row),mapping:this.normalize(mapping),documentId:id,source:source||row.sourceFileName||row.fileName||id,actor:MatchingRules.actor(),at:new Date().toISOString()};
    this.write(d);
    if(d.posted.includes(id))this.commit(row,[{}]);
  },
  transfer(from,to){const d=this.read(),a=this.doc(from),b=this.doc(to);if(a&&b&&a!==b&&d.pending[a]){d.pending[b]={...d.pending[a],documentId:b};this.write(d);}},
  commit(row,posted){
    if(!posted?.length)return;
    const d=this.read(),id=this.doc(row),p=d.pending[id];if(!d.posted.includes(id))d.posted.push(id);
    if(p){
      d.bindings ||= {};
      const old=d.rules.find(r=>r.id===d.bindings[id]);
      const equal=d.rules.find(r=>this.identitySignature(r)===this.identitySignature(p)&&this.signature(r.mapping)===this.signature(p.mapping));
      const now=new Date().toISOString();
      if(old&&old!==equal){old.enabled=false;old.updatedAt=now;}
      const rule=equal||{...p,id:crypto.randomUUID(),enabled:false,hits:0,createdAt:now,sources:[]};
      if(!equal)d.rules.push(rule);
      // A correction to an existing source must be explicitly re-enabled.
      if(old&&old!==equal)rule.enabled=false;
      d.bindings[id]=rule.id;
      rule.sources=rule.sources.filter(s=>s.documentId!==id);rule.sources.push({...p});rule.updatedAt=now;
      d.logs.push({at:now,actor:p.actor,ruleId:rule.id,action:'审核入账同步表头映射',documentId:id});delete d.pending[id];
    }
    this.write(d);
  },
  peers(r,d=this.read()){return d.rules.filter(x=>this.same(x,r));},
  toggle(id,confirmed=false){
    if(!MatchingRules.canManage())throw Error('当前账号无操作权限');
    const d=this.read(),r=d.rules.find(x=>x.id===id);if(!r)throw Error('规则已变化，请刷新');
    if(!r.enabled || confirmed){
      if(!Object.values(this.scope(r)).some(Boolean))throw Error('请先填写至少一个所属门店识别信息（客户门店号、客户交易处编码或名称）');
      const peers=this.peers(r,d);
      if(!confirmed&&peers.some(x=>this.signature(x.mapping)!==this.signature(r.mapping)))throw Error('请先确认冲突规则');
      peers.forEach(x=>x.enabled=false);r.enabled=true;
    }else r.enabled=false;
    d.logs.push({at:new Date().toISOString(),actor:MatchingRules.actor(),ruleId:id,action:r.enabled?'启用表头规则并停用冲突规则':'停用表头规则'});this.write(d);
  },
  resolve(row,headers){
    const d=this.read(),matches=d.rules.filter(r=>r.enabled&&this.same(r,row)&&Object.values(r.mapping).filter(Boolean).every(h=>headers.includes(h)));
    if(matches.length>1)return {conflict:true,mapping:null};
    if(!matches.length)return null;
    const r=matches[0],mapping=Object.fromEntries(this.fields.map(([k])=>[k,headers.includes(r.mapping[k])?r.mapping[k]:'']));
    return {ruleId:r.id,mapping,missing:this.fields.filter(([k])=>r.mapping[k]&&!mapping[k]).map(([,n])=>n)};
  },
  apply(row,headers){
    const result=this.resolve(row,headers);if(!result)return null;
    if(result.conflict){row.headerMatchingConflict=true;row.headerMatchingWarning='命中多套表头规则，请人工确认';return result;}
    row.headerMatchingConflict=false;
    row.headerMapping={...result.mapping};row.headerMatchingWarning=result.missing.length?`原始表头缺失：${result.missing.join('、')}`:'';
    if(row.rawRecord){for(const [k,h] of Object.entries(result.mapping)){if(h&&Object.hasOwn(row.rawRecord,h)){ const value=row.rawRecord[h]; row[k]=value; const alias={barcode69:'customerBarcode',productName:'customerProductName',storeCode:'customerStoreCode',storeName:'customerStoreName',unitPrice:'retailPrice'}[k]; if(alias)row[alias]=value; }}}
    const d=this.read(),key=JSON.stringify([this.doc(row),result.ruleId]);
    if(Object.values(result.mapping).some(Boolean)&&!d.hits.includes(key)){d.hits.push(key);d.rules.find(r=>r.id===result.ruleId).hits++;this.write(d);}
    return result;
  }
};

const HeaderMatchingView = {
  keyword:'',state:'all',
  esc(v){return DataModificationSelect.escapeHtml(String(v??''));},
  renderAction(){return '';},
  render(){
    HeaderMatching.ensureDemo();
    const rows=HeaderMatching.read().rules.filter(r=>(this.state==='all'||String(r.enabled)===this.state)&&HeaderMatching.searchText(r).includes(this.keyword));
    return `<section class="rule-workspace"><h2>表头匹配</h2><div class="rule-filters"><input id="header-search" placeholder="搜索所属门店或原始表头" aria-label="搜索所属门店或原始表头" value="${this.esc(this.keyword)}"><select id="header-state" aria-label="规则状态"><option value="all">全部状态</option><option value="true" ${this.state==='true'?'selected':''}>启用</option><option value="false" ${this.state==='false'?'selected':''}>停用</option></select><button id="header-query">搜索</button><button id="header-reset">重置</button>${RuleTransfer.toolbar('header')}<button id="header-add" class="rule-primary" style="margin-left:auto" ${MatchingRules.canManage()?'':'disabled'}>新增</button></div><div class="rule-table-scroll"><table class="platform-document-table header-rule-table"><thead><tr><th colspan="3">所属门店信息</th><th colspan="10">原始表头映射</th><th colspan="4"></th></tr><tr>${[...HeaderMatching.identityFields.map(([,name])=>name),'客户门店号','客户交易处编码','客户交易处名称',...HeaderMatching.fields.slice(3).map(([,name])=>name),'启用／停用','命中次数','入库时间','操作'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${HeaderMatching.identityFields.map(([key])=>`<td>${this.esc(HeaderMatching.scope(r)[key]||'—')}</td>`).join('')}${HeaderMatching.fields.map(([key])=>`<td>${this.esc(r.mapping[key]||'未映射')}</td>`).join('')}<td><button class="rule-switch ${r.enabled?'on':''}" role="switch" aria-checked="${r.enabled}" aria-label="${this.esc(r.mapping.storeName||r.mapping.storeCode||'未指定表头')}：启用或停用" data-header-toggle="${r.id}" ${MatchingRules.canManage()?'':'disabled'}><span class="rule-switch-track"><span class="rule-switch-thumb"></span></span><span>${r.enabled?'启用':'停用'}</span></button></td><td>${r.hits}</td><td>${this.esc(r.createdAt.slice(0,10))}</td><td><button data-header-edit="${r.id}" ${MatchingRules.canManage()?'':'disabled'}>编辑</button><button data-header-delete="${r.id}" ${MatchingRules.canManage()?'':'disabled'}>删除</button></td></tr>`).join('')||'<tr><td colspan="17" class="rule-empty">暂无表头匹配规则。来源单据的字段映射审核入账后同步，默认停用。</td></tr>'}</tbody></table></div><p class="rule-subtitle">共 ${rows.length} 条规则</p></section>`;
  },
  refresh(){document.getElementById('main-content').innerHTML=this.render();this.bindEvents();},
  bindEvents(){
    RuleTransfer.bind(this);
    document.getElementById('header-query').onclick=()=>{this.keyword=document.getElementById('header-search').value.trim();this.state=document.getElementById('header-state').value;this.refresh();};
    document.getElementById('header-search').onkeydown=e=>{if(e.key==='Enter')document.getElementById('header-query').click();};
    document.getElementById('header-reset').onclick=()=>{this.keyword='';this.state='all';this.refresh();};
    document.getElementById('header-add').onclick=()=>this.editor();
    document.querySelectorAll('[data-header-edit]').forEach(b=>b.onclick=()=>this.editor(b.dataset.headerEdit));
    document.querySelectorAll('[data-header-delete]').forEach(b=>b.onclick=()=>this.remove(b.dataset.headerDelete));
    document.querySelectorAll('[data-header-toggle]').forEach(b=>b.onclick=()=>{const r=HeaderMatching.read().rules.find(x=>x.id===b.dataset.headerToggle);if(!r)return;const peers=HeaderMatching.peers(r);if(!r.enabled&&peers.some(x=>HeaderMatching.signature(x.mapping)!==HeaderMatching.signature(r.mapping)))return this.conflict(r,peers);try{HeaderMatching.toggle(r.id);this.refresh();}catch(e){Dialog.toast(e.message,'warning');}});
  },
  table(r){return `<table class="platform-document-table"><thead><tr><th>标准字段</th><th>原始表头</th></tr></thead><tbody>${HeaderMatching.fields.map(([k,n])=>`<tr><td>${n}</td><td>${this.esc(r.mapping[k]||'未映射')}</td></tr>`).join('')}</tbody></table>`;},
  modal(title,content){const d=document.createElement('dialog');d.className='rule-dialog header-mapping-dialog';d.innerHTML=`<header><h3>${title}</h3><button aria-label="关闭">×</button></header><div class="rule-dialog-body">${content}</div><footer><button data-close>关闭</button></footer>`;document.body.append(d);d.querySelector('header button').onclick=()=>d.close();d.querySelector('[data-close]').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();return d;},
  editor(id){
    const r=id?HeaderMatching.read().rules.find(r=>r.id===id):null;if(id&&!r)return;
    const d=this.modal(id?'编辑表头匹配':'新增表头匹配',`<h4>所属门店信息</h4><div class="rule-editor-grid">${HeaderMatching.identityFields.map(([k,n])=>`<label>${n}<input data-identity="${k}" value="${this.esc(r?HeaderMatching.scope(r)[k]:'')}" placeholder="请输入实际${n}"></label>`).join('')}</div><h4>原始表头映射</h4><p>左侧为标准表头，右侧填写原始文件中的表头名称。10个字段均可留空，保存后默认停用。</p><table class="platform-document-table"><thead><tr><th>标准表头</th><th>原始表头</th></tr></thead><tbody>${HeaderMatching.fields.map(([k,n])=>`<tr><td><label for="header-field-${k}">${n}</label></td><td><input id="header-field-${k}" data-field="${k}" value="${this.esc(r?.mapping[k]||'')}" placeholder="请输入原始表头名称"></td></tr>`).join('')}</tbody></table><p role="alert"></p>`);
    d.querySelector('[data-close]').textContent='取消';
    const b=document.createElement('button');b.className='rule-primary';b.textContent='保存';d.querySelector('footer').append(b);
    b.onclick=()=>{try{HeaderMatching.save(id,Object.fromEntries([...d.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el.value])),Object.fromEntries([...d.querySelectorAll('[data-identity]')].map(el=>[el.dataset.identity,el.value])));d.close();this.refresh();Dialog.toast('已保存，规则默认停用','success');}catch(e){d.querySelector('[role=alert]').textContent=e.message;}};
  },
  remove(id){
    const d=this.modal('删除表头匹配', '<p>确认删除这条表头匹配规则？删除后不再用于后续自动匹配，已处理的单据保持不变。</p><p role="alert"></p>');
    d.querySelector('[data-close]').textContent='取消';
    const b=document.createElement('button');b.textContent='确认删除';d.querySelector('footer').append(b);
    b.onclick=()=>{try{HeaderMatching.remove(id);d.close();this.refresh();}catch(e){d.querySelector('[role=alert]').textContent=e.message;}};
  },
  conflict(rule,peers){const d=this.modal('表头匹配规则冲突确认',`<p>同一所属门店存在不同映射，请选择一套启用，其他冲突规则将停用。</p>${peers.map(r=>`<section><label><input type="radio" name="header-choice" value="${r.id}"> ${this.esc(r.source)} · ${r.enabled?'启用':'停用'}</label>${this.table(r)}</section>`).join('')}<p role="alert"></p>`);const button=document.createElement('button');button.className='rule-primary';button.textContent='确认启用';button.disabled=true;d.querySelector('footer').append(button);d.querySelectorAll('input').forEach(i=>i.onchange=()=>button.disabled=false);button.onclick=()=>{try{const id=d.querySelector('input:checked').value;const current=HeaderMatching.read().rules.find(r=>r.id===id);if(!current||!HeaderMatching.same(current,rule))throw Error('规则已变化，请重新选择');HeaderMatching.toggle(id,true);d.close();this.refresh();}catch(e){d.querySelector('[role=alert]').textContent=e.message;}};}
};

HeaderMatchingView.editSource = function(row) {
  const headers = QAView.getQaRawHeaders(row);
  const pending = HeaderMatching.read().pending[HeaderMatching.doc(row)];
  const mapping = pending?.mapping || QAView.getQaInitialFieldMapping(row);
  const d=this.modal('字段映射',`<p>原始表头与标准字段一一对应，10个字段均可留空。审核入账后同步至规则库，默认停用。</p><table class="platform-document-table"><thead><tr><th>标准字段</th><th>原始表头</th></tr></thead><tbody>${HeaderMatching.fields.map(([k,n])=>`<tr><td>${n}</td><td><select data-field="${k}" aria-label="${n}"><option value="">未映射</option>${[...new Set([...headers,...Object.values(mapping).filter(Boolean)])].map(h=>`<option value="${this.esc(h)}" ${mapping[k]===h?'selected':''}>${this.esc(h)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table><p role="alert"></p>`);
  const b=document.createElement('button');b.className='rule-primary';b.textContent='保存';d.querySelector('footer').append(b);
  b.onclick=()=>{try{
    if(!IngestionView.canEditMatchedRow(row))throw Error('当前单据已不可编辑');
    const m=Object.fromEntries([...d.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el.value]));
    const values=Object.values(m).filter(Boolean);if(new Set(values).size!==values.length)throw Error('一个原始表头只能对应一个标准字段');
    HeaderMatching.stage(row,m,row.fileName);d.close();Dialog.toast('字段映射已保存，审核入账后同步规则库','success');
  }catch(e){d.querySelector('[role=alert]').textContent=e.message;}};
};
