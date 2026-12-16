/* Excel transfer for local matching rule repositories. */
const RuleTransfer = {
  names:{store:'门店匹配',product:'产品匹配',header:'表头匹配'},
  fields(type){
    if(type==='header')return [...HeaderMatching.identityFields.map(([key,label])=>[key,'所属门店-'+label]),...HeaderMatching.fields.map(([key,label])=>['mapping.'+key,'原始表头-'+label])];
    return type==='store'
      ? [['system','系统名称'],['customerStoreNo','客户门店号'],['sourceCode','客户门店编码'],['sourceName','客户门店名称'],['targetCode','好丽友交易处编码'],['targetName','好丽友交易处名称']]
      : [['system','系统名称'],['sourceCode','客户产品号'],['sourceBarcode','客户条形码'],['sourceName','客户产品名称'],['targetCode','好丽友产品编码（A码）'],['targetName','好丽友产品名称']];
  },
  can(type,action){return SettingsView.hasCurrentPermission('匹配规则库',this.names[type],action);},
  guard(type,action){if(!this.can(type,action))throw Error('当前角色没有'+action+'权限');},
  repository(type){return type==='header'?HeaderMatching:MatchingRules;},
  fieldValue(type,r,key){return type==='header'&&key.startsWith('mapping.')?r.mapping?.[key.slice(8)]:r[key];},
  signature(type,r){return JSON.stringify(this.fields(type).map(([k])=>String(this.fieldValue(type,r,k)||'').trim()));},
  toolbar(type){return `<span class="rule-transfer-tools">${['导入','导出'].filter(a=>this.can(type,a)).map(a=>`<button class="settings-table-tool-button table-export-button" data-rule-transfer="${a}" data-type="${type}"><i aria-hidden="true" class="fa-solid ${a==='导入'?'fa-upload':'fa-download'}"></i><span>${a}</span></button>`).join('')}</span>`;},
  bind(view){
    document.querySelectorAll('[data-rule-transfer]').forEach(b=>b.onclick=()=>{try{this.guard(b.dataset.type,b.dataset.ruleTransfer);b.dataset.ruleTransfer==='导入'?this.importDialog(b.dataset.type,view):this.exportCurrent(b.dataset.type,view,b);}catch(e){Dialog.toast(e.message,'warning');}});
  },
  workbook(sheets,filename){
    const book=XLSX.utils.book_new();
    for(const [name,rows] of sheets){
      const sheet=XLSX.utils.aoa_to_sheet(rows);sheet['!cols']=(rows[0]||[]).map(()=>({wch:28}));
      XLSX.utils.book_append_sheet(book,sheet,name);
    }
    XLSX.writeFile(book,filename);
  },
  template(type){
    this.guard(type,'导入');
    const required=type==='header'?'10个字段均可留空；整行为空跳过。启用时所属门店三项实际值至少填写一项。':'必填：'+(type==='store'?'好丽友交易处编码、好丽友交易处名称；客户门店编码、客户门店名称至少填写一项':'客户条形码、客户产品名称、好丽友产品编码（A码）、好丽友产品名称');
    this.workbook([['填写说明',[['填写说明'],[required],['所有编码及条形码请设置为文本，保留前导零。'],['请保持表头不变；重复规则跳过；有效记录导入，错误及重复记录跳过。'],[type==='header'?'所属门店三列填写实际值；原始表头各列填写列名，例如销售小计。':'好丽友编码与名称必须对应主数据；导入默认停用。']]],['导入数据',[this.fields(type).map(f=>f[1])]]],this.names[type]+'导入模板.xlsx');
  },
  validate(type,rows){
    const fields=this.fields(type),headers=rows[0]||[];
    if(headers.length!==fields.length||fields.some((f,i)=>String(headers[i]||'').trim()!==f[1]))throw Error('模板表头不正确，请下载当前模板填写');
    const existing=this.repository(type).read().rules.filter(r=>type==='header'||r.type===type);
    const seen=new Map(existing.map(r=>[this.signature(type,r),'规则库已存在（规则编号：'+r.id+'）']));
    const results=[];
    rows.slice(1).forEach((cells,index)=>{
      if(!cells.some(v=>String(v??'').trim()))return;
      const value=Object.fromEntries(fields.map(([k],i)=>[k,String(cells[i]??'').trim()]));
      const r=type==='header'?{...Object.fromEntries(HeaderMatching.identityFields.map(([k])=>[k,value[k]])),mapping:Object.fromEntries(HeaderMatching.fields.map(([k])=>[k,value['mapping.'+k]]))}:{...value,type};
      let error='';
      if(cells.slice(fields.length).some(v=>String(v??'').trim()))error='存在模板外的额外列';
      if(type==='header'){
        const values=Object.values(r.mapping).filter(Boolean);
        if(new Set(values).size!==values.length)error='一个原始表头只能对应一个标准字段';
      }else{
        const required=type==='store'?['targetCode','targetName']:['sourceBarcode','sourceName','targetCode','targetName'];
        const missing=fields.filter(([k])=>required.includes(k)&&!value[k]).map(f=>f[1]);
        if(type==='store'&&!value.sourceCode&&!value.sourceName)missing.push('客户门店编码、客户门店名称至少填写一项');
        if(missing.length)error='缺少必填：'+missing.join('、');
        if(!error){
          const masters=type==='store'?IngestionView.getIngestionTradeMasterRecords():[];
          const master=type==='store'?masters.find(x=>x.code===value.targetCode):QAView.getQaProductMasterRecord(value.targetCode);
          const demo=existing.find(x=>x.isDemo&&x.targetCode===value.targetCode&&x.targetName===value.targetName);
          if(master&&master.name===value.targetName){r.targetBarcode=master.barcode||'';}
          else if(demo){r.targetBarcode=demo.targetBarcode||'';r.isDemo=true;}
          else error='好丽友编码与名称未匹配到同一条主数据';
        }
      }
      const signature=this.signature(type,r);
      const status=error?'错误':seen.has(signature)?'重复':'可导入';
      const reason=status==='重复'?seen.get(signature):'';
      if(!error&&!seen.has(signature))seen.set(signature,'与文件内第'+(index+2)+'行重复');
      results.push({row:index+2,cells,r,status,error,reason});
    });
    return results;
  },
  commit(type,rows,filename){
    this.guard(type,'导入');
    const results=this.validate(type,rows);

    const repo=this.repository(type),data=repo.read(),now=new Date().toISOString();
    const accepted=results.filter(r=>r.status==='可导入');
    for(const item of accepted){
      const r={...item.r,importedTemplate:true,id:crypto.randomUUID(),enabled:false,hits:0,lastHit:'',createdAt:now,modifiedAt:now,updatedAt:now,modifiedBy:MatchingRules.actor(),source:filename,sources:[],status:'正常'};
      if(type!=='header')r.key=MatchingRules.sourceKey(r);
      data.rules.push(r);
      data.logs.push({ruleId:r.id,at:now,actor:MatchingRules.actor(),action:'Excel导入，默认停用'});
    }
    repo.write(data);
    this.log(type,'导入',filename,`新增 ${accepted.length} 条，失败 ${results.filter(r=>r.error).length} 条，跳过重复 ${results.filter(r=>r.status==='重复').length} 条`);
    return results;
  },
  log(type,action,file,detail){
    SettingsView.appendCompetitorProductLog(action,this.names[type]+' / '+file,detail);
    SettingsView.logs[0].module='匹配规则库';
    localStorage.setItem('pos_demo_competitor_product_logs_v1',JSON.stringify(SettingsView.getCompetitorProductLogs()));
  },
  demoResults(type,scenario){
    return Array.from({length:5},(_,i)=>{
      const n=String(i+1).padStart(3,'0');
      let cells=type==='store'?['演示系统','S'+n,'C'+n,'演示门店'+n,'T'+n,'演示交易处'+n]:type==='product'?['演示系统','SKU'+n,'6920907800'+n,'客户产品'+n,'A-DEMO-'+n,'演示标准产品'+n]:this.fields(type).map(([,label])=>'原始'+label);
      let error='';
      if(scenario==='failure'&&i===1){
        if(type==='header'){cells[4]=cells[3];error='一个原始表头不能对应多个标准字段';}
        else if(type==='store'){cells[2]='';cells[3]='';error='客户门店编码、客户门店名称至少填写一项';}
        else {cells[4]='';error='好丽友产品编码（A码）不能为空';}
      }
      if(scenario==='failure'&&i===4){
        if(type==='header'){cells[6]=cells[5];error='原始表头重复映射，请检查客户产品号';}
        else {cells[5]='不对应的名称';error='好丽友编码与名称未匹配到同一条主数据';}
      }
      return {row:i+2,cells,error,reason:scenario==='duplicate'&&i>=3?'与文件内第'+(i-1)+'行重复':'',status:error?'错误':scenario==='duplicate'&&i>=3?'重复':'可导入'};
    });
  },
  importDialog(type,view){
    const esc=v=>HeaderMatchingView.esc(v);
    const hint=type==='header'?'先填写所属门店实际值，再填写10项原始表头名称；映射可留空。':type==='store'?'客户门店编码、客户门店名称至少填写一项；好丽友交易处编码及名称必填。':'必填：客户条形码、客户产品名称、好丽友A码及产品名称。';
    const d=HeaderMatchingView.modal('导入'+this.names[type],`<div class="rule-import-template"><div><strong>1. 下载并填写模板</strong><p>${hint}</p></div><button data-template class="settings-table-tool-button"><i class="fa-solid fa-download" aria-hidden="true"></i> 下载模板</button></div><h4>2. 上传文件</h4><input data-file type="file" accept=".xlsx" hidden><button type="button" class="rule-upload-zone" data-choose><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i><strong>点击选择或拖拽文件到此处</strong><span>支持 .xlsx 格式，请使用当前模块模板</span></button><div data-file-info class="rule-file-info" hidden></div><div data-preview aria-live="polite"></div><p role="alert"></p>`);
    d.classList.add('rule-import-dialog');d.querySelector('[data-close]').textContent='取消';
    const confirm=document.createElement('button');confirm.className='rule-primary';confirm.textContent='确认导入';confirm.disabled=true;d.querySelector('footer').append(confirm);
    let rows=null,filename='',revision=0,demoResults=null;
    d.querySelector('[data-template]').onclick=()=>this.template(type);
    const input=d.querySelector('[data-file]'),zone=d.querySelector('[data-choose]'),info=d.querySelector('[data-file-info]');
    zone.onclick=()=>input.click();
    const reset=()=>{revision++;demoResults=null;rows=null;input.value='';info.hidden=true;zone.hidden=false;confirm.disabled=true;confirm.textContent='确认导入';d.querySelector('[data-preview]').innerHTML='';d.querySelector('[role=alert]').textContent='';};
    const demos=document.createElement('div');demos.className='rule-import-demos';
    demos.innerHTML='<span>演示</span><button type="button" data-demo="success">全部通过</button><button type="button" data-demo="failure">部分失败</button><button type="button" data-demo="duplicate">存在重复</button>';
    d.querySelector('footer').prepend(demos);
    demos.querySelectorAll('button').forEach(button=>button.onclick=()=>{
      reset();
      demoResults=this.demoResults(type,button.dataset.demo);
      filename='演示-'+button.textContent+'.xlsx';
      confirm.disabled=false;

    });
    const load=async file=>{
      if(!file)return;
      demoResults=null;
      const token=++revision;
      rows=null;confirm.disabled=true;d.querySelector('[data-preview]').innerHTML='';d.querySelector('[role=alert]').textContent='';
      if(!file)return;
      zone.hidden=true;info.hidden=false;
      info.innerHTML=`<i class="fa-solid fa-file-excel" aria-hidden="true"></i><div><strong>${esc(file.name)}</strong><small>${Math.max(1,Math.round(file.size/1024))} KB</small></div><button data-replace>重新选择</button><button data-remove>移除</button>`;
      info.querySelector('[data-replace]').onclick=()=>input.click();info.querySelector('[data-remove]').onclick=reset;
      d.querySelector('[data-preview]').textContent='正在读取文件…';
      try{
        this.guard(type,'导入');if(!/\.xlsx$/i.test(file.name))throw Error('仅支持 .xlsx 文件');
        const bytes=await file.arrayBuffer();if(token!==revision)return;const book=XLSX.read(bytes,{type:'array'});
        const sheet=book.Sheets['导入数据']||book.Sheets['规则数据'];if(!sheet)throw Error('缺少“导入数据”工作表，请使用模板');
        rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false,blankrows:true});filename=file.name;
        confirm.disabled=false;confirm.textContent='确认导入';
        d.querySelector('[data-preview]').textContent='文件已就绪，点击确认后校验并导入。';
      }catch(error){if(token!==revision)return;rows=null;d.querySelector('[data-preview]').innerHTML='';d.querySelector('[role=alert]').textContent=error.message;}
    };
    input.onchange=()=>load(input.files[0]);
    zone.ondragover=e=>{e.preventDefault();zone.classList.add('is-dragging');};
    zone.ondragleave=()=>zone.classList.remove('is-dragging');
    zone.ondrop=e=>{e.preventDefault();zone.classList.remove('is-dragging');load(e.dataTransfer.files[0]);};
    confirm.onclick=async()=>{
      if(confirm.disabled)return;
      const simulation=demoResults,sourceRows=rows,file=filename;
      confirm.disabled=true;confirm.textContent='正在校验并导入…';
      d.querySelectorAll('button,input').forEach(el=>el.disabled=true);
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      try{
        this.guard(type,'导入');
        const results=simulation||this.commit(type,sourceRows,file);
        d.close();if(!simulation)view.refresh();
        this.resultDialog(type,view,file,results,Boolean(simulation));
      }catch(e){
        d.querySelectorAll('button,input').forEach(el=>el.disabled=false);
        confirm.textContent='确认导入';d.querySelector('[role=alert]').textContent=e.message;
      }
    };
  },
  resultDialog(type,view,filename,results,simulation=false){
    const failed=results.filter(r=>r.error).length;
    const duplicates=results.filter(r=>r.status==='重复').length;
    const success=results.filter(r=>r.status==='可导入').length;
    const message=`成功导入 ${success} 条，失败 ${failed} 条，重复 ${duplicates} 条。`;
    const d=HeaderMatchingView.modal('导入结果',`<div class="rule-import-summary" role="status"><i class="fa-solid ${failed||duplicates?'fa-circle-info':'fa-circle-check'}" aria-hidden="true"></i><p>${message}</p></div>`);
    d.classList.add('rule-import-summary-dialog');
    const button=d.querySelector('[data-close]');button.textContent='确定';button.classList.add('rule-primary');
  },
  async exportCurrent(type,view,trigger){
    if(trigger.disabled)return;
    trigger.disabled=true;const original=trigger.innerHTML;trigger.textContent='正在导出…';await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));try{
      this.guard(type,'导出');
      let rules=this.repository(type).read().rules.filter(r=>type==='header'||r.type===type);
      rules=rules.filter(r=>(view.state==='all'||String(r.enabled)===view.state)&&(type==='header'?HeaderMatching.searchText(r).includes(view.keyword):[r.system,r.customerStoreNo,r.storeName,r.storeId,r.sourceCode,r.sourceBarcode,r.sourceName,r.targetCode,r.targetBarcode,r.targetName].join(' ').toLowerCase().includes(view.keyword.toLowerCase())));
      if(!rules.length)throw Error('没有可导出的规则');
      const fields=this.fields(type),file=this.names[type]+'规则.xlsx';
      this.workbook([['规则数据',[fields.map(f=>f[1]),...rules.map(r=>fields.map(([k])=>String(this.fieldValue(type,r,k)||'')))]],['状态信息',[['规则编号','启用状态','命中次数','入库时间'],...rules.map(r=>[r.id,r.enabled?'启用':'停用',r.hits,r.createdAt])]]],file);
      this.log(type,'导出',file,'导出 '+rules.length+' 条');Dialog.toast('已导出 '+rules.length+' 条规则','success');
    }catch(e){Dialog.toast(e.message,'warning');}finally{trigger.disabled=false;trigger.innerHTML=original;}
  }
};
