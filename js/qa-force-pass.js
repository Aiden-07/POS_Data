/* Local demo: durable approval journal and evidence share one IndexedDB transaction. */
const QAForcePass = {
  records: [],
  permitted() { return QAView.isPosActor() && QAView.hasQaPermission('异常数据', '通过（强制通过）'); },
  visible() { return QAView.activeQaTab === 'exception' && QAView.activeQaStatusTab.exception === '待处理'; },
  allowed(row) { return this.permitted() && (QAView.hasFullDataScope() || QAView.getRejectTeam(row) === Store.getState().team); },
  key(row) { return JSON.stringify([row.documentId || row.sourceFileName || row.fileName || row.sourceId || row.id, row.customerStoreCode || row.storeCode, row.yearMonth || row.month]); },
  expand(rows, storeView) { const keys = new Set(rows.map(r => this.key(r))); return storeView ? QAView.data.filter(r => keys.has(this.key(r))) : rows; },
  async db() {
    return new Promise((resolve,reject) => { const r=indexedDB.open('pos-qa-force-pass',1); r.onupgradeneeded=()=>r.result.createObjectStore('events',{keyPath:'id'}); r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error); });
  },
  async restore() {
    const db=await this.db();
    this.records=await new Promise((resolve,reject)=>{const r=db.transaction('events').objectStore('events').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);}); db.close();
    for(const record of this.records) this.apply(record);
  },
  apply(record) {
    for(const snapshot of record.rows) {
      const row=QAView.data.find(r=>r.id===snapshot.id); if(!row) continue;
      Object.assign(row,{workflowStatus:'已通过',exceptionResolutionStatus:'已解决',forcePassId:record.id,approvedBy:record.actor,approvedAt:record.at,lastAction:'人工强制通过',lastOperatorName:record.actor});
    }
    // Only complete document/store groups flow into the standard view.
    for(const snapshot of record.rows) {
      const group=QAView.data.filter(r=>this.key(r)===this.key(snapshot));
      if(!group.length || group.some(r=>!['已通过','已解决','作废'].includes(QAView.getExceptionStatus(r)))) continue;
      const id='force-standard:'+this.key(snapshot);
      if(!QAView.standardData.some(r=>r.id===id)) QAView.standardData.push({...snapshot,id,workflowStatus:'待通过',forcePassRows:group.filter(r=>r.workflowStatus==='已通过').map(r=>({...r})),forcePassId:record.id,remark:'人工强制通过；原异常及凭证见强制通过记录'});
    }
  },
  sync() {
    const exportButton=document.getElementById('qa-btn-export'); if(!exportButton) return;
    let button=document.getElementById('qa-force-batch');
    if(!button) {button=document.createElement('button');button.id='qa-force-batch';button.className='px-3 py-2 rounded-lg bg-brand text-white text-sm disabled:opacity-40';exportButton.before(button);button.onclick=()=>{const rows=[...document.querySelectorAll('#qa-tbody .row-cb-qa:checked')].map(cb=>QAView.data.find(r=>r.id===cb.value)).filter(Boolean);this.open(rows,QAView.exceptionDisplayMode!=='detail');};}
    button.hidden=!(this.visible()&&this.permitted());
    const n=document.querySelectorAll('#qa-tbody .row-cb-qa:checked').length;
    button.disabled=!n;
    button.className=n
      ? 'px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:bg-blue-700 hover:shadow-brand/30 hover:-translate-y-0.5'
      : 'px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
    button.innerHTML=`<i class="fa-solid fa-check mr-1" aria-hidden="true"></i>通过${n?`（${n}）`:''}`;

  },
  dialog(title) {
    const d=document.createElement('dialog');d.className='qa-force-dialog';
    d.innerHTML=`<header><strong>${title}</strong><button type="button" aria-label="关闭">×</button></header><section></section><footer></footer>`;
    document.body.append(d);d.querySelector('header button').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;
  },
  open(rows, storeView=false) {
    if(!this.permitted()||!rows.length)return;
    const ids=[...new Set(this.expand(rows,storeView).filter(r=>this.allowed(r)&&QAView.getExceptionStatus(r)==='待处理').map(r=>r.id))];
    if(!ids.length)return Dialog.toast('没有可通过的待处理数据','warning');
    const d=this.dialog('通过确认');let files=[],busy=false;const urls=[];
    d.querySelector('section').innerHTML=`<p class="qa-force-warning">本次为强制通过。${storeView?'将处理所选门店当前单据内全部待处理异常明细，包括被筛选条件隐藏的明细。':'仅处理所选产品明细。'}将忽略所选数据的业务异常并继续流转，原异常、通过说明及附件凭证将保留，请确认处理依据。</p><p id="qa-force-evidence-hint"><strong>通过说明与附件凭证至少提供一项，也可同时提供。</strong></p><label>通过说明<textarea aria-describedby="qa-force-evidence-hint" rows="4" maxlength="2000" placeholder="请说明强制通过原因，也可粘贴聊天确认内容"></textarea></label><label>附件凭证<input type="file" multiple accept=".jpg,.jpeg,.png,.pdf,.xls,.xlsx,.doc,.docx"></label><p>支持业务单据、聊天截图，也可粘贴图片。最多10个文件，单个20MB。文字说明与附件至少提供一项。</p><div class="qa-force-files"></div><p class="qa-force-error" role="alert"></p>`;
    const error=message=>d.querySelector('.qa-force-error').textContent=message;
    const draw=()=>{urls.splice(0).forEach(URL.revokeObjectURL);const list=d.querySelector('.qa-force-files');list.replaceChildren();files.forEach((file,i)=>{const line=document.createElement('div'),url=URL.createObjectURL(file);urls.push(url);const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=file.name;a.download=file.name;line.append(a);if(/^image\/(png|jpeg)$/.test(file.type)){const img=document.createElement('img');img.src=url;img.alt=file.name;line.prepend(img);}const remove=document.createElement('button');remove.type='button';remove.textContent='移除';remove.onclick=()=>{if(!busy){files.splice(i,1);draw();}};line.append(remove);list.append(line);});};
    const add=list=>{if(busy)return;error('');for(const f of list){if(files.length>=10||f.size>20*1024*1024||! /\.(png|jpe?g|pdf|xlsx?|docx?)$/i.test(f.name)){error('附件超出数量、大小限制或格式不支持');continue;}files.push(f);}draw();};
    d.querySelector('input').onchange=e=>{add(e.target.files);e.target.value='';};
    d.addEventListener('paste',e=>{const images=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith('image/'));if(images.length){e.preventDefault();add(images);}});
    d.addEventListener('close',()=>urls.forEach(URL.revokeObjectURL));
    d.querySelector('footer').innerHTML=`<button type="button">取消</button><button type="button" class="qa-force-confirm">确认通过（${ids.length}条）</button>`;
    d.querySelector('footer button').onclick=()=>{if(!busy)d.close();};d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    d.querySelector('.qa-force-confirm').onclick=async()=>{
      if(busy)return;const note=d.querySelector('textarea').value.trim();if(!note&&!files.length){error('请填写通过说明或上传附件凭证，至少提供一项后才能通过。');d.querySelector('textarea').focus();return;}
      if(!this.permitted())return error('当前账号没有强制通过权限');
      busy=true;d.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=true);
      try {
        const db=await this.db();
        const candidates=ids.map(id=>QAView.data.find(r=>r.id===id)).filter(Boolean);
        const valid=candidates.filter(r=>this.allowed(r)&&QAView.getExceptionStatus(r)==='待处理');

        if(!valid.length){db.close();throw new Error('所选数据状态或权限已变化，请刷新后重试');}
        const record={id:crypto.randomUUID(),at:new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}),actor:Store.getState().userName||'POS担当',note,files,rows:valid.map(r=>({...r})),storeView};
        await new Promise((resolve,reject)=>{const tx=db.transaction('events','readwrite');const store=tx.objectStore('events');const check=store.getAll();check.onsuccess=()=>{const done=new Set(check.result.flatMap(event=>event.rows.map(row=>row.id)));if(record.rows.some(row=>done.has(row.id))){tx.abort();return;}store.add(record);};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error || new Error('记录保存失败'));tx.onabort=()=>reject(tx.error || new Error('数据已被其他窗口处理，请刷新后重试'));});db.close();
        this.records.push(record);this.apply(record);d.close();QAView.renderExceptionTable();QAView.renderStandardTable();
        Dialog.toast(`通过 ${valid.length} 条，跳过 ${ids.length-valid.length} 条`,'success');
      }catch(e){error('未完成通过：'+e.message);busy=false;d.querySelectorAll('button,input,textarea').forEach(el=>el.disabled=false);}
    };
  },
  history(rowId) {
    if(!QAView.hasQaPermission('异常数据','单据详情'))return;
    const d=this.dialog('强制通过操作日志'),body=d.querySelector('section'),urls=[];
    const records=this.records.filter(r=>r.rows.some(row=>(!rowId||row.id===rowId)&&(QAView.hasFullDataScope()||QAView.getRejectTeam(row)===Store.getState().team)));
    if(!records.length)body.textContent='暂无强制通过记录';
    for(const record of records.slice().reverse()) {const box=document.createElement('article');const p=document.createElement('p');p.textContent=`${record.at} · ${record.actor} · 人工强制通过`;box.append(p);const note=document.createElement('p');note.textContent=record.note||'已提供附件凭证';box.append(note);record.rows.filter(row=>(!rowId||row.id===rowId)&&(QAView.hasFullDataScope()||QAView.getRejectTeam(row)===Store.getState().team)).forEach(row=>{const info=document.createElement('p');info.textContent=`${row.storeName}（${row.storeCode}） · ${row.productName} · 原异常：${row.abnormalDescription||row.remark||row.aiJudgment||'—'}`;box.append(info);});for(const file of record.files){const a=document.createElement('a');a.href=URL.createObjectURL(file);urls.push(a.href);a.download=file.name;a.textContent=file.name;box.append(a);}body.append(box);}
    d.addEventListener('close',()=>urls.forEach(URL.revokeObjectURL));
  }
};
