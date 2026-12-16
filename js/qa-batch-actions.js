/* Exception-row operations. Journal snapshots are replayed after demo seeds load. */
const QABatchActions = {
  storageKey: 'pos_qa_row_operations_v1',
  key(r) { return JSON.stringify([r.documentId || r.sourceFileName || r.fileName || r.sourceId || 'legacy', r.customerStoreCode || r.storeCode, r.yearMonth || r.month]); },
  permitted(action) { return QAView.isPosActor() && QAView.hasQaPermission('异常数据', action); },
  eligible(r) { return r && ['待处理','POS担当待处理','营业担当处理中'].includes(QAView.getExceptionStatus(r)) && (QAView.hasFullDataScope() || QAView.getRejectTeam(r) === Store.getState().team); },
  read() { return JSON.parse(localStorage.getItem(this.storageKey) || '[]'); },
  restore() { for (const event of this.read()) this.apply(event); },
  apply(event) {
    const removed = new Set(event.deleted || []), replacements = new Map(event.rows.map(r => [r.id,r]));
    QAView.data = QAView.data.filter(r => !removed.has(r.id)).map(r => replacements.has(r.id) ? {...replacements.get(r.id),...(r.lastOperatedAt && new Date(r.lastOperatedAt)>new Date(event.at) ? QAView.loadWorkflowState?.()[r.id]||{} : {})} : r);
    if (event.standardRows) {
      const ids = new Set(event.standardRows.map(r => r.id));
      QAView.standardData = QAView.standardData.filter(r => !ids.has(r.id)).concat(event.standardRows);
    }
  },
  selected() { return [...document.querySelectorAll('#qa-tbody .row-cb-qa:checked')].map(cb => QAView.data.find(r => r.id === cb.value)).filter(Boolean); },
  sync() {
    if(!this.selectionBound){this.selectionBound=true;document.addEventListener('change',e=>{if(e.target.matches('#qa-exception-select-all,.row-cb-qa'))this.sync();});}
    const anchor = document.getElementById('qa-btn-export'); if (!anchor) return;
    for (const [action,label,icon] of [['delete','批量删除','fa-trash-can'],['reject','批量驳回','fa-reply']]) {
      let b = document.getElementById('qa-batch-'+action);
      if (!b) { b=document.createElement('button');b.id='qa-batch-'+action;b.type='button';anchor.before(b);b.onclick=()=>this.open(action,this.selected(),true); }
      const rows=this.selected();
      b.hidden=QAView.activeQaTab!=='exception'||!this.permitted(label)||QAView.activeQaStatusTab.exception==='作废';
      b.disabled=!rows.length;
      b.className='settings-table-tool-button disabled:opacity-40 disabled:cursor-not-allowed';
      b.innerHTML=`<i class="fa-solid ${icon}" aria-hidden="true"></i><span>${label}${rows.length?'（'+rows.length+'）':''}</span>`;
    }
  },
  deleteButton(row) {
    if (!this.permitted('删除') || !this.eligible(row)) return '';
    return `<button type="button" class="qa-row-delete px-2 py-1 text-xs rounded text-red-500 hover:bg-red-50" data-id="${QAView.escapeHtml(row.id)}" data-menu-label="删除" title="删除"><i class="fa-regular fa-trash-can"></i></button>`;
  },
  bind() { document.querySelectorAll('.qa-row-delete').forEach(b=>b.onclick=e=>{e.stopPropagation();this.open('delete',[QAView.data.find(r=>r.id===b.dataset.id)].filter(Boolean),false);}); },
  issues(r) {
    const result=[],missing=v=>v==null||['','-','—'].includes(String(v).trim());
    const numeric=(v,label)=>{if(missing(v)||!Number.isFinite(Number(v))){result.push(label+'缺失或格式不正确');return null;}return Number(v);};
    const quantity=numeric(r.quantity,'销售数量'),amount=numeric(r.amount,'销售金额'),price=numeric(r.retailPrice ?? r.unitPrice,'零售单价');
    const cost=missing(r.cost)?null:numeric(r.cost,'销售成本');
    if(quantity!==null&&amount!==null&&price!==null&&Math.abs(quantity*price-amount)>0.01)result.push('销售金额与数量乘以单价不一致');
    if(cost!==null&&amount!==null&&cost>amount)result.push('销售成本高于销售金额');
    if(missing(r.customerProductCode))result.push('客户产品号缺失');
    if(!/^\d{13}$/.test(String(r.customerBarcode ?? r.barcode ?? '')))result.push('客户条形码位数异常');
    if(missing(r.storeCode))result.push('目标门店缺失');
    if(missing(r.productName))result.push('产品名称缺失');
    if(r.customerProductName&&r.productName&&r.customerProductName!==r.productName)result.push('客户产品名称与标准产品名称不一致');
    return result;
  },
  commit(action, ids, batch, note='') {
    const permission=action==='delete'?(batch?'批量删除':'删除'):'批量驳回';
    if(!this.permitted(permission))throw Error('当前账号没有操作权限');
    const rows=ids.map(id=>QAView.data.find(r=>r.id===id));
    if(!rows.length||rows.some(r=>!this.eligible(r)))throw Error('所选数据状态或权限已变化，请刷新后重试');
    const keys=new Set(rows.map(r=>this.key(r))), selected=new Set(ids);
    const group=QAView.data.filter(r=>keys.has(this.key(r)));
    if(group.some(r=>!(QAView.hasFullDataScope()||QAView.getRejectTeam(r)===Store.getState().team)))throw Error('涉及的门店包含无权处理的数据');
    const at=new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}), actor=Store.getState().userName||'POS担当';
    const event={id:crypto.randomUUID(),action:permission,at,actor,deleted:action==='delete'?ids:[],rows:[],before:group.map(r=>({...r})),note,standardRows:[]};
    for(const original of group) {
      if(action==='delete'&&selected.has(original.id))continue;
      const r={...original,lastOperatorName:actor,lastOperatedAt:at,lastAction:permission};
      if(action==='reject') {
        if(!this.eligible(r))continue;
        const owner=QAView.getRejectAssignee(QAView.getRejectTeam(r));
        Object.assign(r,{workflowStatus:'营业担当处理中',currentOwnerType:'sales',currentOwnerName:owner.user,currentOwnerTeam:owner.team,currentOwnerUserName:owner.user,rejectNote:note,rejectedBy:actor,rejectedAt:at});
      } else {
        const issues=this.issues(r);
        Object.assign(r,{workflowStatus:issues.length?'待处理':'已解决',exceptionResolutionStatus:issues.length?'':'已解决',abnormalDescription:issues.join('；'),remark:issues.join('；'),issue:issues.join('；'),reason:issues.join('；'),aiJudgment:'',abnormalItems:issues.map(problem=>({problem,resolution:'待处理'})),currentOwnerType:'pos',currentOwnerName:'POS担当',recheckedAt:at});
      }
      event.rows.push(r);
    }
    if(action==='delete') for(const key of keys) {
      const remaining=event.rows.filter(r=>this.key(r)===key);
      if(remaining.length&&remaining.every(r=>r.workflowStatus==='已解决'))event.standardRows.push({...remaining[0],id:'recheck-standard:'+key,workflowStatus:'待通过',recheckRows:remaining});
    }
    const events=this.read();events.push(event);localStorage.setItem(this.storageKey,JSON.stringify(events));
    this.apply(event);QAView.saveWorkflowState();QAView.saveRejectedStandardRows();
    if(typeof SettingsView!=='undefined') {
      SettingsView.appendCompetitorProductLog(permission,`异常明细 ${ids.length} 条`,action==='delete'?`删除 ${ids.length} 条，重新自检 ${keys.size} 个文件门店，剩余异常 ${event.rows.filter(r=>r.workflowStatus==='待处理').length} 条`:note||`驳回 ${keys.size} 个文件门店`);
      const logs=SettingsView.getCompetitorProductLogs();if(logs[0])logs[0].module='质量检查';localStorage.setItem('pos_demo_competitor_product_logs_v1',JSON.stringify(logs));
    }
    return event;
  },
  open(action, rows, batch) {
    if(!rows.length)return;
    const permission=action==='delete'?(batch?'批量删除':'删除'):'批量驳回';
    if(!this.permitted(permission)||rows.some(r=>!this.eligible(r)))return Dialog.toast('当前数据不可执行该操作','warning');
    // Store-mode checkboxes represent all displayed store details; deletion remains row-scoped.
    if(batch&&QAView.exceptionDisplayMode!=='detail') {
      const keys=new Set(rows.map(r=>this.key(r)));
      rows=QAView.data.filter(r=>keys.has(this.key(r))&&this.eligible(r));
    }
    const ids=rows.map(r=>r.id),d=QAForcePass.dialog(action==='delete'?'删除确认':'批量驳回');
    const count=new Set(rows.map(r=>this.key(r))).size;
    d.querySelector('section').innerHTML=action==='delete'
      ? `<p class="qa-force-warning">${batch?`确认删除选中的 ${ids.length} 条明细数据？删除后，系统将重新自检涉及的各文件门店，移除这些门店当前的异常列表记录，并根据最新自检结果重新生成全部异常记录。`:'确认删除这条明细数据？删除后，系统将重新自检该文件门店，移除该门店当前的异常列表记录，并根据最新自检结果重新生成全部异常记录。'}</p><p role="alert"></p>`
      : `<h4>驳回影响范围</h4><p class="qa-force-warning">本次涉及 ${count} 个文件门店。驳回按文件门店执行，所选门店下所有待处理、驳回待处理及待复核异常明细将一并驳回至对应营业担当。</p><label>手动备注信息<textarea rows="3" maxlength="500" placeholder="请输入补充说明或处理建议（选填）">请根据异常提示去修正</textarea></label><p role="alert"></p>`;
    d.querySelector('footer').innerHTML=`<button type="button">取消</button><button type="button" style="background:#ef4444;color:white">${action==='delete'?'确认删除':'确认驳回'}</button>`;
    d.querySelector('footer button').onclick=()=>d.close();
    d.querySelector('footer button:last-child').onclick=()=>{try{this.commit(action,ids,batch,d.querySelector('textarea')?.value.trim()||'');d.close();QAView.renderExceptionTable();Dialog.toast(action==='delete'?'已删除并完成重新自检':'已批量驳回','success');}catch(e){d.querySelector('[role=alert]').textContent=e.message;}};
  }
};
