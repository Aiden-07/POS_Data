const IngestionView = {
  data: [],
  filteredData: [],
  activeDataMode: 'files',
  allStatusSelections: {
    files: ['pending', 'checking', 'completed'],
    stash: ['pending', 'checking', 'processing', 'review']
  },
  promotedStashKeys: new Set(),
  failedStashKeys: new Set(),
  rejectedStashKeys: new Set(),
  stashEdits: new Map(),
  approvedOriginalIds: new Set(),
  expandedMatchedTeams: new Set(),
  qualityOriginalStates: {},
  checkingMinDurationMs: 10000,
  stashCheckState: {
    active: false,
    count: 0
  },

  // 获取当前语言
  getCurrentLang() {
    return Store?.getState?.()?.lang || 'cn';
  },

  isPosActor() {
    return Store?.isPosActor?.() !== false;
  },

  hasFullDataScope() {
    const actor = Store?.getState?.() || {};
    if (actor.isAdmin || actor.team === '全部数据') return true;
    const role = typeof SettingsView !== 'undefined'
      ? SettingsView.roles?.find((item) => item.name === actor.userRole)
      : null;
    return role?.dataScope === '全部数据';
  },

  hasIngestionPermission(child, action) {
    return typeof SettingsView !== 'undefined'
      && SettingsView.hasCurrentPermission('文件收取', child, action);
  },

  loadWorkflowState() {
    try { return JSON.parse(localStorage.getItem('pos_demo_ingestion_workflow') || '{}'); }
    catch (error) { return {}; }
  },

  saveWorkflowState() {
    const saved = {};
    this.data.forEach((row) => {
      if (!row.workflowStatus) return;
      saved[row.id] = {
        workflowStatus: row.workflowStatus, handler: row.handler || '', remark: row.remark || '',
        rejectedBy: row.rejectedBy || '', rejectedAt: row.rejectedAt || '',
        salesSubmitNote: row.salesSubmitNote || '', salesSubmittedBy: row.salesSubmittedBy || '', salesSubmittedAt: row.salesSubmittedAt || '',
        currentOwnerType: row.currentOwnerType || '', currentOwnerName: row.currentOwnerName || '', currentOwnerTeam: row.currentOwnerTeam || '',
        lastOperatorName: row.lastOperatorName || '', lastOperatorRole: row.lastOperatorRole || '', lastAction: row.lastAction || '', lastOperatedAt: row.lastOperatedAt || ''
      };
    });
    localStorage.setItem('pos_demo_ingestion_workflow', JSON.stringify(saved));
  },

  getWorkflowStatus(row = {}) {
    if (this.isAutomaticQualityRecord(row)) return '质检中';
    if (row.workflowStatus) return row.workflowStatus;
    if (String(row.status).includes('质量校验中')) return '质检中';
    if (/(已同步|已通过)/.test(String(row.status))) return '已同步';
    if (String(row.status).includes('校验失败')) return '校验失败';
    return '待通过';
  },

  getRoleDisplayStatus(row = {}) {
    const workflowStatus = this.getWorkflowStatus(row);
    if (workflowStatus === '作废') return '作废';
    if (workflowStatus === '质检中') return '质检中';
    if (workflowStatus === '营业担当处理中') return '驳回待处理';
    if (workflowStatus === 'POS担当待处理') return '待复核';
    return this.getMatchedQualityStatus(row);
  },

  getMatchedQualityStatus(row = {}) {
    const status = this.getWorkflowStatus(row);
    if (status === '作废') return '作废';
    return status === '已同步' || /已同步|已通过/.test(String(row.status || '')) ? '已质检' : '待质检';
  },

  getMatchedResponsibility(row = {}) {
    const status = this.getWorkflowStatus(row);
    let currentOwnerType = row.currentOwnerType;
    let currentOwnerName = row.currentOwnerName;
    if (status === '已同步') {
      currentOwnerType = 'pos';
      currentOwnerName = 'POS担当';
    }
    if (!currentOwnerType) currentOwnerType = status === '营业担当处理中' ? 'sales' : (status === '质检中' ? 'system' : 'pos');
    const hasOwner = value => Boolean(String(value || '').trim()) && String(value).trim() !== '-';
    if (!hasOwner(currentOwnerName)) {
      if (currentOwnerType === 'sales') {
        currentOwnerName = [row.currentOwnerTeam, row.handler, row.team].find(hasOwner) || '营业担当';
      }
      else if (currentOwnerType === 'system') currentOwnerName = '系统';
      else currentOwnerName = 'POS担当';
    }
    const lastOperatorName = status === '已同步'
      ? 'POS担当'
      : (row.lastOperatorName || row.salesSubmittedBy || row.rejectedBy || row.approvedBy || '系统');
    return { currentOwnerType, currentOwnerName, lastOperatorName };
  },

  hasMatchedEditPermission() {
    if (this.isPosActor()) return true;
    const role = typeof SettingsView !== 'undefined' ? SettingsView.roles?.find((item) => item.name === Store.getState().userRole) : null;
    return Boolean(role?.functions?.some((permission) => permission === '文件收取/单门店已匹配数据:编辑'));
  },

  canEditMatchedRow(row = {}) {
    const status = this.getWorkflowStatus(row);
    if (!this.hasIngestionPermission('单门店已匹配数据', '编辑')) return false;
    if (this.isPosActor()) return ['待通过', 'POS担当待处理'].includes(status);
    const responsibility = this.getMatchedResponsibility(row);
    return this.hasMatchedEditPermission()
      && status === '营业担当处理中'
      && responsibility.currentOwnerType === 'sales'
      && (row.currentOwnerTeam || row.handler || row.team) === Store.getState().team;
  },

  isManualQualityCheckEnabled() {
    try {
      const config = JSON.parse(localStorage.getItem('pos_quality_check_config') || '{}');
      return config.manual !== false;
    } catch (error) {
      return true;
    }
  },

  isAutomaticQualityRecord(row = {}) {
    try {
      const config = JSON.parse(localStorage.getItem('pos_quality_check_config') || '{}');
      if (config.manual !== false || !config.effectiveAt) return false;
      if (row.workflowStatus || /质量校验中|已同步|已通过|校验失败/.test(String(row.status || ''))) return false;
      const enteredAt = row.matchedAt || row.updatedAt || row.createdAt || row.uploadedAt || row.receivedAt;
      const enteredTime = enteredAt ? new Date(String(enteredAt).replace(' ', 'T')).getTime() : 0;
      return Number.isFinite(enteredTime) && enteredTime >= Number(config.effectiveAt);
    } catch (error) {
      return false;
    }
  },

  renderMatchedWorkflowActions(row) {
    const isPos = this.isPosActor();
    const id = this.escapeHtml(row.id);
    if (['已质检', '作废'].includes(this.getMatchedQualityStatus(row))) return '';
    const voidAction = this.activeStatusTab.files === 'pending' && this.hasIngestionPermission('单门店已匹配数据', '作废')
      ? `<button class="matched-store-void-btn px-2 py-1 text-xs rounded text-red-500 hover:bg-red-50" data-id="${id}" data-menu-label="作废" title="作废"><i class="fa-regular fa-circle-xmark"></i></button>` : '';
    if (isPos && this.canEditMatchedRow(row)) return `
      ${this.isManualQualityCheckEnabled() && this.hasIngestionPermission('单门店已匹配数据', '质检') ? `<button class="px-2 py-1 text-xs rounded action-btn text-green-600 hover:bg-green-50" data-action="approve" data-id="${id}" data-menu-label="质检" title="进入质量检查"><i class="fa-solid fa-check"></i></button>` : ''}
      <button class="px-2 py-1 text-xs rounded action-btn row-edit-btn text-amber-500 hover:bg-amber-50" data-action="edit" data-id="${id}" data-menu-label="修改数据" title="修改数据"><i class="fa-solid fa-pen-to-square row-edit-icon"></i></button><button class="action-btn px-2 py-1 text-xs text-violet-600" data-action="header-mapping" data-id="${id}" data-menu-label="字段映射" title="字段映射"><i class="fa-solid fa-code-branch"></i></button>${voidAction}`;
    if (!isPos && this.canEditMatchedRow(row)) return `
      <button class="px-2 py-1 text-xs rounded action-btn text-green-600 hover:bg-green-50" data-action="submit-sales-result" data-id="${id}" title="提交处理结果"><i class="fa-solid fa-check"></i></button>
      <button class="px-2 py-1 text-xs rounded action-btn row-edit-btn text-amber-500 hover:bg-amber-50" data-action="edit" data-id="${id}" data-menu-label="修改数据" title="修改数据"><i class="fa-solid fa-pen-to-square row-edit-icon"></i></button><button class="action-btn px-2 py-1 text-xs text-violet-600" data-action="header-mapping" data-id="${id}" data-menu-label="字段映射" title="字段映射"><i class="fa-solid fa-code-branch"></i></button>${voidAction}`;
    return '';
  },

  confirmVoidBusinessRecord({ moduleName, nodeName, storeName, onConfirm }) {
    const displayStoreName = String(storeName || '待识别门店').split(/\s*\/\s*/)[0].trim();
    const businessNode = this.formatBusinessNode(moduleName, nodeName);
    Dialog.show({
      title: '作废单据',
      content: `<div class="space-y-4 text-left"><div class="overflow-hidden rounded-lg border border-gray-200 bg-white"><div class="grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 gap-y-3 p-4 text-sm"><span class="text-[#86909c]">门店名称</span><span class="font-medium text-[#1d2129]">${this.escapeHtml(displayStoreName)}</span><span class="text-[#86909c]">业务节点</span><span><span class="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-brand">${this.escapeHtml(businessNode)}</span></span></div></div><div class="rounded-lg border border-red-100 bg-red-50 p-3 text-sm leading-6 text-red-700"><div class="font-semibold">作废影响</div><p class="mt-1">确认后，该门店数据将在所有后续业务节点中统一作废，并立即停止处理。</p><p class="mt-1">本次作废操作将记录在操作日志中。</p></div></div>`,
      confirmText: '确认作废', cancelText: '取消', onConfirm
    });
  },

  recordBusinessVoidLog(moduleName, nodeName, storeName) {
    if (typeof SettingsView === 'undefined' || !Array.isArray(SettingsView.logs)) return;
    const actor = Store.getState();
    SettingsView.logs.unshift({ id: `log-store-void-${Date.now()}`, time: this.formatNowDateTime(), user: actor.userName || '当前用户', account: actor.account || '-', module: moduleName, action: '作废', target: storeName || '待识别门店', detail: `${nodeName} → 作废`, before: nodeName, after: '作废', ip: '127.0.0.1', device: 'Mac / Chrome', result: '成功' });
  },

  voidMatchedStore(row) {
    if (!row || !this.hasIngestionPermission('单门店已匹配数据', '作废')) return;
    this.confirmVoidBusinessRecord({
      moduleName: '单门店已匹配数据', nodeName: '待质检', storeName: row.storeName || row.customerStoreName || row.storeCode,
      onConfirm: () => {
        const actor = Store.getState();
        row.workflowStatus = '作废'; row.currentOwnerType = 'none'; row.currentOwnerName = '无';
        row.lastOperatorName = actor.userName || '当前用户'; row.lastOperatorRole = actor.userRole || '';
        row.lastAction = '作废'; row.lastOperatedAt = this.formatNowDateTime();
        this.saveWorkflowState();
        this.recordBusinessVoidLog('单门店已匹配数据', '待质检', row.storeName || row.customerStoreName || row.storeCode);
        setTimeout(() => { this.applyFilters(); Dialog.toast('门店单据已作废', 'success'); }, 80);
      }
    });
  },
  
  // 处理双语文本 - 中文模式只显示中文部分
  getLocalizedText(text) {
    if (!text) return '-';
    const lang = this.getCurrentLang();
    const parts = String(text).split(/\s+\/\s+/);
    if (parts.length < 2) return String(text);
    return (lang === 'kr' ? parts[1] : parts[0]) || String(text);
  },

  isDuplicateAttachment(attachment) {
    if (attachment?.repeatMultiStoreFlow) return true;
    const reason = attachment?.rejectReason || '';
    return reason.includes('重复') || reason.includes('覆盖/忽略');
  },

  isPendingDuplicateAttachment(attachment) {
    return attachment?.status === '待处理' && this.isDuplicateAttachment(attachment);
  },

  formatDateTime(value) {
    const source = String(value || '').trim();
    const matched = source.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (!matched) return source || '-';
    const [, year, month, day, hour = '00', minute = '00', second = '00'] = matched;
    return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
  },

  formatNowDateTime(date = new Date()) {
    const pad = value => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  },

  getInboxStatusStyle(statusText) {
    if (statusText === '正常') {
      return 'bg-green-50 text-green-700 border-green-100';
    }
    if (statusText === '校验中') {
      return 'bg-blue-50 text-brand border-blue-100';
    }
    if (statusText === '待处理') {
      return 'bg-amber-50 text-amber-700 border-amber-100';
    }
    if (statusText === '部分驳回' || statusText === '整体驳回' || statusText === '驳回') {
      return 'bg-red-50 text-red-600 border-red-100';
    }
    if (statusText === '作废') {
      return 'bg-slate-100 text-slate-500 border-slate-200';
    }
    return 'bg-slate-50 text-slate-600 border-slate-100';
  },

  getInboxAiDescription(inboxItem, attachment, childFile = null) {
    const status = childFile?.status || this.getInboxFileStatus(inboxItem, attachment);
    const failedZip = !childFile && /\.zip$/i.test(attachment?.name || '')
      && (attachment?.zipExtractFailed || attachment?.status === '驳回' || /无法解压|解压失败|压缩包损坏|文件损坏|打不开/.test(attachment?.rejectReason || ''));
    if (!childFile && /\.zip$/i.test(attachment?.name || '') && !failedZip) return '-';
    const reason = childFile?.note || attachment?.rejectReason || attachment?.voidReason || '';
    if (status === '校验中' || status === '检验中') return 'AI正在解析文件并执行字段、格式和重复数据检查';
    if (status === '作废' || childFile?.isVoided || attachment?.isVoided) {
      return `问题：${reason && reason !== '-' ? reason : '用户主动终止处理'}；处理：文件已作废并停止后续处理`;
    }
    if (status === '待处理' || status === '重复') {
      return `问题：${reason && reason !== '-' ? reason : '检测到待人工确认的数据问题'}；处理：待选择覆盖或忽略`;
    }
    if (status === '整体驳回' || status === '部分驳回' || status === '驳回') {
      return `问题：${reason && reason !== '-' ? reason : '文件校验异常'}；处理：已驳回`;
    }
    if (/已覆盖|覆盖/.test(reason)) return `问题：重复门店数据；处理：${reason}`;
    if (/已追加|追加|已增量|增量/.test(reason)) return `问题：重复门店数据；处理：${reason.replace(/已增量/g, '已追加').replace(/增量/g, '追加')}`;
    if (/已忽略|忽略/.test(reason)) return `问题：重复门店数据；处理：${reason}`;
    if (reason && reason !== '-' && !/已识别|已匹配|校验通过/.test(reason)) return `问题：${reason}；处理：已处理`;
    return '-';
  },

  getInboxAiDescriptionClass(description = '') {
    if (description === '-') return 'text-[#86909c]';
    if (/驳回|异常|无法|缺失/.test(description)) return 'text-red-600';
    if (/待选择|待人工|重复/.test(description) && !/已覆盖|已追加|已增量|已忽略/.test(description)) return 'text-amber-700';
    if (/已覆盖|已追加|已增量|已忽略|校验通过|已处理/.test(description)) return 'text-emerald-700';
    return 'text-[#4e5969]';
  },

  getInboxVoidState() {
    try {
      const saved = JSON.parse(localStorage.getItem('pos-inbox-void-state') || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch (error) {
      return {};
    }
  },

  saveInboxVoidState(state) {
    try {
      localStorage.setItem('pos-inbox-void-state', JSON.stringify(state));
    } catch (error) {
      // 本地存储不可用时，作废状态仍保留在当前会话。
    }
  },

  getInboxResolutionState() {
    try {
      const saved = JSON.parse(localStorage.getItem('pos-inbox-resolution-state') || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch (error) {
      return {};
    }
  },

  saveInboxResolutionState(state) {
    try {
      localStorage.setItem('pos-inbox-resolution-state', JSON.stringify(state));
    } catch (error) {
      // 本地存储不可用时，处理结果仍保留在当前会话。
    }
  },

  getInboxFileKey(emailId, attachment = {}) {
    return `${emailId}::${attachment.name || ''}`;
  },

  getInboxZipFileKey(emailId, attachment = {}, fileName = '') {
    return `${this.getInboxFileKey(emailId, attachment)}::zip::${fileName}`;
  },

  applyInboxVoidState(inboxItems) {
    const voidState = this.getInboxVoidState();
    const resolutionState = this.getInboxResolutionState();
    inboxItems.forEach((item) => {
      (item.attachments || []).forEach((attachment) => {
        const record = voidState[this.getInboxFileKey(item.id, attachment)];
        const attachmentResolution = resolutionState[this.getInboxFileKey(item.id, attachment)];
        if (attachmentResolution && !record) {
          attachment.status = attachmentResolution.status || '正常';
          attachment.rejectReason = attachmentResolution.reason || '-';
          attachment.duplicateResolution = attachmentResolution.action;
          attachment.resolvedAt = attachmentResolution.resolvedAt;
        }
        if (record) {
          attachment.isVoided = true;
          attachment.voidedAt = record.voidedAt;
          attachment.voidedBy = record.voidedBy;
          attachment.voidReason = record.reason;
          attachment.previousStatus = attachment.previousStatus || record.previousStatus || attachment.status;
          attachment.status = '作废';
        }
        (attachment.splitStores || []).forEach((store, index) => {
          const fileName = store.sourceFileName || store.fileName || `${store.storeName || `解压文件${index + 1}`}-销售明细.xlsx`;
          const resolutionRecord = resolutionState[this.getInboxZipFileKey(item.id, attachment, fileName)];
          if (resolutionRecord && store.status !== '作废') {
            store.status = resolutionRecord.status;
            store.reason = resolutionRecord.reason;
            store.resolvedAt = resolutionRecord.resolvedAt;
            store.resolvedBy = resolutionRecord.resolvedBy;
          }
          const childRecord = voidState[this.getInboxZipFileKey(item.id, attachment, fileName)];
          if (!childRecord) return;
          store.previousStatus = store.previousStatus || childRecord.previousStatus || store.status;
          store.status = '作废';
          store.isVoided = true;
          store.voidedAt = childRecord.voidedAt;
          store.voidedBy = childRecord.voidedBy;
          store.reason = childRecord.reason || '用户主动作废';
        });
        if (attachment.splitStores?.length && attachment.splitStores.every(store => store.status === '作废')) {
          attachment.status = '作废';
        } else if (attachment.splitStores?.length && !attachment.splitStores.some(store => store.status === '重复' || store.status === '待处理')) {
          attachment.status = '正常';
        }
      });
    });
    return inboxItems;
  },

  getInboxFileStatus(inboxItem, attachment) {
    if (attachment?.isVoided || attachment?.status === '作废') return '作废';
    const status = attachment?.status || '';
    if (status === '校验中' || status === '检验中') return '校验中';
    if (status === '待处理') return '待处理';
    const isZip = /\.zip$/i.test(attachment?.name || '');
    if (!isZip) return status === '驳回' ? '驳回' : '正常';
    if (status === '驳回' || attachment?.zipExtractFailed) return '驳回';

    const childStatuses = this.getZipAttachmentFiles(inboxItem, attachment).map((file) => file.status);
    if (childStatuses.length && childStatuses.every((value) => value === '作废')) return '作废';
    if (childStatuses.some((value) => value === '校验中' || value === '检验中')) return '校验中';
    if (childStatuses.some((value) => value === '待处理' || value === '重复')) return '待处理';
    const rejectedCount = childStatuses.filter((value) => value === '驳回' || value === '整体驳回').length;
    if (rejectedCount) return '驳回';
    return '正常';
  },

  getInboxFileRows() {
    return this.getInboxData().flatMap((inboxItem) =>
      (inboxItem.attachments || []).flatMap((attachment, attachmentIndex) => {
        const isZip = /\.zip$/i.test(attachment.name || '');
        if (!isZip) return [{ inboxItem, attachment, attachmentIndex, statusText: this.getInboxFileStatus(inboxItem, attachment), isZip: false }];
        const failedToExtract = attachment.zipExtractFailed
          || attachment.status === '驳回'
          || /无法解压|解压失败|压缩包损坏|文件损坏|打不开/.test(attachment.rejectReason || '');
        if (failedToExtract) {
          return [{ inboxItem, attachment, attachmentIndex, statusText: this.getInboxFileStatus(inboxItem, attachment), isZip: true, isFailedZip: true }];
        }
        return this.getZipAttachmentFiles(inboxItem, attachment).map((childFile, zipIndex) => ({
          inboxItem,
          attachment,
          attachmentIndex,
          statusText: childFile.status === '重复'
            ? '待处理'
            : ['整体驳回', '部分驳回', '驳回'].includes(childFile.status) ? '驳回' : childFile.status,
          isZip: false,
          isExtractedZipChild: true,
          childFile,
          zipIndex,
          displayName: childFile.name
        }));
      })
    );
  },

  getInboxBatchNumber(inboxItem = {}) {
    const digits = String(inboxItem.provideTime || '').replace(/\D/g, '').slice(0, 14);
    return digits.length === 14 ? digits : '-';
  },

  getRoutedInboxAttachments(targetStatus) {
    return this.getInboxData().flatMap((inboxItem) => {
      const sourceRow = this.data.find(row => row.id === inboxItem.id) || {};
      return inboxItem.attachments
        .map((attachment, attachmentIndex) => ({
          attachment,
          attachmentIndex,
          inboxItem,
          sourceRow
        }))
        .filter(item => item.attachment.status === targetStatus);
    });
  },

  getDisplayMonth(row = {}) {
    return row.month || row.period || '2026年05月';
  },

  parseDisplayMonth(value) {
    const matched = String(value || '').match(/(\d{4})\D*(\d{1,2})/);
    return {
      year: matched?.[1] || '2026',
      month: String(matched?.[2] || '05').padStart(2, '0')
    };
  },

  renderPeriodEditor(value, className = 'row-period-input') {
    const selected = this.parseDisplayMonth(value);
    const years = [2024, 2025, 2026, 2027, 2028];
    return `
      <select class="${className} w-[76px] px-2 py-1 border border-gray-200 rounded text-sm bg-white focus:outline-none focus:border-brand" data-period-part="year">
        ${years.map(year => `<option value="${year}" ${String(year) === selected.year ? 'selected' : ''}>${year}年</option>`).join('')}
      </select>
      <select class="${className} w-[62px] px-2 py-1 border border-gray-200 rounded text-sm bg-white focus:outline-none focus:border-brand" data-period-part="month">
        ${Array.from({ length: 12 }, (_, index) => {
          const month = String(index + 1).padStart(2, '0');
          return `<option value="${month}" ${month === selected.month ? 'selected' : ''}>${index + 1}月</option>`;
        }).join('')}
      </select>
    `;
  },

  getCurrentDisplayMonth() {
    const state = Store?.getState?.() || {};
    const year = state.selectedYear || '2026';
    const month = state.selectedMonth || '05';
    return `${year}年${String(month).padStart(2, '0')}月`;
  },

  getRawStoreCode(row = {}, index = 0) {
    const sourceText = `${row.fileName || ''} ${row.id || ''}`;
    const matchedCode = sourceText.match(/\b[FS]\d{7}\b/i)?.[0];
    return matchedCode ? matchedCode.toUpperCase() : `R${String(5200000 + index).padStart(7, '0')}`;
  },

  getStashRawStoreCode(row = {}, index = 0) {
    if (row.rawStoreCode) return row.rawStoreCode;
    const sourceText = `${row.storeName || ''} ${row.fileName || ''}`;
    const matchedCode = sourceText.match(/\b[FS]\d{7}\b/i)?.[0];
    if (matchedCode) return matchedCode.toUpperCase();

    const numericIndex = Number.parseInt(String(index).replace(/\D/g, ''), 10) || 0;
    if (numericIndex % 2 === 1) return '-';
    const fallbackCodes = ['S1018566', 'F0210780', 'S0208536', 'F0778899', 'S0445566'];
    return fallbackCodes[numericIndex % fallbackCodes.length];
  },

  getStashAbnormalReason(row = {}) {
    return row.aiNote || '未校验到门店编码/所属关系，请检查门店主数据。';
  },

  getStashAbnormalItems(row = {}, index = 0) {
    if (Array.isArray(row.abnormalItems) && row.abnormalItems.length) return row.abnormalItems;
    const seedText = String(row.storeCode || row.customerStoreCode || row.fileName || row.storeName || index);
    const seed = [...seedText].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const scenarios = [
      { problem: '客户门店编码缺失，无法匹配门店主数据', resolution: '请营业担当根据门店名称、地址及经销商信息补充客户门店编码后提交复核' },
      { problem: '客户门店名称与主数据中的标准名称不一致', resolution: '请核对客户系统门店名称，并选择对应的标准门店主数据完成修正' },
      { problem: '门店所属营业Team与当前组织关系不一致', resolution: '请依据最新组织关系调整营业Team、区域及营业所后提交复核' },
      { problem: '同一客户门店存在重复销售数据', resolution: '请核对销售日期与产品明细，确认覆盖历史数据或忽略本次重复数据' },
      { problem: '客户门店编码未在主数据中登记', resolution: '请补充有效客户门店编码，或选择已维护的好丽友交易处完成匹配' }
    ];
    const explicit = this.getStashAbnormalReason(row);
    const items = [];
    if (explicit && explicit !== '-') {
      items.push({
        problem: explicit.replace(/[。.]$/, ''),
        resolution: '请根据异常内容补充或修正门店主数据，完成后提交POS担当复核'
      });
    }
    for (let offset = 0; items.length < 3; offset += 1) {
      const item = scenarios[(seed + offset) % scenarios.length];
      if (!items.some(current => current.problem === item.problem)) items.push(item);
    }
    return items;
  },

  renderStashAbnormalCell(row = {}, index = 0) {
    const items = this.getStashAbnormalItems(row, index);
    const first = items[0] || { problem: '-', resolution: '' };
    return `<div class="anomaly-list-cell" tabindex="0">
      <span class="anomaly-list-cell__summary">${this.escapeHtml(first.problem)}</span>
      <div class="anomaly-list-cell__popover" role="tooltip">
        <ul>${items.map(item => `<li><div class="anomaly-list-cell__problem">${this.escapeHtml(item.problem)}</div></li>`).join('')}</ul>
      </div>
    </div>`;
  },

  getSalesOfficeMap() {
    return {
      '北部本部': ['石家庄营业所', '北京营业所', '天津营业所'],
      '东北本部': ['沈阳营业所', '长春营业所', '哈尔滨营业所'],
      '东部本部': ['上海营业所', '杭州营业所', '南京营业所'],
      '中部本部': ['武汉营业所', '长沙营业所', '郑州营业所'],
      '南部本部': ['广州营业所', '深圳营业所', '南宁营业所'],
      '西南本部': ['成都营业所', '重庆营业所', '昆明营业所'],
      '西北本部': ['西安营业所', '兰州营业所', '乌鲁木齐营业所']
    };
  },

  getHeadquartersOptions() {
    return Object.keys(this.getSalesOfficeMap());
  },

  getSalesOfficeOptions(headquarters) {
    return this.getSalesOfficeMap()[headquarters] || [];
  },

  renderSelectOptions(options = [], selectedValue = '', placeholder = '') {
    const placeholderHtml = placeholder ? `<option value="">${this.escapeHtml(placeholder)}</option>` : '';
    return `${placeholderHtml}${options.map(option => `<option value="${this.escapeHtml(option)}" ${option === selectedValue ? 'selected' : ''}>${this.escapeHtml(option)}</option>`).join('')}`;
  },

  getRejectTeamOptions() {
    return ['POS担当', '华北 Team', '东北 Team', '华东 Team', '华中 Team', '华南 Team', '西南 Team', '西北 Team'];
  },

  getAccNameOptions() {
    return ['其它', '北京物美', '怀化佳惠', '南阳万德隆', '新玛特'];
  },

  getAccName(value, index = 0) {
    const source = String(value || '').trim();
    const options = this.getAccNameOptions();
    if (!source || source === '-') return options[index % options.length];
    if (source === '其他') return '其它';
    const codeMatch = source.match(/^ACC-(\d+)$/i);
    if (codeMatch) {
      const numeric = Number.parseInt(codeMatch[1], 10);
      const mappedIndex = Number.isFinite(numeric) ? Math.max(0, numeric - 100) : index;
      return options[mappedIndex % options.length];
    }
    return source;
  },

  renderRejectTeamSelect(selectedValue = 'POS担当', id = 'reject-team-select') {
    const selected = selectedValue || 'POS担当';
    return `
      <div class="relative">
        <select id="${this.escapeHtml(id)}" class="w-full appearance-none rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 pr-10 text-sm font-semibold text-brand outline-none transition-colors focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15">
          ${this.getRejectTeamOptions().map(team => `<option value="${this.escapeHtml(team)}" ${team === selected ? 'selected' : ''}>${this.escapeHtml(team)}</option>`).join('')}
        </select>
        <i class="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-brand"></i>
      </div>
    `;
  },

  getRejectAssignee(team = '') {
    const normalizedTeam = String(team || '华北 Team').replace(/\s*Team.*$/, ' Team').trim();
    const assigneeMap = {
      '华北 Team': '张敏',
      '东北 Team': '李娜',
      '华东 Team': '王芳',
      '华中 Team': '刘洋',
      '华南 Team': '陈静',
      '西南 Team': '赵磊',
      '西北 Team': '周婷'
    };
    return {
      team: normalizedTeam,
      user: assigneeMap[normalizedTeam] || '待配置',
      label: `${normalizedTeam.replace(/\s+/g, '')}—${assigneeMap[normalizedTeam] || '待配置'}`
    };
  },

  enrichOriginalStoreRow(row = {}, index = 0) {
    const teams = ['华北 Team', '东北 Team', '华东 Team', '华中 Team', '华南 Team', '西南 Team', '西北 Team'];
    const headquarters = ['北部本部', '东北本部', '东部本部', '中部本部', '南部本部', '西南本部', '西北本部'];
    const offices = ['石家庄营业所', '沈阳营业所', '上海营业所', '武汉营业所', '广州营业所', '成都营业所', '西安营业所'];
    const dealers = ['河北聚昊商贸', '沈阳欧亚商贸', '上海煊超供应链', '武汉多客隆商贸', '广州利好商贸', '成都家得乐商贸', '西安家乐惠商贸'];
    const teamIndex = teams.findIndex(team => String(row.team || '').includes(team));
    const fallbackIndex = teamIndex >= 0 ? teamIndex : index % teams.length;

    return {
      ...row,
      rawStoreName: row.rawStoreName || row.fileName || '-',
      rawStoreCode: row.rawStoreCode || this.getRawStoreCode(row, index),
      storeCode: row.storeCode || `C${String(9001000 + index).padStart(7, '0')}`,
      dealer: row.dealer || dealers[fallbackIndex],
      acc: this.getAccName(row.acc, fallbackIndex),
      headquarters: row.headquarters || headquarters[fallbackIndex],
      salesOffice: row.salesOffice || offices[fallbackIndex],
      region: row.region || headquarters[fallbackIndex].replace('本部', '区域')
    };
  },

  recalcInboxItemStatus(inboxItem) {
    if (!inboxItem?.attachments?.length) return;

    const activeAttachments = inboxItem.attachments.filter(item => !item.isHistorical && item.status !== '作废');
    if (!activeAttachments.length) {
      inboxItem.isNormal = false;
      inboxItem.statusText = '作废';
      inboxItem.suggestion = '当前单据中的文件均已作废';
      return;
    }
    const hasChecking = activeAttachments.some(item => item.status === '校验中' || item.status === '检验中');
    const allNormal = activeAttachments.every(item => item.status === '正常');
    const needsAttention = activeAttachments
      .filter(item => item.status !== '正常' && item.status !== '校验中' && item.status !== '检验中')
      .map(item => item.rejectReason)
      .filter(reason => reason && reason !== '-');

    if (hasChecking) {
      inboxItem.isNormal = false;
      inboxItem.statusText = '校验中';
      inboxItem.suggestion = '存在附件正在校验中，请等待校验完成';
      return;
    }

    if (activeAttachments.some(item => item.status === '驳回')) {
      inboxItem.isNormal = false;
      inboxItem.statusText = '驳回';
      inboxItem.suggestion = [...new Set(needsAttention)].join('；') || '当前版本存在驳回文件';
      return;
    }

    if (activeAttachments.some(item => item.status === '待处理')) {
      inboxItem.isNormal = false;
      inboxItem.statusText = '待处理';
      inboxItem.suggestion = [...new Set(needsAttention)].join('；') || '当前版本存在重复门店，等待覆盖或忽略';
      return;
    }

    inboxItem.isNormal = allNormal;
    if (allNormal) {
      inboxItem.statusText = '正常';
      inboxItem.suggestion = '-';
      return;
    }

    inboxItem.statusText = '已处理';
    inboxItem.suggestion = [...new Set(needsAttention)].join('；') || '-';
  },
  
  // 筛选状态
  filters: {
    fileName: '',
    searchField: 'all',
    headquarters: '',
    salesOffice: '',
    approvalStatus: 'all',
    stashStatus: 'all'
  },

  activeIngestionTab: 'original',
  activeStatusTab: { original: 'all', files: 'all', stash: 'all' },
  periodFilters: null,
  matchedGroupingFields: null,
  expandedMatchedGroups: new Set(),
  collapsedMatchedGroups: new Set(),

  getMatchedGroupingOptions() {
    return [
      { value: 'none', label: '不分组' },
      { value: 'team', label: '本部Team' },
      { value: 'region', label: '区域' },
      { value: 'salesOffice', label: '营业所' },
      { value: 'acc', label: 'ACC' }
    ];
  },

  getMatchedColumnOptions() {
    return [
      { index: 1, label: '所属时间' },
      { index: 2, label: '原始文件名', defaultVisible: false },
      { index: 3, label: '当前文件名', defaultVisible: false },
      { index: 4, label: '客户系统', defaultVisible: false }, { index: 5, label: '客户门店号', defaultVisible: false },
      { index: 6, label: '客户门店编码', defaultVisible: false }, { index: 7, label: '客户门店名称', defaultVisible: false },
      { index: 8, label: '好丽友交易处编码' }, { index: 9, label: '好丽友交易处名称' },
      { index: 10, label: '异常说明' }, { index: 11, label: '本部TEAM' },
      { index: 12, label: '区域' }, { index: 13, label: '营业所' }, { index: 14, label: 'ACC' },
      { index: 15, label: '最近操作人' }, { index: 16, label: '状态' }
    ];
  },

  loadMatchedVisibleColumns() {
    const options = this.getMatchedColumnOptions();
    const allowed = options.map(item => item.index);
    const defaults = options.filter(item => item.defaultVisible !== false).map(item => item.index);
    try {
      const saved = JSON.parse(localStorage.getItem('ingestion_matched_visible_columns_v5') || 'null');
      return Array.isArray(saved) ? saved.map(Number).filter(index => allowed.includes(index)) : defaults;
    } catch (error) {
      return defaults;
    }
  },

  applyMatchedColumnVisibility() {
    const table = document.getElementById('ingestion-table');
    const header = document.getElementById('ingestion-table-head-row');
    if (!table || !header || this.activeIngestionTab !== 'files') return;
    const visible = new Set(this.loadMatchedVisibleColumns());
    this.getMatchedColumnOptions().forEach(({ index }) => {
      (header.querySelector(`[data-platform-column-index="${index}"]`) || header.children[index])?.classList.toggle('hidden', !visible.has(index));
      table.querySelectorAll('tbody > tr:not(.matched-dynamic-group-row)').forEach(row => {
        if (row.children.length === header.children.length) (row.querySelector(`[data-platform-column-index="${index}"]`) || row.children[index])?.classList.toggle('hidden', !visible.has(index));
      });
    });
  },

  loadMatchedGroupingFields() {
    if (this.matchedGroupingFields) return this.matchedGroupingFields;
    try {
      const saved = JSON.parse(localStorage.getItem('ingestion_matched_grouping') || '[]');
      const allowed = new Set(this.getMatchedGroupingOptions().map(item => item.value));
      const selected = Array.isArray(saved) ? saved.find(value => allowed.has(value) && value !== 'none') : null;
      this.matchedGroupingFields = selected ? [selected] : [];
    } catch (error) {
      this.matchedGroupingFields = [];
    }
    return this.matchedGroupingFields;
  },

  saveMatchedGroupingFields() {
    localStorage.setItem('ingestion_matched_grouping', JSON.stringify(this.loadMatchedGroupingFields()));
  },

  getMatchedGroupValue(row = {}, field, index = 0) {
    if (field === 'team') return String(row.salesTeam || row.team || '未分类').split(/\s*\/\s*/)[0] || '未分类';
    if (field === 'salesOffice') return row.salesOffice || row.customerSalesOffice || '未分类';
    if (field === 'region') return row.region || '未分类';
    if (field === 'acc') return this.getAccName(row.acc, index) || '未分类';
    return '未分类';
  },

  getCurrentYearMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  },

  getDefaultSubmitDateRange() {
    return { start: '2026-08-01', end: '2026-08-31' };
  },

  getDefaultPeriodFilters() {
    const submitRange = this.getDefaultSubmitDateRange();
    return {
      original: { submitStart: submitRange.start, submitEnd: submitRange.end, monthStart: '', monthEnd: '' },
      files: { submitStart: submitRange.start, submitEnd: submitRange.end, monthStart: '', monthEnd: '' },
      stash: { submitStart: submitRange.start, submitEnd: submitRange.end, monthStart: '', monthEnd: '' }
    };
  },

  ensurePeriodFilters() {
    if (!this.periodFilters) this.periodFilters = this.getDefaultPeriodFilters();
    return this.periodFilters;
  },

  normalizeYearMonth(value) {
    const match = String(value || '').match(/(20\d{2})[-年/.](\d{1,2})/);
    return match ? `${match[1]}-${String(match[2]).padStart(2, '0')}` : '';
  },

  normalizeDate(value) {
    const text = String(value || '').trim();
    const match = text.match(/(20\d{2})[-年/.](\d{1,2})[-月/.](\d{1,2})/);
    if (match) {
      return `${match[1]}-${String(match[2]).padStart(2, '0')}-${String(match[3]).padStart(2, '0')}`;
    }
    const digits = text.replace(/\D/g, '');
    if (digits.length >= 8 && /^20\d{6}/.test(digits)) return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
    return '';
  },

  normalizeSubmitBoundary(value, boundary = 'start') {
    const date = this.normalizeDate(value);
    if (date) return date;
    const month = this.normalizeYearMonth(value);
    if (!month) return '';
    if (boundary === 'start') return `${month}-01`;
    const [year, monthNumber] = month.split('-').map(Number);
    return `${month}-${String(Math.min(30, new Date(year, monthNumber, 0).getDate())).padStart(2, '0')}`;
  },

  matchesMonthRange(value, start, end) {
    if (!start && !end) return true;
    const month = this.normalizeYearMonth(value);
    if (!month) return false;
    return (!start || month >= start) && (!end || month <= end);
  },

  matchesDateRange(value, start, end) {
    if (!start && !end) return true;
    const date = this.normalizeDate(value);
    if (!date) return false;
    return (!start || date >= start) && (!end || date <= end);
  },

  getRowSubmitTime(row = {}) {
    return row.provideTime || row.uploadTime || row.uploadedAt || row.submitTime || row.createdAt || '';
  },

  getRowDataMonth(row = {}) {
    return row.month || row.dataMonth || row.period || '';
  },

  matchesPeriodFilters(row, tab = this.activeIngestionTab) {
    const period = this.ensurePeriodFilters()[tab] || {};
    return this.matchesDateRange(this.getRowSubmitTime(row), period.submitStart, period.submitEnd)
      && this.matchesMonthRange(this.getRowDataMonth(row), period.monthStart, period.monthEnd);
  },

  syncPeriodFilterUI() {
    this.ensurePeriodFilters();
    this.updatePeriodRangeButton('submit');
    this.updatePeriodRangeButton('month');
  },

  readPeriodFilterUI() {
    const period = this.ensurePeriodFilters()[this.activeIngestionTab];
    if (period.submitStart && period.submitEnd && period.submitStart > period.submitEnd) {
      Dialog.toast('提交时间的开始日期不能晚于结束日期', 'warning');
      return false;
    }
    if (period.monthStart && period.monthEnd && period.monthStart > period.monthEnd) {
      Dialog.toast('开始月份不能晚于结束月份', 'warning');
      return false;
    }
    return true;
  },

  formatPeriodMonth(value, placeholder = '未选择') {
    if (!value) return placeholder;
    const [year, month] = value.split('-').map(Number);
    return `${year}年${month}月`;
  },

  formatPeriodDate(value, placeholder = '未选择') {
    return this.normalizeDate(value) || placeholder;
  },

  shiftYearMonth(value, amount = 0) {
    const normalized = this.normalizeYearMonth(value) || this.getCurrentYearMonth();
    const [year, month] = normalized.split('-').map(Number);
    const shifted = new Date(year, month - 1 + amount, 1);
    return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`;
  },

  renderIngestionDatePanel(kind, yearMonth) {
    const period = this.ensurePeriodFilters()[this.activeIngestionTab];
    const start = period[`${kind}Start`] || '';
    const end = period[`${kind}End`] || '';
    const [year, month] = yearMonth.split('-').map(Number);
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const dayCount = new Date(year, month, 0).getDate();
    const blanks = Array.from({ length: firstWeekday }, () => '<span class="ingestion-date-blank"></span>').join('');
    const days = Array.from({ length: dayCount }, (_, index) => {
      const day = index + 1;
      const value = `${yearMonth}-${String(day).padStart(2, '0')}`;
      const selected = value === start || value === end;
      const inRange = start && end && value > start && value < end;
      return `<button type="button" class="ingestion-date-option ${selected ? 'selected' : ''} ${inRange ? 'in-range' : ''}" data-ingestion-period-date="${value}">${day}</button>`;
    }).join('');
    return `
      <section class="ingestion-date-panel" aria-label="${year}年${month}月">
        <div class="ingestion-date-weekdays">${['日', '一', '二', '三', '四', '五', '六'].map(day => `<span>${day}</span>`).join('')}</div>
        <div class="ingestion-date-grid">${blanks}${days}</div>
      </section>`;
  },

  renderIngestionDatePicker(kind, viewMonth) {
    const nextMonth = this.shiftYearMonth(viewMonth, 1);
    const formatTitle = value => {
      const [year, month] = value.split('-').map(Number);
      return `${year}年${month}月`;
    };
    return `
      <div class="analytics-month-picker-header">
        <button type="button" class="analytics-month-nav" data-ingestion-period-nav="-1" aria-label="上一个月"><i class="fa-solid fa-chevron-left"></i></button>
        <span>${formatTitle(viewMonth)}</span>
        <span>${formatTitle(nextMonth)}</span>
        <button type="button" class="analytics-month-nav" data-ingestion-period-nav="1" aria-label="下一个月"><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="analytics-month-picker-panels ingestion-date-picker-panels">
        ${this.renderIngestionDatePanel(kind, viewMonth)}
        ${this.renderIngestionDatePanel(kind, nextMonth)}
      </div>`;
  },

  renderIngestionMonthPanel(kind, year) {
    const period = this.ensurePeriodFilters()[this.activeIngestionTab];
    const start = period[`${kind}Start`] || '';
    const end = period[`${kind}End`] || '';
    const names = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
    return `
      <section class="analytics-month-panel" aria-label="${year}年">
        <div class="analytics-month-grid">
          ${names.map((name, index) => {
            const value = `${year}-${String(index + 1).padStart(2, '0')}`;
            const selected = value === start || value === end;
            const inRange = start && end && value > start && value < end;
            return `<button type="button" class="analytics-month-option ${selected ? 'selected' : ''} ${inRange ? 'in-range' : ''}" data-ingestion-period-month="${value}">${name}</button>`;
          }).join('')}
        </div>
      </section>`;
  },

  renderIngestionMonthPicker(kind, viewYear) {
    return `
      <div class="analytics-month-picker-header">
        <button type="button" class="analytics-month-nav" data-ingestion-period-nav="-1" aria-label="上一年"><i class="fa-solid fa-angles-left"></i></button>
        <span>${viewYear}年</span>
        <span>${viewYear + 1}年</span>
        <button type="button" class="analytics-month-nav" data-ingestion-period-nav="1" aria-label="下一年"><i class="fa-solid fa-angles-right"></i></button>
      </div>
      <div class="analytics-month-picker-panels">
        ${this.renderIngestionMonthPanel(kind, viewYear)}
        ${this.renderIngestionMonthPanel(kind, viewYear + 1)}
      </div>`;
  },

  updatePeriodRangeButton(kind) {
    const period = this.ensurePeriodFilters()[this.activeIngestionTab];
    const button = document.getElementById(`ingestion-${kind}-range-button`);
    if (!button) return;
    const labels = button.querySelectorAll('[data-period-label]');
    const formatter = kind === 'submit' ? this.formatPeriodDate.bind(this) : this.formatPeriodMonth.bind(this);
    if (labels[0]) labels[0].textContent = formatter(period[`${kind}Start`], kind === 'submit' ? '开始日期' : '开始月份');
    if (labels[1]) labels[1].textContent = formatter(period[`${kind}End`], kind === 'submit' ? '结束日期' : '结束月份');
  },
  
  // 收件箱状态筛选
  inboxStatusFilter: ['校验中', '正常', '待处理', '驳回'],
  taskStatusFilter: 'all',
  uploadCheckState: {
    active: false,
    count: 0
  },
  
  // 分页状态
  pagination: {
    page: 1,
    pageSize: 20,
    total: 0
  },
  
  // 统计指标
  stats: {
    total: 450,
    pending: 14,
    daily: 328,
    rate: 95.7
  },
  
  async loadData() {
    try {
      const res = await fetch('data/files_mock.json?v=20260803-current-month-data');
      this.data = await res.json();
      const workflowState = this.loadWorkflowState();
      this.migrateOriginalStatusToPending();
      this.loadApprovedOriginalIds();
      this.loadQualityOriginalStates();
      // 添加处理人字段，并保留内部驳回备注
      this.data = this.data.map((row, index) => ({
        ...this.enrichOriginalStoreRow(row, index),
        ...this.getQualityOriginalState(String(row.id), row.status),
        handler: row.status.includes('异常') ? row.team : 'POS担当',
        remark: row.remark || '',
        ...(workflowState[row.id] || {})
      }));
      this.data.forEach(row=>{if(!workflowState[row.id]) MatchingRules.apply(row);});
      this.restoreStashPasses();
      this.ensureCompletedMatchedDemoRows();
      this.resumeQualityChecks();
      this.loadFiltersFromCache();
      this.syncPeriodFilterUI();
      this.applyFilters();
      this.renderInbox();
    } catch (e) {
      console.error('Failed to load mock data', e);
      this.showEmptyState();
    }
  },

  ensureCompletedMatchedDemoRows() {
    const samples = [
      { sourceIndex: 0, id: 'MATCHED-COMPLETED-001', uploadTime: '2026-08-20 22:45:00', confidence: '99.2%', aiResolution: '门店编码、名称及组织关系校验通过' },
      { sourceIndex: 2, id: 'MATCHED-COMPLETED-002', uploadTime: '2026-08-20 22:48:00', confidence: '98.8%', aiResolution: '门店主数据匹配完成，未发现质量异常' },
      { sourceIndex: 4, id: 'MATCHED-COMPLETED-003', uploadTime: '2026-08-20 22:51:00', confidence: '97.6%', aiResolution: '客户门店信息已完成标准化并通过质量检查' },
      { sourceIndex: 6, id: 'MATCHED-COMPLETED-004', uploadTime: '2026-08-20 22:54:00', confidence: '99.5%', aiResolution: '门店与好丽友交易处关系校验通过' }
    ];
    samples.forEach(({ sourceIndex, ...sample }) => {
      if (this.data.some((row) => row.id === sample.id)) return;
      const source = this.data[sourceIndex] || this.data[0];
      if (!source) return;
      this.data.push({
        ...source,
        ...sample,
        status: '已同步',
        workflowStatus: '已同步',
        handler: 'POS担当',
        lastOperatorName: 'POS担当',
        lastOperatorRole: 'POS担当',
        lastAction: '质量检查通过',
        lastOperatedAt: sample.uploadTime,
        approvedBy: 'POS担当',
        approvedAt: sample.uploadTime
      });
    });
  },

  migrateOriginalStatusToPending() {
    const migrationKey = 'ingestion_original_status_pending_20260713_v2';
    if (localStorage.getItem(migrationKey) === 'done') return;
    localStorage.removeItem('ingestion_approved_original_ids');
    localStorage.removeItem('ingestion_quality_original_states');
    localStorage.setItem(migrationKey, 'done');
  },
  
  // 本地缓存
  saveFiltersToCache() {
    localStorage.setItem('ingestion_filters', JSON.stringify(this.filters));
    localStorage.setItem('ingestion_pagination', JSON.stringify({ page: this.pagination.page }));
    localStorage.setItem('ingestion_period_filters_aug2026', JSON.stringify(this.ensurePeriodFilters()));
  },
  
  loadFiltersFromCache() {
    const savedFilters = localStorage.getItem('ingestion_filters');
    const savedPagination = localStorage.getItem('ingestion_pagination');
    const savedPeriodFilters = localStorage.getItem('ingestion_period_filters_aug2026');
    
    if (savedFilters) {
      const parsed = JSON.parse(savedFilters);
      this.filters = { ...this.filters, ...parsed };
      delete this.filters.teams;
      if (!this.getHeadquartersOptions().includes(this.filters.headquarters)) {
        this.filters.headquarters = '';
      }
      if (!this.getSalesOfficeOptions(this.filters.headquarters).includes(this.filters.salesOffice)) {
        this.filters.salesOffice = '';
      }
      if (!['all', 'pending', 'checking', 'completed', 'voided'].includes(this.filters.approvalStatus)) {
        this.filters.approvalStatus = 'all';
      }
      if (!['all', 'pending', 'checking', 'processing', 'review', 'voided'].includes(this.filters.stashStatus)) {
        this.filters.stashStatus = 'all';
      }
      if (!this.filters.searchField) {
        this.filters.searchField = 'all';
      }
    }
    
    if (savedPagination) {
      const parsed = JSON.parse(savedPagination);
      this.pagination.page = parsed.page || 1;
    }
    if (savedPeriodFilters) {
      try {
        const parsed = JSON.parse(savedPeriodFilters);
        const defaults = this.getDefaultPeriodFilters();
        this.periodFilters = ['original', 'files', 'stash'].reduce((result, tab) => {
          const saved = { ...defaults[tab], ...(parsed[tab] || {}) };
          result[tab] = {
            ...saved,
            submitStart: this.normalizeSubmitBoundary(saved.submitStart, 'start') || defaults[tab].submitStart,
            submitEnd: this.normalizeSubmitBoundary(saved.submitEnd, 'end') || defaults[tab].submitEnd
          };
          return result;
        }, {});
      } catch (error) {
        this.periodFilters = this.getDefaultPeriodFilters();
      }
    } else {
      this.periodFilters = this.getDefaultPeriodFilters();
    }
  },

  loadApprovedOriginalIds() {
    try {
      const savedIds = JSON.parse(localStorage.getItem('ingestion_approved_original_ids') || '[]');
      this.approvedOriginalIds = new Set(Array.isArray(savedIds) ? savedIds.map(String) : []);
    } catch (error) {
      this.approvedOriginalIds = new Set();
    }
  },

  saveApprovedOriginalIds() {
    localStorage.setItem('ingestion_approved_original_ids', JSON.stringify([...this.approvedOriginalIds]));
  },

  markOriginalRowsApproved(ids) {
    ids.map(String).forEach(id => this.approvedOriginalIds.add(id));
    this.saveApprovedOriginalIds();
  },

  loadQualityOriginalStates() {
    try {
      const saved = JSON.parse(localStorage.getItem('ingestion_quality_original_states') || '{}');
      this.qualityOriginalStates = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
      this.approvedOriginalIds.forEach((id) => {
        if (!this.qualityOriginalStates[id]) {
          this.qualityOriginalStates[id] = {
            status: '已同步',
            route: '标准POS',
            updatedAt: Date.now()
          };
        }
      });
      this.saveQualityOriginalStates();
    } catch (error) {
      this.qualityOriginalStates = {};
    }
  },

  saveQualityOriginalStates() {
    localStorage.setItem('ingestion_quality_original_states', JSON.stringify(this.qualityOriginalStates));
  },

  getQualityOriginalState(id, fallbackStatus = '') {
    const record = this.qualityOriginalStates[String(id)];
    if (!record) return { status: fallbackStatus };
    return {
      status: record.status || fallbackStatus,
      qualityRoute: record.route || '',
      qualityUpdatedAt: record.updatedAt || ''
    };
  },

  setQualityOriginalState(id, patch = {}) {
    const key = String(id);
    this.qualityOriginalStates[key] = {
      ...(this.qualityOriginalStates[key] || {}),
      ...patch,
      updatedAt: Date.now()
    };
    const row = this.data.find(item => String(item.id) === key);
    if (row) {
      row.status = this.qualityOriginalStates[key].status || row.status;
      row.qualityRoute = this.qualityOriginalStates[key].route || '';
      row.qualityUpdatedAt = this.qualityOriginalStates[key].updatedAt;
    }
  },

  getQualityRoute(row = {}) {
    if (row.headerMatchingConflict) return '异常数据列表';
    const confidenceValue = Number.parseFloat(row.confidence || '0');
    return confidenceValue > 95 ? '标准POS' : '异常数据列表';
  },

  startOriginalQualityCheck(ids = []) {
    const targetIds = ids.map(String);
    targetIds.forEach((id) => {
      const row = this.data.find(item => String(item.id) === id);
      if (row) {
        const headers = QAView.getQaRawHeaders(row);
        const result = HeaderMatching.apply(row, headers);
        if (!result?.conflict && !HeaderMatching.read().pending[HeaderMatching.doc(row)]) HeaderMatching.stage(row, result?.mapping || QAView.getQaInitialFieldMapping(row), row.fileName);
      }
      if (row) Object.assign(row, {
        workflowStatus: '质检中', currentOwnerType: 'system', currentOwnerName: '系统', currentOwnerTeam: '',
        lastOperatorName: Store.getState().userName, lastOperatorRole: Store.getState().userRole,
        lastAction: '提交质量校验', lastOperatedAt: this.formatNowDateTime()
      });
      this.setQualityOriginalState(id, {
        status: '质量校验中',
        route: row ? this.getQualityRoute(row) : '标准POS'
      });
    });
    this.saveWorkflowState();
    this.saveQualityOriginalStates();
    this.scheduleQualityCheckCompletion(targetIds);
  },

  scheduleQualityCheckCompletion(ids = [], delay = this.checkingMinDurationMs, options = {}) {
    const targetIds = ids.map(String);
    if (!targetIds.length) return;

    setTimeout(() => {
      const completedRows = [];
      targetIds.forEach((id) => {
        const row = this.data.find(item => String(item.id) === id);
        const record = this.qualityOriginalStates[id];
        if (!row || record?.status !== '质量校验中') return;
        const route = record.route || this.getQualityRoute(row);
        this.setQualityOriginalState(id, {
          status: '已同步',
          route
        });
        Object.assign(row, { workflowStatus: '已同步', currentOwnerType: 'pos', currentOwnerName: 'POS担当', lastOperatorName: 'POS担当', lastOperatorRole: 'POS担当', lastAction: '完成质量校验', lastOperatedAt: this.formatNowDateTime() });
        const target = [...QAView.standardData,...QAView.data].find(item=>item.storeCode===row.storeCode);
        if (target) {
          MatchingRules.transfer(row,target);
          if(row.orionTradeCode) Object.assign(target,{orionTradeCode:row.orionTradeCode,orionTradeName:row.orionTradeName,partnerErp:row.partnerErp});
        }
        completedRows.push({ id, row, route });
        this.approvedOriginalIds.add(id);
      });
      this.saveQualityOriginalStates();
      this.saveApprovedOriginalIds();
      this.saveWorkflowState();
      this.updateStats();
      this.applyFilters();
    }, delay);
  },

  showOriginalQualityCheckResult(completedRows = [], requestedCount = 0) {
    const total = completedRows.length || requestedCount;
    const standardCount = completedRows.filter(item => String(item.route || '').includes('标准')).length;
    const abnormalCount = Math.max(total - standardCount, 0);

    Dialog.show({
      title: '质检结果',
      content: `
        <div class="space-y-4">
          <div class="rounded-xl border border-blue-100 bg-blue-50 p-4">
            <div class="flex items-center gap-2 text-sm font-bold text-brand">
              <i class="fa-solid fa-clipboard-check"></i>
              本次质检数据
            </div>
            <div class="mt-3 text-2xl font-black text-[#1d2129]">${total}<span class="ml-1 text-sm font-medium text-[#4e5969]">条</span></div>
            <p class="mt-1 text-xs text-[#4e5969]">已完成所选单据的质量检查与同步处理。</p>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-xl border border-green-100 bg-green-50 p-4">
              <div class="flex items-center gap-2 text-sm font-bold text-green-700">
                <i class="fa-solid fa-circle-check"></i>
                正常数据
              </div>
              <div class="mt-3 text-xl font-black text-green-700">${standardCount}<span class="ml-1 text-sm font-medium">条</span></div>
              <p class="mt-2 text-xs leading-5 text-green-700">已同步至“质量检查 - 标准POS表”单据中。</p>
            </div>
            <div class="rounded-xl border border-amber-100 bg-amber-50 p-4">
              <div class="flex items-center gap-2 text-sm font-bold text-amber-700">
                <i class="fa-solid fa-triangle-exclamation"></i>
                异常数据
              </div>
              <div class="mt-3 text-xl font-black text-amber-700">${abnormalCount}<span class="ml-1 text-sm font-medium">条</span></div>
              <p class="mt-2 text-xs leading-5 text-amber-700">已同步至“质量检查 - 异常数据”单据中。</p>
            </div>
          </div>
        </div>
      `,
      cancelText: '留在当前页面',
      confirmText: '跳转质量检查',
      onConfirm: () => {
        window.location.hash = '#qa';
      }
    });
  },

  resumeQualityChecks() {
    const now = Date.now();
    const runningIds = Object.entries(this.qualityOriginalStates)
      .filter(([, record]) => record?.status === '质量校验中')
      .map(([id]) => id);

    runningIds.forEach((id) => {
      const record = this.qualityOriginalStates[id];
      const elapsed = now - Number(record.updatedAt || now);
      this.scheduleQualityCheckCompletion([id], Math.max(500, this.checkingMinDurationMs - elapsed), { showResult: false });
    });
  },
  
  // 筛选逻辑
  applyFilters() {
    let result = [...this.data];

    if (this.activeDataMode === 'files') {
      result = result.filter(row => this.matchesPeriodFilters(row, 'files'));
    }

    if (this.activeDataMode === 'archive') {
      const archivedAttachmentRows = this.getRoutedInboxAttachments('已归档').map(({ attachment, attachmentIndex, inboxItem, sourceRow }) => ({
        ...sourceRow,
        id: `${inboxItem.id}-att-${attachmentIndex}`,
        sourceEmailId: inboxItem.id,
        sourceAttIdx: attachmentIndex,
        fileName: attachment.name,
        status: '已归档',
        handler: sourceRow.handler || sourceRow.team || 'POS担当',
        suggestion: '-'
      }));
      result = [
        ...archivedAttachmentRows,
        ...result.filter(row => row.status.includes('已归档'))
      ];
    } else {
      result = result.filter(row => !row.status.includes('已归档'));
    }
    
    // 搜索筛选
    if (this.filters.fileName) {
      const keyword = this.filters.fileName.toLowerCase();
      result = result.filter(row => this.matchesMatchedSearch(row, keyword));
    }
    
    if (this.filters.headquarters) {
      result = result.filter(row => row.headquarters === this.filters.headquarters);
    }

    if (this.filters.salesOffice) {
      result = result.filter(row => row.salesOffice === this.filters.salesOffice);
    }

    if (!this.isPosActor()) {
      const actor = Store.getState();
      result = result.filter(row => row.team === actor.team || row.salesOffice === actor.salesOffice);
    }

    if (this.activeStatusTab.files === 'all') {
      const selected = this.allStatusSelections.files || [];
      result = result.filter((row) => {
        const workflow = this.getWorkflowStatus(row);
        const status = workflow === '作废' ? 'voided'
          : workflow === '质检中' ? 'checking'
          : this.getMatchedQualityStatus(row) === '已质检' ? 'completed' : 'pending';
        return selected.includes(status);
      });
    } else if (this.filters.approvalStatus === 'pending') {
      result = result.filter(row => this.getMatchedQualityStatus(row) === '待质检' && this.getWorkflowStatus(row) !== '质检中');
    } else if (this.filters.approvalStatus === 'checking') {
      result = result.filter(row => this.getWorkflowStatus(row) === '质检中');
    } else if (this.filters.approvalStatus === 'completed') {
      result = result.filter(row => this.getMatchedQualityStatus(row) === '已质检');
    } else if (this.filters.approvalStatus === 'voided') {
      result = result.filter(row => this.getWorkflowStatus(row) === '作废');
    }
    
    this.filteredData = result;
    this.pagination.total = result.length;
    this.pagination.page = 1;
    this.saveFiltersToCache();
    if (this.activeDataMode === 'stash') {
      this.renderStashTable();
      return;
    }
    this.renderTable();
    this.updateBatchButtons();
  },
  
  // 防抖
  debounceTimer: null,
  debounce(fn, delay = 300) {
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(fn, delay);
  },
  
  // 重置筛选
  resetFilters() {
    this.filters = {
      fileName: '',
      searchField: 'all',
      headquarters: '',
      salesOffice: '',
      approvalStatus: 'all',
      stashStatus: 'all'
    };
    this.inboxStatusFilter = ['校验中', '正常', '待处理', '驳回'];
    this.taskStatusFilter = 'all';
    const taskStatusSelect = document.getElementById('task-status-select');
    if (taskStatusSelect) taskStatusSelect.value = 'all';
    document.querySelectorAll('.inbox-status-checkbox').forEach(checkbox => {
      checkbox.checked = this.inboxStatusFilter.includes(checkbox.value);
    });
    const inboxSelectAll = document.getElementById('inbox-status-select-all');
    if (inboxSelectAll) {
      inboxSelectAll.checked = true;
      inboxSelectAll.indeterminate = false;
    }
    const inboxStatusLabel = document.getElementById('inbox-status-label');
    if (inboxStatusLabel) inboxStatusLabel.textContent = this.getCurrentLang() === 'cn' ? '全部状态' : '전체 상태';
    const defaults = this.getDefaultPeriodFilters();
    this.ensurePeriodFilters()[this.activeIngestionTab] = { ...defaults[this.activeIngestionTab] };
    this.syncPeriodFilterUI();
    this.pagination.page = 1;
    this.saveFiltersToCache();
    if (!document.getElementById('original-attachment')?.classList.contains('hidden')) {
      this.renderInbox();
      return;
    }
    this.applyFilters();
  },

  getSearchFieldOptions(mode = this.activeDataMode) {
    if (mode === 'stash') {
      return [
        { value: 'all', label: '全部' },
        { value: 'rawStoreName', label: '原始文件名' },
        { value: 'rawStoreCode', label: '客户门店编码' },
        { value: 'storeName', label: '客户门店名称' },
        { value: 'storeCode', label: '客户门店号' }
      ];
    }
    if (mode === 'files') {
      return [
        { value: 'all', label: '全部' },
        { value: 'rawStoreName', label: '原始文件名' },
        { value: 'rawStoreCode', label: '客户门店编码' },
        { value: 'storeName', label: '客户门店名称' },
        { value: 'storeCode', label: '客户门店号' },
        { value: 'dealer', label: '经销商' },
        { value: 'acc', label: 'ACC名称' }
      ];
    }
    return [{ value: 'all', label: '全部' }];
  },

  getStatusTabs(directory = this.activeIngestionTab) {
    if (directory === 'original') return [
      { value: 'all', label: '全部' },
      { value: 'checking', label: '校验中' },
      { value: 'tasks', label: '待办' },
      { value: 'voided', label: '废件箱' }
    ];
    if (directory === 'files') return [
      { value: 'all', label: '全部' },
      { value: 'pending', label: '待质检' },
      { value: 'checking', label: '质检中' },
      { value: 'completed', label: '已质检' },
      { value: 'voided', label: '废件箱' }
    ];
    return [
      { value: 'all', label: '全部' },
      { value: 'pending', label: '待POS担当处理' },
      { value: 'checking', label: '校验中' },
      { value: 'processing', label: '驳回待处理' },
      { value: 'review', label: '待POS担当复核' },
      { value: 'voided', label: '废件箱' }
    ];
  },

  getAllStatusOptions(directory = this.activeIngestionTab) {
    return directory === 'stash'
      ? [
          { value: 'pending', label: '待处理' },
          { value: 'checking', label: '校验中' },
          { value: 'processing', label: '驳回待处理' },
          { value: 'review', label: '待复核' },
          { value: 'voided', label: '作废' }
        ]
      : [
          { value: 'pending', label: '待质检' },
          { value: 'checking', label: '质检中' },
          { value: 'completed', label: '已质检' },
          { value: 'voided', label: '作废' }
        ];
  },

  renderAllStatusFilter(directory = this.activeIngestionTab) {
    const options = this.getAllStatusOptions(directory);
    const selected = this.allStatusSelections[directory] || [];
    const normal = options.filter((item) => item.value !== 'voided');
    const allNormal = normal.every((item) => selected.includes(item.value));
    const hasVoided = selected.includes('voided');
    const label = allNormal ? (hasVoided ? '全部状态 + 作废' : '全部状态') : selected.length === 1
      ? options.find((item) => item.value === selected[0])?.label || '已选 1 项'
      : `已选 ${selected.length} 项`;
    return `
      <button type="button" id="approval-status-btn" class="w-44 px-4 py-2 border border-gray-200 rounded-lg text-sm text-[#4e5969] bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand transition-all">
        <span id="approval-status-label" class="truncate">${label}</span><i class="fa-solid fa-chevron-down text-xs"></i>
      </button>
      <div id="approval-status-dropdown" class="hidden dropdown-open absolute top-full left-0 mt-1 w-52 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-2">
        <label class="flex items-center gap-2 px-2 py-2 text-sm text-[#4e5969] border-b border-gray-100 cursor-pointer">
          <input type="checkbox" id="approval-status-all" class="rounded border-gray-300 text-brand" ${allNormal ? 'checked' : ''}>全部状态
        </label>
        ${options.map((item) => `<label class="flex items-center gap-2 px-2 py-2 text-sm text-[#4e5969] cursor-pointer hover:bg-gray-50 rounded"><input type="checkbox" class="approval-status-checkbox rounded border-gray-300 text-brand" value="${item.value}" ${selected.includes(item.value) ? 'checked' : ''}>${item.label}</label>`).join('')}
      </div>`;
  },

  renderStatusTabs(directory = this.activeIngestionTab) {
    const tabs = this.getStatusTabs(directory);
    const savedActive = this.activeStatusTab[directory];
    const active = tabs.some(tab => tab.value === savedActive) ? savedActive : tabs[0].value;
    this.activeStatusTab[directory] = active;
    return tabs.map(tab => `
      <button type="button" class="ingestion-status-tab ${tab.value === active ? 'is-active' : ''}" data-ingestion-status="${tab.value}">${tab.label}</button>
    `).join('');
  },

  syncStatusTabs() {
    const container = document.getElementById('ingestion-status-tabs');
    if (container) container.innerHTML = this.renderStatusTabs(this.activeIngestionTab);
  },

  getCurrentSearchField() {
    const options = this.getSearchFieldOptions(this.activeDataMode);
    const current = this.filters.searchField || 'all';
    return options.some(option => option.value === current) ? current : 'all';
  },

  getSearchFieldLabel(mode = this.activeDataMode, value = this.getCurrentSearchField()) {
    return this.getSearchFieldOptions(mode).find(option => option.value === value)?.label || '全部';
  },

  getMatchedSearchValue(row = {}, field) {
    const values = {
      rawStoreName: row.rawStoreName || row.fileName || '',
      rawStoreCode: row.rawStoreCode || this.getRawStoreCode(row) || '',
      storeName: row.storeName || '',
      storeCode: row.storeCode || '',
      dealer: row.dealer || '',
      acc: row.acc || ''
    };
    return values[field] || '';
  },

  matchesMatchedSearch(row = {}, keyword = '') {
    const field = this.getCurrentSearchField();
    const fields = field === 'all'
      ? ['rawStoreName', 'rawStoreCode', 'storeName', 'storeCode', 'dealer', 'acc']
      : [field];
    return fields.some(key => String(this.getMatchedSearchValue(row, key)).toLowerCase().includes(keyword));
  },

  getStashSearchValue(row = {}, index = 0, field) {
    const values = {
      rawStoreName: row.storeName || row.fileName || '',
      rawStoreCode: this.getStashRawStoreCode(row, index) || ''
    };
    return values[field] || '';
  },

  matchesStashSearch(row = {}, index = 0, keyword = '') {
    const field = this.getCurrentSearchField();
    const fields = field === 'all' ? ['rawStoreName', 'rawStoreCode'] : [field];
    return fields.some(key => String(this.getStashSearchValue(row, index, key)).toLowerCase().includes(keyword));
  },
  
  renderAction() {
    return '';
  },
  
  render() {
    this.loadData();
    const cn = this.getCurrentLang() === 'cn';
    return `
      <div id="ingestion-view-root" class="bg-white/90 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-white flex flex-col h-[calc(100vh-170px)] min-h-[620px] overflow-hidden animate-[fadeIn_0.4s_ease-out]">
        <div class="px-7 py-4 border-b border-gray-100 flex items-center gap-2 bg-white shrink-0" id="ingestion-status-tabs" aria-label="单据状态分类">
          ${this.renderStatusTabs('original')}
          <button type="button" id="tab-original" class="hidden" aria-hidden="true" tabindex="-1"></button>
          <button type="button" id="tab-files" class="hidden" aria-hidden="true" tabindex="-1"></button>
          <button type="button" id="tab-stash" class="hidden" aria-hidden="true" tabindex="-1"></button>
        </div>
        
        <!-- 筛选区 -->
        <div class="px-7 py-4 border-b border-gray-100 bg-white shrink-0">
          <div class="flex items-center gap-4 flex-wrap">
            <!-- 搜索 -->
            <div id="search-combo-wrapper" class="relative flex h-10 w-[420px] items-center rounded-lg border border-gray-200 bg-white transition-all focus-within:border-brand">
              <button type="button" id="search-field-btn"
                class="hidden h-full w-40 shrink-0 items-center justify-between gap-2 border-r border-gray-100 px-3 text-left text-sm text-[#4e5969] hover:bg-gray-50 rounded-l-lg"
                title="${this.getSearchFieldLabel()}">
                <span id="search-field-label" class="truncate">${this.getSearchFieldLabel()}</span>
                <i class="fa-solid fa-chevron-down text-[10px] text-[#86909c]"></i>
              </button>
              <div class="relative min-w-0 flex-1">
                <input type="text" id="filter-filename" placeholder="${this.getCurrentLang() === 'cn' ? '请输入文件名称模糊搜索' : '파일명 검색'}"
                  class="h-10 w-full border-0 bg-transparent pl-9 pr-10 text-sm text-[#4e5969] focus:outline-none"
                  value="${this.filters.fileName}">
                <i class="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-[#86909c]"></i>
              </div>
              <div id="search-field-dropdown" class="hidden absolute top-full left-0 mt-1 w-56 rounded-lg border border-gray-200 bg-white p-2 shadow-lg z-50"></div>
            </div>

            <!-- 待办状态筛选 -->
            <div class="relative hidden" id="task-status-wrapper">
              <select id="task-status-select"
                class="h-10 w-32 appearance-none rounded-lg border border-gray-200 bg-white px-3 pr-8 text-sm text-[#4e5969] outline-none transition-all focus:border-brand">
                <option value="all">全部</option>
                <option value="rejected">驳回</option>
                <option value="pending">待处理</option>
              </select>
              <i class="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#86909c]"></i>
            </div>
            
            <!-- 收件箱状态多选 -->
            <div class="relative hidden" id="inbox-status-wrapper">
              <button type="button" id="inbox-status-btn" 
                class="px-4 py-2 w-36 border border-gray-200 rounded-lg text-sm text-[#4e5969] bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand transition-all">
                <span id="inbox-status-label">${this.getCurrentLang() === 'cn' ? '全部状态' : '전체 상태'}</span>
                <i class="fa-solid fa-chevron-down text-xs"></i>
              </button>
              <div id="inbox-status-dropdown" class="hidden absolute top-full left-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-2">
                <label class="flex items-center gap-2 px-2 py-1.5 hover:bg-gray-50 rounded cursor-pointer">
                  <input type="checkbox" id="inbox-status-select-all" class="rounded border-gray-300 text-brand">
                  <span class="text-sm text-[#4e5969]">${this.getCurrentLang() === 'cn' ? '全部状态' : '전체 상태'}</span>
                </label>
                <div class="border-t border-gray-100 my-1"></div>
                ${[['校验中', '검사 중'], ['正常', '정상'], ['待处理', '처리 대기'], ['驳回', '반려'], ['作废', '무효']].map(([val, label]) => `
                  <label class="flex items-center gap-2 px-2 py-1.5 hover:bg-gray-50 rounded cursor-pointer">
                    <input type="checkbox" value="${val}" class="inbox-status-checkbox rounded border-gray-300 text-brand" ${this.inboxStatusFilter.includes(val) ? 'checked' : ''}>
                    <span class="text-sm text-[#4e5969]">${this.getCurrentLang() === 'cn' ? val : label}</span>
                  </label>
                `).join('')}
              </div>
            </div>

            <!-- 月度时间（月度范围） -->
            <div class="ledger-month-range-filter ingestion-period-range" data-period-kind="month">
              <span class="ledger-main-filter-caption">所属时间</span>
              <div class="analytics-month-picker-wrap">
                <button id="ingestion-month-range-button" class="analytics-month-range-button ledger-month-range-button" type="button" aria-expanded="false">
                  <i class="fa-regular fa-calendar"></i>
                  <span data-period-label>${this.formatPeriodMonth(this.ensurePeriodFilters().original.monthStart, '开始月份')}</span>
                  <span class="analytics-range-to">至</span>
                  <span data-period-label>${this.formatPeriodMonth(this.ensurePeriodFilters().original.monthEnd, '结束月份')}</span>
                </button>
                <div id="ingestion-month-month-picker" class="analytics-month-picker hidden"></div>
              </div>
            </div>

            <!-- 提交时间（日期范围） -->
            <div class="ledger-month-range-filter ingestion-period-range" data-period-kind="submit">
              <span class="ledger-main-filter-caption">提交时间</span>
              <div class="analytics-month-picker-wrap">
                <button id="ingestion-submit-range-button" class="analytics-month-range-button ledger-month-range-button" type="button" aria-expanded="false">
                  <i class="fa-regular fa-calendar"></i>
                  <span data-period-label>${this.formatPeriodDate(this.ensurePeriodFilters().original.submitStart, '开始日期')}</span>
                  <span class="analytics-range-to">至</span>
                  <span data-period-label>${this.formatPeriodDate(this.ensurePeriodFilters().original.submitEnd, '结束日期')}</span>
                </button>
                <div id="ingestion-submit-month-picker" class="analytics-month-picker ingestion-date-picker hidden"></div>
              </div>
            </div>
            
            <!-- 本部/营业所级联筛选 -->
            <div class="relative hidden" id="team-select-wrapper">
              <button type="button" id="team-select-btn" 
                class="px-4 py-2 w-48 border border-gray-200 rounded-lg text-sm text-[#4e5969] bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand transition-all">
                <span id="team-select-label" class="truncate">${this.filters.salesOffice || this.filters.headquarters || '全部本部/营业所'}</span>
                <i class="fa-solid fa-chevron-down text-xs"></i>
              </button>
              <div id="team-dropdown" class="hidden absolute top-full left-0 mt-1 w-[440px] bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
                <button type="button" data-org-all class="w-full px-4 py-2.5 text-left text-sm text-brand hover:bg-blue-50 border-b border-gray-100">
                  全部本部/营业所
                </button>
                <div class="grid grid-cols-2 min-h-[250px]">
                  <div class="border-r border-gray-100 p-2">
                    <div class="px-2 py-1.5 text-xs font-semibold text-[#86909c]">本部</div>
                    ${this.getHeadquartersOptions().map(headquarters => `
                      <button type="button" data-headquarters="${this.escapeHtml(headquarters)}"
                        class="org-headquarters-option w-full flex items-center justify-between px-3 py-2 text-left text-sm rounded-md hover:bg-gray-50 ${this.filters.headquarters === headquarters ? 'bg-blue-50 text-brand font-medium' : 'text-[#4e5969]'}">
                        <span>${this.escapeHtml(headquarters)}</span>
                        <i class="fa-solid fa-chevron-right text-[10px] text-[#86909c]"></i>
                      </button>
                    `).join('')}
                  </div>
                  <div class="p-2">
                    <div class="px-2 py-1.5 text-xs font-semibold text-[#86909c]">营业所</div>
                    <div id="sales-office-options">
                      ${this.filters.headquarters
                        ? this.getSalesOfficeOptions(this.filters.headquarters).map(office => `
                          <button type="button" data-sales-office="${this.escapeHtml(office)}"
                            class="w-full px-3 py-2 text-left text-sm rounded-md hover:bg-gray-50 ${this.filters.salesOffice === office ? 'bg-blue-50 text-brand font-medium' : 'text-[#4e5969]'}">
                            ${this.escapeHtml(office)}
                          </button>
                        `).join('')
                        : '<div class="px-3 py-8 text-center text-xs text-[#86909c]">请先选择本部</div>'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 审批状态筛选 -->
            <div class="relative hidden" id="approval-status-wrapper">
              ${this.renderAllStatusFilter('files')}
            </div>

            <!-- 搜索按钮 -->
            <button type="button" id="btn-search"
              class="px-4 py-2 bg-brand hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:shadow-brand/30 hover:-translate-y-0.5">
              <i class="fa-solid fa-magnifying-glass mr-1"></i>${cn ? '搜索' : '검색'}
            </button>
            
            <!-- 重置按钮 -->
            <button type="button" id="btn-reset-filter" 
              class="px-4 py-2 text-sm text-[#86909c] hover:text-[#1d2129] hover:bg-gray-50 rounded-lg transition-all">
              <i class="fa-solid fa-rotate-left mr-1"></i>${this.getCurrentLang() === 'cn' ? '重置筛选' : '筛选 초기화'}
            </button>
            
            <!-- 批量操作区 -->
            <div class="ml-auto flex items-center gap-2">
              <button type="button" id="quality-checking-hint"
                class="hidden px-3 py-2 rounded-lg border border-blue-100 bg-blue-50 text-brand text-sm font-medium hover:bg-blue-100 transition-all">
                <i class="fa-solid fa-spinner fa-spin mr-1"></i><span id="quality-checking-count">0</span> 条校验中
              </button>
              <button type="button" id="upload-checking-hint"
                class="hidden px-3 py-2 rounded-lg border border-blue-100 bg-blue-50 text-brand text-sm font-medium hover:bg-blue-100 transition-all">
                <i class="fa-solid fa-spinner fa-spin mr-1"></i><span id="upload-checking-count">0</span> 条校验中
              </button>
              <button type="button" id="stash-checking-hint"
                class="hidden px-3 py-2 rounded-lg border border-blue-100 bg-blue-50 text-brand text-sm font-medium hover:bg-blue-100 transition-all">
                <i class="fa-solid fa-spinner fa-spin mr-1"></i><span id="stash-checking-count">0</span> 条校验中
              </button>
              <button type="button" id="btn-batch-archive" disabled
                class="hidden px-4 py-2 border border-gray-200 text-[#86909c] rounded-lg bg-gray-50 text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                data-action="archive" title="${this.getCurrentLang() === 'cn' ? '请先勾选至少一条数据' : '최소 1개 데이터를 선택하세요'}">
                <i class="fa-solid fa-folder-minus mr-1"></i>${this.getCurrentLang() === 'cn' ? '归档(非POS表)' : '보관'}
              </button>
              <button type="button" id="btn-batch-reject" disabled
                class="hidden px-4 py-2 border border-gray-200 bg-gray-100 text-[#86909c] rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                data-action="reject" title="${this.getCurrentLang() === 'cn' ? '请先勾选至少一条数据' : '최소 1개 데이터를 선택하세요'}">
                <i class="fa-solid fa-xmark mr-1"></i>${this.getCurrentLang() === 'cn' ? '驳回' : '거부'}
              </button>
            </div>
          </div>
        </div>

        <div id="inbox-table-separator" class="platform-section-gap"></div>
        <div id="inbox-table-toolbar" class="flex shrink-0 items-center justify-end border-b border-gray-100 bg-white px-6 py-3">
          <div class="ml-auto flex items-center gap-2">
            <div class="relative">
              <button type="button" id="inbox-column-button" class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#4e5969] hover:bg-blue-50 hover:text-brand"><i class="fa-solid fa-table-columns"></i><span>字段配置</span></button>
              <div id="inbox-column-panel" class="hidden absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
                <div class="mb-2 flex items-center justify-between"><strong class="text-sm text-[#1d2129]">字段配置</strong><button type="button" id="inbox-column-reset" class="text-xs text-brand hover:underline">恢复默认</button></div>
                <div id="inbox-column-options" class="grid max-h-72 grid-cols-1 gap-0.5 overflow-auto"></div>
              </div>
            </div>
            <button type="button" id="btn-export-inbox" class="${this.hasIngestionPermission('文件箱', '导出') ? '' : 'hidden '}inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-[#4e5969] transition-all hover:border-blue-200 hover:bg-blue-50 hover:text-brand disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-[#c9cdd4]" title="导出当前筛选结果"><i class="fa-solid fa-download mr-1"></i>${this.getCurrentLang() === 'cn' ? '导出' : '내보내기'}</button>
            <button type="button" id="btn-upload-file" class="${this.hasIngestionPermission('文件箱', '上传') ? '' : 'hidden '}px-4 py-2 bg-brand hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:shadow-brand/30 hover:-translate-y-0.5"><i class="fa-solid fa-upload mr-1"></i>${this.getCurrentLang() === 'cn' ? '上传文件' : '파일 업로드'}</button>
          </div>
        </div>

        <div id="matched-table-separator" class="platform-section-gap hidden"></div>
        <div id="matched-table-toolbar" class="hidden shrink-0 items-center justify-end border-b border-gray-100 bg-white px-6 py-3">
          <div class="ml-auto flex items-center gap-2">
            <div id="matched-column-wrapper" class="relative">
              <button type="button" id="btn-matched-columns" class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#4e5969] hover:bg-blue-50 hover:text-brand">
                <i class="fa-solid fa-table-columns"></i><span>字段配置</span>
              </button>
              <div id="matched-column-panel" class="hidden absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
                <div class="mb-2 flex items-center justify-between"><strong class="text-sm text-[#1d2129]">字段配置</strong><button type="button" id="matched-column-reset" class="text-xs text-brand hover:underline">恢复默认</button></div>
                <div class="grid max-h-72 grid-cols-1 gap-0.5 overflow-auto">
                  ${this.getMatchedColumnOptions().map(option => `<label class="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-2 hover:bg-gray-50"><input type="checkbox" class="matched-column-option rounded border-gray-300 text-brand focus:ring-brand" value="${option.index}"><span class="text-sm text-[#4e5969]">${option.label}</span></label>`).join('')}
                </div>
              </div>
            </div>
            <div id="matched-grouping-wrapper" class="relative">
              <button type="button" id="btn-matched-grouping" class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#4e5969] hover:bg-blue-50 hover:text-brand">
                <i class="fa-solid fa-layer-group"></i><span>分组</span><span id="matched-grouping-count" class="text-xs text-[#86909c]"></span>
              </button>
              <div id="matched-grouping-panel" class="hidden absolute right-0 top-full z-50 mt-2 w-48 rounded-xl border border-blue-100 bg-white p-3 shadow-xl">
                <strong class="mb-2 block text-sm font-semibold text-[#1d2129]">选择分组方式</strong>
                <div class="space-y-0.5">${this.getMatchedGroupingOptions().map(option => `<label class="flex cursor-pointer items-center gap-2 rounded-lg px-0 py-2 hover:bg-blue-50"><input type="radio" name="matched-grouping" class="matched-grouping-option h-4 w-4 border-gray-300 text-brand focus:ring-brand" value="${option.value}"><span class="text-sm font-medium text-[#4e5969]">${option.label}</span></label>`).join('')}</div>
              </div>
            </div>
            <button type="button" id="btn-batch-approve" disabled class="rounded-lg bg-[#86909c] px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50" data-action="approve" title="请先勾选至少一条数据">
              <i class="fa-solid fa-check mr-1"></i>质检<span id="matched-quality-selected-count"></span>
            </button>
          </div>
        </div>
        
        <!-- 收件箱视图 -->
        <div class="min-h-0 flex-1 relative pl-2 pr-0 overflow-hidden flex flex-col" id="original-attachment">
          <div id="inbox-loading" class="flex items-center justify-center py-16">
            <div class="flex flex-col items-center gap-3">
              <div class="w-10 h-10 border-4 border-blue-200 border-t-brand rounded-full animate-spin"></div>
              <span class="text-sm text-[#86909c]">${this.getCurrentLang() === 'cn' ? '加载中...' : '로딩 중...'}</span>
            </div>
          </div>
          <div id="inbox-table-container" class="hidden min-h-0 flex-1 overflow-auto"></div>
          <div id="inbox-empty" class="hidden absolute inset-x-0 bottom-0 top-11 flex flex-col items-center justify-center bg-white z-10">
            <div class="w-24 h-24 mb-4 text-[#d1d5db]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M12 11v4m0 0l-2-2m2 2l2-2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <p class="text-[#86909c] text-base">${this.getCurrentLang() === 'cn' ? '暂无收件箱数据' : '받은 편지함 데이터가 없습니다'}</p>
          </div>
        </div>
        
        <!-- 表格区 -->
        <div class="overflow-auto flex-1 relative pl-2 pr-0 hidden" id="table-container">
          <div id="loading-state" class="hidden absolute inset-0 bg-white/80 flex items-center justify-center z-20">
            <div class="flex flex-col items-center gap-3">
              <div class="w-10 h-10 border-4 border-blue-200 border-t-brand rounded-full animate-spin"></div>
              <span class="text-sm text-[#86909c]">${this.getCurrentLang() === 'cn' ? '加载中...' : '로딩 중...'}</span>
            </div>
          </div>
          
          <table class="w-full min-w-[2900px] text-left text-sm text-[#4e5969]" id="ingestion-table">
            <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
              <tr id="ingestion-table-head-row"></tr>
            </thead>
            <tbody id="ingestion-tbody" class="divide-y divide-gray-100">
              <tr><td colspan="7" class="text-center py-12 text-[#86909c]">Loading...</td></tr>
            </tbody>
          </table>
          
          <!-- 空状态 -->
          <div id="empty-state" class="hidden absolute inset-0 flex flex-col items-center justify-center bg-white z-10">
            <div class="w-24 h-24 mb-4 text-[#d1d5db]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M12 11v4m0 0l-2-2m2 2l2-2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <p class="text-[#86909c] text-base mb-4">${this.getCurrentLang() === 'cn' ? '暂无符合条件的文件数据' : '조건에 맞는 데이터가 없습니다'}</p>
            <button type="button" id="btn-empty-reset" class="px-4 py-2 text-sm text-brand border border-brand rounded-lg hover:bg-blue-50 transition-all">
              ${this.getCurrentLang() === 'cn' ? '重置筛选' : '筛选 초기화'}
            </button>
          </div>
        </div>

        <div class="hidden min-h-0 flex-1 flex-col overflow-hidden relative px-2" id="ingestion-stash-container"></div>
        
        <!-- 分页 -->
        <div id="pagination-area" class="px-7 py-4 border-t border-gray-100 bg-white shrink-0 flex items-center justify-between">
          <div class="text-sm text-[#86909c]">
            ${this.getCurrentLang() === 'cn' ? '共' : '총'} <span id="total-count">0</span> ${this.getCurrentLang() === 'cn' ? '条数据' : '개 데이터'}
          </div>
          <div id="pagination-controls" class="flex items-center gap-2">
            <button type="button" id="btn-prev-page" class="px-3 py-1.5 text-xs rounded bg-gray-100 text-[#4e5969] hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all" disabled>
              <i class="fa-solid fa-chevron-left mr-1"></i>${this.getCurrentLang() === 'cn' ? '上一页' : '이전'}
            </button>
            <div id="page-numbers" class="flex items-center gap-1"></div>
            <button type="button" id="btn-next-page" class="px-3 py-1.5 text-xs rounded bg-gray-100 text-[#4e5969] hover:bg-gray-200 transition-all">
              ${this.getCurrentLang() === 'cn' ? '下一页' : '다음'}<i class="fa-solid fa-chevron-right ml-1"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  },

  showLoading() {
    document.getElementById('loading-state')?.classList.remove('hidden');
  },
  
  hideLoading() {
    document.getElementById('loading-state')?.classList.add('hidden');
  },
  
  showEmptyState() {
    document.getElementById('empty-state')?.classList.remove('hidden');
    document.getElementById('ingestion-tbody')?.classList.add('hidden');
  },
  
  hideEmptyState() {
    document.getElementById('empty-state')?.classList.add('hidden');
    document.getElementById('ingestion-tbody')?.classList.remove('hidden');
  },
  
  // 生成收件箱数据（含每个邮件的附件明细）
  // 缓存：编辑后的附件名会存储在 inboxDataCache 中
  inboxDataCache: null,
  inboxExporting: false,
  
  getInboxData() {
    if (this.inboxDataCache && this.inboxDataCache.length > 0) {
      return this.inboxDataCache;
    }
    
    // 驳回原因池
    const rejectionReasons = [
      '压缩包损坏',
      '压缩包无法打开',
      '文件无法打开',
      '文件格式错误',
      '数据不完整',
      '文件字段缺失',
      '日期格式错误',
      '销售额为空'
    ];

    // 驳回原因 → AI建议 对应关系
    const rejectionToSuggestion = {
      '压缩包损坏': '压缩包损坏，请核对源文件后重新上传，确保压缩包完整性',
      '压缩包无法打开': '压缩包无法打开，请检查压缩包是否加密或分卷后重新上传',
      '文件无法打开': '文件无法打开，请检查文件是否损坏，使用标准Excel格式重新上传',
      '文件格式错误': '文件格式不正确，请使用标准POS数据模板重新上传',
      '数据不完整': '数据不完整，请补充缺失的销售记录行后重新上传',
      '文件字段缺失': '文件字段缺失，请按照POS数据模板补充必要字段（条码、商品名称、数量、单价）后重新上传',
      '日期格式错误': '日期格式错误，请使用YYYY-MM-DD标准格式填写销售日期后重新上传',
      '销售额为空': '销售额数据为空，请核实销售金额并填写后重新上传',
      '文件损坏、打不开': '文件损坏且无法打开，请重新导出可打开的原始文件后上传',
      '文件加密，打不开': '文件加密且无法打开，请提供未加密的原始文件后重新上传',
      '门店名称或者门店编码缺失': '门店名称或门店编号缺失，请修改文件标题确保包含正确的门店信息后重新上传',
    };
    
    // 定义异常邮件索引及异常类型（只有3-4条异常数据）
    // type: 'all'=全部附件驳回, 'partial'=部分附件驳回
    const abnormalMap = {
      4: { type: 'all' },
      5: { type: 'all', reason: '门店名称或者门店编码缺失' },
      11: { type: 'partial' },
      18: { type: 'partial' }
    };
    
    const inboxItems = this.data.map((row, idx) => {
      const storeNameCN = row.storeName ? row.storeName.split(' / ')[0] : row.fileName;
      const isZip = /\.zip$/i.test(row.fileName);
      
      // 上传用户
      const providers = [
        '张伟',
        '李娜',
        '王敏',
        '赵磊',
        '陈晨',
        '刘洋',
        '周静',
        '吴昊',
        '郑欣怡',
        '钱诗雅'
      ];
      const provider = providers[idx % providers.length];
      
      // 上传时间精确到时分秒
      const uploadTime = row.uploadTime || '';
      const provideTime = uploadTime
        ? this.formatDateTime(uploadTime)
        : `2026-0${1 + (idx % 6)}-${String(1 + (idx % 28)).padStart(2, '0')} 00:00:00`;
      
      // 生成模拟附件列表（2-4个附件）
      const attachmentCount = 2 + (idx % 3);
      const attachments = [];
      const sourceMethods = ['邮件上传', '系统上传', '邮件上传'];
      const abnormalCfg = abnormalMap[idx];
      
      for (let i = 0; i < attachmentCount; i++) {
        let status = '正常';
        let rejectReason = '-';
        const isHandanMultiStoreCopy = idx === 2 && (i === 0 || i === 1);
        
        if (abnormalCfg) {
          if (abnormalCfg.type === 'all') {
            // 所有附件都驳回，使用统一驳回原因
            status = '驳回';
            rejectReason = idx === 4
              ? '文件损坏、打不开'
              : abnormalCfg.reason || rejectionReasons[(idx + i) % rejectionReasons.length];
          } else if (abnormalCfg.type === 'partial') {
            // 一半正常一半驳回
            status = (i % 2 === 1) ? '驳回' : '正常';
            rejectReason = status === '驳回'
              ? (idx === 11 ? '文件加密，打不开' : rejectionReasons[(idx + i) % rejectionReasons.length])
              : '-';
          }
        }

        if (isHandanMultiStoreCopy || (idx === 3 && i === 1)) {
          status = '待处理';
          rejectReason = '该文件解析后发现“A门店、B门店”与原始门店数据列表中有重复';
        }
        if (idx === 0 && i === 0) {
          status = '校验中';
          rejectReason = '系统正在解析并校验该附件';
        }
        const isFailedMultiStoreZip = idx === 1 && i === 0;
        if (isFailedMultiStoreZip) {
          status = '驳回';
          rejectReason = '压缩包损坏，无法解压';
        }
        
        const isMultiStoreAttachment = ((idx === 1 || idx === 4) && i === 0) || isHandanMultiStoreCopy || (idx === 3 && i === 1);
        if (isHandanMultiStoreCopy) {
          status = '待处理';
          rejectReason = '无门店名称/门店编码';
        }
        if (idx === 4 && i === 0) {
          rejectReason = '无门店名称/门店编码';
        }
        attachments.push({
          name: isFailedMultiStoreZip
            ? '多客隆会盟大街-销售明细.zip'
            : (isZip && i === 0) || isHandanMultiStoreCopy
            ? `${storeNameCN}${isHandanMultiStoreCopy && i === 1 ? '-2' : ''}-销售明细包.zip`
            : `${storeNameCN}${i > 0 ? '-' + (i + 1) : ''}-销售明细.xlsx`,
          zipExtractFailed: isFailedMultiStoreZip,
          sourceGroupId: isHandanMultiStoreCopy ? `handan-multistore-${i}` : undefined,
          isMultiStore: isMultiStoreAttachment,
          splitStores: idx === 1 && i === 0
            ? [
                { storeName: '多客隆会盟大街', status: '已匹配' },
                { storeName: '多客隆沁河路', status: '已匹配' },
                { storeName: '多客隆黄河大道', status: '未匹配' }
              ]
            : idx === 3 && i === 1
              ? [
                  { storeName: '韩百商场A店', status: '重复', reason: '与历史门店数据重复' },
                  { storeName: '韩百商场B店', status: '重复', reason: '与历史门店数据重复' },
                  { storeName: '韩百商场C店', status: '已匹配', reason: '已匹配门店主数据' }
                ]
            : idx === 2 && i === 1
              ? [
                  { sourceFileName: '邯郸格耀直营网点销售明细.xlsx', storeName: '邯郸格耀人民路', status: '重复', reason: '与历史门店数据重复' },
                  { sourceFileName: '邯郸格耀直营网点销售明细.xlsx', storeName: '邯郸格耀滏东店', status: '重复', reason: '与历史门店数据重复' },
                  { sourceFileName: '邯郸格耀直营网点销售明细.xlsx', storeName: '邯郸格耀中华店', status: '已匹配', reason: '已匹配门店主数据' },
                  { sourceFileName: '邯郸格耀商超门店销售明细.xlsx', storeName: '邯郸格耀万达店', status: '重复', reason: '与历史门店数据重复' },
                  { sourceFileName: '邯郸格耀商超门店销售明细.xlsx', storeName: '邯郸格耀新世纪店', status: '已匹配', reason: '已匹配门店主数据' }
                ]
            : isHandanMultiStoreCopy
              ? [
                  { storeName: '邯郸格耀人民路', status: '重复' },
                  { storeName: '邯郸格耀滏东店', status: '重复' },
                  { storeName: '邯郸格耀中华店', status: '已匹配' }
                ]
            : idx === 4 && i === 0
              ? [
                  { storeName: '新民友谊商城', status: '已匹配' },
                  { storeName: '新民友谊商城东店', status: '已匹配' },
                  { storeName: '', fileName: '待识别门店-销售明细.xlsx', status: '驳回', reason: '无门店名称/门店编码' }
                ]
              : [],
          initialSplitStores: idx === 2 && i === 1
            ? [
                { sourceFileName: '邯郸格耀直营网点销售明细.xlsx', storeName: '邯郸格耀人民路', status: '已匹配', reason: '已匹配门店主数据' },
                { sourceFileName: '邯郸格耀直营网点销售明细.xlsx', storeName: '邯郸格耀滏东店', status: '已匹配', reason: '已匹配门店主数据' },
                { sourceFileName: '邯郸格耀直营网点销售明细.xlsx', storeName: '邯郸格耀中华店', status: '驳回', reason: '门店编码缺失，无法匹配门店主数据' },
                { sourceFileName: '邯郸格耀商超门店销售明细.xlsx', storeName: '邯郸格耀万达店', status: '已匹配', reason: '已匹配门店主数据' },
                { sourceFileName: '邯郸格耀商超门店销售明细.xlsx', storeName: '邯郸格耀新世纪店', status: '驳回', reason: '门店编码缺失，无法匹配门店主数据' }
              ]
            : isHandanMultiStoreCopy
            ? [
                { storeName: '邯郸格耀人民路', status: '已匹配', reason: '已匹配门店主数据' },
                { storeName: '邯郸格耀滏东店', status: '已匹配', reason: '已匹配门店主数据' },
                { storeName: '', fileName: '待识别门店-销售明细.xlsx', status: '驳回', reason: '无门店名称/门店编码' }
              ]
            : idx === 3 && i === 1
              ? [
                  { storeName: '韩百商场A店', status: '已匹配', reason: '已匹配门店主数据' },
                  { storeName: '韩百商场B店', status: '已匹配', reason: '已匹配门店主数据' },
                  { storeName: '韩百商场C店', status: '驳回', reason: '门店编码缺失，无法匹配门店主数据' }
                ]
              : [],
          repeatMultiStoreFlow: isHandanMultiStoreCopy || (idx === 3 && i === 1),
          status,
          rejectReason,
          sourceMethod: sourceMethods[(idx + i) % sourceMethods.length]
        });
      }
      
      const emailSubject = isZip
        ? `【POS数据】${storeNameCN} 数据压缩包`
        : `【POS数据】${storeNameCN} 12月门店数据`;
      
      const emailBody = isZip
        ? `请查收${storeNameCN}POS数据压缩包，解压后进行标准化处理。`
        : `请查收${storeNameCN}12月POS数据附件，烦请完成收取与质检。`;
      
      const inboxItem = {
        id: row.id,
        index: idx + 1,
        emailSubject,
        emailBody,
        month: row.month || '2026年06月',
        attachmentCount,
        isNormal: true,
        statusText: '正常',
        suggestion: '-',
        provider,
        provideTime,
        attachments
      };
      this.recalcInboxItemStatus(inboxItem);
      if (inboxItem.suggestion !== '-') {
        inboxItem.suggestion = inboxItem.suggestion
          .split('；')
          .map(reason => rejectionToSuggestion[reason] || reason)
          .join('；');
      }
      return inboxItem;
    });
    
    const deletionState = this.getInboxDeletionState();
    this.inboxDataCache = this.applyInboxVoidState(inboxItems
      .filter(item => !deletionState.parents.includes(String(item.id)))
      .map(item => {
        const deletedNames = deletionState.attachments[String(item.id)] || [];
        item.attachments = item.attachments.filter(attachment => !deletedNames.includes(attachment.name));
        item.attachmentCount = item.attachments.length;
        this.recalcInboxItemStatus(item);
        return item;
      })
      .filter(item => item.attachments.length > 0));
    return this.inboxDataCache;
  },

  getFilteredInboxFileRows() {
    let rows = this.getInboxFileRows()
      .filter(item => this.matchesPeriodFilters(item.inboxItem, 'original'));
    const inboxGroup = this.activeStatusTab.original;
    rows = rows.filter(item => {
      if (inboxGroup === 'all') return true;
      if (inboxGroup === 'checking') return item.statusText === '校验中';
      if (inboxGroup === 'tasks') return item.statusText === '待处理'
        || ['驳回', '整体驳回', '已驳回', '解析失败', '格式异常', '校验异常'].includes(item.statusText);
      if (inboxGroup === 'voided') return item.statusText === '作废';
      return false;
    });
    if (inboxGroup === 'tasks' && this.taskStatusFilter !== 'all') {
      rows = rows.filter(item => this.taskStatusFilter === 'pending'
        ? item.statusText === '待处理'
        : ['驳回', '整体驳回', '已驳回', '解析失败', '格式异常', '校验异常'].includes(item.statusText));
    }
    if (inboxGroup === 'all') {
      const selectedStatuses = new Set(this.inboxStatusFilter);
      rows = rows.filter(item => {
        if (['驳回', '整体驳回', '已驳回', '解析失败', '格式异常', '校验异常'].includes(item.statusText)) {
          return selectedStatuses.has('驳回');
        }
        return selectedStatuses.has(item.statusText);
      });
    }
    const keyword = String(this.filters.fileName || '').trim().toLowerCase();
    if (!keyword) return rows;
    return rows.filter(item => {
      const searchableText = [
        item.displayName || item.attachment.name,
        item.inboxItem.emailSubject,
        item.inboxItem.provider,
        item.inboxItem.month,
        this.getInboxAiDescription(item.inboxItem, item.attachment)
      ].filter(Boolean).join(' ').toLowerCase();
      return searchableText.includes(keyword);
    });
  },

  escapeExcelCell(value) {
    return String(value ?? '-')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  exportInboxFiles() {
    if (this.inboxExporting) return;
    if (!this.hasIngestionPermission('文件箱', '导出')) {
      Dialog.toast('当前账号无文件箱导出权限', 'warning');
      return;
    }
    const rows = this.getFilteredInboxFileRows();
    if (!rows.length) {
      Dialog.toast('当前筛选条件下没有可导出的数据', 'warning');
      return;
    }
    if (rows.length > 10000) {
      Dialog.toast('单次最多导出 10,000 条，请缩小筛选范围', 'warning');
      return;
    }
    this.inboxExporting = true;
    const button = document.getElementById('btn-export-inbox');
    if (button) {
      button.disabled = true;
      button.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i>正在导出';
    }
    try {
      const headers = ['文件名称', '所属时间', '状态', '异常说明', '上传用户', '提交时间'];
      const bodyRows = rows.map(item => {
        const values = [
          item.displayName || item.attachment.name || '-',
          item.inboxItem.month || '-',
          item.statusText || '-',
          item.childFile?.reason || item.attachment.rejectReason || '-',
          item.inboxItem.provider || '-',
          item.attachment.uploadedAt || item.inboxItem.provideTime || '-'
        ];
        return `<tr>${values.map(value => `<td>${this.escapeExcelCell(value)}</td>`).join('')}</tr>`;
      }).join('');
      const workbook = `<!doctype html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"><style>table{border-collapse:collapse}th,td{border:1px solid #d9d9d9;padding:6px 10px;white-space:nowrap}th{background:#f2f5fa;font-weight:bold}</style></head><body><table><thead><tr>${headers.map(value => `<th>${value}</th>`).join('')}</tr></thead><tbody>${bodyRows}</tbody></table></body></html>`;
      const now = new Date();
      const stamp = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0'), '_', String(now.getHours()).padStart(2, '0'), String(now.getMinutes()).padStart(2, '0'), String(now.getSeconds()).padStart(2, '0')].join('');
      const url = URL.createObjectURL(new Blob(['\uFEFF', workbook], { type: 'application/vnd.ms-excel;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `文件收取记录_${stamp}.xls`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      if (typeof SettingsView !== 'undefined' && Array.isArray(SettingsView.logs)) {
        SettingsView.logs.unshift({
          id: `log-ingestion-export-${Date.now()}`,
          time: this.formatNowDateTime(),
          user: Store.getState().userName || '-',
          account: Store.getState().account || '-',
          module: '文件收取',
          action: '导出',
          target: '文件箱筛选结果',
          detail: `导出 ${rows.length} 条文件记录`,
          before: '-', after: `已导出 ${rows.length} 条`,
          ip: '127.0.0.1', device: navigator.userAgent, result: '成功'
        });
      }
      Dialog.toast(`已导出 ${rows.length} 条文件记录`, 'success');
    } catch (error) {
      console.error('Failed to export inbox files', error);
      Dialog.toast('导出失败，请稍后重试', 'error');
    } finally {
      this.inboxExporting = false;
      this.syncInboxExportButton();
    }
  },

  syncInboxExportButton() {
    const button = document.getElementById('btn-export-inbox');
    if (!button) return;
    const canExport = this.hasIngestionPermission('文件箱', '导出');
    button.classList.toggle('hidden', !canExport);
    if (!canExport) return;
    const count = this.getFilteredInboxFileRows().length;
    button.disabled = this.inboxExporting || count === 0;
    button.title = count ? `导出当前筛选结果（${count} 条）` : '当前筛选条件下没有可导出的数据';
    button.innerHTML = this.inboxExporting
      ? '<i class="fa-solid fa-spinner fa-spin mr-1"></i>正在导出'
      : `<i class="fa-solid fa-download mr-1"></i>${this.getCurrentLang() === 'cn' ? '导出' : '내보내기'}`;
  },
  
  renderInbox() {
    const loading = document.getElementById('inbox-loading');
    const tableContainer = document.getElementById('inbox-table-container');
    const empty = document.getElementById('inbox-empty');
    
    if (!tableContainer) return;
    this.renderUploadCheckStatus();
    
    const filteredInboxData = this.getFilteredInboxFileRows();
    this.syncInboxExportButton();
    const cn = this.getCurrentLang() === 'cn';

    tableContainer.innerHTML = `
      <table class="w-full min-w-[1320px] text-left text-sm text-[#4e5969]" id="inbox-table">
        <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
          <tr>
            <th class="h-11 min-w-[360px] px-4 align-middle">${cn ? '文件名称' : '파일명'}</th>
            <th class="h-11 w-36 px-4 align-middle">${cn ? '所属时间' : '소속 시간'}</th>
            <th class="h-11 w-32 px-4 text-center align-middle">${cn ? '文件状态' : '파일 상태'}</th>
            <th class="h-11 min-w-[300px] px-4 align-middle">${cn ? '异常说明' : '이상 설명'}</th>
            <th class="h-11 w-44 px-4 align-middle">${cn ? '批次号' : '배치 번호'}</th>
            <th class="h-11 w-40 px-4 align-middle">${cn ? '上传用户' : '업로드 사용자'}</th>
            <th class="h-11 w-48 px-4 align-middle">${cn ? '提交时间' : '제출 시간'}</th>
            <th class="h-11 w-20 min-w-20 max-w-20 px-4 text-center align-middle sticky right-0 z-30 bg-[#f7f8fa] shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.4)]">${cn ? '操作' : '조작'}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100" id="inbox-tbody">
          ${filteredInboxData.map(item => this.renderInboxFileRow(item)).join('')}
        </tbody>
      </table>
    `;
    if (loading) loading.classList.add('hidden');
    tableContainer.classList.remove('hidden');
    if (empty) empty.classList.toggle('hidden', filteredInboxData.length > 0);
    this.applyInboxColumnVisibility();
    this.bindInboxEvents();
  },

  applyInboxColumnVisibility() {
    const table = document.getElementById('inbox-table');
    if (!table) return;
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr > th'));
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('ingestion_inbox_visible_columns_v4') || 'null'); } catch (error) { saved = null; }
    const defaultVisible = headers.map((header, index) => Number(header.dataset.platformColumnIndex ?? index)).filter(index => index !== 4);
    const visible = new Set(Array.isArray(saved) ? saved.map(Number) : defaultVisible);
    headers.forEach((header, index) => {
      const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
      const label = header.textContent.trim();
      const required = stableIndex === 0 || label === '文件名称' || label === '操作';
      const show = required || visible.has(stableIndex);
      header.style.display = show ? '' : 'none';
      table.querySelectorAll(':scope > tbody > tr').forEach(row => {
        if (row.children.length === headers.length) (row.querySelector(`[data-platform-column-index="${stableIndex}"]`) || row.children[index]).style.display = show ? '' : 'none';
      });
    });
  },

  syncInboxColumnPanel() {
    const table = document.getElementById('inbox-table');
    const panel = document.getElementById('inbox-column-options');
    if (!table || !panel) return;
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr > th'));
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('ingestion_inbox_visible_columns_v4') || 'null'); } catch (error) { saved = null; }
    const defaultVisible = headers.map((header, index) => Number(header.dataset.platformColumnIndex ?? index)).filter(index => index !== 4);
    const visible = new Set(Array.isArray(saved) ? saved.map(Number) : defaultVisible);
    panel.innerHTML = headers.map((header, index) => {
      const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
      const label = header.textContent.trim();
      const required = stableIndex === 0 || label === '文件名称' || label === '操作';
      return `<label class="${required ? 'hidden ' : ''}flex cursor-pointer items-center gap-2 rounded-lg px-1 py-2 hover:bg-gray-50"><input type="checkbox" class="inbox-column-option rounded border-gray-300 text-brand" value="${stableIndex}" ${visible.has(stableIndex) ? 'checked' : ''}><span class="text-sm text-[#4e5969]">${this.escapeHtml(label)}</span></label>`;
    }).join('');
    panel.querySelectorAll('.inbox-column-option').forEach(option => option.addEventListener('change', () => {
      const selected = Array.from(panel.querySelectorAll('.inbox-column-option:checked')).map(item => Number(item.value));
      headers.forEach((header, index) => { if (header.textContent.trim() === '文件名称' || header.textContent.trim() === '操作') selected.push(Number(header.dataset.platformColumnIndex ?? index)); });
      localStorage.setItem('ingestion_inbox_visible_columns_v4', JSON.stringify([...new Set(selected)]));
      this.applyInboxColumnVisibility();
    }));
  },

  renderInboxFileRow(row) {
    const { inboxItem, attachment, attachmentIndex, statusText, isZip, isFailedZip, isExtractedZipChild, childFile, zipIndex } = row;
    const displayName = row.displayName || attachment.name;
    const canResolve = statusText === '待处理' && (isExtractedZipChild || this.isPendingDuplicateAttachment(attachment));
    const isVoided = statusText === '作废';
    const showDisabledResolve = isVoided
      && attachment.previousStatus === '待处理'
      && this.isPendingDuplicateAttachment(attachment);
    const aiDescription = this.getInboxAiDescription(inboxItem, attachment, childFile || null);
    const zipDataAttr = isExtractedZipChild ? ` data-zip-index="${zipIndex}"` : '';
    const canShowDocumentDetail = isVoided || !isZip || isExtractedZipChild;
    const isAllStatusView = this.activeStatusTab.original === 'all';
    const isCheckingStatusView = this.activeStatusTab.original === 'checking';
    const rowId = `${inboxItem.id}-${attachmentIndex}`;
    return `
      <tr class="inbox-file-row group hover:bg-slate-50 transition-colors"
        data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}">
        <td class="px-4 py-3 align-middle">
          <div class="flex min-w-0 items-center gap-2">
            <span class="inline-block h-7 w-7 shrink-0"></span>
            <i class="fa-solid ${isZip ? 'fa-file-zipper text-amber-500' : 'fa-file-excel text-green-600'} shrink-0"></i>
            <button type="button" class="inbox-file-content-preview-btn min-w-0 truncate text-left font-medium text-brand hover:underline"
              data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}"${zipDataAttr} title="${this.escapeHtml(displayName)}">
              ${this.escapeHtml(displayName)}
            </button>
            ${isExtractedZipChild ? `<span class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-50 text-[10px] text-amber-600"
              title="由“${this.escapeHtml(attachment.name)}”解压生成" aria-label="ZIP 解压文件"><i class="fa-solid fa-file-zipper"></i></span>` : ''}
          </div>
        </td>
        <td class="px-4 py-3 align-middle">${this.escapeHtml(inboxItem.month || '-')}</td>
        <td class="w-32 min-w-32 px-4 py-3 text-center align-middle">
          <span class="inline-flex h-6 min-w-[68px] items-center justify-center rounded-full border px-2 text-xs font-semibold ${this.getInboxStatusStyle(statusText)}">${this.escapeHtml(statusText)}</span>
        </td>
        <td class="max-w-[320px] px-4 py-3 align-middle ${this.getInboxAiDescriptionClass(aiDescription)}">
          <div class="truncate" title="${this.escapeHtml(aiDescription)}">${this.escapeHtml(aiDescription)}</div>
        </td>
        <td class="px-4 py-3 font-mono align-middle">${this.escapeHtml(this.getInboxBatchNumber(inboxItem))}</td>
        <td class="px-4 py-3 align-middle">${this.escapeHtml(inboxItem.provider || '-')}</td>
        <td class="px-4 py-3 align-middle">${this.escapeHtml(inboxItem.provideTime || '-')}</td>
        <td class="px-4 py-3 text-center align-middle">
          <div class="relative inline-flex">
            <button type="button" class="inbox-row-actions-btn flex h-8 w-8 items-center justify-center rounded-md text-[#4e5969] hover:bg-blue-50 hover:text-brand" aria-label="打开操作菜单" aria-expanded="false">
              <i class="fa-solid fa-ellipsis"></i>
            </button>
            <div class="inbox-row-actions-menu fixed z-[200] hidden w-32 rounded-lg border border-gray-200 bg-white p-1.5 text-left shadow-xl">
              ${canShowDocumentDetail && this.hasIngestionPermission('文件箱', '单据详情') ? `<button type="button" class="inbox-file-preview-btn flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-brand hover:bg-blue-50"
                data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}"${zipDataAttr}><i class="fa-solid fa-list-check w-4"></i>单据详情</button>` : ''}
              ${!isAllStatusView && !isCheckingStatusView && !isVoided && this.hasIngestionPermission('文件箱', '作废') ? `<button type="button" class="${isExtractedZipChild ? 'inbox-zip-void-btn' : 'inbox-file-void-btn'} flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-red-500 hover:bg-red-50"
                data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}"${zipDataAttr}><i class="fa-regular fa-circle-xmark w-4"></i>作废</button>` : ''}
              ${!isAllStatusView && canResolve && !isVoided && this.hasIngestionPermission('文件箱', '重复处理（覆盖、追加、忽略）') ? `
                <button type="button" class="inbox-file-resolve-btn flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-brand hover:bg-blue-50"
                  data-action="cover" data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}"${zipDataAttr}><i class="fa-solid fa-layer-group w-4"></i>覆盖</button>
                <button type="button" class="inbox-file-resolve-btn flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-[#4e5969] hover:bg-slate-50"
                  data-action="ignore" data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}"${zipDataAttr}><i class="fa-solid fa-ban w-4"></i>忽略</button>
              ` : ''}
            </div>
          </div>
        </td>
      </tr>
    `;
  },

  renderInboxZipDetailRow(row, rowId) {
    const { inboxItem, attachment, attachmentIndex } = row;
    const files = this.getZipAttachmentFiles(inboxItem, attachment);
    return `
      <tr class="inbox-zip-detail-row hidden" data-row-id="${rowId}">
        <td colspan="8" class="bg-[#f7faff] px-12 py-3">
          <table class="w-full table-fixed overflow-hidden rounded-lg border border-blue-100 bg-white text-xs">
            <thead class="bg-[#eef3fb] text-[#4e5969]">
              <tr>
                <th class="h-10 w-[38%] px-4 text-left align-middle">解压文件名称</th>
                <th class="h-10 w-28 px-4 text-center align-middle">状态</th>
                <th class="h-10 px-4 text-left align-middle">异常说明</th>
                <th class="h-10 w-56 px-4 text-left align-middle">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              ${files.map((file, zipIndex) => {
                const childPending = file.status === '待处理' || file.status === '重复';
                const childVoided = file.status === '作废' || file.isVoided;
                const childAiDescription = this.getInboxAiDescription(inboxItem, attachment, file);
                return `
                  <tr>
                    <td class="px-4 py-2.5 align-middle">
                      <button type="button" class="inbox-zip-preview-btn truncate text-brand hover:underline"
                        data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}" data-zip-index="${zipIndex}">${this.escapeHtml(file.name)}</button>
                    </td>
                    <td class="px-4 py-2.5 text-center align-middle">
                      <span class="inline-flex rounded-full border px-2 py-0.5 font-semibold ${this.getInboxStatusStyle(childPending ? '待处理' : file.status)}">${this.escapeHtml(childPending ? '待处理' : file.status)}</span>
                    </td>
                    <td class="truncate px-4 py-2.5 align-middle ${this.getInboxAiDescriptionClass(childAiDescription)}" title="${this.escapeHtml(childAiDescription)}">${this.escapeHtml(childAiDescription)}</td>
                    <td class="px-4 py-2.5 align-middle">
                      <div class="flex items-center justify-start gap-1 whitespace-nowrap">
                        <button type="button" class="inbox-zip-preview-btn rounded px-2 py-1 text-brand hover:bg-blue-50"
                          data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}" data-zip-index="${zipIndex}">单据预览</button>
                        ${childVoided || attachment.isVoided || !this.hasIngestionPermission('文件箱', '作废')
                          ? ''
                          : `<button type="button" class="inbox-zip-void-btn rounded px-2 py-1 text-red-500 hover:bg-red-50"
                              data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}" data-zip-index="${zipIndex}">作废</button>`}
                        ${childPending && this.hasIngestionPermission('文件箱', '重复处理（覆盖、追加、忽略）') ? (attachment.isVoided ? `
                          <button type="button" disabled class="cursor-not-allowed rounded bg-slate-50 px-2 py-1 text-slate-400">覆盖</button>
                          <button type="button" disabled class="cursor-not-allowed rounded bg-slate-50 px-2 py-1 text-slate-400">忽略</button>
                        ` : `
                          <button type="button" class="inbox-file-resolve-btn rounded px-2 py-1 text-brand hover:bg-blue-50"
                            data-action="cover" data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}" data-zip-index="${zipIndex}">覆盖</button>
                          <button type="button" class="inbox-file-resolve-btn rounded px-2 py-1 text-[#4e5969] hover:bg-slate-50"
                            data-action="ignore" data-email-id="${inboxItem.id}" data-att-idx="${attachmentIndex}" data-zip-index="${zipIndex}">忽略</button>
                        `) : ''}
                      </div>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </td>
      </tr>`;
  },

  renderUploadCheckStatus() {
    const statusEl = document.getElementById('upload-checking-hint');
    const countEl = document.getElementById('upload-checking-count');
    if (!statusEl || !countEl) return;

    const isActive = Boolean(this.uploadCheckState.active);
    statusEl.classList.toggle('hidden', !isActive || this.activeDataMode !== 'files');
    countEl.textContent = this.uploadCheckState.count || 0;
  },

  getInboxParentStatus(item = {}) {
    const attachments = (item.attachments || []).filter(attachment => !attachment.isHistorical);
    if (attachments.some(attachment => attachment.status === '校验中' || attachment.status === '检验中')) {
      return {
        text: '校验中',
        className: 'bg-blue-50 text-brand border-blue-100'
      };
    }
    if (attachments.some(attachment => attachment.status === '驳回')) {
      return {
        text: '驳回',
        className: 'bg-red-50 text-red-600 border-red-100'
      };
    }
    if (attachments.some(attachment => attachment.status === '待处理')) {
      return {
        text: '待处理',
        className: 'bg-amber-50 text-amber-700 border-amber-100'
      };
    }
    if (attachments.length > 0 && attachments.every(attachment => attachment.status === '正常')) {
      return {
        text: '正常',
        className: 'bg-green-50 text-green-700 border-green-100'
      };
    }
    return {
      text: item.statusText || '-',
      className: this.getInboxStatusStyle(item.statusText)
    };
  },
  
  renderInboxRow(item) {
    const hasRetryableAttachments = (item.attachments || []).some(att => att.status === '驳回' && !att.isHistorical);
    const parentStatus = this.getInboxParentStatus(item);
    return `
      <tr class="inbox-master-row hover:bg-slate-50 transition-colors cursor-pointer" data-id="${item.id}">
        <td class="px-3 py-3 text-center">
          <button type="button" class="inbox-expand-btn w-6 h-6 rounded flex items-center justify-center text-[#86909c] hover:text-brand hover:bg-blue-50 transition-all" data-id="${item.id}">
            <i class="fa-solid fa-chevron-right text-xs transition-transform duration-200"></i>
          </button>
        </td>
        <td class="px-3 py-3 font-medium text-[#1d2129]">${item.index}</td>
        <td class="px-4 py-3">
          <div class="max-w-[360px] truncate font-medium text-[#1d2129]" title="${this.escapeHtml(item.emailSubject)}">${this.escapeHtml(item.emailSubject)}</div>
        </td>
        <td class="px-4 py-3">
          <div class="hover-tip max-w-[280px] truncate text-[#4e5969]" data-tip="${this.escapeHtml(item.emailBody)}">${this.escapeHtml(item.emailBody)}</div>
        </td>
        <td class="px-4 py-3 text-center">
          <span class="inline-flex h-6 min-w-[56px] items-center justify-center whitespace-nowrap rounded-full border px-2 text-xs font-semibold leading-none ${parentStatus.className}">
            ${this.escapeHtml(parentStatus.text)}
          </span>
        </td>
        <td class="px-4 py-3 text-center">
          <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-[#4e5969]">${item.attachmentCount}</span>
        </td>
        <td class="px-4 py-3">
          <span class="block max-w-[168px] truncate text-sm text-[#1d2129]" title="${this.escapeHtml(item.provider)}">${this.escapeHtml(item.provider)}</span>
        </td>
        <td class="px-4 py-3">
          <span class="text-sm text-[#4e5969]">${item.provideTime}</span>
        </td>
        <td class="px-3 py-3 text-center">
          <div class="flex w-full items-center justify-center gap-1 whitespace-nowrap">
            ${hasRetryableAttachments ? `
              <button type="button" class="inbox-parent-retry-btn hidden h-8 w-8 items-center justify-center rounded-lg text-brand hover:bg-blue-50 transition-colors" data-email-id="${item.id}" title="${this.getCurrentLang() === 'cn' ? '批量重传驳回文件' : '반려 파일 일괄 재업로드'}" aria-label="${this.getCurrentLang() === 'cn' ? '批量重传驳回文件' : '반려 파일 일괄 재업로드'}">
                <i class="fa-solid fa-file-arrow-up"></i>
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  },
  
  renderInboxDetailRow(item) {
    const cn = this.getCurrentLang() === 'cn';
    const orderedAttachments = [...(item.attachments || [])].sort((a, b) => Number(Boolean(a.isHistorical)) - Number(Boolean(b.isHistorical)));
    return `
      <tr class="inbox-detail-row hidden" data-parent-id="${item.id}">
        <td colspan="9" class="p-0 bg-[#f7faff]">
          <div class="px-0 py-4 border-t border-blue-100">
            <table class="w-full table-fixed text-left text-xs text-[#4e5969] border border-gray-100 rounded-lg overflow-hidden">
              <thead class="bg-[#eef2fb] text-[#1d2129] font-semibold">
                <tr>
                  <th class="px-4 py-2.5 w-[34%]">${cn ? '文件名称' : '파일명'}</th>
                  <th class="px-4 py-2.5 w-[120px] text-center">${cn ? '文件状态' : '파일 상태'}</th>
                  <th class="px-4 py-2.5 w-[28%]">${cn ? '异常说明' : '이상 설명'}</th>
                  <th class="px-4 py-2.5 w-[220px] text-left">${cn ? '操作' : '조작'}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100 bg-white">
                ${orderedAttachments.map(att => this.renderAttachmentRow(item.id, att, item.attachments.indexOf(att))).join('')}
              </tbody>
            </table>
          </div>
        </td>
      </tr>
    `;
  },
  
  renderAttachmentRow(emailId, att, index) {
    const isHistorical = Boolean(att.isHistorical);
    const isRejected = att.status === '驳回' && !isHistorical;
    const isArchived = att.status === '已归档';
    const isPending = att.status === '待处理';
    const isCovered = att.status === '覆盖';
    const isStashed = att.status === '暂存';
    const canResolveDuplicate = this.isPendingDuplicateAttachment(att);
    const canShowDocumentDetail = !/\.zip$/i.test(att.name || '');
    const statusDescription = isHistorical ? (att.historicalReason || att.rejectReason) : att.rejectReason;
    const versionLabel = att.version ? ` V${att.version}` : '';
    return `
      <tr class="hover:bg-slate-50 transition-colors" data-email-id="${emailId}" data-att-idx="${index}">
        <td class="px-4 py-2.5 w-[34%] max-w-0">
          <span class="inbox-att-name-text cursor-pointer text-brand hover:text-blue-700 hover:underline transition-colors truncate block" data-email-id="${emailId}" data-att-idx="${index}" title="${this.getCurrentLang() === 'cn' ? '点击预览' : '클릭하여 미리보기'}">${this.escapeHtml(this.getAttachmentDisplayName(att))}<span class="ml-1 text-[11px] font-semibold ${isHistorical ? 'text-slate-400' : 'text-brand'}">${versionLabel}</span></span>
        </td>
        <td class="px-4 py-2.5 w-[120px] text-center">
          <span class="px-2 py-0.5 rounded-full text-xs font-semibold border ${isHistorical ? 'bg-slate-50 text-slate-500 border-slate-200' : isRejected ? 'bg-red-50 text-red-600 border-red-100' : isPending ? 'bg-amber-50 text-amber-700 border-amber-100' : isCovered ? 'bg-blue-50 text-brand border-blue-100' : isArchived ? 'bg-slate-50 text-slate-500 border-slate-100' : isStashed ? 'bg-blue-50 text-brand border-blue-100' : 'bg-green-50 text-green-700 border-green-100'}">
            ${isHistorical ? (this.getCurrentLang() === 'cn' ? '历史版本' : '이전 버전') : att.status}
          </span>
        </td>
        <td class="px-4 py-2.5 w-[28%] max-w-0 ${isRejected ? 'text-red-600' : isPending ? 'text-amber-700' : 'text-[#86909c]'}">
          <div class="truncate" title="${this.escapeHtml(statusDescription)}">${this.escapeHtml(statusDescription)}</div>
        </td>
        <td class="px-4 py-2.5 w-[220px]">
          <div class="flex items-center justify-start gap-1.5 whitespace-nowrap">
            ${canShowDocumentDetail && this.hasIngestionPermission('文件箱', '单据详情') ? `<button type="button" class="inbox-att-detail-btn px-2 py-1 text-xs rounded text-brand hover:bg-blue-50 transition-all" data-email-id="${emailId}" data-att-idx="${index}" title="${this.getCurrentLang() === 'cn' ? '单据详情' : '문서 상세'}">
              <i class="fa-solid fa-list-check"></i>
            </button>` : ''}
            ${isRejected ? `
              <button type="button" class="inbox-att-retry-btn hidden h-7 w-7 items-center justify-center rounded text-brand hover:bg-blue-50 transition-colors" data-email-id="${emailId}" data-att-idx="${index}" title="${this.getCurrentLang() === 'cn' ? '批量重传驳回文件' : '반려 파일 일괄 재업로드'}" aria-label="${this.getCurrentLang() === 'cn' ? '批量重传驳回文件' : '반려 파일 일괄 재업로드'}">
                <i class="fa-solid fa-file-arrow-up"></i>
              </button>
            ` : ''}
            ${canResolveDuplicate && this.hasIngestionPermission('文件箱', '重复处理（覆盖、追加、忽略）') ? `
              <button type="button" class="inbox-att-resolve-btn rounded-md border border-blue-100 bg-blue-50 px-2 py-1 text-xs font-medium text-brand hover:bg-blue-100 transition-colors" data-action="cover" data-email-id="${emailId}" data-att-idx="${index}">覆盖</button>
              <button type="button" class="inbox-att-resolve-btn rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-[#4e5969] hover:bg-slate-50 transition-colors" data-action="ignore" data-email-id="${emailId}" data-att-idx="${index}">忽略</button>
            ` : ''}
          </div>
        </td>
      </tr>
    `;
  },

  getDuplicateResolutionImpact(inboxItem, attachment, zipIndex = null) {
    const stores = Array.isArray(attachment?.splitStores) ? attachment.splitStores : [];
    const targetStores = (zipIndex === null ? stores : [stores[Number(zipIndex)]])
      .filter(store => store && (store.status === '重复' || store.status === '待处理'));
    if (!targetStores.length) {
      return [{
        tradeName: attachment?.orionTradeName || attachment?.matchedStoreName || '待识别交易处',
        businessNode: this.getVoidBusinessNode({ ...attachment, businessNode: attachment?.currentBusinessNode || inboxItem?.currentBusinessNode }),
        month: attachment?.month || inboxItem?.month || '-',
        rowCount: Number(attachment?.duplicateRowCount || attachment?.pendingDuplicateCount || attachment?.rowCount || 1)
      }];
    }
    return targetStores.map(store => ({
      tradeName: store.orionTradeName || store.matchedStoreName || store.tradeName || store.storeName || '待识别交易处',
      businessNode: this.getVoidBusinessNode({ ...attachment, ...store, businessNode: store.businessNode || store.currentBusinessNode || attachment?.currentBusinessNode || inboxItem?.currentBusinessNode }),
      month: store.month || store.period || store.belongMonth || attachment?.month || inboxItem?.month || '-',
      rowCount: Number(store.duplicateRowCount || store.duplicateCount || store.rowCount || store.dataCount || store.rows?.length || 1)
    }));
  },

  confirmDuplicateResolution(emailId, attachmentIndex, action, zipIndex = null) {
    const inboxItem = this.getInboxData().find(item => String(item.id) === String(emailId));
    const attachment = inboxItem?.attachments?.[attachmentIndex];
    if (!inboxItem || !attachment || !['cover', 'ignore'].includes(action)) return;
    const impacts = this.getDuplicateResolutionImpact(inboxItem, attachment, zipIndex);
    const isCover = action === 'cover';
    const coverContent = `
      <div class="border-l-2 border-red-500 pl-4 text-sm leading-6 text-[#4e5969]">
        <p>本次覆盖将采用新上传的门店数据，替换当前生效门店同一所属时间范围内的全部数据；原有数据会被清除，该操作不可撤销。</p>
        <p class="mt-2 font-semibold text-[#1d2129]">门店范围如下</p>
      </div>
      <div class="max-h-56 overflow-y-auto rounded-lg border border-gray-200">
        <table class="w-full text-sm">
          <thead class="sticky top-0 z-10 border-b border-gray-200 bg-[#f7f8fa] text-[#4e5969]"><tr><th class="px-4 py-3 text-left font-semibold">交易处名称</th><th class="px-4 py-3 text-left font-semibold">业务节点</th><th class="w-36 px-4 py-3 text-left font-semibold">所属月度</th></tr></thead>
          <tbody class="divide-y divide-gray-100">${impacts.map(item => `<tr><td class="px-4 py-3 text-[#1d2129]">${this.escapeHtml(item.tradeName)}</td><td class="px-4 py-3 text-[#4e5969]">${this.escapeHtml(item.businessNode)}</td><td class="px-4 py-3 text-[#4e5969] whitespace-nowrap">${this.escapeHtml(item.month)}</td></tr>`).join('')}</tbody>
        </table>
      </div>
      <label class="flex cursor-pointer items-start gap-2 text-sm leading-6 text-[#4e5969]"><input type="checkbox" class="duplicate-cover-ack mt-1 h-4 w-4 shrink-0 rounded border-gray-300 text-red-500 focus-visible:ring-2 focus-visible:ring-red-200"><span>我已确认以上交易处的历史数据将被删除并由当前数据替换</span></label>`;
    const ignoreContent = `
      <div class="border-l-2 border-amber-500 pl-4 text-sm leading-6 text-[#4e5969]"><strong class="text-[#1d2129]">仅忽略当前门店数据。</strong>当前数据不会进入后续处理，历史门店数据不会被删除或修改。</div>`;
    document.querySelectorAll('.inbox-row-actions-menu').forEach(menu => menu.classList.add('hidden'));
    document.getElementById('duplicate-resolution-confirm')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'duplicate-resolution-confirm';
    overlay.className = 'fixed inset-0 z-[10020] flex items-center justify-center bg-slate-900/45 px-6 backdrop-blur-sm';
    overlay.innerHTML = `
      <div class="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="duplicate-resolution-title">
        <header class="flex items-start justify-between border-b border-gray-100 px-6 py-5">
          <div class="flex items-start gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${isCover ? 'bg-red-50 text-red-500' : 'bg-amber-50 text-amber-600'}"><i class="fa-solid ${isCover ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i></span>
            <div><h3 id="duplicate-resolution-title" class="text-base font-bold text-[#1d2129]">${isCover ? '确认覆盖当前门店数据？' : '确认忽略当前门店数据？'}</h3><p class="mt-1 text-xs text-[#86909c]">${isCover ? '此操作将替换当前已生效的数据' : '请确认本次操作影响范围'}</p></div>
          </div>
          <button type="button" class="duplicate-confirm-close flex h-8 w-8 items-center justify-center rounded-md text-[#86909c] hover:bg-gray-100" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="space-y-4 px-6 py-5">${isCover ? coverContent : ignoreContent}</div>
        <footer class="flex justify-end gap-3 border-t border-gray-100 bg-[#f7f8fa] px-6 py-4">
          <button type="button" class="duplicate-confirm-cancel rounded-md px-4 py-2 text-sm font-medium text-[#4e5969] hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300">取消</button>
          <button type="button" class="duplicate-confirm-submit rounded-md px-4 py-2 text-sm font-medium text-white ${isCover ? 'bg-red-600 hover:bg-red-700 disabled:bg-red-200' : 'bg-brand hover:bg-blue-700'} focus-visible:outline-none focus-visible:ring-2 ${isCover ? 'focus-visible:ring-red-300' : 'focus-visible:ring-blue-300'} disabled:cursor-not-allowed" ${isCover ? 'disabled' : ''}>${isCover ? '确认覆盖' : '确认忽略'}</button>
        </footer>
      </div>`;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    overlay.querySelectorAll('.duplicate-confirm-close,.duplicate-confirm-cancel').forEach(button => button.addEventListener('click', close));
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    const submit = overlay.querySelector('.duplicate-confirm-submit');
    overlay.querySelector('.duplicate-cover-ack')?.addEventListener('change', event => { submit.disabled = !event.target.checked; });
    submit?.addEventListener('click', () => {
      if (submit.disabled) return;
      submit.disabled = true;
      close();
      this.resolveDuplicateAttachment(emailId, attachmentIndex, action, zipIndex);
    });
  },

  resolveDuplicateAttachment(emailId, attachmentIndex, action, zipIndex = null) {
    if (!this.hasIngestionPermission('文件箱', '重复处理（覆盖、追加、忽略）')) {
      Dialog.toast('当前账号无重复处理权限', 'warning');
      return;
    }
    const inboxItem = this.getInboxData().find(item => String(item.id) === String(emailId));
    const attachment = inboxItem?.attachments?.[attachmentIndex];
    if (!inboxItem || !attachment || !this.isPendingDuplicateAttachment(attachment)) return;

    const cn = this.getCurrentLang() === 'cn';
    const actionConfig = {
      cover: {
        status: '已覆盖',
        text: cn ? '已覆盖重复门店数据' : '중복 매장 데이터를 덮어썼습니다',
        log: '重复 → 覆盖'
      },
      increment: {
        status: '已追加',
        text: cn ? '已追加导入重复门店数据' : '중복 매장 데이터를 추가 반영했습니다',
        log: '重复 → 追加'
      },
      ignore: {
        status: '已忽略',
        text: cn ? '已忽略重复门店数据' : '중복 매장 데이터를 무시했습니다',
        log: '重复 → 忽略'
      }
    };
    const config = actionConfig[action] || actionConfig.ignore;
    const now = this.formatNowDateTime(new Date());
    const operator = Store?.getState?.()?.userName || '当前用户';
    const targetIndexes = zipIndex === null
      ? attachment.splitStores?.map((_, index) => index) || []
      : [Number(zipIndex)];

    attachment.splitStores = (attachment.splitStores || []).map((store, index) => {
      if (!targetIndexes.includes(index) || (store.status !== '重复' && store.status !== '待处理')) return store;
      return {
        ...store,
        status: config.status,
        reason: config.text,
        resolvedAt: now,
        resolvedBy: operator
      };
    });

    const resolutionState = this.getInboxResolutionState();
    targetIndexes.forEach((index) => {
      const store = attachment.splitStores?.[index];
      if (!store || store.status !== config.status) return;
      const fileName = store.sourceFileName || store.fileName || `${store.storeName || `解压文件${index + 1}`}-销售明细.xlsx`;
      resolutionState[this.getInboxZipFileKey(inboxItem.id, attachment, fileName)] = {
        status: config.status,
        reason: config.text,
        resolvedAt: now,
        resolvedBy: operator
      };
    });
    if (!attachment.splitStores?.length) {
      resolutionState[this.getInboxFileKey(inboxItem.id, attachment)] = {
        status: '正常',
        action,
        reason: config.text,
        resolvedAt: now,
        resolvedBy: operator
      };
    }
    this.saveInboxResolutionState(resolutionState);

    const stillPending = attachment.splitStores?.some(store => store.status === '重复' || store.status === '待处理');
    attachment.status = stillPending ? '待处理' : '正常';
    attachment.duplicateResolution = stillPending ? null : action;
    attachment.resolvedAt = now;
    attachment.rejectReason = stillPending ? '当前版本存在重复门店，等待覆盖、追加或忽略' : config.text;
    this.recalcInboxItemStatus(inboxItem);

    if (typeof SettingsView !== 'undefined' && Array.isArray(SettingsView.logs)) {
      SettingsView.logs.unshift({
        id: `log-ingestion-resolve-${Date.now()}`,
        time: now,
        user: operator,
        account: Store?.getState?.()?.userAccount || '-',
        module: '文件收取',
        action: action === 'increment' ? '追加' : action === 'cover' ? '覆盖' : '忽略',
        target: attachment.name,
        detail: `${attachment.name}：${config.log}${zipIndex === null ? '' : `（解压文件 ${Number(zipIndex) + 1}）`}`,
        before: '待处理',
        after: config.status,
        ip: '127.0.0.1',
        device: 'Mac / Chrome',
        result: '成功'
      });
    }

    this.renderInbox();
    Dialog.toast(config.text, 'success');
  },

  confirmIncrementAttachment(emailId, attachmentIndex, zipIndex = null) {
    const inboxItem = this.getInboxData().find(item => String(item.id) === String(emailId));
    const attachment = inboxItem?.attachments?.[attachmentIndex];
    if (!inboxItem || !attachment) return;
    const file = zipIndex === null ? null : this.getZipAttachmentFiles(inboxItem, attachment)[zipIndex];
    const targetName = file?.name || attachment.name;
    const targetStore = zipIndex === null ? null : attachment.splitStores?.[zipIndex];
    const duplicateStores = (attachment.splitStores || []).filter(store => store.status === '重复' || store.status === '待处理');
    const duplicateCount = Number(
      targetStore?.duplicateRowCount
      || targetStore?.duplicateCount
      || attachment.duplicateRowCount
      || attachment.pendingDuplicateCount
      || (zipIndex === null ? duplicateStores.length : 1)
      || 1
    );
    const previousAttachmentIndex = (inboxItem.attachments || []).findIndex((candidate, index) => (
      index !== attachmentIndex
      && candidate
      && !candidate.isVoided
      && candidate.status !== '作废'
      && (/\.xlsx?$/i.test(candidate.name || '') || /\.zip$/i.test(candidate.name || ''))
    ));
    const previousAttachment = previousAttachmentIndex >= 0 ? inboxItem.attachments[previousAttachmentIndex] : attachment;
    const previousFileName = targetStore?.duplicateSourceFileName
      || targetStore?.previousFileName
      || attachment.duplicateSourceFileName
      || previousAttachment?.name
      || this.getSingleStoreExcelName(targetStore?.storeName || targetName);
    Dialog.show({
      title: '追加处理',
      content: `
        <p class="leading-7 text-[#4e5969]">
          相对之前上传的门店数据
          <button type="button" class="increment-history-preview font-semibold text-brand hover:underline" title="预览 ${this.escapeHtml(previousFileName)}">“${this.escapeHtml(previousFileName)}”</button>
          有 <strong class="text-[#1d2129]">${duplicateCount}</strong> 条重复数据，确定追加吗？
        </p>`,
      confirmText: '确认追加',
      onConfirm: () => this.resolveDuplicateAttachment(emailId, attachmentIndex, 'increment', zipIndex)
    });
    document.getElementById('overlay-container')?.querySelector('.increment-history-preview')?.addEventListener('click', event => {
      event.stopPropagation();
      this.showInboxAttachmentPreview(inboxItem, previousAttachment, previousAttachment === attachment && zipIndex !== null ? zipIndex : 0);
    });
  },

  getVoidBusinessNode(row = {}) {
    const explicitNode = row.businessNode || row.currentNode || row.workflowNode;
    const status = String(row.workflowStatus || row.status || '');
    const nodeText = String(explicitNode || '');
    if (nodeText === '质量检查') {
      return /异常/.test(String(row.qualityRoute || row.route || '')) ? '异常数据—待处理' : '标准POS表—待通过';
    }
    if (nodeText === '文件收取') return '文件箱—待办';
    if (/营业担当/.test(status)) return '单门店未匹配—驳回待处理';
    if (/POS担当|待复核/.test(status)) return '单门店未匹配—待复核';
    if (/已同步/.test(status)) return '标准POS明细—已同步';
    if (/驳回|失败|异常|未匹配/.test(status)) return '异常数据—待处理';
    if (/待处理|重复/.test(status) || /文件收取.*待处理/.test(nodeText)) return '文件箱—待办';
    if (/质检中/.test(status)) return '单门店已匹配—质检中';
    if (/待质检/.test(status)) return '单门店已匹配—待质检';
    if (/已质检/.test(status)) return '单门店已匹配—已质检';
    if (/已通过/.test(status)) return '标准POS表—已通过';
    if (/待通过/.test(status)) return '标准POS表—待通过';
    if (/[—－-]/.test(nodeText) && !/^(文件收取|质量检查)$/.test(nodeText)) {
      const [directory, ...stateParts] = nodeText.split(/\s*[—－-]\s*/);
      return this.formatBusinessNode(directory, stateParts.join('—'));
    }
    const route = String(row.qualityRoute || row.route || '');
    if (/异常/.test(route)) return '异常数据—待处理';
    return '标准POS表—待通过';
  },

  formatBusinessNode(directory, status) {
    const directoryAliases = {
      单门店已匹配数据: '单门店已匹配',
      单门店未匹配数据: '单门店未匹配',
      质量检查: '标准POS表',
      文件收取: '文件箱'
    };
    const statusAliases = {
      POS担当待处理: '待复核',
      营业担当处理中: '驳回待处理',
      待POS担当处理: '待处理',
      待POS担当复核: '待复核'
    };
    const normalizedDirectory = directoryAliases[String(directory || '').trim()] || String(directory || '').trim();
    const normalizedStatus = statusAliases[String(status || '').trim()] || String(status || '').trim();
    if (!normalizedDirectory) return '—';
    return normalizedStatus ? `${normalizedDirectory}—${normalizedStatus}` : normalizedDirectory;
  },

  getVoidStoreRows(inboxItem, attachment, zipIndex = null) {
    const attachmentIndex = Math.max(0, (inboxItem?.attachments || []).indexOf(attachment));
    const rows = this.buildAttachmentStoreSplitRows({ inboxItem, attachment, attachmentIndex });
    const selectedRows = zipIndex === null ? rows : rows.filter(row => Number(row.zipIndex) === Number(zipIndex));
    const normalizedRows = (selectedRows.length ? selectedRows : rows.slice(0, 1)).map(row => ({
      ...row,
      storeName: row.storeName && row.storeName !== '—' ? row.storeName : '待识别门店',
      businessNode: this.getVoidBusinessNode(row)
    }));
    if (/邯郸格耀/.test(String(attachment?.name || ''))) {
      const demoStores = [
        '邯郸格耀人民路', '邯郸格耀滏东店', '邯郸格耀中华店', '邯郸格耀万达店', '邯郸格耀新世纪店',
        '邯郸格耀丛台店', '邯郸格耀和平路店', '邯郸格耀联纺路店', '邯郸格耀复兴店', '邯郸格耀开发区店'
      ];
      return demoStores.map((storeName, index) => ({
        ...(normalizedRows[0] || {}),
        storeName,
        zipIndex: index,
        businessNode: index < 4 ? '文件箱—待办' : index < 7 ? '单门店未匹配—待复核' : '标准POS表—待通过'
      }));
    }
    return normalizedRows;
  },

  renderVoidImpactContent(inboxItem, attachment, zipIndex = null) {
    const rows = this.getVoidStoreRows(inboxItem, attachment, zipIndex);
    const file = zipIndex === null ? null : this.getZipAttachmentFiles(inboxItem, attachment)[zipIndex];
    const fileName = file?.name || attachment.name;
    return `
      <div class="space-y-4">
        <div class="flex min-w-0 items-center text-sm text-[#4e5969]"><span class="shrink-0 text-[#86909c]">文件：</span><span class="truncate" title="${this.escapeHtml(fileName)}">${this.escapeHtml(fileName)}</span></div>
        <div class="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div class="grid grid-cols-[minmax(0,3fr)_minmax(140px,2fr)] border-b border-gray-200 bg-gray-50 text-xs font-semibold text-[#4e5969]">
            <div class="px-4 py-2.5">门店名称</div>
            <div class="px-4 py-2.5">业务节点</div>
          </div>
          <div class="max-h-[176px] overflow-y-auto">
            ${rows.map((row) => `
              <div class="grid min-h-11 grid-cols-[minmax(0,3fr)_minmax(140px,2fr)] items-center border-b border-gray-100 text-sm last:border-b-0">
                <div class="truncate px-4 py-3 font-medium text-[#1d2129]" title="${this.escapeHtml(row.storeName)}">${this.escapeHtml(row.storeName)}</div>
                <div class="px-4 py-3"><span class="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-brand">${this.escapeHtml(row.businessNode)}</span></div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="-mt-2 text-right text-xs text-[#86909c]">共 ${rows.length} 个门店</div>
        <div class="rounded-lg border border-red-100 bg-red-50 p-3 text-sm leading-6 text-red-700">
          <div class="font-semibold">作废影响</div>
          <p class="mt-1">确认后，${rows.length > 1 ? `上述 ${rows.length} 家门店` : '该门店'}数据将在所有业务节点中统一作废，并立即停止后续处理。</p>
          <p class="mt-1">本次作废操作将记录在操作日志中。</p>
        </div>
      </div>`;
  },

  confirmVoidInboxFile(inboxItem, attachment) {
    if (!this.hasIngestionPermission('文件箱', '作废')) {
      Dialog.toast('当前账号无文件作废权限', 'warning');
      return;
    }
    if (!inboxItem || !attachment || attachment.isVoided || attachment.status === '作废') return;
    Dialog.show({
      title: '作废门店数据',
      content: this.renderVoidImpactContent(inboxItem, attachment),
      widthClass: 'max-w-2xl',
      confirmText: '确认作废',
      onConfirm: () => this.voidInboxFile(inboxItem, attachment)
    });
  },

  voidInboxFile(inboxItem, attachment) {
    if (!this.hasIngestionPermission('文件箱', '作废')) {
      Dialog.toast('当前账号无文件作废权限', 'warning');
      return;
    }
    const now = this.formatNowDateTime(new Date());
    const operator = Store?.getState?.()?.userName || '当前用户';
    const previousStatus = attachment.status || '正常';
    attachment.previousStatus = previousStatus;
    attachment.status = '作废';
    attachment.isVoided = true;
    attachment.voidedAt = now;
    attachment.voidedBy = operator;
    attachment.voidReason = '用户主动作废';
    attachment.rejectReason = attachment.voidReason;
    if (/\.zip$/i.test(attachment.name || '')) {
      (attachment.splitStores || []).forEach(store => {
        store.previousStatus = store.status || '正常';
        store.status = '作废';
        store.isVoided = true;
        store.voidedAt = now;
        store.voidedBy = operator;
        store.reason = attachment.voidReason;
      });
      (attachment.extractedFiles || []).forEach(file => {
        file.previousStatus = file.status || '正常';
        file.status = '作废';
        file.isVoided = true;
      });
    }

    const voidState = this.getInboxVoidState();
    voidState[this.getInboxFileKey(inboxItem.id, attachment)] = {
      previousStatus,
      voidedAt: now,
      voidedBy: operator,
      reason: attachment.voidReason
    };
    this.saveInboxVoidState(voidState);
    this.recalcInboxItemStatus(inboxItem);
    inboxItem.lastOperatorName = operator;
    inboxItem.lastAction = '作废';
    inboxItem.lastOperatedAt = now;

    if (typeof SettingsView !== 'undefined' && Array.isArray(SettingsView.logs)) {
      SettingsView.logs.unshift({
        id: `log-ingestion-void-${Date.now()}`,
        time: now,
        user: operator,
        account: Store?.getState?.()?.userAccount || '-',
        module: '文件收取',
        action: '作废',
        target: attachment.name,
        detail: `${attachment.name}：${previousStatus} → 作废；保留历史记录并停止后续处理`,
        before: previousStatus,
        after: '作废',
        ip: '127.0.0.1',
        device: 'Mac / Chrome',
        result: '成功'
      });
    }

    this.renderInbox();
    Dialog.toast('文件已作废，历史记录已保留', 'success');
  },

  confirmRestoreInboxFile(inboxItem, attachment, zipIndex = null) {
    if (!this.hasIngestionPermission('文件箱', '作废')) {
      Dialog.toast('当前账号无文件恢复权限', 'warning');
      return;
    }
    const file = zipIndex === null ? null : this.getZipAttachmentFiles(inboxItem, attachment)[zipIndex];
    const name = file?.name || attachment?.name;
    if (!inboxItem || !attachment || !name) return;
    Dialog.show({
      title: '恢复作废单据',
      content: `<div class="space-y-3"><p>确认恢复“${this.escapeHtml(name)}”吗？</p><div class="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm leading-6 text-emerald-700">恢复后，单据将回到作废前的状态，当前生效的门店数据会被自动作废。</div></div>`,
      confirmText: '确认恢复',
      onConfirm: () => this.restoreInboxFile(inboxItem, attachment, zipIndex)
    });
  },

  restoreInboxFile(inboxItem, attachment, zipIndex = null) {
    const now = this.formatNowDateTime(new Date());
    const operator = Store?.getState?.()?.userName || '当前用户';
    const voidState = this.getInboxVoidState();
    let targetName = attachment.name;
    let restoredStatus = '正常';
    if (zipIndex === null) {
      const record = voidState[this.getInboxFileKey(inboxItem.id, attachment)];
      restoredStatus = attachment.previousStatus || record?.previousStatus || '正常';
      delete voidState[this.getInboxFileKey(inboxItem.id, attachment)];
      attachment.status = restoredStatus;
      attachment.isVoided = false;
      delete attachment.voidedAt;
      delete attachment.voidedBy;
      delete attachment.voidReason;
      attachment.rejectReason = restoredStatus === '待处理' ? '当前版本存在重复门店，等待覆盖或忽略' : '-';
      (attachment.splitStores || []).forEach(store => {
        store.status = store.previousStatus || '正常';
        store.isVoided = false;
        delete store.voidedAt;
        delete store.voidedBy;
        store.reason = store.status === '重复' || store.status === '待处理' ? '与历史门店数据重复' : '-';
      });
      (attachment.extractedFiles || []).forEach(file => {
        file.status = file.previousStatus || '正常';
        file.isVoided = false;
      });
    } else {
      const file = this.getZipAttachmentFiles(inboxItem, attachment)[zipIndex];
      const store = attachment.splitStores?.[zipIndex];
      if (!file || !store) return;
      targetName = file.name;
      const key = this.getInboxZipFileKey(inboxItem.id, attachment, file.name);
      restoredStatus = store.previousStatus || voidState[key]?.previousStatus || '正常';
      delete voidState[key];
      store.status = restoredStatus;
      store.isVoided = false;
      delete store.voidedAt;
      delete store.voidedBy;
      store.reason = restoredStatus === '重复' || restoredStatus === '待处理' ? '与历史门店数据重复' : '-';
      const activeChildren = attachment.splitStores.filter(item => item.status !== '作废');
      attachment.status = activeChildren.some(item => item.status === '重复' || item.status === '待处理') ? '待处理' : '正常';
      attachment.isVoided = false;
      attachment.rejectReason = attachment.status === '待处理' ? '当前版本存在重复门店，等待覆盖或忽略' : '-';
    }
    this.saveInboxVoidState(voidState);
    this.recalcInboxItemStatus(inboxItem);
    inboxItem.lastOperatorName = operator;
    inboxItem.lastAction = '恢复';
    inboxItem.lastOperatedAt = now;
    if (typeof SettingsView !== 'undefined' && Array.isArray(SettingsView.logs)) {
      SettingsView.logs.unshift({ id: `log-ingestion-restore-${Date.now()}`, time: now, user: operator, account: Store?.getState?.()?.userAccount || '-', module: '文件收取', action: '恢复', target: targetName, detail: `${targetName}：作废 → ${restoredStatus}`, before: '作废', after: restoredStatus, ip: '127.0.0.1', device: 'Mac / Chrome', result: '成功' });
    }
    this.renderInbox();
    Dialog.toast(`单据已恢复为${restoredStatus}`, 'success');
  },

  confirmVoidInboxZipFile(inboxItem, attachment, zipIndex) {
    if (!this.hasIngestionPermission('文件箱', '作废')) {
      Dialog.toast('当前账号无文件作废权限', 'warning');
      return;
    }
    const file = this.getZipAttachmentFiles(inboxItem, attachment)[zipIndex];
    if (!file || file.status === '作废' || file.isVoided || attachment.isVoided) return;
    Dialog.show({
      title: '作废门店数据',
      content: this.renderVoidImpactContent(inboxItem, attachment, zipIndex),
      widthClass: 'max-w-2xl',
      confirmText: '确认作废',
      onConfirm: () => this.voidInboxZipFile(inboxItem, attachment, zipIndex)
    });
  },

  voidInboxZipFile(inboxItem, attachment, zipIndex) {
    const file = this.getZipAttachmentFiles(inboxItem, attachment)[zipIndex];
    const store = attachment?.splitStores?.[zipIndex];
    if (!file || !store || file.status === '作废' || attachment.isVoided) return;

    const now = this.formatNowDateTime(new Date());
    const operator = Store?.getState?.()?.userName || '当前用户';
    const previousStatus = store.status || file.status || '正常';
    store.previousStatus = previousStatus;
    store.status = '作废';
    store.isVoided = true;
    store.voidedAt = now;
    store.voidedBy = operator;
    store.reason = '用户主动作废';

    const voidState = this.getInboxVoidState();
    voidState[this.getInboxZipFileKey(inboxItem.id, attachment, file.name)] = {
      previousStatus,
      voidedAt: now,
      voidedBy: operator,
      reason: store.reason
    };
    this.saveInboxVoidState(voidState);

    const activeChildren = attachment.splitStores.filter(item => item.status !== '作废');
    attachment.status = !activeChildren.length
      ? '作废'
      : activeChildren.some(item => item.status === '重复' || item.status === '待处理') ? '待处理' : '正常';
    attachment.rejectReason = activeChildren.some(item => item.status === '重复' || item.status === '待处理')
      ? '当前版本存在重复门店，等待覆盖或忽略'
      : '-';
    this.recalcInboxItemStatus(inboxItem);

    if (typeof SettingsView !== 'undefined' && Array.isArray(SettingsView.logs)) {
      SettingsView.logs.unshift({
        id: `log-ingestion-zip-void-${Date.now()}`,
        time: now,
        user: operator,
        account: Store?.getState?.()?.userAccount || '-',
        module: '文件收取',
        action: '作废',
        target: file.name,
        detail: `${attachment.name} / ${file.name}：${previousStatus} → 作废；同一 ZIP 内其他文件不受影响`,
        before: previousStatus,
        after: '作废',
        ip: '127.0.0.1',
        device: 'Mac / Chrome',
        result: '成功'
      });
    }

    this.renderInbox();
    Dialog.toast('解压文件已作废，同一 ZIP 内其他文件不受影响', 'success');
  },

  getInboxDeletionState() {
    try {
      const saved = JSON.parse(localStorage.getItem('pos-inbox-deletions') || '{}');
      return {
        parents: Array.isArray(saved.parents) ? saved.parents : [],
        attachments: saved.attachments && typeof saved.attachments === 'object' ? saved.attachments : {}
      };
    } catch (error) {
      return { parents: [], attachments: {} };
    }
  },

  saveInboxDeletionState(state) {
    try {
      localStorage.setItem('pos-inbox-deletions', JSON.stringify(state));
    } catch (error) {
      // 本地存储不可用时，删除仍在当前会话内生效。
    }
  },

  rememberInboxDeletion(emailId, attachmentName = '') {
    const state = this.getInboxDeletionState();
    if (!attachmentName) {
      if (!state.parents.includes(String(emailId))) state.parents.push(String(emailId));
      delete state.attachments[String(emailId)];
    } else {
      const names = state.attachments[String(emailId)] || [];
      if (!names.includes(attachmentName)) names.push(attachmentName);
      state.attachments[String(emailId)] = names;
    }
    this.saveInboxDeletionState(state);
  },

  forgetInboxDeletion(emailId, attachmentName = '') {
    const state = this.getInboxDeletionState();
    if (!attachmentName) {
      state.parents = state.parents.filter(id => id !== String(emailId));
    } else {
      state.attachments[String(emailId)] = (state.attachments[String(emailId)] || []).filter(name => name !== attachmentName);
      if (!state.attachments[String(emailId)].length) delete state.attachments[String(emailId)];
    }
    this.saveInboxDeletionState(state);
  },

  showInboxDeleteUndo(message, onUndo) {
    const toast = document.createElement('div');
    toast.className = 'fixed top-6 left-1/2 -translate-x-1/2 z-[10001] flex items-center gap-4 rounded-lg bg-slate-800 px-5 py-3 text-white shadow-xl';
    toast.innerHTML = `<span class="text-sm font-medium">${this.escapeHtml(message)}</span><button type="button" class="font-semibold text-blue-200 hover:text-white">撤销</button>`;
    document.body.appendChild(toast);
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      toast.remove();
    }, 5000);
    toast.querySelector('button')?.addEventListener('click', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      toast.remove();
      onUndo?.();
    });
  },

  removeInboxParent(emailId, allowUndo = true) {
    const items = this.getInboxData();
    const itemIndex = items.findIndex(item => String(item.id) === String(emailId));
    if (itemIndex < 0) return;
    const removedItem = items[itemIndex];
    const removedRows = this.data.filter(row => String(row.sourceEmailId || row.id) === String(emailId));
    items.splice(itemIndex, 1);
    this.data = this.data.filter(row => String(row.sourceEmailId || row.id) !== String(emailId));
    this.rememberInboxDeletion(emailId);
    this.renderInbox();
    this.updateStats?.();
    if (allowUndo) {
      this.showInboxDeleteUndo('父级单据及关联附件已删除', () => {
        items.splice(itemIndex, 0, removedItem);
        this.data.push(...removedRows);
        this.forgetInboxDeletion(emailId);
        this.renderInbox();
        this.updateStats?.();
      });
    }
  },

  removeInboxAttachment(emailId, attachmentIndex) {
    const item = this.getInboxData().find(row => String(row.id) === String(emailId));
    const attachment = item?.attachments?.[attachmentIndex];
    if (!item || !attachment) return;
    if (item.attachments.length === 1) {
      this.removeInboxParent(emailId, true);
      return;
    }
    const removedRows = this.data.filter(row => String(row.sourceEmailId) === String(emailId) && Number(row.sourceAttIdx) === attachmentIndex);
    item.attachments.splice(attachmentIndex, 1);
    item.attachmentCount = item.attachments.length;
    this.data = this.data.filter(row => !(String(row.sourceEmailId) === String(emailId) && Number(row.sourceAttIdx) === attachmentIndex));
    this.recalcInboxItemStatus(item);
    this.rememberInboxDeletion(emailId, attachment.name);
    this.renderInbox();
    this.updateStats?.();
    this.showInboxDeleteUndo('附件及关联数据已删除', () => {
      item.attachments.splice(attachmentIndex, 0, attachment);
      item.attachmentCount = item.attachments.length;
      this.data.push(...removedRows);
      this.recalcInboxItemStatus(item);
      this.forgetInboxDeletion(emailId, attachment.name);
      this.renderInbox();
      this.updateStats?.();
    });
  },

  confirmDeleteInboxParent(emailId) {
    const item = this.getInboxData().find(row => String(row.id) === String(emailId));
    if (!item) return;
    const linkedCount = this.data.filter(row => String(row.sourceEmailId || row.id) === String(emailId)).length;
    Dialog.show({
      title: '删除父级单据',
      content: `<div class="space-y-3"><p>确认删除“${this.escapeHtml(item.emailSubject)}”吗？</p><div class="rounded-lg border border-red-100 bg-red-50 p-3 text-red-700">将同时删除 ${item.attachments.length} 个附件及 ${linkedCount} 条关联数据。</div></div>`,
      confirmText: '确认删除',
      onConfirm: () => this.removeInboxParent(emailId, true)
    });
  },

  confirmDeleteInboxAttachment(emailId, attachmentIndex) {
    const item = this.getInboxData().find(row => String(row.id) === String(emailId));
    const attachment = item?.attachments?.[attachmentIndex];
    if (!item || !attachment) return;
    const lastAttachment = item.attachments.length === 1;
    Dialog.show({
      title: lastAttachment ? '删除最后一个附件' : '删除附件',
      content: `<div class="space-y-3"><p>确认删除“${this.escapeHtml(this.getAttachmentDisplayName(attachment))}”吗？</p>${lastAttachment ? '<div class="rounded-lg border border-red-100 bg-red-50 p-3 text-red-700">这是最后一个附件，父级单据也将一并删除。</div>' : '<p class="text-slate-500">该附件产生的关联数据也会删除。</p>'}</div>`,
      confirmText: '确认删除',
      onConfirm: () => this.removeInboxAttachment(emailId, attachmentIndex)
    });
  },

  openInboxAttachmentRejectConfirm(emailId, attachmentIndex) {
    const overlay = document.getElementById('overlay-container');
    const inboxItem = this.getInboxData().find(item => String(item.id) === String(emailId));
    const attachment = inboxItem?.attachments?.[attachmentIndex];
    if (!overlay || !inboxItem || !attachment || attachment.status === '驳回') return;

    const cn = this.getCurrentLang() === 'cn';
    const provider = inboxItem.provider || '-';
    const abnormalReason = attachment.rejectReason && attachment.rejectReason !== '-'
      ? attachment.rejectReason
      : (cn ? '暂未识别到具体异常原因' : '구체적인 이상 원인이 확인되지 않았습니다');

    overlay.innerHTML = `
      <div id="inbox-reject-overlay" class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6">
        <div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden animate-[fadeIn_0.18s_ease-out]" role="dialog" aria-modal="true" aria-labelledby="inbox-reject-title">
          <div class="px-6 py-5 border-b border-gray-100 flex items-start justify-between gap-4">
            <div class="min-w-0">
              <h3 id="inbox-reject-title" class="text-lg font-bold text-[#1d2129]">${cn ? '驳回' : '반려'}</h3>
              <p class="mt-1 text-sm text-[#86909c] truncate" title="${this.escapeHtml(attachment.name)} · ${this.escapeHtml(inboxItem.emailSubject)}">${this.escapeHtml(attachment.name)} · ${this.escapeHtml(inboxItem.emailSubject)}</p>
            </div>
            <button type="button" id="inbox-reject-close" class="w-8 h-8 shrink-0 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" aria-label="${cn ? '关闭' : '닫기'}">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="px-6 py-5 space-y-4">
            <div class="rounded-xl bg-red-50 border border-red-100 px-4 py-3">
              <div class="text-xs font-semibold text-red-500 mb-1">${cn ? '异常说明' : '이상 설명'}</div>
              <div class="text-sm leading-6 text-[#1d2129]">${this.escapeHtml(abnormalReason)}</div>
            </div>
            <div class="rounded-xl bg-blue-50 border border-blue-100 px-4 py-3 flex items-center justify-between gap-4">
              <span class="text-sm text-[#4e5969]">${cn ? '退回至上传用户' : '업로드 사용자에게 반려'}</span>
              <span class="text-sm font-bold text-brand truncate" title="${this.escapeHtml(provider)}">${this.escapeHtml(provider)}</span>
            </div>
            <div>
              <label for="inbox-reject-manual-note" class="block mb-2 text-xs font-semibold text-[#4e5969]">${cn ? '手动备注信息' : '수동 메모'}</label>
              <textarea id="inbox-reject-manual-note" rows="4" maxlength="500"
                class="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm leading-6 text-[#1d2129] resize-none focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                placeholder="${cn ? '请输入补充说明或处理建议' : '추가 설명 또는 처리 의견을 입력하세요'}"></textarea>
              <div class="mt-1 text-right text-xs text-[#86909c]"><span id="inbox-reject-note-count">0</span>/500</div>
            </div>
            <p class="text-xs text-[#86909c] leading-5"><span class="font-semibold text-[#4e5969]">${cn ? '说明：' : '안내: '}</span>${cn ? '本次操作仅驳回当前附件，不影响同一材料中的其他附件。' : '현재 첨부 파일만 반려하며 같은 자료의 다른 첨부 파일에는 영향을 주지 않습니다.'}</p>
          </div>
          <div class="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button type="button" id="inbox-reject-cancel" class="px-4 py-2 rounded-lg text-sm text-[#4e5969] bg-gray-100 hover:bg-gray-200 transition-colors">${cn ? '取消' : '취소'}</button>
            <button type="button" id="inbox-reject-submit" class="px-4 py-2 rounded-lg text-sm text-white bg-red-500 hover:bg-red-600 transition-colors shadow-sm">${cn ? '确认驳回' : '반려 확인'}</button>
          </div>
        </div>
      </div>
    `;

    const close = () => {
      overlay.innerHTML = '';
    };
    const modalOverlay = overlay.querySelector('#inbox-reject-overlay');
    const noteInput = overlay.querySelector('#inbox-reject-manual-note');
    const noteCount = overlay.querySelector('#inbox-reject-note-count');

    overlay.querySelector('#inbox-reject-close')?.addEventListener('click', close);
    overlay.querySelector('#inbox-reject-cancel')?.addEventListener('click', close);
    modalOverlay?.addEventListener('click', event => {
      if (event.target === modalOverlay) close();
    });
    noteInput?.addEventListener('input', () => {
      if (noteCount) noteCount.textContent = String(noteInput.value.length);
    });
    overlay.querySelector('#inbox-reject-submit')?.addEventListener('click', () => {
      const manualNote = noteInput?.value?.trim() || '';
      attachment.status = '驳回';
      attachment.rejectReason = manualNote
        ? `${abnormalReason}；人工备注：${manualNote}`
        : abnormalReason;

      this.recalcInboxItemStatus(inboxItem);

      close();
      this.renderInbox();
      Dialog.toast(
        cn
          ? `附件“${attachment.name}”已驳回至 ${provider}`
          : `첨부 파일 “${attachment.name}”이(가) ${provider}에게 반려되었습니다`,
        'success'
      );
    });
  },

  openOriginalFileRejectConfirm(rowId) {
    const cn = this.getCurrentLang() === 'cn';
    const rowData = this.data.find(row => String(row.id) === String(rowId));
    if (!rowData) return;

    const inboxItem = this.getInboxData().find(item => String(item.id) === String(rowId));
    const sourceText = inboxItem?.emailSubject || rowData.fileName;
    const rejectTeam = this.getLocalizedText(rowData.team || rowData.handler || 'POS担当');
    const overlay = document.createElement('div');
    overlay.id = 'original-reject-overlay';
    overlay.className = 'fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6';
    overlay.innerHTML = `
      <div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden animate-[fadeIn_0.18s_ease-out]" role="dialog" aria-modal="true" aria-labelledby="original-reject-title">
        <div class="flex items-start justify-between gap-4 px-6 py-5 border-b border-gray-100">
          <div class="min-w-0">
            <h3 id="original-reject-title" class="text-lg font-bold text-[#1d2129]">${cn ? '驳回' : '반려'}</h3>
            <p class="mt-1 text-sm text-[#86909c] truncate" title="${this.escapeHtml(rowData.fileName)} · ${this.escapeHtml(sourceText)}">${this.escapeHtml(rowData.storeName || rowData.fileName)} · ${this.escapeHtml(rowData.storeCode || '-')}</p>
          </div>
          <button type="button" id="original-reject-close" class="w-8 h-8 shrink-0 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" aria-label="${cn ? '关闭' : '닫기'}">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="px-6 py-5 space-y-4">
          <div class="rounded-xl bg-blue-50 border border-blue-100 px-4 py-3">
            <label for="original-reject-team-select" class="mb-2 block text-xs font-semibold text-[#4e5969]">${cn ? '驳回至营业 Team' : '영업 Team으로 반려'}</label>
            ${this.renderRejectTeamSelect(rejectTeam, 'original-reject-team-select')}
          </div>
          <label class="block">
            <span class="block mb-2 text-xs font-semibold text-[#4e5969]">${cn ? '手动备注信息' : '수동 메모'}</span>
            <textarea id="original-reject-manual-note" rows="4" maxlength="500"
              class="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm leading-6 text-[#1d2129] resize-none focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              placeholder="${cn ? '可补充本次驳回的具体说明' : '이번 반려에 대한 상세 설명을 입력하세요'}">${this.escapeHtml(rowData.remark || '')}</textarea>
            <div class="mt-1 text-right text-xs text-[#86909c]"><span id="original-reject-note-count">0</span>/500</div>
          </label>
          <p class="text-xs text-[#86909c] leading-5"><span class="font-semibold text-[#4e5969]">${cn ? '说明：' : '안내: '}</span>${cn ? `驳回操作需针对门店级的完整 POS 表执行。确认后状态更新为「处理中」，当前责任人变更为 ${handler}。` : '반려 작업은 단일 데이터가 아닌 매장 단위 POS 표에 적용됩니다.'}</p>
        </div>
        <div class="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
          <button type="button" id="original-reject-cancel" class="px-4 py-2 rounded-lg text-sm text-[#4e5969] bg-gray-100 hover:bg-gray-200 transition-colors">${cn ? '取消' : '취소'}</button>
          <button type="button" id="original-reject-submit" class="px-4 py-2 rounded-lg text-sm text-white bg-red-500 hover:bg-red-600 transition-colors shadow-sm">${cn ? '确认驳回' : '반려 확인'}</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const noteInput = overlay.querySelector('#original-reject-manual-note');
    const noteCount = overlay.querySelector('#original-reject-note-count');
    const close = () => overlay.remove();
    const syncCount = () => {
      if (noteCount && noteInput) noteCount.textContent = String(noteInput.value.length);
    };

    overlay.querySelector('#original-reject-close')?.addEventListener('click', close);
    overlay.querySelector('#original-reject-cancel')?.addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    noteInput?.addEventListener('input', syncCount);
    syncCount();

    overlay.querySelector('#original-reject-submit')?.addEventListener('click', () => {
      const manualNote = noteInput?.value.trim() || '';
      const remark = manualNote || '手动驳回';
      const selectedTeam = overlay.querySelector('#original-reject-team-select')?.value || rejectTeam;

      this.data = this.data.map(row => {
        if (String(row.id) === String(rowId)) {
          return {
            ...row,
            workflowStatus: '营业担当处理中', currentOwnerType: 'sales', currentOwnerName: selectedTeam, currentOwnerTeam: selectedTeam,
            handler: selectedTeam,
            remark,
            rejectedBy: Store.getState().userName,
            rejectedAt: this.formatNowDateTime(), lastOperatorName: Store.getState().userName,
            lastOperatorRole: Store.getState().userRole, lastAction: '驳回', lastOperatedAt: this.formatNowDateTime()
          };
        }
        return row;
      });
      this.saveWorkflowState();
      this.updateStats();
      this.applyFilters();
      close();
      Dialog.toast(cn ? `已驳回至 ${selectedTeam}` : '파일을 반려했습니다');
    });

    noteInput?.focus();
  },

  openMatchedSalesSubmitDialog(rowData) {
    if (!rowData) return;
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6">
        <div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden">
          <div class="px-6 py-5 border-b border-gray-100"><h3 class="text-lg font-bold text-[#1d2129]">提交营业处理结果</h3><p class="mt-1 text-sm text-[#86909c]">${this.escapeHtml(rowData.storeName || rowData.fileName)} · ${this.escapeHtml(rowData.storeCode || '-')}</p></div>
          <div class="px-6 py-5 space-y-4">
            <div class="rounded-xl border border-red-100 bg-red-50 px-4 py-3"><div class="text-xs font-semibold text-red-500">POS驳回原因</div><div class="mt-1 text-sm">${this.escapeHtml(rowData.remark || '-')}</div></div>
            <label class="block"><span class="block mb-2 text-xs font-semibold text-[#4e5969]">处理说明 <em class="text-red-500">*</em></span><textarea id="matched-sales-note" rows="4" maxlength="500" class="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" placeholder="请说明已完成的补充或修正"></textarea></label>
          </div>
          <div class="px-6 py-4 border-t border-gray-100 flex justify-end gap-3"><button id="matched-sales-cancel" class="px-4 py-2 rounded-lg bg-gray-100 text-sm">取消</button><button id="matched-sales-submit" class="px-4 py-2 rounded-lg bg-brand text-white text-sm">提交POS复核</button></div>
        </div>
      </div>`;
    const close = () => { overlay.innerHTML = ''; };
    overlay.querySelector('#matched-sales-cancel')?.addEventListener('click', close);
    overlay.querySelector('#matched-sales-submit')?.addEventListener('click', () => {
      const note = overlay.querySelector('#matched-sales-note')?.value.trim() || '';
      if (!note) { Dialog.toast('请填写处理说明', 'error'); return; }
      Object.assign(rowData, { workflowStatus: 'POS担当待处理', currentOwnerType: 'pos', currentOwnerName: 'POS担当', currentOwnerTeam: '', salesSubmitNote: note, salesSubmittedBy: Store.getState().userName, salesSubmittedAt: this.formatNowDateTime(), handler: 'POS担当', lastOperatorName: Store.getState().userName, lastOperatorRole: Store.getState().userRole, lastAction: '提交处理结果', lastOperatedAt: this.formatNowDateTime() });
      this.saveWorkflowState();
      close();
      this.applyFilters();
      Dialog.toast('已提交POS担当复核', 'success');
    });
  },
  
  bindInboxEvents() {
    const self = this;
    const tbody = document.getElementById('inbox-tbody');
    if (!tbody) return;

    const getAttachmentContext = (target) => {
      const emailId = target.dataset.emailId;
      const attachmentIndex = Number(target.dataset.attIdx || 0);
      const inboxItem = self.getInboxData().find(item => String(item.id) === String(emailId));
      const attachment = inboxItem?.attachments?.[attachmentIndex];
      return { emailId, attachmentIndex, inboxItem, attachment };
    };

    const closeActionMenus = () => {
      document.querySelectorAll('.inbox-row-actions-menu').forEach(menu => {
        menu.classList.add('hidden');
        const owner = menu.__inboxOwnerButton;
        if (owner?.isConnected && owner.parentElement) owner.parentElement.appendChild(menu);
        else if (!menu.closest('#inbox-tbody')) menu.remove();
      });
      tbody.querySelectorAll('.inbox-row-actions-btn').forEach(button => button.setAttribute('aria-expanded', 'false'));
    };
    tbody.querySelectorAll('.inbox-row-actions-btn').forEach(button => {
      const ownedMenu = button.parentElement?.querySelector('.inbox-row-actions-menu');
      if (ownedMenu) {
        button.__inboxActionsMenu = ownedMenu;
        ownedMenu.__inboxOwnerButton = button;
      }
      button.addEventListener('click', event => {
        event.stopPropagation();
        const menu = button.__inboxActionsMenu || button.parentElement?.querySelector('.inbox-row-actions-menu');
        if (!menu) return;
        const willOpen = menu.classList.contains('hidden');
        closeActionMenus();
        if (!willOpen) return;
        document.body.appendChild(menu);
        menu.classList.remove('hidden');
        button.setAttribute('aria-expanded', 'true');
        const rect = button.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const left = Math.max(8, Math.min(window.innerWidth - menuRect.width - 8, rect.right - menuRect.width));
        const top = rect.bottom + menuRect.height + 8 <= window.innerHeight
          ? rect.bottom + 6
          : Math.max(8, rect.top - menuRect.height - 6);
        menu.style.left = `${left}px`;
        menu.style.top = `${top}px`;
        setTimeout(() => document.addEventListener('click', closeActionMenus, { once: true }), 0);
      });
    });
    tbody.querySelectorAll('.inbox-row-actions-menu').forEach(menu => {
      menu.addEventListener('click', event => event.stopPropagation());
      menu.querySelectorAll('button').forEach(action => action.addEventListener('click', closeActionMenus));
    });

    tbody.querySelectorAll('.inbox-zip-expand-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const detailRow = tbody.querySelector(`.inbox-zip-detail-row[data-row-id="${button.dataset.rowId}"]`);
        if (!detailRow) return;
        const willOpen = detailRow.classList.contains('hidden');
        detailRow.classList.toggle('hidden', !willOpen);
        button.setAttribute('aria-expanded', String(willOpen));
        const icon = button.querySelector('i');
        if (icon) icon.style.transform = willOpen ? 'rotate(90deg)' : 'rotate(0deg)';
      });
    });

    tbody.querySelectorAll('.inbox-file-preview-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const context = getAttachmentContext(button);
        if (!context.inboxItem || !context.attachment) return;
        const zipIndex = button.dataset.zipIndex === undefined ? null : Number(button.dataset.zipIndex);
        self.openInboxFileDetail(context.inboxItem, context.attachment, context.attachmentIndex, zipIndex);
      });
    });

    tbody.querySelectorAll('.inbox-file-content-preview-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const context = getAttachmentContext(button);
        if (!context.inboxItem || !context.attachment) return;
        if (button.dataset.zipIndex !== undefined) {
          self.showInboxAttachmentPreview(context.inboxItem, context.attachment, Number(button.dataset.zipIndex));
          return;
        }
        self.showInboxAttachmentPreview(context.inboxItem, context.attachment);
      });
    });

    tbody.querySelectorAll('.inbox-zip-preview-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const context = getAttachmentContext(button);
        if (!context.inboxItem || !context.attachment) return;
        self.openInboxFileDetail(context.inboxItem, context.attachment, context.attachmentIndex, Number(button.dataset.zipIndex || 0));
      });
    });

    tbody.querySelectorAll('.inbox-file-resolve-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const context = getAttachmentContext(button);
        if (!context.attachment || self.getInboxFileStatus(context.inboxItem, context.attachment) !== '待处理') return;
        const zipIndex = button.dataset.zipIndex === undefined ? null : Number(button.dataset.zipIndex);
        const action = button.dataset.action || 'ignore';
        if (action === 'increment') {
          self.confirmIncrementAttachment(context.emailId, context.attachmentIndex, zipIndex);
          return;
        }
        self.confirmDuplicateResolution(context.emailId, context.attachmentIndex, action, zipIndex);
      });
    });

    tbody.querySelectorAll('.inbox-file-void-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const context = getAttachmentContext(button);
        if (!context.inboxItem || !context.attachment) return;
        self.confirmVoidInboxFile(context.inboxItem, context.attachment);
      });
    });

    tbody.querySelectorAll('.inbox-zip-void-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const context = getAttachmentContext(button);
        if (!context.inboxItem || !context.attachment) return;
        self.confirmVoidInboxZipFile(context.inboxItem, context.attachment, Number(button.dataset.zipIndex || 0));
      });
    });

  },

  openInboxFileDetail(inboxItem, attachment, attachmentIndex, zipIndex = null) {
    if (!this.hasIngestionPermission('文件箱', '查看') || !this.hasIngestionPermission('文件箱', '单据详情')) {
      Dialog.toast('当前账号无单据详情权限', 'warning');
      return;
    }
    const childFile = zipIndex === null ? null : this.getZipAttachmentFiles(inboxItem, attachment)[zipIndex];
    const documentName = childFile?.name || attachment.name;
    const documentStatus = childFile?.status === '重复' ? '待处理' : (childFile?.status || this.getInboxFileStatus(inboxItem, attachment));
    this.openDocumentDetail({
      moduleName: this.getCurrentLang() === 'cn' ? '文件收取 - 文件箱' : '파일 수집 - 받은 편지함',
      currentNode: this.getCurrentLang() === 'cn' ? '文件箱附件' : '받은 편지함 첨부',
      title: documentName,
      nameLabel: this.getCurrentLang() === 'cn' ? '文件名称' : '파일명',
      statusText: documentStatus,
      row: {
        fileName: documentName,
        storeName: documentName,
        sourceEmailId: inboxItem.id,
        sourceAttIdx: attachmentIndex,
        sourceZipIndex: zipIndex,
        sourceMethod: attachment.sourceMethod,
        reason: childFile?.reason || attachment.rejectReason
      },
      inboxItem,
      attachment,
      attachmentIndex,
      moduleFields: [
        { label: this.getCurrentLang() === 'cn' ? '上传用户' : '업로드 사용자', value: inboxItem.provider || '-' },
        { label: this.getCurrentLang() === 'cn' ? '所属月份' : '소속 월', value: inboxItem.month || '-' },
        { label: this.getCurrentLang() === 'cn' ? '原始文件' : '원본 파일', value: attachment.name || '-' },
        ...(childFile ? [{ label: this.getCurrentLang() === 'cn' ? '当前单据' : '현재 문서', value: childFile.name || '-' }] : []),
        { label: this.getCurrentLang() === 'cn' ? '文件版本' : '파일 버전', value: `V${attachment.version || 1}` },
        { label: this.getCurrentLang() === 'cn' ? '提交时间' : '제출 시간', value: attachment.uploadedAt || inboxItem.provideTime || '-' },
        { label: this.getCurrentLang() === 'cn' ? '异常说明' : '이상 설명', value: childFile?.reason || attachment.rejectReason || '-' }
      ]
    });
  },

  // 悬浮提示：mouseover 延迟 0.5s 后在 body 末尾插入气泡，避开 overflow 裁剪
  initHoverTips(tbody) {
    const self = this;
    let tipTimer = null;
    let tipEl = null;

    const showTip = (hoverEl) => {
      const tipText = hoverEl.getAttribute('data-tip');
      if (!tipText || tipText === '-') return;

      tipTimer = setTimeout(() => {
        if (tipEl) { tipEl.remove(); tipEl = null; }

        tipEl = document.createElement('div');
        tipEl.className = 'hover-tip-popup';
        tipEl.textContent = tipText;
        document.body.appendChild(tipEl);

        const rect = hoverEl.getBoundingClientRect();
        const tipWidth = tipEl.offsetWidth;
        const tipHeight = tipEl.offsetHeight;

        // 水平：居中，但贴近视口边缘时回退
        let left = rect.left + rect.width / 2;
        const viewW = window.innerWidth;
        if (left - tipWidth / 2 < 10) left = tipWidth / 2 + 10;
        else if (left + tipWidth / 2 > viewW - 10) left = viewW - tipWidth / 2 - 10;

        // 垂直：默认在元素上方，空间不足时改到下方
        let top = rect.top - 8;
        if (top - tipHeight < 10) {
          top = rect.bottom + 8;
          tipEl.style.transform = 'translate(-50%, 0)';
        }

        tipEl.style.left = left + 'px';
        tipEl.style.top = top + 'px';
      }, 500);
    };

    const hideTip = () => {
      clearTimeout(tipTimer);
      if (tipEl) {
        tipEl.remove();
        tipEl = null;
      }
    };

    tbody.addEventListener('mouseover', (e) => {
      const hoverEl = e.target.closest('.hover-tip');
      if (!hoverEl) return;
      showTip(hoverEl);
    });

    tbody.addEventListener('mouseout', (e) => {
      const hoverEl = e.target.closest('.hover-tip');
      if (!hoverEl) return;
      // 如果 mouseout 的目标还在同一个 hover-tip 内（比如移到子元素），不隐藏
      if (e.relatedTarget && hoverEl.contains(e.relatedTarget)) return;
      hideTip();
    });

    // 滚动时立即隐藏，防止气泡错位
    const scrollContainer = tbody.closest('.overflow-auto');
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', hideTip, { passive: true });
    }
  },

  bindAttachmentEvents(detailRow) {
    const self = this;
    const previewAttachment = (emailId, attIdx) => {
      const inboxItem = self.getInboxData().find(d => d.id === emailId);
      const attachment = inboxItem?.attachments?.[attIdx];
      if (!inboxItem || !attachment) return;
      if (attachment.status === '驳回') {
        Dialog.toast('文件异常、无法预览', 'warning');
        return;
      }
      self.showInboxAttachmentPreview(inboxItem, attachment);
    };
    
    detailRow.querySelectorAll('.inbox-att-detail-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!self.hasIngestionPermission('文件箱', '查看') || !self.hasIngestionPermission('文件箱', '单据详情')) {
          Dialog.toast('当前账号无单据详情权限', 'warning');
          return;
        }
        const emailId = btn.getAttribute('data-email-id');
        const attIdx = Number(btn.getAttribute('data-att-idx') || 0);
        const inboxItem = self.getInboxData().find(d => String(d.id) === String(emailId));
        const attachment = inboxItem?.attachments?.[attIdx];
        if (!inboxItem || !attachment) return;
        self.openDocumentDetail({
          moduleName: self.getCurrentLang() === 'cn' ? '文件收取 - 文件箱' : '파일 수집 - 받은 편지함',
          currentNode: self.getCurrentLang() === 'cn' ? '文件箱附件' : '받은 편지함 첨부',
          title: attachment.name,
          nameLabel: self.getCurrentLang() === 'cn' ? '文件名称' : '파일명',
          statusText: attachment.status || inboxItem.statusText || '-',
          row: {
            fileName: attachment.name,
            storeName: attachment.name,
            sourceEmailId: inboxItem.id,
            sourceAttIdx: attIdx,
            sourceMethod: attachment.sourceMethod,
            reason: attachment.rejectReason
          },
          inboxItem,
          attachment,
          attachmentIndex: attIdx,
          moduleFields: [
            { label: self.getCurrentLang() === 'cn' ? '单据标题' : '문서 제목', value: inboxItem.emailSubject || '-' },
            { label: self.getCurrentLang() === 'cn' ? '上传用户' : '업로드 사용자', value: inboxItem.provider || '-' },
            { label: self.getCurrentLang() === 'cn' ? '年月' : '년월', value: inboxItem.month || '-' },
            { label: self.getCurrentLang() === 'cn' ? '附件名称' : '첨부 파일명', value: attachment.name || '-' },
            { label: self.getCurrentLang() === 'cn' ? '文件版本' : '파일 버전', value: `V${attachment.version || 1}` },
            { label: self.getCurrentLang() === 'cn' ? '上传时间' : '업로드 시간', value: attachment.uploadedAt || inboxItem.provideTime || '-' },
            { label: self.getCurrentLang() === 'cn' ? '异常说明' : '이상 설명', value: attachment.rejectReason || '-' }
          ]
        });
      });
    });

    detailRow.querySelectorAll('.inbox-att-resolve-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const emailId = btn.getAttribute('data-email-id');
        const attIdx = Number(btn.getAttribute('data-att-idx') || 0);
        const action = btn.getAttribute('data-action') || 'ignore';
        self.confirmDuplicateResolution(emailId, attIdx, action);
      });
    });

    detailRow.querySelectorAll('.inbox-att-retry-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        self.showUploadModal({
          mode: 'retry',
          emailId: btn.getAttribute('data-email-id'),
          attachmentIndex: Number(btn.getAttribute('data-att-idx') || 0)
        });
      });
    });

    detailRow.querySelectorAll('.inbox-att-delete-btn').forEach(btn => {
      btn.addEventListener('click', event => {
        event.stopPropagation();
        const emailId = btn.getAttribute('data-email-id');
        const attIdx = Number(btn.getAttribute('data-att-idx') || 0);
        self.confirmDeleteInboxAttachment(emailId, attIdx);
      });
    });
    
    // 附件名称点击预览
    detailRow.querySelectorAll('.inbox-att-name-text').forEach(nameEl => {
      nameEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const emailId = nameEl.getAttribute('data-email-id');
        const attIdx = parseInt(nameEl.getAttribute('data-att-idx') || '0');
        previewAttachment(emailId, attIdx);
      });
    });
  },

  getZipAttachmentFiles(inboxItem, attachment) {
    const cn = this.getCurrentLang() === 'cn';
    if (attachment?.repeatMultiStoreFlow) {
      const stores = Array.isArray(attachment.splitStores) && attachment.splitStores.length
        ? attachment.splitStores
        : [
            { storeName: '邯郸格耀人民路', status: '重复', reason: '与原始门店数据重复' },
            { storeName: '邯郸格耀滏东店', status: '重复', reason: '与原始门店数据重复' },
            { storeName: '邯郸格耀中华店', status: '已匹配', reason: '已识别并匹配门店' }
          ];
      return stores.map((store, index) => {
        const resolved = store.status === '已覆盖' || store.status === '已追加' || store.status === '已增量' || store.status === '已忽略';
        const normal = resolved || store.status === '已匹配' || store.status === '正常';
        return {
          name: store.sourceFileName || store.fileName || `${store.storeName || `解压文件${index + 1}`}-销售明细.xlsx`,
          type: 'XLSX',
          status: store.isVoided || store.status === '作废' ? '作废' : (normal ? '正常' : store.status),
          isVoided: Boolean(store.isVoided || store.status === '作废'),
          note: store.reason || (normal ? '已识别并匹配门店' : '与原始门店数据重复')
        };
      });
    }
    return [
      {
        name: cn ? '门店销售明细.xlsx' : '매장 판매 상세.xlsx',
        type: 'XLSX',
        status: cn ? '正常' : '정상',
        note: cn ? '已识别为 POS 明细数据' : 'POS 상세 데이터로 인식됨'
      },
      {
        name: cn ? '产品销售汇总.xlsx' : '제품 판매 요약.xlsx',
        type: 'XLSX',
        status: cn ? '正常' : '정상',
        note: cn ? '已识别为汇总辅助文件' : '요약 보조 파일로 인식됨'
      },
      {
        name: cn ? '重复门店清单.xlsx' : '중복 매장 목록.xlsx',
        type: 'XLSX',
        status: cn ? '待处理' : '처리 대기',
        note: cn ? 'A门店、B门店 与原始门店数据列表重复' : 'A/B 매장이 원본 매장 데이터 목록과 중복'
      }
    ];
  },

  getAttachmentDisplayName(attachment = {}) {
    const name = String(attachment.name || '');
    if (!attachment.isMultiStore) return name;
    return `${name}${this.getCurrentLang() === 'cn' ? '（多门店）' : '（다중 매장）'}`;
  },

  getAttachmentStatusClass(status) {
    if (status === '正常' || status === '정상') return 'bg-green-50 text-green-700 border-green-100';
    if (status === '校验中' || status === '检验中') return 'bg-blue-50 text-brand border-blue-100';
    if (status === '待处理' || status === '처리 대기') return 'bg-amber-50 text-amber-700 border-amber-100';
    if (status === '驳回') return 'bg-red-50 text-red-600 border-red-100';
    if (status === '已归档') return 'bg-slate-50 text-slate-500 border-slate-100';
    if (status === '暂存') return 'bg-blue-50 text-brand border-blue-100';
    return 'bg-gray-50 text-[#4e5969] border-gray-100';
  },

  buildInboxDocumentLogs(inboxItem) {
    const cn = this.getCurrentLang() === 'cn';
    const logs = [
      {
        node: cn ? '收件箱' : '받은 편지함',
        action: cn ? '材料进入收件箱' : '자료가 받은 편지함에 들어옴',
        time: inboxItem.provideTime || '-',
        status: cn ? '完成' : '완료',
        tone: 'success'
      },
      {
        node: cn ? '数据处理' : '데이터 처리',
        action: cn ? `系统解析 ${inboxItem.attachmentCount || inboxItem.attachments?.length || 0} 个来源附件` : '시스템이 첨부 파일을 분석',
        time: inboxItem.provideTime || '-',
        status: cn ? '完成' : '완료',
        tone: 'success'
      }
    ];

    (inboxItem.attachments || []).forEach((attachment) => {
      let node = cn ? '门店匹配' : '매장 매칭';
      let action = cn ? '附件识别通过，等待生成门店匹配结果' : '첨부 파일 인식 완료';
      let tone = 'success';

      if (attachment.status === '已归档') {
        node = cn ? '归档（非POS表）' : '보관(비POS표)';
        action = cn ? '附件被归档为非 POS 数据' : '비 POS 데이터로 보관됨';
        tone = 'muted';
      } else if (attachment.status === '校验中' || attachment.status === '检验中') {
        node = cn ? '校验中' : '검사 중';
        action = attachment.rejectReason || (cn ? '附件正在解析并校验' : '첨부 파일 검사 중');
        tone = 'info';
      } else if (attachment.status === '暂存') {
        node = cn ? '暂存数据' : '임시 저장 데이터';
        action = cn ? '缺少门店编码或所属组织，等待补全后进入门店匹配' : '매장 코드 또는 조직 정보 보완 대기';
        tone = 'info';
      } else if (attachment.status === '待处理') {
        node = cn ? '待处理' : '처리 대기';
        action = attachment.rejectReason || (cn ? '存在待处理异常' : '처리 대기 이상 존재');
        tone = 'warning';
      } else if (attachment.status === '驳回') {
        node = cn ? '已处理' : '처리 완료';
        action = attachment.rejectReason || (cn ? '附件已驳回' : '첨부 파일 반려됨');
        tone = 'danger';
      }

      logs.push({
        node,
        action: `${attachment.name}：${action}`,
        time: inboxItem.provideTime || '-',
        status: attachment.status,
        tone
      });
    });

    if (inboxItem.statusText === '正常') {
      logs.push({
        node: cn ? '质量检查' : '품질 검사',
        action: cn ? '可进入质量检查，后续通过后流入标准 POS 表与台账汇总' : '품질 검사 진입 가능',
        time: '-',
        status: cn ? '待执行' : '실행 대기',
        tone: 'info'
      });
    }

    return logs;
  },

  renderInboxSourceAttachments(inboxItem, options = {}) {
    const cn = this.getCurrentLang() === 'cn';
    const sourceAttachments = inboxItem.attachments || [];
    const attachments = options.attachment
      ? [{ attachment: options.attachment, index: typeof options.attachmentIndex === 'number' ? options.attachmentIndex : sourceAttachments.indexOf(options.attachment) }]
      : sourceAttachments.map((attachment, index) => ({ attachment, index }));
    if (!attachments.length) {
      const sourceName = String(inboxItem.emailSubject || 'POS原始数据').replace(/\.(xlsx|xls|csv|zip)$/i, '');
      return this.renderFallbackSourceFile(`${sourceName}.xlsx`);
    }

    return attachments.map(({ attachment, index }) => {
      const isZip = /\.zip$/i.test(attachment.name || '');
      const zipFiles = isZip ? this.getZipAttachmentFiles(inboxItem, attachment) : [];
      const typeText = isZip ? 'ZIP' : (String(attachment.name || '').match(/\.([^.]+)$/)?.[1] || 'FILE').toUpperCase();
      const iconClass = isZip ? 'fa-file-zipper text-amber-500' : 'fa-file-excel text-green-600';
      return `
        <div class="rounded-lg border border-gray-100 bg-white overflow-hidden">
          <button type="button" class="doc-source-attachment-trigger w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-blue-50/50 transition-colors" data-email-id="${inboxItem.id}" data-att-idx="${index}">
            <span class="h-9 w-9 shrink-0 rounded-lg bg-slate-50 flex items-center justify-center">
              <i class="fa-solid ${iconClass} text-base"></i>
            </span>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold text-brand truncate hover:underline" title="${this.escapeHtml(this.getAttachmentDisplayName(attachment))}">${this.escapeHtml(this.getAttachmentDisplayName(attachment))}</div>
              <div class="mt-0.5 text-xs font-medium text-[#86909c]">${typeText}</div>
            </div>
            <i class="fa-solid fa-eye shrink-0 text-xs text-[#b0b7c3]"></i>
          </button>
          ${isZip ? `
            <div class="border-t border-gray-100 bg-slate-50/70 px-4 py-3">
              <div class="space-y-1.5 pl-12">
                ${zipFiles.map((file, fileIndex) => `
                  <button type="button" class="doc-source-zip-file-trigger w-full rounded-md px-3 py-2 text-left hover:bg-white hover:shadow-sm transition-colors" data-email-id="${inboxItem.id}" data-att-idx="${index}" data-zip-index="${fileIndex}">
                    <div class="flex items-center gap-2">
                      <i class="fa-solid ${/\.csv$/i.test(file.name || '') ? 'fa-file-csv text-emerald-600' : 'fa-file-excel text-green-600'} text-xs"></i>
                      <span class="min-w-0 flex-1 truncate text-xs font-semibold text-[#1d2129]" title="${this.escapeHtml(file.name)}">${this.escapeHtml(file.name)}</span>
                      <span class="shrink-0 text-[11px] font-medium text-[#86909c]">${this.escapeHtml(file.type)}</span>
                    </div>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  },

  renderFallbackSourceFile(fileName = '') {
    const displayName = String(fileName || '').trim();
    if (!displayName) return '';
    const extension = displayName.match(/\.([^.]+)$/)?.[1]?.toUpperCase() || 'FILE';
    return `
      <button type="button" class="doc-fallback-source-trigger w-full rounded-lg border border-gray-100 bg-white px-4 py-3 flex items-center gap-3 text-left hover:bg-blue-50/50 transition-colors">
        <span class="h-9 w-9 shrink-0 rounded-lg bg-slate-50 flex items-center justify-center">
          <i class="fa-solid fa-file-excel text-green-600"></i>
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-semibold text-brand hover:underline" title="${this.escapeHtml(displayName)}">${this.escapeHtml(displayName)}</span>
          <span class="mt-0.5 block text-xs font-medium text-[#86909c]">${this.escapeHtml(extension)}</span>
        </span>
        <i class="fa-solid fa-eye shrink-0 text-xs text-[#b0b7c3]"></i>
      </button>
    `;
  },

  getRequiredSourceFileName(context = {}, row = {}) {
    const directName = context.sourceFileName
      || row.sourceFileName
      || row.originalFileName
      || row.fileName
      || row.currentFileName;
    if (directName) return directName;
    const partner = String(row.partnerErp || row.dealer || row.customerDealer || 'POS数据')
      .replace(/\s*ERP\s*$/i, '')
      .trim() || 'POS数据';
    const store = row.customerStoreName || row.storeName || row.orionStoreName || '门店数据';
    const code = row.customerStoreNo || row.storeCode || row.orionStoreCode || '';
    const period = row.month || row.yearMonth || row.transactionDate || '';
    const baseName = [partner, store, code, period].filter(value => value && value !== '-').join('-');
    return `${baseName || 'POS原始数据'}.xlsx`;
  },

  findDocumentSource(row = {}) {
    const inboxData = this.getInboxData();
    if (row.sourceEmailId) {
      const inboxItem = inboxData.find(item => String(item.id) === String(row.sourceEmailId));
      const attachmentIndex = typeof row.sourceAttIdx === 'number' ? row.sourceAttIdx : 0;
      return {
        inboxItem,
        attachment: inboxItem?.attachments?.[attachmentIndex],
        attachmentIndex
      };
    }

    const name = String(row.fileName || row.storeName || row.title || '').replace(/\.(xlsx|xls|csv|zip)$/i, '');
    const inboxItem = inboxData.find(item => {
      const subject = String(item.emailSubject || '');
      const body = String(item.emailBody || '');
      const attachments = item.attachments || [];
      return subject.includes(name) || body.includes(name) || attachments.some(att => String(att.name || '').includes(name));
    });
    const matchedIndex = (inboxItem?.attachments || []).findIndex(att => String(att.name || '').includes(name));
    const attachmentIndex = matchedIndex >= 0 ? matchedIndex : undefined;
    return {
      inboxItem,
      attachment: typeof attachmentIndex === 'number' ? inboxItem?.attachments?.[attachmentIndex] : undefined,
      attachmentIndex
    };
  },

  getLifecycleLogTone(statusText = '') {
    const text = String(statusText || '');
    if (/驳回|失败|异常/.test(text)) return 'danger';
    if (/待处理|待通过|暂存|未匹配|未开始/.test(text)) return 'warning';
    if (/校验中|质检中|处理中/.test(text)) return 'info';
    return 'success';
  },

  createLifecycleLog(node, status, action, time = '-', tone = '', operator = '') {
    return {
      node,
      status,
      action,
      time,
      tone: tone || this.getLifecycleLogTone(status),
      operator,
      timeSource: time && time !== '-' ? 'ACTUAL' : ''
    };
  },

  parseLifecycleDate(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) return new Date(value.getTime());
    if (typeof value === 'number' && Number.isFinite(value)) {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    const text = String(value || '').trim();
    if (!text || text === '-') return null;
    const normalized = text
      .replace(/年|\//g, '-')
      .replace(/月/g, '-')
      .replace(/日/g, '')
      .replace(/\s+/g, ' ');
    const parsed = new Date(normalized);
    if (!Number.isNaN(parsed.getTime())) return parsed;
    const monthMatch = normalized.match(/^(\d{4})-(\d{1,2})-?$/);
    if (monthMatch) return new Date(Number(monthMatch[1]), Number(monthMatch[2]) - 1, 15, 9, 0, 0);
    return null;
  },

  formatLifecycleDate(value) {
    const date = value instanceof Date ? value : this.parseLifecycleDate(value);
    if (!date) return '-';
    const pad = (number) => String(number).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  },

  getLifecycleBaseTime(context = {}) {
    const row = context.row || {};
    const inboxItem = context.inboxItem;
    const attachment = context.attachment;
    const directCandidates = [
      attachment?.uploadedAt,
      inboxItem?.provideTime,
      row.receivedAt,
      row.uploadedAt,
      row.uploadTime,
      row.createdAt,
      row.updatedAt,
      row.transactionDate,
      row.month,
      row.yearMonth
    ];
    for (const candidate of directCandidates) {
      const parsed = this.parseLifecycleDate(candidate);
      if (parsed) return parsed;
    }

    const periodText = String(this.getDisplayMonth?.(row) || this.getCurrentDisplayMonth?.() || '2026年05月');
    const periodMatch = periodText.match(/(20\d{2})\D+(\d{1,2})/);
    const year = periodMatch ? Number(periodMatch[1]) : 2026;
    const month = periodMatch ? Number(periodMatch[2]) - 1 : 4;
    const identity = String(row.id || row.storeCode || row.storeName || context.sourceFileName || 'document');
    const seed = [...identity].reduce((total, char) => (total * 31 + char.charCodeAt(0)) % 720, 0);
    return new Date(year, month, 15, 9 + Math.floor(seed / 60), seed % 60, 0);
  },

  getLifecycleNodeStepSeconds(log = {}) {
    const node = String(log.node || '');
    if (node === '数据流转' || node === '版本切换') return 10;
    if (/收取|上传|重传/.test(node)) return 30;
    if (/校验|检查|复核/.test(node)) return 60;
    if (/拆分|匹配|生成|入库/.test(node)) return 60;
    if (/修改|处理|驳回|提交|解决|通过/.test(node)) return 30;
    return 30;
  },

  resolveLifecycleLogTimes(logs = [], context = {}) {
    if (!Array.isArray(logs) || !logs.length) return logs;
    let cursor = this.getLifecycleBaseTime(context);
    return logs.map((log, index) => {
      const actual = this.parseLifecycleDate(log.time);
      if (actual) {
        if (index > 0 && actual.getTime() <= cursor.getTime()) {
          cursor = new Date(cursor.getTime() + this.getLifecycleNodeStepSeconds(log) * 1000);
          return { ...log, time: this.formatLifecycleDate(cursor), timeSource: 'NORMALIZED' };
        }
        cursor = actual;
        return { ...log, time: this.formatLifecycleDate(actual), timeSource: log.timeSource || 'ACTUAL' };
      }
      if (index > 0) cursor = new Date(cursor.getTime() + this.getLifecycleNodeStepSeconds(log) * 1000);
      return { ...log, time: this.formatLifecycleDate(cursor), timeSource: 'SIMULATED' };
    });
  },

  getSingleStoreExcelName(name = '', storeName = '') {
    const baseName = String(name || storeName || '单门店销售明细')
      .replace(/\.(zip|xlsx|xls|csv)$/i, '')
      .replace(/销售明细包$/i, '销售明细')
      .replace(/数据压缩包$/i, '销售明细');
    return /\.xlsx$/i.test(baseName) ? baseName : `${baseName}.xlsx`;
  },

  getMatchedRowSourceAttIndex(row = {}, inboxItem = {}) {
    if (typeof row.sourceAttIdx === 'number') return row.sourceAttIdx;
    const sourceAttachments = inboxItem.attachments || [];
    if (!sourceAttachments.length) return 0;
    const numericId = Number.parseInt(String(row.id || '').replace(/\D/g, ''), 10);
    return Number.isFinite(numericId) ? Math.max(0, (numericId - 1) % sourceAttachments.length) : 0;
  },

  buildAttachmentStoreSplitRows(context = {}) {
    const inboxItem = context.inboxItem;
    const attachment = context.attachment;
    const attachmentIndex = typeof context.attachmentIndex === 'number' ? context.attachmentIndex : 0;
    if (!inboxItem || !attachment) return [];

    const configuredSplitStores = context.splitStores || attachment.splitStores;
    if (Array.isArray(configuredSplitStores) && configuredSplitStores.length) {
      return configuredSplitStores.map((store, index) => {
        const split = typeof store === 'string' ? { storeName: store, status: '已匹配' } : store;
        const status = split.status || '已匹配';
        const splitStoreName = split.storeName || `待识别门店${index + 1}`;
        return {
          fileName: split.fileName || this.getSingleStoreExcelName(`${splitStoreName}-销售明细.xlsx`, splitStoreName),
          sourceFileName: split.sourceFileName || attachment.sourceExcelName || String(attachment.name || '多门店销售明细.zip')
            .replace(/-?销售明细包\.zip$/i, '-多门店销售明细.xlsx')
            .replace(/\.zip$/i, '.xlsx'),
          storeName: split.storeName || '—',
          storeCode: split.storeCode || split.rawStoreCode || '—',
          status,
          tone: status === '驳回' ? 'danger' : /未匹配|重复/.test(status) ? 'warning' : 'success',
          reason: split.reason || '',
          businessNode: split.businessNode || split.currentNode || '',
          currentNode: split.currentNode || '',
          workflowStatus: split.workflowStatus || '',
          lastAction: split.lastAction || '',
          previewKind: 'source',
          emailId: inboxItem.id,
          attachmentIndex,
          zipIndex: index,
          sort: index
        };
      });
    }

    const matchedRows = this.data
      .filter(row => String(row.sourceEmailId || row.id) === String(inboxItem.id))
      .filter(row => this.getMatchedRowSourceAttIndex(row, inboxItem) === attachmentIndex)
      .filter(row => !String(row.status || '').includes('已归档'))
      .slice(0, 4)
      .map((row, index) => {
        const storeName = this.getLocalizedText(row.storeName || row.rawStoreName || row.fileName || attachment.name);
        const workflowStatus = row.workflowStatus || row.qualityStatus || row.status || '已匹配';
        return {
          fileName: this.getSingleStoreExcelName(row.rawStoreName || row.fileName || attachment.name, storeName),
          storeName,
          storeCode: row.storeCode || row.rawStoreCode || '—',
          status: workflowStatus,
          tone: /驳回|失败|作废|异常/.test(workflowStatus) ? 'danger' : /未匹配|重复|待|处理中/.test(workflowStatus) ? 'warning' : 'success',
          reason: row.reason || row.aiNote || row.lastAction || '',
          businessNode: row.businessNode || row.currentNode || row.workflowNode || '',
          currentNode: row.currentNode || '',
          workflowStatus,
          lastAction: row.lastAction || '',
          previewKind: 'matched',
          rowId: row.id,
          sort: index
        };
      });

    const stashRows = this.getStashSourceRows()
      .filter(item => String(item.row?.sourceEmailId || '') === String(inboxItem.id))
      .filter(item => Number(item.row?.sourceAttIdx) === attachmentIndex)
      .slice(0, 4)
      .map((item, index) => {
        const storeName = item.row?.storeName || attachment.name;
        const workflowStatus = item.row?.workflowStatus || item.row?.qualityStatus || item.row?.status || '未匹配';
        return {
          fileName: this.getSingleStoreExcelName(storeName, storeName),
          storeName,
          storeCode: item.row?.storeCode || item.row?.rawStoreCode || '—',
          status: workflowStatus,
          tone: /驳回|失败|作废|异常/.test(workflowStatus) ? 'danger' : 'warning',
          reason: item.row?.reason || item.row?.aiNote || item.row?.lastAction || '',
          businessNode: item.row?.businessNode || item.row?.currentNode || item.row?.workflowNode || '',
          currentNode: item.row?.currentNode || '',
          workflowStatus,
          lastAction: item.row?.lastAction || '',
          previewKind: 'stash',
          stashKey: item.key,
          sort: matchedRows.length + index
        };
      });

    const rows = [...matchedRows, ...stashRows];
    if (rows.length) return rows;

    const fallbackStore = this.getLocalizedText(context.row?.storeName || attachment.name || inboxItem.emailSubject || '单门店数据');
    const isZip = /\.zip$/i.test(attachment.name || '');
    const fallbackStatus = context.row?.workflowStatus || context.row?.qualityStatus || context.row?.status || '已匹配';
    return [{
      fileName: isZip ? this.getZipAttachmentFiles(inboxItem, attachment)[0]?.name || '门店销售明细.xlsx' : this.getSingleStoreExcelName(attachment.name, fallbackStore),
      storeName: fallbackStore,
      storeCode: context.row?.storeCode || context.row?.rawStoreCode || '—',
      status: fallbackStatus,
      tone: /驳回|失败|作废|异常/.test(fallbackStatus) ? 'danger' : /未匹配|重复|待|处理中/.test(fallbackStatus) ? 'warning' : 'success',
      reason: context.row?.reason || context.row?.aiNote || context.row?.lastAction || '',
      businessNode: context.row?.businessNode || context.row?.currentNode || context.row?.workflowNode || '',
      currentNode: context.row?.currentNode || '',
      workflowStatus: fallbackStatus,
      lastAction: context.row?.lastAction || '',
      previewKind: 'source',
      emailId: inboxItem.id,
      attachmentIndex,
      zipIndex: 0,
      sort: 0
    }];
  },

  renderStoreSplitRows(rows = []) {
    if (!rows.length) return '';
    return `
      <div class="mt-3 rounded-lg border border-blue-100 bg-white overflow-hidden">
        <div class="flex items-center justify-between bg-blue-50/70 px-3 py-2">
          <span class="text-xs font-bold text-[#1d2129]">提取结果</span>
          <span class="text-[11px] font-medium text-[#86909c]">单门店单 Excel</span>
        </div>
        <div class="divide-y divide-gray-100">
          ${rows.map(row => {
            const statusClass = row.tone === 'danger'
              ? 'bg-red-50 text-red-600 border-red-100'
              : row.tone === 'warning'
                ? 'bg-amber-50 text-amber-700 border-amber-100'
                : 'bg-green-50 text-green-700 border-green-100';
            return `
              <div class="grid grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_72px] items-center gap-3 px-3 py-2.5 text-xs">
                <button type="button"
                  class="store-split-preview-btn min-w-0 flex items-center gap-2 text-left text-brand hover:text-blue-700 hover:underline"
                  data-preview-kind="${this.escapeHtml(row.previewKind || '')}"
                  data-row-id="${this.escapeHtml(row.rowId || '')}"
                  data-stash-key="${this.escapeHtml(row.stashKey || '')}"
                  data-email-id="${this.escapeHtml(row.emailId || '')}"
                  data-att-idx="${typeof row.attachmentIndex === 'number' ? row.attachmentIndex : ''}"
                  data-zip-index="${typeof row.zipIndex === 'number' ? row.zipIndex : ''}"
                  title="${this.escapeHtml(row.fileName)}">
                  <i class="fa-solid fa-file-excel shrink-0 text-green-600"></i>
                  <span class="truncate">${this.escapeHtml(row.fileName)}</span>
                </button>
                <div class="truncate font-medium text-[#4e5969]" title="${this.escapeHtml(row.storeName)}">${this.escapeHtml(row.storeName)}</div>
                <span class="justify-self-end rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass}">${this.escapeHtml(row.status)}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  buildDocumentSplitGroups(context = {}) {
    const inboxItem = context.inboxItem;
    if (!inboxItem) return [];
    const attachments = inboxItem.attachments || [];
    const selectedAttachment = context.attachment;
    const selectedIndex = typeof context.attachmentIndex === 'number'
      ? context.attachmentIndex
      : attachments.indexOf(selectedAttachment);
    const selectedGroupId = selectedAttachment?.sourceGroupId || '';
    const selectedName = this.normalizeRetryFileName(selectedAttachment?.name || '');
    const candidates = attachments
      .map((attachment, attachmentIndex) => ({ attachment, attachmentIndex }))
      .filter(({ attachment }) => {
        if (!selectedAttachment) return true;
        if (selectedGroupId) return attachment.sourceGroupId === selectedGroupId;
        return this.normalizeRetryFileName(attachment.name) === selectedName;
      });
    const groupMap = new Map();

    candidates.forEach(({ attachment, attachmentIndex }) => {
      const groupKey = attachment.sourceGroupId || `${inboxItem.id}-${this.normalizeRetryFileName(attachment.name) || attachmentIndex}`;
      if (!groupMap.has(groupKey)) {
        groupMap.set(groupKey, {
          key: groupKey,
          fileName: attachment.originalFileName || attachment.name || `附件${attachmentIndex + 1}`,
          versions: []
        });
      }
      const group = groupMap.get(groupKey);
      const makeVersion = (versionNumber, splitStores, options = {}) => {
        const hasConfiguredRows = Array.isArray(splitStores) && splitStores.length > 0;
        const cannotSplit = /驳回|校验中/.test(String(attachment.status || '')) && !hasConfiguredRows;
        const rows = cannotSplit
          ? []
          : this.buildAttachmentStoreSplitRows({
              ...context,
              inboxItem,
              attachment,
              attachmentIndex,
              splitStores: hasConfiguredRows ? splitStores : undefined
            });
        group.versions.push({
          number: Number(versionNumber || 1),
          label: Number(versionNumber || 1) === 1 ? '首次上传' : '驳回重传',
          state: options.state || (attachment.isHistorical ? '历史版本' : '当前版本'),
          uploadedAt: options.uploadedAt || attachment.uploadedAt || inboxItem.provideTime || '-',
          status: options.status || attachment.status || '-',
          rows,
          attachmentIndex
        });
      };

      if (attachment.repeatMultiStoreFlow && Array.isArray(attachment.initialSplitStores)) {
        makeVersion(1, attachment.initialSplitStores, {
          state: '历史版本',
          uploadedAt: inboxItem.provideTime,
          status: '部分异常'
        });
        makeVersion(Math.max(2, Number(attachment.version || 2)), attachment.splitStores, {
          state: '当前版本',
          uploadedAt: attachment.uploadedAt || inboxItem.provideTime,
          status: attachment.status || '待处理'
        });
      } else {
        makeVersion(attachment.version || 1, attachment.splitStores);
      }
    });

    return [...groupMap.values()].map(group => ({
      ...group,
      versions: group.versions.sort((a, b) => a.number - b.number)
    }));
  },

  getDocumentBusinessFlowStatus(row = {}) {
    const source = typeof row === 'string' ? { status: row } : (row || {});
    const text = [
      source.businessNode,
      source.currentNode,
      source.workflowStatus,
      source.status,
      source.reason,
      source.lastAction
    ].filter(Boolean).join(' ');
    if (/已入台账|台账|已归档|质量检查通过|质检通过/.test(text)) return '质量检查通过-已入台账';

    const isQualityStage = /质量检查|质检|标准POS|异常列表|提交复核|待复核/.test(text);
    const hasAbnormal = /异常|失败|驳回|重复|未匹配|待处理|处理中|待审核|待复核|作废/.test(text);
    const pendingState = /待审核|待复核/.test(text)
      ? '待审核'
      : /处理中|校验中|检验中|质检中|正在/.test(text)
        ? '处理中'
        : '待处理';

    if (isQualityStage) {
      return hasAbnormal ? `质量检查-异常-${pendingState}` : '质量检查-成功';
    }
    if (!hasAbnormal || /已匹配|匹配成功|正常|已覆盖|已追加|已忽略/.test(text)) return '门店匹配-成功';
    return `门店匹配-异常-${pendingState}`;
  },

  getDocumentBusinessFlowStatusStyle(status = '') {
    if (status === '质量检查通过-已入台账') return 'border-emerald-100 bg-emerald-50 text-emerald-700';
    if (status.includes('待审核')) return 'border-purple-100 bg-purple-50 text-purple-700';
    if (status.includes('处理中')) return 'border-blue-100 bg-blue-50 text-blue-700';
    if (status.includes('待处理')) return 'border-amber-100 bg-amber-50 text-amber-700';
    if (status === '质量检查-成功') return 'border-cyan-100 bg-cyan-50 text-cyan-700';
    if (status === '门店匹配-成功') return 'border-sky-100 bg-sky-50 text-sky-700';
    return 'border-slate-200 bg-slate-50 text-slate-600';
  },

  renderDocumentProcessingSplitSection(context = {}, groups = []) {
    const versions = groups.map(group => {
      const currentVersion = group.versions.find(version => version.state === '当前版本');
      return currentVersion || group.versions[group.versions.length - 1];
    }).filter(Boolean);
    const rows = versions.flatMap(version => version.rows || []);
    const isMultiStore = Boolean(context.attachment?.isMultiStore || rows.length > 1);
    const explanation = (row, businessStatus) => {
      if (businessStatus.includes('异常') && row.reason === '用户主动作废') return '3条异常，等待担当处理';
      if (row.reason) return row.reason;
      if (businessStatus === '门店匹配-成功') return '门店数据已完成匹配';
      if (businessStatus.startsWith('门店匹配-异常')) return '门店匹配异常，等待处理';
      if (businessStatus === '质量检查-成功') return '门店数据已通过质量检查';
      if (businessStatus.startsWith('质量检查-异常')) return '质量检查发现异常，等待处理';
      if (businessStatus === '质量检查通过-已入台账') return '质量检查已通过并写入台账';
      return '-';
    };

    return `
      <section class="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div class="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
          <span class="h-7 w-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center"><i class="fa-solid fa-code-branch text-xs"></i></span>
          <h4 class="text-sm font-extrabold text-[#1d2129]">提取结果</h4>
        </div>
        ${isMultiStore && rows.length ? `
          <div class="overflow-x-auto">
            <div class="min-w-[760px]">
              <div class="grid grid-cols-[minmax(0,1fr)_110px_minmax(210px,1.2fr)_minmax(0,1.35fr)] gap-3 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-[#86909c]">
                <span>门店名称</span><span>门店编码</span><span>状态</span><span>说明</span>
              </div>
              <div class="divide-y divide-gray-100">
                ${rows.map(row => {
                  const businessStatus = this.getDocumentBusinessFlowStatus(row);
                  return `<div class="grid grid-cols-[minmax(0,1fr)_110px_minmax(210px,1.2fr)_minmax(0,1.35fr)] items-center gap-3 px-5 py-3 text-xs">
                    <button type="button" class="store-split-preview-btn min-w-0 truncate text-left font-medium text-brand hover:underline"
                      data-preview-kind="${this.escapeHtml(row.previewKind || '')}" data-row-id="${this.escapeHtml(row.rowId || '')}"
                      data-stash-key="${this.escapeHtml(row.stashKey || '')}" data-email-id="${this.escapeHtml(row.emailId || context.inboxItem?.id || '')}"
                      data-att-idx="${typeof row.attachmentIndex === 'number' ? row.attachmentIndex : (context.attachmentIndex || 0)}"
                      data-zip-index="${typeof row.zipIndex === 'number' ? row.zipIndex : 0}"
                      title="预览 ${this.escapeHtml(row.storeName || '—')}">${this.escapeHtml(row.storeName || '—')}</button>
                    <span class="truncate font-mono text-[#4e5969]">${this.escapeHtml(row.storeCode || '—')}</span>
                    <span class="justify-self-start whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${this.getDocumentBusinessFlowStatusStyle(businessStatus)}">${this.escapeHtml(businessStatus)}</span>
                    <span class="leading-5 text-[#4e5969]">${this.escapeHtml(explanation(row, businessStatus))}</span>
                  </div>`;
                }).join('')}
              </div>
            </div>
          </div>` : `
          <div class="px-5 py-7 text-center text-sm text-[#86909c]">
            上传文件为单门店POS表，无需提取
          </div>`}
      </section>`;
  },

  renderDocumentSplitResultSection(groups = []) {
    const cn = this.getCurrentLang() === 'cn';
    const splitGroups = groups.filter(group =>
      Array.isArray(group?.versions)
      && group.versions.some(version => Array.isArray(version?.rows) && version.rows.length > 1)
    );
    if (!splitGroups.length) return '';
    const statusClass = (row = {}) => {
      if (row.tone === 'danger' || /驳回|失败/.test(row.status || '')) return 'bg-red-50 text-red-600 border-red-100';
      if (row.tone === 'warning' || /未匹配|重复|待处理/.test(row.status || '')) return 'bg-amber-50 text-amber-700 border-amber-100';
      return 'bg-green-50 text-green-700 border-green-100';
    };
    const reasonText = (row = {}) => row.reason || (
      row.status === '已匹配' ? '已匹配门店主数据'
        : row.status === '未匹配' ? '未匹配到门店主数据'
          : row.status === '重复' ? '历史版本中该门店数据已流转'
            : row.status === '驳回' ? '拆分数据不满足流转条件'
              : '-'
    );
    return `
      <section class="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
        <div class="flex items-center justify-between gap-3 mb-4">
          <div class="flex items-center gap-2">
            <span class="h-7 w-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <i class="fa-solid fa-code-branch text-xs"></i>
            </span>
            <h4 class="text-sm font-extrabold text-[#1d2129]">${cn ? '提取结果' : '추출 결과'}</h4>
          </div>
          <span class="text-xs font-medium text-[#86909c]">${cn ? '多门店 Excel 拆分' : '다중 매장 Excel 분할'}</span>
        </div>
        <div class="space-y-4">
            ${splitGroups.map((group, groupIndex) => {
              const currentIndex = Math.max(0, group.versions.findIndex(version => version.state === '当前版本'));
              const activeIndex = currentIndex >= 0 ? currentIndex : group.versions.length - 1;
              return `
                <div class="overflow-hidden rounded-xl border border-gray-100 bg-slate-50/60">
                  <div class="border-b border-gray-100 bg-white px-4 py-3">
                    <div class="flex min-w-0 items-center gap-2">
                      <i class="fa-solid fa-file-excel shrink-0 text-green-600"></i>
                      <span class="truncate text-sm font-semibold text-[#1d2129]" title="${this.escapeHtml(group.fileName)}">${this.escapeHtml(group.fileName)}</span>
                    </div>
                    <div class="mt-3 flex flex-wrap gap-2">
                      ${group.versions.map((version, versionIndex) => `
                        <button type="button"
                          class="document-split-version-tab rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${versionIndex === activeIndex ? 'border-blue-200 bg-blue-50 text-brand' : 'border-gray-200 bg-white text-[#4e5969] hover:border-blue-100 hover:text-brand'}"
                          data-split-group="${groupIndex}"
                          data-split-version="${versionIndex}">
                          V${version.number} ${this.escapeHtml(version.label)}
                          <span class="ml-1 font-medium ${version.state === '历史版本' ? 'text-[#86909c]' : 'text-green-600'}">· ${this.escapeHtml(version.state)}</span>
                        </button>
                      `).join('')}
                    </div>
                  </div>
                  ${group.versions.map((version, versionIndex) => {
                    const counts = version.rows.reduce((result, row) => {
                      result[row.status] = (result[row.status] || 0) + 1;
                      return result;
                    }, {});
                    return `
                      <div class="document-split-version-panel ${versionIndex === activeIndex ? '' : 'hidden'}" data-split-group="${groupIndex}" data-split-version="${versionIndex}">
                        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-100 px-4 py-3 text-xs text-[#86909c]">
                          <span>上传时间：${this.escapeHtml(version.uploadedAt)}</span>
                          <span>拆分数量：<strong class="text-[#1d2129]">${version.rows.length}</strong></span>
                          ${Object.entries(counts).map(([status, count]) => `<span>${this.escapeHtml(status)} <strong class="text-[#1d2129]">${count}</strong></span>`).join('')}
                        </div>
                        ${version.rows.length ? `
                          <div class="overflow-x-auto bg-white">
                            <div class="min-w-[620px]">
                              <div class="grid grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)_80px_minmax(0,1.1fr)] gap-3 bg-slate-50 px-4 py-2 text-[11px] font-semibold text-[#86909c]">
                                <span>单门店文件</span><span>识别门店</span><span>状态</span><span>说明</span>
                              </div>
                              <div class="divide-y divide-gray-100">
                                ${version.rows.map(row => `
                                  <div class="grid grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)_80px_minmax(0,1.1fr)] items-center gap-3 px-4 py-3 text-xs">
                                    <button type="button"
                                      class="store-split-preview-btn min-w-0 flex items-center gap-2 text-left text-brand hover:text-blue-700 hover:underline"
                                      data-preview-kind="${this.escapeHtml(row.previewKind || '')}"
                                      data-row-id="${this.escapeHtml(row.rowId || '')}"
                                      data-stash-key="${this.escapeHtml(row.stashKey || '')}"
                                      data-email-id="${this.escapeHtml(row.emailId || '')}"
                                      data-att-idx="${typeof row.attachmentIndex === 'number' ? row.attachmentIndex : version.attachmentIndex}"
                                      data-zip-index="${typeof row.zipIndex === 'number' ? row.zipIndex : 0}"
                                      title="${this.escapeHtml(row.fileName)}">
                                      <i class="fa-solid fa-file-excel shrink-0 text-green-600"></i>
                                      <span class="truncate">${this.escapeHtml(row.fileName)}</span>
                                    </button>
                                    <div class="min-w-0">
                                      <div class="truncate font-medium text-[#4e5969]" title="${this.escapeHtml(row.storeName)}">${this.escapeHtml(row.storeName)}</div>
                                      <div class="mt-0.5 truncate font-mono text-[11px] text-[#86909c]">${this.escapeHtml(row.storeCode || '—')}</div>
                                    </div>
                                    <span class="justify-self-start rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass(row)}">${this.escapeHtml(row.status)}</span>
                                    <span class="leading-5 text-[#4e5969]">${this.escapeHtml(reasonText(row))}</span>
                                  </div>
                                `).join('')}
                              </div>
                            </div>
                          </div>
                        ` : `
                          <div class="bg-white px-4 py-7 text-center text-sm text-[#86909c]">
                            ${/驳回|失败/.test(version.status || '') ? '文件校验未通过，未生成提取结果' : '暂无提取结果'}
                          </div>
                        `}
                      </div>
                    `;
                  }).join('')}
                </div>
              `;
            }).join('')}
          </div>
      </section>
    `;
  },

  renderDocumentSourceTree({ sourceRows = [], inboxItem = null } = {}) {
    const statusClass = (row = {}) => {
      if (row.tone === 'danger' || /驳回|失败/.test(row.status || '')) return 'bg-red-50 text-red-600 border-red-100';
      if (row.tone === 'warning' || /未匹配|重复|待处理/.test(row.status || '')) return 'bg-amber-50 text-amber-700 border-amber-100';
      return 'bg-green-50 text-green-700 border-green-100';
    };
    const reasonText = (row = {}) => row.reason || (
      row.status === '已匹配' ? '已匹配门店主数据'
        : row.status === '未匹配' ? '未匹配到门店主数据'
          : row.status === '重复' ? '历史版本中该门店数据已流转'
            : row.status === '驳回' ? '拆分数据不满足流转条件' : '-'
    );
    const renderPanel = (sourceRow, sourceFile, panelKey) => `
      <div class="document-source-split-panel hidden border-t border-blue-100 bg-blue-50/30 px-5 py-4" data-panel="${panelKey}">
        <div class="max-h-[270px] overflow-auto rounded-xl border border-gray-100 bg-white">
          <div class="min-w-[560px]">
            <div class="sticky top-0 grid grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)_80px_minmax(0,1.1fr)] gap-3 bg-slate-50 px-4 py-2 text-[11px] font-semibold text-[#86909c]">
              <span>拆分文件</span><span>识别门店</span><span>匹配状态</span><span>处理说明</span>
            </div>
            <div class="divide-y divide-gray-100">
              ${sourceFile.rows.map(row => `
                <div class="grid grid-cols-[minmax(0,1.35fr)_minmax(0,0.9fr)_80px_minmax(0,1.1fr)] items-center gap-3 px-4 py-3 text-xs">
                  <button type="button" class="store-split-preview-btn min-w-0 flex items-center gap-2 text-left text-brand hover:underline"
                    data-preview-kind="${this.escapeHtml(row.previewKind || '')}" data-row-id="${this.escapeHtml(row.rowId || '')}"
                    data-stash-key="${this.escapeHtml(row.stashKey || '')}" data-email-id="${this.escapeHtml(row.emailId || inboxItem?.id || '')}"
                    data-att-idx="${typeof row.attachmentIndex === 'number' ? row.attachmentIndex : sourceRow.attachmentIndex}"
                    data-zip-index="${typeof row.zipIndex === 'number' ? row.zipIndex : 0}" title="${this.escapeHtml(row.fileName)}">
                    <i class="fa-solid fa-file-excel shrink-0 text-green-600"></i><span class="truncate">${this.escapeHtml(row.fileName)}</span>
                  </button>
                  <span class="truncate font-medium text-[#4e5969]">${this.escapeHtml(row.storeName)}</span>
                  <span class="justify-self-start rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusClass(row)}">${this.escapeHtml(row.status)}</span>
                  <span class="leading-5 text-[#4e5969]">${this.escapeHtml(reasonText(row))}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>`;
    const renderExcel = (sourceRow, sourceFile, index, depth = 1) => {
      const panelKey = `${sourceRow.key}-excel-${index}`;
      const isMultiStore = sourceFile.rows.length > 1;
      return `
        <div class="document-source-table-row grid grid-cols-[minmax(0,1.5fr)_145px_90px_86px] items-center gap-4 px-5 py-3" data-source-key="${panelKey}">
          <div class="min-w-0 flex items-center gap-2" style="padding-left:${depth * 24}px">
            <span class="text-gray-300">└</span><i class="fa-solid fa-file-excel shrink-0 text-green-600"></i>
            <span class="min-w-0 flex-1 truncate text-sm font-semibold text-[#1d2129]" title="${this.escapeHtml(sourceFile.fileName)}">${this.escapeHtml(sourceFile.fileName)}</span>
            ${isMultiStore ? '<span class="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600">多门店</span>' : '<span class="shrink-0 rounded bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-500">单门店</span>'}
          </div><span></span><span></span>
          <span>${isMultiStore ? `<button type="button" class="document-source-split-toggle rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand hover:bg-blue-50" data-target="${panelKey}" aria-expanded="false"><span class="document-source-split-label">查看</span><i class="fa-solid fa-chevron-down ml-1 text-[10px]"></i></button>` : '<span class="text-xs text-[#86909c]">-</span>'}</span>
        </div>
        ${isMultiStore ? renderPanel(sourceRow, sourceFile, panelKey) : ''}`;
    };
    return `
      <section class="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div class="flex items-center gap-2 px-5 py-4 border-b border-gray-100"><span class="h-7 w-7 rounded-lg bg-blue-50 text-brand flex items-center justify-center"><i class="fa-solid fa-file-lines text-xs"></i></span><h4 class="text-sm font-extrabold text-[#1d2129]">原始文件</h4></div>
        <div class="overflow-x-auto"><div class="min-w-[620px]">
          <div class="grid grid-cols-[minmax(0,1.5fr)_145px_90px_86px] gap-4 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-[#86909c]"><span>原始文件名称</span><span>上传时间</span><span>上传用户</span><span>提取结果</span></div>
          <div class="divide-y divide-gray-100">
            ${sourceRows.map((sourceRow, rowIndex) => {
              const isZip = /\.zip$/i.test(sourceRow.fileName || '');
              const treeKey = `source-tree-${rowIndex}`;
              const fileMap = sourceRow.rows.reduce((map, row) => {
                const name = row.sourceFileName || String(sourceRow.fileName).replace(/-?销售明细包\.zip$/i, '-多门店销售明细.xlsx').replace(/\.zip$/i, '.xlsx');
                if (!map.has(name)) map.set(name, []);
                map.get(name).push(row);
                return map;
              }, new Map());
              const files = [...fileMap.entries()].map(([fileName, rows], index) => ({ fileName, rows, index }));
              const nestedZipName = String(sourceRow.fileName).replace(/\.zip$/i, '-内部资料.zip');
              return `<div class="document-source-table-group">
                <div class="grid grid-cols-[minmax(0,1.5fr)_145px_90px_86px] items-center gap-4 px-5 py-3.5">
                  ${isZip ? `<button type="button" class="document-source-tree-toggle min-w-0 flex items-center gap-3 text-left" data-tree-target="${treeKey}" aria-expanded="false"><i class="fa-solid fa-chevron-right w-3 text-[10px] text-[#86909c]"></i><span class="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center"><i class="fa-solid fa-file-zipper"></i></span><span class="min-w-0"><span class="block truncate text-sm font-semibold text-brand">${this.escapeHtml(sourceRow.fileName)}</span><span class="text-[11px] text-[#86909c]">ZIP · ${files.length}个文件</span></span></button>` : `<button type="button" class="doc-fallback-source-trigger min-w-0 flex items-center gap-3 text-left"><i class="fa-solid fa-file-excel text-green-600"></i><span class="truncate text-sm font-semibold text-brand">${this.escapeHtml(sourceRow.fileName)}</span></button>`}
                  <span class="text-xs text-[#4e5969]">${this.escapeHtml(sourceRow.uploadedAt)}</span><span class="text-xs font-medium text-[#4e5969]">${this.escapeHtml(sourceRow.uploadUser)}</span><span class="text-xs text-[#86909c]">-</span>
                </div>
                ${isZip ? `<div class="document-source-tree-children hidden border-t border-gray-100 bg-slate-50/40" data-tree="${treeKey}">${files.length ? renderExcel(sourceRow, files[0], 0, 1) : '<div class="px-10 py-4 text-xs text-[#86909c]">压缩包内无可识别文件</div>'}${files.length > 1 ? `<div class="document-source-nested-zip"><div class="grid grid-cols-[minmax(0,1.5fr)_145px_90px_86px] items-center gap-4 px-5 py-3"><button type="button" class="document-source-tree-toggle flex min-w-0 items-center gap-2 text-left text-sm font-semibold text-[#4e5969]" style="padding-left:24px" data-tree-target="${treeKey}-nested" aria-expanded="false"><i class="fa-solid fa-chevron-right w-3 text-[10px]"></i><i class="fa-solid fa-file-zipper text-amber-500"></i><span class="truncate">${this.escapeHtml(nestedZipName)}</span></button><span></span><span></span><span class="text-xs text-[#86909c]">-</span></div><div class="document-source-tree-children hidden" data-tree="${treeKey}-nested">${files.slice(1).map((file, index) => renderExcel(sourceRow, file, index + 1, 2)).join('')}</div></div>` : ''}</div>` : (files[0] ? renderExcel(sourceRow, files[0], 0, 0) : '')}
              </div>`;
            }).join('')}
          </div>
          <div class="document-source-split-shared-container hidden border-t border-blue-100"></div>
        </div></div>
      </section>`;
  },

  renderDocumentSourceTable(context = {}, groups = [], fallbackFileName = '') {
    const inboxItem = context.inboxItem;
    const row = context.row || {};
    const fallbackUploadedAt = this.formatLifecycleDate(
      context.attachment?.uploadedAt
      || inboxItem?.provideTime
      || row.receivedAt
      || row.uploadedAt
      || row.uploadTime
      || row.createdAt
      || row.updatedAt
      || row.qualityUpdatedAt
      || this.getLifecycleBaseTime(context)
    );
    const reasonText = (row = {}) => row.reason || (
      row.status === '已匹配' ? '已匹配门店主数据'
        : row.status === '未匹配' ? '未匹配到门店主数据'
          : row.status === '重复' ? '历史版本中该门店数据已流转'
            : row.status === '驳回' ? '拆分数据不满足流转条件'
              : '-'
    );
    const statusClass = (row = {}) => {
      if (row.tone === 'danger' || /驳回|失败/.test(row.status || '')) return 'bg-red-50 text-red-600 border-red-100';
      if (row.tone === 'warning' || /未匹配|重复|待处理/.test(row.status || '')) return 'bg-amber-50 text-amber-700 border-amber-100';
      return 'bg-green-50 text-green-700 border-green-100';
    };
    const sourceRows = groups.length ? groups.flatMap((group, groupIndex) =>
      group.versions.map((version, versionIndex) => ({
        key: `source-${groupIndex}-${versionIndex}`,
        fileName: group.fileName,
        attachmentIndex: version.attachmentIndex,
        uploadedAt: version.uploadedAt || inboxItem?.provideTime || fallbackUploadedAt,
        uploadUser: inboxItem?.provider || row.uploadUser || row.uploader || '系统',
        version,
        rows: version.rows || []
      }))
    ) : [{
      key: 'source-fallback',
      fileName: fallbackFileName || 'POS原始数据.xlsx',
      attachmentIndex: typeof context.attachmentIndex === 'number' ? context.attachmentIndex : 0,
      uploadedAt: context.attachment?.uploadedAt || inboxItem?.provideTime || fallbackUploadedAt,
      uploadUser: inboxItem?.provider || row.uploadUser || row.uploader || '系统',
      version: null,
      rows: []
    }];

    const fileCandidates = [
      row.fileName,
      row.currentFileName,
      context.sourceFileName,
      fallbackFileName,
      context.attachment?.name,
      ...sourceRows.flatMap(sourceRow => [
        sourceRow.fileName,
        ...sourceRow.rows.flatMap(splitRow => [splitRow.sourceFileName, splitRow.fileName])
      ])
    ].filter(Boolean);
    const originalExcelName = fileCandidates.find(name => /\.xlsx?$/i.test(String(name)))
      || this.getSingleStoreExcelName(fallbackFileName || row.storeName || 'POS原始数据');
    const uploadedAt = sourceRows[0]?.uploadedAt || fallbackUploadedAt;
    const uploadUser = sourceRows[0]?.uploadUser || inboxItem?.provider || row.uploadUser || row.uploader || '系统';
    const explicitParentFileName = context.parentFileName
      || row.parentFileName
      || row.parentSourceFileName
      || row.sourceArchiveName;
    const attachmentName = String(context.attachment?.name || '');
    const parentFileName = explicitParentFileName
      || (/\.zip$/i.test(attachmentName) && attachmentName !== originalExcelName ? attachmentName : '-');
    const batchNumber = context.batchNo
      || context.batchNumber
      || row.batchNo
      || row.batchNumber
      || row.batchId
      || inboxItem?.batchNo
      || inboxItem?.batchNumber
      || this.getInboxBatchNumber({ provideTime: uploadedAt });
    const attachmentIndex = typeof context.attachmentIndex === 'number' ? context.attachmentIndex : 0;
    const zipIndexAttr = typeof row.sourceZipIndex === 'number' ? ` data-zip-index="${row.sourceZipIndex}"` : '';
    const fileTrigger = inboxItem
      ? `<button type="button" class="doc-source-attachment-trigger min-w-0 flex items-center gap-3 text-left" data-email-id="${this.escapeHtml(inboxItem.id)}" data-att-idx="${attachmentIndex}"${zipIndexAttr}>
          <span class="h-8 w-8 shrink-0 rounded-lg bg-green-50 text-green-600 flex items-center justify-center"><i class="fa-solid fa-file-excel text-sm"></i></span>
          <span class="min-w-0 truncate text-sm font-semibold text-brand hover:underline" title="${this.escapeHtml(originalExcelName)}">${this.escapeHtml(originalExcelName)}</span>
        </button>`
      : `<button type="button" class="doc-fallback-source-trigger min-w-0 flex items-center gap-3 text-left">
          <span class="h-8 w-8 shrink-0 rounded-lg bg-green-50 text-green-600 flex items-center justify-center"><i class="fa-solid fa-file-excel text-sm"></i></span>
          <span class="min-w-0 truncate text-sm font-semibold text-brand hover:underline" title="${this.escapeHtml(originalExcelName)}">${this.escapeHtml(originalExcelName)}</span>
        </button>`;
    const matchedParentAttachmentIndex = inboxItem
      ? (inboxItem.attachments || []).findIndex(candidate => String(candidate.name || '') === String(parentFileName))
      : -1;
    const parentAttachmentIndex = matchedParentAttachmentIndex >= 0
      ? matchedParentAttachmentIndex
      : (/\.zip$/i.test(attachmentName) ? attachmentIndex : -1);
    const parentAttachment = parentAttachmentIndex >= 0 ? inboxItem?.attachments?.[parentAttachmentIndex] : null;
    const parentZipFiles = parentAttachment ? this.getZipAttachmentFiles(inboxItem, parentAttachment) : [];
    const matchedCurrentZipIndex = parentZipFiles.findIndex(file => String(file.name || '') === String(originalExcelName));
    const currentParentZipIndex = typeof row.sourceZipIndex === 'number'
      ? row.sourceZipIndex
      : Math.max(0, matchedCurrentZipIndex);
    const parentFileTrigger = parentFileName !== '-'
      && /\.zip$/i.test(parentFileName)
      && inboxItem
      && parentAttachment
      ? `<button type="button" class="doc-parent-zip-trigger min-w-0 break-all text-left text-sm font-semibold text-brand hover:underline"
          data-email-id="${this.escapeHtml(inboxItem.id)}" data-att-idx="${parentAttachmentIndex}"
          data-current-zip-index="${currentParentZipIndex}"
          title="查看 ${this.escapeHtml(parentFileName)} 内的文件">${this.escapeHtml(parentFileName)}</button>`
      : `<span class="min-w-0 break-all text-sm font-medium text-[#1d2129]" title="${this.escapeHtml(parentFileName)}">${this.escapeHtml(parentFileName)}</span>`;

    const isInboxDocument = /文件箱|收件箱|받은 편지함/.test(`${context.moduleName || ''} ${context.currentNode || ''}`);
    if (!isInboxDocument) {
      const moduleTradeName = (context.moduleFields || []).find(field => /交易处名称/.test(field.label || ''))?.value;
      const tradeName = this.getLocalizedText(context.tradeName
        || row.orionTradeName
        || row.tradeName
        || row.orionStoreName
        || moduleTradeName
        || row.storeName
        || row.customerStoreName
        || '-');
      const businessParentFileName = context.parentFileName
        || row.parentFileName
        || row.parentSourceFileName
        || row.sourceArchiveName
        || context.sourceFileName
        || row.sourceFileName
        || context.attachment?.name
        || originalExcelName
        || '-';
      const extractionTime = context.extractionTime
        || context.extractedAt
        || row.extractionTime
        || row.extractedAt
        || row.splitAt
        || context.attachment?.extractedAt
        || context.attachment?.processedAt
        || sourceRows[0]?.version?.extractedAt
        || uploadedAt
        || '-';
      const businessParentTrigger = inboxItem && context.attachment
        ? `<button type="button" class="doc-source-attachment-trigger min-w-0 break-all text-left text-sm font-semibold text-brand hover:underline"
            data-email-id="${this.escapeHtml(inboxItem.id)}" data-att-idx="${attachmentIndex}"${zipIndexAttr}
            title="预览 ${this.escapeHtml(businessParentFileName)}">${this.escapeHtml(businessParentFileName)}</button>`
        : `<button type="button" class="doc-fallback-source-trigger min-w-0 break-all text-left text-sm font-semibold text-brand hover:underline"
            title="预览 ${this.escapeHtml(businessParentFileName)}">${this.escapeHtml(businessParentFileName)}</button>`;
      return `
        <section class="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
          <div class="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
            <span class="h-7 w-7 rounded-lg bg-blue-50 text-brand flex items-center justify-center"><i class="fa-solid fa-file-lines text-xs"></i></span>
            <h4 class="text-sm font-extrabold text-[#1d2129]">单据信息</h4>
          </div>
          <div class="divide-y divide-gray-100 px-5">
            <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
              <span class="text-sm font-medium text-[#86909c]">交易处名称</span>
              <button type="button" class="doc-trade-name-trigger min-w-0 break-all text-left text-sm font-semibold text-brand hover:underline"
                title="查看 ${this.escapeHtml(tradeName)}">${this.escapeHtml(tradeName)}</button>
            </div>
            <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
              <span class="text-sm font-medium text-[#86909c]">原始文件</span>
              <div class="min-w-0">${businessParentTrigger}</div>
            </div>
            <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
              <span class="text-sm font-medium text-[#86909c]">提取时间</span>
              <span class="text-sm text-[#1d2129]">${this.escapeHtml(extractionTime)}</span>
            </div>
          </div>
        </section>`;
    }

    return `
      <section class="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div class="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
          <span class="h-7 w-7 rounded-lg bg-blue-50 text-brand flex items-center justify-center"><i class="fa-solid fa-file-lines text-xs"></i></span>
          <h4 class="text-sm font-extrabold text-[#1d2129]">原始文件</h4>
        </div>
        <div class="divide-y divide-gray-100 px-5">
          <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
            <span class="pt-1 text-sm font-medium text-[#86909c]">文件名称</span>
            <div class="min-w-0">${fileTrigger}</div>
          </div>
          <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
            <span class="text-sm font-medium text-[#86909c]">父级文件名称</span>
            <div class="min-w-0">${parentFileTrigger}</div>
          </div>
          <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
            <span class="text-sm font-medium text-[#86909c]">上传时间</span>
            <span class="text-sm text-[#1d2129]">${this.escapeHtml(uploadedAt || '-')}</span>
          </div>
          <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
            <span class="text-sm font-medium text-[#86909c]">上传用户</span>
            <span class="text-sm font-medium text-[#1d2129]">${this.escapeHtml(uploadUser || '-')}</span>
          </div>
          <div class="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-5 py-3.5">
            <span class="text-sm font-medium text-[#86909c]">批次号</span>
            <span class="font-mono text-sm text-[#1d2129]">${this.escapeHtml(batchNumber || '-')}</span>
          </div>
        </div>
      </section>`;
  },

  showParentZipFileDialog(inboxItem, attachment, currentZipIndex = 0) {
    if (!inboxItem || !attachment) return;
    document.querySelector('.parent-zip-file-dialog')?.remove();
    this.showInboxAttachmentPreview(inboxItem, attachment, -1);
  },

  getFileCheckLogStatus(statusText = '') {
    const text = String(statusText || '');
    if (/校验中|检验中/.test(text)) return '校验中';
    if (/驳回|失败/.test(text)) return '驳回';
    if (/待处理|暂存/.test(text)) return text;
    if (/归档/.test(text)) return '已归档';
    return '正常';
  },

  isDuplicatePendingLog(context = {}) {
    const row = context.row || {};
    const attachment = context.attachment || {};
    const statusText = context.statusText || row.status || attachment.status || '';
    const reason = [
      attachment.rejectReason,
      row.reason,
      row.aiNote,
      context.logAction
    ].filter(Boolean).join(' ');
    return String(statusText).includes('待处理') && /重复|覆盖|忽略|A门店|B门店/.test(reason);
  },

  getLifecycleExceptionSource(row = {}) {
    if (typeof QAView === 'undefined' || !Array.isArray(QAView.data)) return null;
    const candidates = QAView.data.filter((item) => row.storeCode
      ? item.storeCode === row.storeCode
      : item.storeName && item.storeName === row.storeName);
    return candidates.find((item) => item.approvedBy || item.workflowStatus === '已通过') || null;
  },

  buildUpstreamLifecycleLogs(context = {}, options = {}) {
    const logs = [];
    const row = context.row || {};
    const inboxItem = context.inboxItem;
    const attachment = context.attachment;
    const provideTime = inboxItem?.provideTime || attachment?.uploadedAt || row.uploadTime || row.createdAt || row.updatedAt || '-';
    const updateTime = row.updatedAt || row.qualityUpdatedAt || row.lastOperatedAt || provideTime;
    const fromUnmatched = row.matchSource === 'from-unmatched'
      || row.entrySource === 'UNMATCHED_VALIDATED'
      || row.sourceModule === 'INGESTION_UNMATCHED';

    logs.push(this.createLifecycleLog(
      '文件收取',
      '已接收',
      '文件子单据已进入文件箱',
      attachment?.uploadedAt || provideTime,
      'info',
      row.uploadedBy || inboxItem?.provider || '系统'
    ));
    if (attachment && this.isDuplicateAttachment(attachment)) {
      const uploadedAt = this.parseLifecycleDate(attachment.uploadedAt || provideTime);
      const recordedHandledAt = this.parseLifecycleDate(attachment.duplicateHandledAt);
      const timeSeed = [...String(attachment.name || '')]
        .reduce((total, char) => (total + char.charCodeAt(0)) % 600, 0);
      const simulatedHandledAt = uploadedAt
        ? new Date(uploadedAt.getTime() + (6 * 60 + 35 + timeSeed) * 1000)
        : updateTime;
      const handledAt = recordedHandledAt && (!uploadedAt || recordedHandledAt.getTime() > uploadedAt.getTime())
        ? recordedHandledAt
        : simulatedHandledAt;
      logs.push(this.createLifecycleLog(
        '重复处理',
        '已处理',
        '重复 → 覆盖',
        handledAt,
        'success',
        attachment.duplicateHandledBy || inboxItem?.provider || row.lastOperatorName || '操作用户'
      ));
    }
    logs.push(this.createLifecycleLog(
      '文件校验',
      '正常',
      '文件结构、格式与内容校验通过',
      row.fileValidatedAt || provideTime,
      'success',
      '系统'
    ));

    if (attachment?.isMultiStore || row.sourceEmailId || options.includeSplit) {
      logs.push(this.createLifecycleLog(
        '单门店拆分',
        '已完成',
        '文件已按门店拆分为独立的单门店数据',
        row.splitAt || provideTime,
        'success',
        '系统'
      ));
    }

    if (fromUnmatched) {
      logs.push(this.createLifecycleLog(
        '门店匹配',
        '未匹配',
        row.initialMatchReason || '原始门店信息未匹配到客户门店主数据',
        row.initialMatchedAt || provideTime,
        'warning',
        '系统'
      ));
      logs.push(this.createLifecycleLog(
        '数据流转',
        '已进入',
        '文件箱 → 单门店未匹配数据',
        row.unmatchedEnteredAt || provideTime,
        'info',
        '系统'
      ));
      if (row.rejectNote || row.salesSubmitNote || row.matchCorrectionNote) {
        logs.push(this.createLifecycleLog(
          '数据修正',
          '已处理',
          row.matchCorrectionNote || row.salesSubmitNote || row.rejectNote || '已补全或修正门店映射信息',
          row.salesSubmittedAt || row.lastOperatedAt || updateTime,
          'info',
          row.salesSubmittedBy || row.lastOperatorName || '营业担当'
        ));
      }
      logs.push(this.createLifecycleLog(
        '提交复核',
        '待校验',
        row.salesSubmitNote || '修正后的门店信息已提交校验',
        row.salesSubmittedAt || row.promotedAt || updateTime,
        'info',
        row.salesSubmittedBy || row.lastOperatorName || '营业担当'
      ));
      logs.push(this.createLifecycleLog(
        'POS复核',
        '已通过',
        '修正后的门店信息已通过主数据校验',
        row.promotedAt || updateTime,
        'success',
        row.promotedBy || 'POS担当'
      ));
      logs.push(this.createLifecycleLog(
        '数据流转',
        '已进入',
        '单门店未匹配数据 → 单门店已匹配数据',
        row.promotedAt || updateTime,
        'success',
        row.promotedBy || 'POS担当'
      ));
    } else {
      logs.push(this.createLifecycleLog(
        '门店匹配',
        '已匹配',
        '原始门店已匹配到客户门店主数据',
        row.matchedAt || provideTime,
        'success',
        '系统'
      ));
      logs.push(this.createLifecycleLog(
        '数据流转',
        '已进入',
        '文件箱 → 单门店已匹配数据',
        row.matchedAt || provideTime,
        'success',
        '系统'
      ));
    }

    return logs;
  },

  appendQualityLifecycleLogs(logs, row = {}, route = '标准POS', options = {}) {
    const updateTime = row.qualityUpdatedAt || row.updatedAt || row.lastOperatedAt || '-';
    const checkedAt = this.parseLifecycleDate(updateTime);
    const submittedAt = row.qualitySubmittedAt
      || (checkedAt ? new Date(checkedAt.getTime() - 60 * 1000) : updateTime);
    logs.push(this.createLifecycleLog(
      '提交质量检查',
      '已提交',
      '当前门店数据已提交质量检查',
      submittedAt,
      'info',
      row.qualitySubmittedBy || row.approvedBy || row.lastOperatorName || 'POS担当'
    ));
    logs.push(this.createLifecycleLog(
      '质量检查',
      options.exception ? '发现异常' : '已通过',
      options.exception
        ? (row.aiJudgment || row.aiNote || '质量检查发现字段级、数据级或产品级异常')
        : (row.aiNote || '规则与AI校验通过'),
      updateTime,
      options.exception ? 'warning' : 'success',
      '系统'
    ));
    logs.push(this.createLifecycleLog(
      '数据流转',
      '已进入',
      options.exception
        ? '单门店已匹配数据 → 异常数据'
        : `质量检查 → ${route}`,
      updateTime,
      options.exception ? 'warning' : 'success',
      '系统'
    ));
  },

  buildDocumentDetailLogs(context = {}) {
    const cn = this.getCurrentLang() === 'cn';
    if (!cn) {
      return this.buildLegacyDocumentDetailLogs(context);
    }

    const logs = [];
    const inboxItem = context.inboxItem;
    const row = context.row || {};
    const attachment = context.attachment;
    const moduleName = context.moduleName || '';
    const currentNode = context.currentNode || '';
    const statusText = context.statusText || row.status || attachment?.status || '-';
    const provideTime = inboxItem?.provideTime || attachment?.uploadedAt || row.uploadTime || row.updatedAt || row.createdAt || '-';
    const updateTime = row.updatedAt || provideTime;
    const fileStatus = this.getFileCheckLogStatus(statusText);

    const addFileReceived = () => {
      logs.push(this.createLifecycleLog(
        '文件收取',
        '已接收',
        '文件已进入文件箱',
        attachment?.uploadedAt || provideTime,
        'info'
      ));
    };

    const addFileCheck = (status = fileStatus, action = '') => {
      const defaultAction = status === '校验中'
        ? '系统正在解析文件结构、格式与内容'
        : status === '驳回'
          ? (attachment?.rejectReason || row.reason || row.aiNote || '文件校验未通过')
          : status === '待处理'
            ? (attachment?.rejectReason || row.reason || '文件存在重复或待确认事项')
            : status === '暂存'
              ? '文件可读，但门店信息需要补全'
              : status === '已归档'
                ? '文件被识别为非POS数据，已归档'
                : '文件可读，格式与内容校验通过';
      logs.push(this.createLifecycleLog('文件校验', status, action || defaultAction, updateTime));
    };

    const addStoreMatch = (status, action = '') => {
      logs.push(this.createLifecycleLog(
        '门店匹配',
        status,
        action || (status === '已匹配'
          ? '原始门店已匹配到客户门店'
          : status === '未匹配'
            ? '原始门店未匹配到客户门店，等待补全'
            : '门店匹配信息待确认'),
        updateTime
      ));
    };

    const addQualityCheck = (status, action = '') => {
      logs.push(this.createLifecycleLog(
        '质检',
        status,
        action || (status === '已完成'
          ? (row.aiNote || '规则与AI校验完成')
          : status === '发现异常'
            ? (row.aiNote || '质检发现字段级、数据级或产品级异常')
            : status === '质检中'
              ? '系统正在执行质量校验'
              : '等待进入质量检查'),
        updateTime
      ));
    };

    if (/台账|汇总/.test(moduleName || currentNode)) {
      logs.push(...this.buildUpstreamLifecycleLogs(context));
      const exceptionSource = this.getLifecycleExceptionSource(row);
      this.appendQualityLifecycleLogs(logs, row, '标准POS表', { exception: Boolean(exceptionSource) });
      if (exceptionSource) {
        logs.push(this.createLifecycleLog('异常处理', '处理中', exceptionSource.aiJudgment || '异常数据已进入处理流程', exceptionSource.createdAt || updateTime, 'warning', '系统'));
        if (exceptionSource.salesSubmittedBy) {
          logs.push(this.createLifecycleLog('数据修正', '已处理', exceptionSource.salesSubmitNote || '异常数据已修正', exceptionSource.salesSubmittedAt || updateTime, 'info', exceptionSource.salesSubmittedBy));
          logs.push(this.createLifecycleLog('提交复核', '待复核', '异常数据处理结果已提交复核', exceptionSource.salesSubmittedAt || updateTime, 'info', exceptionSource.salesSubmittedBy));
        }
        logs.push(this.createLifecycleLog('异常整单通过', '已通过', '全部异常项处理完成并通过POS复核', exceptionSource.approvedAt || updateTime, 'success', exceptionSource.approvedBy || 'POS担当'));
        logs.push(this.createLifecycleLog('标准POS生成', '已完成', '根据异常处理后的数据生成标准POS', exceptionSource.approvedAt || updateTime, 'success', '系统'));
        logs.push(this.createLifecycleLog('数据流转', '已进入', '异常数据 → 标准POS表', exceptionSource.approvedAt || updateTime, 'success', exceptionSource.approvedBy || 'POS担当'));
      } else {
        logs.push(this.createLifecycleLog('标准POS生成', '已完成', '质检通过后生成标准POS', updateTime, 'success', '系统'));
      }
      logs.push(this.createLifecycleLog('标准POS复核', '已通过', '标准POS已通过复核', row.approvedAt || updateTime, 'success', row.approvedBy || row.lastOperatorName || 'POS担当'));
      logs.push(this.createLifecycleLog('数据流转', '已进入', '标准POS表 → 标准POS明细', row.ledgerCreatedAt || updateTime, 'success', '系统'));
      logs.push(this.createLifecycleLog('台账入库', '已入账', '标准POS数据通过后已同步进入台账', row.ledgerCreatedAt || updateTime, 'success', row.lastOperatorName || '系统'));
      return logs;
    }

    if (/异常数据/.test(moduleName || currentNode)) {
      logs.push(...this.buildUpstreamLifecycleLogs(context));
      this.appendQualityLifecycleLogs(logs, row, '异常数据', { exception: true });
      logs.push(this.createLifecycleLog('异常处理', '待处理', '异常数据已生成，当前责任人为POS担当', row.createdAt || provideTime, 'warning', '系统'));
      if (/处理中|待复核/.test(statusText) || row.rejectedBy) {
        logs.push(this.createLifecycleLog('异常驳回', '处理中', row.rejectNote || 'POS担当已驳回至营业担当处理', row.rejectedAt || updateTime, 'warning', row.rejectedBy || 'POS担当'));
      }
      if (/待复核/.test(statusText) || row.salesSubmittedBy) {
        logs.push(this.createLifecycleLog('数据修正', '已处理', row.salesSubmitNote || '异常数据已修正', row.salesSubmittedAt || updateTime, 'info', row.salesSubmittedBy || '营业担当'));
        logs.push(this.createLifecycleLog('提交复核', '待复核', '异常数据处理结果已提交复核', row.salesSubmittedAt || updateTime, 'info', row.salesSubmittedBy || '营业担当'));
      }
      if (/已通过/.test(statusText) || row.approvedBy) {
        logs.push(this.createLifecycleLog('异常整单通过', '已通过', '全部异常项处理完成并通过POS复核', row.approvedAt || updateTime, 'success', row.approvedBy || 'POS担当'));
        logs.push(this.createLifecycleLog('标准POS生成', '已完成', '根据异常处理后的数据生成标准POS', row.approvedAt || updateTime, 'success', '系统'));
        logs.push(this.createLifecycleLog('数据流转', '已进入', '异常数据 → 标准POS表', row.approvedAt || updateTime, 'success', row.approvedBy || 'POS担当'));
      }
      return logs;
    }

    if (/质量检查|标准POS/.test(moduleName || currentNode)) {
      logs.push(...this.buildUpstreamLifecycleLogs(context));
      const exceptionSource = this.getLifecycleExceptionSource(row);
      this.appendQualityLifecycleLogs(logs, row, '标准POS表', { exception: Boolean(exceptionSource) });
      if (exceptionSource) {
        logs.push(this.createLifecycleLog('异常处理', '处理中', exceptionSource.aiJudgment || '异常数据已进入处理流程', exceptionSource.createdAt || provideTime, 'warning', '系统'));
        if (exceptionSource.rejectedBy) logs.push(this.createLifecycleLog('异常驳回', '处理中', exceptionSource.rejectNote || 'POS担当已驳回营业处理', exceptionSource.rejectedAt || updateTime, 'warning', exceptionSource.rejectedBy));
        if (exceptionSource.salesSubmittedBy) {
          logs.push(this.createLifecycleLog('数据修正', '已处理', exceptionSource.salesSubmitNote || '异常数据已修正', exceptionSource.salesSubmittedAt || updateTime, 'info', exceptionSource.salesSubmittedBy));
          logs.push(this.createLifecycleLog('提交复核', '待复核', '异常数据处理结果已提交复核', exceptionSource.salesSubmittedAt || updateTime, 'info', exceptionSource.salesSubmittedBy));
        }
        logs.push(this.createLifecycleLog('异常整单通过', '已通过', '全部异常项处理完成并通过POS复核', exceptionSource.approvedAt || updateTime, 'success', exceptionSource.approvedBy || 'POS担当'));
        logs.push(this.createLifecycleLog('标准POS生成', '已完成', '根据异常处理后的数据生成标准POS', exceptionSource.approvedAt || updateTime, 'success', '系统'));
        logs.push(this.createLifecycleLog('数据流转', '已进入', '异常数据 → 标准POS表', exceptionSource.approvedAt || updateTime, 'success', exceptionSource.approvedBy || 'POS担当'));
      } else {
        logs.push(this.createLifecycleLog('标准POS生成', '已完成', '质检通过后生成标准POS', row.createdAt || provideTime, 'success', '系统'));
      }
      logs.push(this.createLifecycleLog('标准POS', '待通过', row.aiNote || '标准POS数据已生成，等待POS担当通过', row.createdAt || provideTime, 'warning', '系统'));
      if (/处理中|待复核/.test(statusText) || row.rejectedBy) {
        logs.push(this.createLifecycleLog('标准POS驳回', '处理中', row.rejectNote || 'POS担当已驳回至营业担当处理', row.rejectedAt || updateTime, 'warning', row.rejectedBy || 'POS担当'));
      }
      if (/待复核/.test(statusText) || row.salesSubmittedBy) {
        logs.push(this.createLifecycleLog('数据修正', '已处理', row.salesSubmitNote || '标准POS数据已修正', row.salesSubmittedAt || updateTime, 'info', row.salesSubmittedBy || '营业担当'));
        logs.push(this.createLifecycleLog('提交复核', '待复核', '标准POS处理结果已提交复核', row.salesSubmittedAt || updateTime, 'info', row.salesSubmittedBy || '营业担当'));
      }
      if (/已通过/.test(statusText) || row.approvedBy) {
        logs.push(this.createLifecycleLog('标准POS复核', '已通过', 'POS担当已通过当前单据', row.approvedAt || updateTime, 'success', row.approvedBy || 'POS担当'));
      }
      return logs;
    }

    if (/暂存|未匹配/.test(moduleName || currentNode)) {
      logs.push(...this.buildUpstreamLifecycleLogs({ ...context, row: { ...row, matchSource: 'from-unmatched' } }).filter((log) =>
        !['提交校验', '门店校验'].includes(log.node)
        && !String(log.action || '').includes('单门店未匹配数据 → 单门店已匹配数据')));
      const rawStoreCode = row.rawStoreCode || row.storeCode || '-';
      const initialFailureReason = rawStoreCode === '-'
        ? '原始门店编码缺失，未找到对应客户门店'
        : '原始门店信息未匹配到客户门店主数据';
      const latestFailureReason = row.rejectNote
        || row.aiNote
        || row.reason
        || '门店组织关系仍不完整，缺少客户门店编码、本部或营业所信息';

      logs.push(this.createLifecycleLog('未匹配数据', '待处理', initialFailureReason, row.createdAt || provideTime, 'warning', '系统'));
      if (/处理中|待复核/.test(statusText) || row.rejectedBy) {
        logs.push(this.createLifecycleLog('POS驳回', '处理中', row.rejectNote || latestFailureReason, row.rejectedAt || updateTime, 'warning', row.rejectedBy || 'POS担当'));
      }
      if (/待复核/.test(statusText) || row.salesSubmittedBy) {
        logs.push(this.createLifecycleLog('提交复核', '待复核', row.salesSubmitNote || '营业担当已提交门店匹配结果', row.salesSubmittedAt || updateTime, 'info', row.salesSubmittedBy || '营业担当'));
      }
      return logs;
    }

    if (/文件箱|收件箱/.test(moduleName || currentNode) && attachment) {
      // 文件箱详情只展示人工动作：上传，以及人工确认后的重复数据处理。
      addFileReceived();
      if (this.isDuplicateAttachment(attachment)) {
        const uploadedAt = this.parseLifecycleDate(attachment.uploadedAt || provideTime);
        const recordedHandledAt = this.parseLifecycleDate(attachment.duplicateHandledAt);
        const timeSeed = [...String(attachment.name || '')]
          .reduce((total, char) => (total + char.charCodeAt(0)) % 600, 0);
        const simulatedHandledAt = uploadedAt
          ? new Date(uploadedAt.getTime() + (6 * 60 + 35 + timeSeed) * 1000)
          : updateTime;
        const handledAt = recordedHandledAt && (!uploadedAt || recordedHandledAt.getTime() > uploadedAt.getTime())
          ? recordedHandledAt
          : simulatedHandledAt;
        logs.push(this.createLifecycleLog(
          '重复处理',
          '已处理',
          '重复 → 覆盖',
          handledAt,
          'success',
          attachment.duplicateHandledBy || inboxItem?.provider || '操作用户'
        ));
      }
      return logs;

      if (attachment.isHistorical) {
        const version = attachment.version || 1;
        logs.push(this.createLifecycleLog('文件收取', '已接收', `V${version} 原始Excel已进入文件箱`, provideTime, 'info'));
        logs.push(this.createLifecycleLog('文件处理', attachment.previousStatus || '驳回', attachment.rejectReason || '原版本存在异常Sheet，正常Sheet已继续流转', provideTime, 'danger'));
        logs.push(this.createLifecycleLog('版本切换', '历史版本', attachment.historicalReason || `V${version} 已由新版本接替，原文件及流转日志保留`, attachment.historicalAt || updateTime, 'info'));
        return logs;
      }

      if (attachment.retryBatchId) {
        const retryBatch = (inboxItem?.retryBatches || []).find(item => item.id === attachment.retryBatchId);
        const previousVersion = attachment.previousVersion || retryBatch?.previousVersion || Math.max(1, Number(attachment.version || 2) - 1);
        const currentVersion = attachment.version || retryBatch?.version || previousVersion + 1;
        if (attachment.isNewAttachment) {
          logs.push(this.createLifecycleLog('新增附件', '已接收', `父级内未找到同名文件，${attachment.name} 作为新增附件 V1`, retryBatch?.uploadedAt || updateTime, 'info'));
        } else {
          logs.push(this.createLifecycleLog('文件收取', '已接收', `V${previousVersion} 原始Excel已进入文件箱`, provideTime, 'info'));
          logs.push(this.createLifecycleLog('文件处理', '驳回', `V${previousVersion} 存在异常Sheet，正常Sheet已继续流转`, provideTime, 'danger'));
          logs.push(this.createLifecycleLog('驳回重传', '已接收', `检测到同名文件，已上传完整Excel V${currentVersion}`, retryBatch?.uploadedAt || updateTime, 'info'));
          logs.push(this.createLifecycleLog('版本切换', '历史版本', `同名V${previousVersion}转为历史版本，原文件及已流转日志保留；V${currentVersion}成为当前版本`, retryBatch?.uploadedAt || updateTime, 'info'));
        }
        addFileCheck(fileStatus, attachment.rejectReason || '批量修正文件正在重新校验');
        if (attachment.isMultiStore && attachment.splitStores?.length) {
          const duplicateCount = attachment.splitStores.filter(store => store.status === '重复').length;
          const matchedCount = attachment.splitStores.filter(store => store.status === '已匹配').length;
          const storeLog = this.createLifecycleLog(
            '门店拆分',
            duplicateCount ? '待处理' : '已完成',
            `V${currentVersion} 拆分出 ${attachment.splitStores.length} 个单门店Excel，${matchedCount} 个新增已匹配，${duplicateCount} 个重复`,
            updateTime,
            duplicateCount ? 'warning' : 'success'
          );
          storeLog.splitRows = this.buildAttachmentStoreSplitRows({ ...context, inboxItem, attachment });
          logs.push(storeLog);
          if (duplicateCount) logs.push(this.createLifecycleLog('重复处理', '待处理', '请选择覆盖历史数据或忽略本次重复数据', updateTime, 'warning'));
        }
        return logs;
      }

      if (attachment.repeatMultiStoreFlow) {
        addFileReceived();
        const initialRows = attachment.initialSplitStores || [];
        const initialMatchedCount = initialRows.filter(store => store.status === '已匹配').length;
        const initialRejectedCount = initialRows.filter(store => store.status === '驳回').length;
        if (initialRejectedCount) {
          logs.push(this.createLifecycleLog('文件校验', '驳回', '文件中存在无门店名称/门店编码的数据', provideTime, 'danger'));
        } else {
          logs.push(this.createLifecycleLog('文件校验', '正常', '首次上传文件结构、格式与内容校验通过', provideTime, 'success'));
        }

        const initialMatchLog = this.createLifecycleLog(
          '门店匹配',
          initialRejectedCount ? '部分异常' : '已匹配',
          `识别到 ${initialRows.length} 个门店，${initialMatchedCount} 个已匹配${initialRejectedCount ? `、${initialRejectedCount} 个驳回` : ''}`,
          provideTime,
          initialRejectedCount ? 'warning' : 'success'
        );
        initialMatchLog.splitRows = this.buildAttachmentStoreSplitRows({
          ...context,
          inboxItem,
          attachment,
          attachmentIndex: context.attachmentIndex,
          row,
          splitStores: attachment.initialSplitStores
        });
        logs.push(initialMatchLog);

        logs.push(this.createLifecycleLog(
          '文件收取',
          '已接收',
          '已收到修正后的门店数据文件',
          updateTime,
          'info'
        ));

        const repeatRows = attachment.splitStores || [];
        const repeatDuplicateCount = repeatRows.filter(store => store.status === '重复').length;
        const repeatMatchedCount = repeatRows.filter(store => store.status === '已匹配').length;
        const repeatRejectedCount = repeatRows.filter(store => store.status === '驳回').length;
        const repeatMatchLog = this.createLifecycleLog(
          '门店匹配',
          repeatDuplicateCount ? '重复' : repeatRejectedCount ? '部分异常' : '已匹配',
          `修正后识别到 ${repeatRows.length} 个门店，${repeatDuplicateCount} 个重复、${repeatMatchedCount} 个已匹配${repeatRejectedCount ? `、${repeatRejectedCount} 个驳回` : ''}`,
          updateTime,
          repeatDuplicateCount || repeatRejectedCount ? 'warning' : 'success'
        );
        repeatMatchLog.splitRows = this.buildAttachmentStoreSplitRows({
          ...context,
          inboxItem,
          attachment,
          attachmentIndex: context.attachmentIndex,
          row,
          splitStores: attachment.splitStores
        });
        logs.push(repeatMatchLog);

        if (repeatDuplicateCount) {
          logs.push(this.createLifecycleLog('重复处理', '待处理', `检测到 ${repeatDuplicateCount} 个重复门店，请确认覆盖或忽略`, updateTime, 'warning'));
        }
        return logs;
      }

      if (this.isDuplicatePendingLog(context)) {
        const reason = attachment.rejectReason || row.reason || row.aiNote || '重新校验发现门店数据与历史记录重复';
        addFileReceived();
        logs.push(this.createLifecycleLog('文件校验', '驳回', '首次校验未通过，需重新上传修正文件', provideTime));
        logs.push(this.createLifecycleLog('文件上传', '已上传', '已重新上传修正后的文件', updateTime, 'info'));
        logs.push(this.createLifecycleLog('文件校验', '重复', reason, updateTime, 'warning'));
        logs.push(this.createLifecycleLog('重复处理', '待处理', '请确认覆盖或忽略重复门店数据', updateTime, 'warning'));
        return logs;
      }

      if (attachment.isMultiStore && attachment.splitStores?.some(store => store.status === '驳回')) {
        addFileReceived();
        logs.push(this.createLifecycleLog(
          '文件校验',
          '部分异常',
          '识别到 3 个门店，其中 1 个门店无门店名称/门店编码',
          updateTime,
          'warning'
        ));
        const storeMatchLog = this.createLifecycleLog(
          '门店匹配',
          '部分完成',
          '文件已拆分为 3 个单门店 Excel，2 个已匹配、1 个驳回',
          updateTime,
          'warning'
        );
        storeMatchLog.splitRows = this.buildAttachmentStoreSplitRows({
          ...context,
          inboxItem,
          attachment,
          attachmentIndex: context.attachmentIndex,
          row
        });
        logs.push(storeMatchLog);
        return logs;
      }

      addFileReceived();
      addFileCheck(fileStatus);
      if (fileStatus === '正常') {
        const storeMatchLog = this.createLifecycleLog('门店匹配', '已处理', '文件匹配完成，已同步至已/未匹配列表中', updateTime, 'success');
        storeMatchLog.splitRows = this.buildAttachmentStoreSplitRows({
          ...context,
          inboxItem,
          attachment,
          attachmentIndex: context.attachmentIndex,
          row
        });
        logs.push(storeMatchLog);
      }
      return logs;
    }

    if (/文件收取|原始门店|已匹配/.test(moduleName || currentNode)) {
      const isMatchedDataModule = /原始门店|已匹配/.test(moduleName || currentNode);
      if (isMatchedDataModule) {
        logs.push(...this.buildUpstreamLifecycleLogs(context));
        logs.push(this.createLifecycleLog('已匹配数据', '待质检', '门店匹配完成，等待质量检查', row.matchedAt || provideTime, 'warning', '系统'));
        if (/质检中|质量校验中/.test(statusText)) {
          logs.push(this.createLifecycleLog('提交质量检查', '已提交', '当前门店数据已提交质量检查', updateTime, 'info', row.qualitySubmittedBy || row.lastOperatorName || 'POS担当'));
        } else if (/已质检|已同步|已通过|正常/.test(statusText)) {
          logs.push(this.createLifecycleLog('提交质量检查', '已提交', '当前门店数据已提交质量检查', row.qualitySubmittedAt || row.approvedAt || updateTime, 'success', row.qualitySubmittedBy || row.approvedBy || row.lastOperatorName || 'POS担当'));
          const logRoute = row.logRoute || row.qualityRoute || this.getQualityRoute(row);
          logs.push(this.createLifecycleLog(
            '质检结果',
            '已同步',
            logRoute === '异常表' ? '已同步至异常表中' : `已同步至${logRoute}`,
            updateTime,
            'success'
          ));
        }
        return logs;
      }

      if (inboxItem) addFileReceived();
      addFileCheck('正常');
      addStoreMatch(/待|质检中|已同步|已通过|正常/.test(statusText) ? '已匹配' : '待处理');
      if (/质检中|质量校验中/.test(statusText)) {
        addQualityCheck('质检中');
      } else if (/已同步|已通过/.test(statusText)) {
        addQualityCheck('已完成');
        logs.push(this.createLifecycleLog(this.getQualityRoute(row), '已同步', `已同步至${this.getQualityRoute(row)}`, updateTime));
      } else {
        addQualityCheck('未开始');
      }
      return logs;
    }

    if (inboxItem) addFileReceived();
    logs.push(this.createLifecycleLog(currentNode || moduleName || '当前模块', statusText, context.logAction || `单据状态为「${statusText}」`, updateTime));
    return logs;
  },

  buildLegacyDocumentDetailLogs(context = {}) {
    const cn = this.getCurrentLang() === 'cn';
    const logs = [];
    const inboxItem = context.inboxItem;
    const currentNode = context.currentNode || context.moduleName || (cn ? '当前模块' : '현재 모듈');
    if (inboxItem) {
      logs.push({
        node: cn ? '文件收取' : '파일 수집',
        action: cn ? '文件已进入文件箱' : '파일이 수집함에 들어왔습니다',
        time: inboxItem.provideTime || '-',
        status: cn ? '已接收' : '수신됨',
        tone: 'info'
      });
    }

    const statusText = context.statusText || context.row?.status || context.attachment?.status || '-';
    logs.push({
      node: currentNode,
      action: context.logAction || (cn ? `单据进入${currentNode}，状态为「${statusText}」` : `${currentNode} 진입, 상태 ${statusText}`),
      time: context.row?.updatedAt || inboxItem?.provideTime || '-',
      status: statusText,
      tone: /异常|驳回|失败/.test(statusText) ? 'danger' : /待处理|暂存/.test(statusText) ? 'warning' : 'success'
    });

    if (/质量检查|标准POS/.test(context.moduleName || currentNode)) {
      logs.push({
        node: cn ? '质检' : '품질 검사',
        action: context.row?.aiNote || (cn ? '已完成标准 POS 字段校验和组织关系校验' : '표준 POS 필드 및 조직 관계 검사 완료'),
        time: '-',
        status: cn ? '已完成' : '검사 완료',
        tone: 'success'
      });
    }

    if (/台账|汇总/.test(context.moduleName || currentNode)) {
      logs.push({
        node: cn ? '台账入库' : '대장 반영',
        action: cn ? '人工审核通过后进入标准 POS 明细台账' : '검토 후 표준 POS 상세 대장 반영',
        time: '-',
        status: cn ? '已入库' : '반영됨',
        tone: 'success'
      });
    }

    return logs;
  },

  isCurrentModuleLifecycleLog(log = {}, context = {}) {
    const moduleName = `${context.moduleName || ''} ${context.currentNode || ''}`;
    const node = log.node || '';
    const action = log.action || '';
    if (/文件箱|收件箱/.test(moduleName)) return true;
    if (/未匹配/.test(moduleName)) {
      return ['未匹配数据', '数据修正', 'POS复核', 'POS驳回', '提交复核'].includes(node)
        || (node === '数据流转' && action.includes('未匹配数据'));
    }
    if (/已匹配|原始门店/.test(moduleName)) {
      return ['已匹配数据', '提交质量检查', '质量检查', '质检结果', '数据修正', '提交复核', 'POS复核'].includes(node)
        || (node === '数据流转' && (action.includes('已匹配数据') || action.includes('质量检查')));
    }
    if (/异常数据/.test(moduleName)) {
      return ['提交质量检查', '异常处理', '异常驳回', '异常项解决', '数据修正', '提交复核', '异常整单通过'].includes(node)
        || (node === '数据流转' && action.includes('异常数据'));
    }
    if (/标准POS|质量检查/.test(moduleName)) {
      return ['提交质量检查', '标准POS生成', '标准POS', '标准POS驳回', '标准POS复核', '数据修正', '提交复核'].includes(node)
        || (node === '数据流转' && action.includes('标准POS表'));
    }
    if (/台账|汇总/.test(moduleName)) {
      return node === '台账入库' || (node === '数据流转' && action.includes('标准POS明细'));
    }
    return true;
  },

  getBusinessLifecycleLog(log = {}, context = {}) {
    const manualNodes = new Set([
      '文件收取', '文件上传', '新增附件', '重复处理', '附件删除',
      'POS修改', 'POS驳回', '营业处理', '提交复核', 'POS复核',
      '提交质量检查',
      '标准POS驳回', '标准POS复核', '标准POS通过',
      '异常驳回', '异常整单通过', '数据修正', '重新提交'
    ]);
    if (!manualNodes.has(log.node)) return null;
    const triggerNodes = new Set(['文件收取', '文件上传', '新增附件']);
    const inboxItem = context.inboxItem;
    const row = context.row || {};
    const placeholderOperator = /^(系统|上传用户|操作用户|POS担当|营业担当|Aiden)$/i.test(String(log.operator || '').trim());
    const operator = log.operator && !placeholderOperator
      ? log.operator
      : triggerNodes.has(log.node)
        ? (inboxItem?.provider || row.uploadUser || row.uploader || this.getSimulatedLogOperator(context, 'upload'))
        : (row.lastOperatorName || row.updatedBy || inboxItem?.provider || this.getSimulatedLogOperator(context, 'business'));
    const resolvedOperator = /^(系统|上传用户|操作用户|POS担当|营业担当|Aiden)$/i.test(String(operator || '').trim())
      ? this.getSimulatedLogOperator(context, triggerNodes.has(log.node) ? 'upload' : 'business')
      : operator;
    const actionNameMap = {
      文件收取: '上传文件',
      文件上传: '重新上传文件',
      新增附件: '上传新增附件',
      重复处理: '处理重复数据',
      附件删除: '删除附件',
      POS修改: '修改字段',
      POS驳回: '驳回单据',
      营业处理: '处理单据',
      提交复核: '提交复核',
      POS复核: '复核单据',
      提交质量检查: '提交质量检查',
      标准POS驳回: '驳回标准POS',
      标准POS复核: '复核标准POS',
      标准POS通过: '通过标准POS',
      异常驳回: '驳回异常单据',
      异常整单通过: '通过异常整单',
      数据修正: '修改数据',
      重新提交: '重新提交'
    };
    const defaultActionMap = {
      文件收取: '文件已进入文件箱',
      重复处理: '重复 → 覆盖',
      POS驳回: '客户门店编码缺失 → 营业担当',
      数据修正: '客户门店编码：空 → 已补全',
      提交复核: '已处理 → 待复核',
      POS复核: '待复核 → 已通过',
      POS修改: '原字段值 → 修正值',
      提交质量检查: '已匹配数据 → 提交质量检查'
    };
    const rawAction = String(log.action ?? '').trim();
    const action = !rawAction || rawAction === '-' || /^\d+$/.test(rawAction) || /^(null|undefined)$/i.test(rawAction)
      ? (defaultActionMap[log.node] || actionNameMap[log.node] || log.node)
      : rawAction;
    const avatarTone = triggerNodes.has(log.node)
      ? 'bg-emerald-500'
      : /营业/.test(String(resolvedOperator))
        ? 'bg-violet-500'
        : 'bg-cyan-500';
    return {
      ...log,
      action,
      operator: resolvedOperator,
      actionName: actionNameMap[log.node] || log.node,
      avatarText: String(resolvedOperator).trim().slice(-1) || '人',
      avatarTone,
      logType: triggerNodes.has(log.node) ? 'MANUAL_TRIGGERED' : 'MANUAL'
    };
  },

  getSimulatedLogOperator(context = {}, type = 'business') {
    const row = context.row || {};
    const identity = String(
      row.id || row.fileName || row.sourceFileName || row.storeCode || row.storeName || context.sourceFileName || 'document'
    );
    const seed = [...identity].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 0);
    const names = type === 'upload'
      ? ['张伟', '李娜', '王敏', '赵磊']
      : ['张敏', '刘洋', '王磊', '陈晨'];
    return names[seed % names.length];
  },

  mergeFullChainScenarioLogs(logs = [], context = {}) {
    const row = context.row || {};
    const moduleName = `${context.moduleName || ''} ${context.currentNode || ''}`;
    if (!/单门店未匹配|单门店已匹配|原始门店|质量检查|标准POS|异常数据|台账|汇总/.test(moduleName)) return logs;
    const identityText = [
      row.storeCode,
      row.customerStoreNo,
      row.customerStoreCode,
      row.rawStoreCode,
      row.orionStoreCode,
      row.fileName,
      row.originalFileName,
      row.sourceFileName,
      context.sourceFileName
    ].filter(Boolean).join(' ').toUpperCase();
    const code = identityText.match(/S\d{7}/)?.[0] || '';
    if (!['S0091005', 'S0219489'].includes(code)) return logs;

    const inboxItem = context.inboxItem;
    const attachment = context.attachment;
    const uploader = row.uploadedBy || inboxItem?.provider || (code === 'S0219489' ? '李娜' : '张伟');
    const posOperator = code === 'S0219489' ? '刘洋' : '张敏';
    const salesOperator = code === 'S0219489' ? '王芳' : '赵倩';
    let cursor = this.parseLifecycleDate(attachment?.uploadedAt || inboxItem?.provideTime || row.uploadTime || row.createdAt || row.updatedAt)
      || new Date(2026, 4, 20, code === 'S0219489' ? 22 : 21, code === 'S0219489' ? 18 : 15, 0);
    const at = (seconds = 0) => {
      cursor = new Date(cursor.getTime() + seconds * 1000);
      return new Date(cursor.getTime());
    };
    if (/单门店未匹配/.test(moduleName)) {
      const unmatchedLogs = [
        this.createLifecycleLog('文件收取', '已接收', '文件已进入文件箱', at(0), 'info', uploader),
        this.createLifecycleLog('重复处理', '已处理', '重复 → 覆盖', at(8 * 60 + 25), 'success', uploader),
        this.createLifecycleLog('POS驳回', '驳回待处理', '客户门店编码缺失 → 营业担当', at(13 * 60 + 15), 'warning', posOperator),
        this.createLifecycleLog('数据修正', '已处理', `客户门店编码：空 → ${code}`, at(18 * 60 * 60 + 42 * 60 + 30), 'info', salesOperator),
        this.createLifecycleLog('提交复核', '待复核', '已处理 → 待复核', at(6 * 60 + 25), 'info', salesOperator),
        this.createLifecycleLog('POS复核', '已通过', '待复核 → 已通过', at(11 * 60 + 45), 'success', posOperator)
      ];
      return unmatchedLogs;
    }
    const scenarioLogs = [
      this.createLifecycleLog('文件收取', '已接收', '文件已进入文件箱', at(0), 'info', uploader),
      this.createLifecycleLog('重复处理', '已处理', '重复 → 覆盖', at(8 * 60 + 25), 'success', uploader)
    ];

    if (code === 'S0219489') {
      scenarioLogs.push(
        this.createLifecycleLog('POS驳回', '驳回待处理', '门店信息不完整 → 营业担当', at(11 * 60 + 10), 'warning', posOperator),
        this.createLifecycleLog('数据修正', '已处理', '客户门店编码：空 → S0219489', at(47 * 60 + 35), 'info', salesOperator),
        this.createLifecycleLog('提交复核', '待复核', '已处理 → 待复核', at(5 * 60 + 20), 'info', salesOperator),
        this.createLifecycleLog('POS复核', '已通过', '待复核 → 已通过', at(12 * 60 + 15), 'success', posOperator),
        this.createLifecycleLog('POS修改', '已处理', '客户产品名称：旧值 → 修正值', at(14 * 60 + 40), 'info', posOperator),
        this.createLifecycleLog('提交质量检查', '已提交', '已匹配数据 → 提交质量检查', at(3 * 60 + 15), 'success', posOperator)
      );
    } else {
      scenarioLogs.push(
        this.createLifecycleLog('POS修改', '已处理', '销售金额：1575.00 → 1580.00', at(16 * 60 + 40), 'info', posOperator),
        this.createLifecycleLog('提交质量检查', '已提交', '已匹配数据 → 提交质量检查', at(3 * 60 + 20), 'success', posOperator)
      );
    }

    if (/异常数据/.test(moduleName)) {
      scenarioLogs.push(
        this.createLifecycleLog('异常驳回', '驳回待处理', '数据异常 → 营业担当', at(12 * 60 + 30), 'warning', posOperator),
        this.createLifecycleLog('数据修正', '已处理', '异常字段：原值 → 修正值', at(34 * 60 + 15), 'info', salesOperator),
        this.createLifecycleLog('提交复核', '待复核', '异常数据已处理 → 待复核', at(6 * 60 + 20), 'info', salesOperator)
      );
    }

    const inheritedNodeNames = new Set([
      '文件收取', '重复处理', 'POS驳回', '数据修正', '提交复核',
      'POS复核', 'POS修改', '提交质量检查', '异常驳回'
    ]);
    return [
      ...scenarioLogs,
      ...logs.filter((log) => !inheritedNodeNames.has(log.node))
    ];
  },

  openDocumentDetail(context = {}) {
    if (typeof Drawer === 'undefined') return;
    const cn = this.getCurrentLang() === 'cn';
    const row = context.row || {};
    const source = context.inboxItem ? context : this.findDocumentSource(row);
    const inboxItem = source.inboxItem || context.inboxItem;
    const statusText = context.statusText || row.status || context.attachment?.status || '-';
    const sourceAttachment = context.attachment || source.attachment;
    const sourceAttachmentIndex = typeof context.attachmentIndex === 'number' ? context.attachmentIndex : source.attachmentIndex;
    const logToneClass = {
      success: 'bg-green-50 text-green-700 border-green-100',
      warning: 'bg-amber-50 text-amber-700 border-amber-100',
      danger: 'bg-red-50 text-red-600 border-red-100',
      info: 'bg-blue-50 text-brand border-blue-100',
      muted: 'bg-slate-50 text-slate-500 border-slate-100'
    };
    const lifecycleContext = { ...context, inboxItem, attachment: sourceAttachment, row };
    const resolvedLogs = this.resolveLifecycleLogTimes(
      this.mergeFullChainScenarioLogs(
        this.buildDocumentDetailLogs(lifecycleContext),
        lifecycleContext
      ),
      lifecycleContext
    );
    const logs = resolvedLogs
      .map(log => this.getBusinessLifecycleLog(log, { ...context, inboxItem, attachment: sourceAttachment, row }))
      .filter(Boolean)
      .sort((left, right) => (this.parseLifecycleDate(right.time)?.getTime() || 0) - (this.parseLifecycleDate(left.time)?.getTime() || 0));
    const canShowAllInboxSplits = Boolean(context.inboxItem && !context.attachment && /文件箱$|收件箱$|받은 편지함$/.test(context.currentNode || ''));
    const splitGroups = sourceAttachment || canShowAllInboxSplits
      ? this.buildDocumentSplitGroups({
          ...context,
          inboxItem,
          attachment: sourceAttachment,
          attachmentIndex: sourceAttachmentIndex,
          row
        })
      : [];
    const requiredSourceFileName = this.getRequiredSourceFileName(context, row);
    const isInboxDocument = /文件箱|收件箱|받은 편지함/.test(`${context.moduleName || ''} ${context.currentNode || ''}`);
    const content = `
      <div class="space-y-5">
        ${this.renderDocumentSourceTable({ ...context, inboxItem, attachment: sourceAttachment, attachmentIndex: sourceAttachmentIndex }, splitGroups, context.sourceFileName || row.sourceFileName || requiredSourceFileName)}

        ${isInboxDocument ? this.renderDocumentProcessingSplitSection({ ...context, inboxItem, attachment: sourceAttachment, attachmentIndex: sourceAttachmentIndex }, splitGroups) : ''}

        <section class="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <div class="mb-1"><h4 class="text-sm font-extrabold text-[#1d2129]">${cn ? '单据日志' : '문서 로그'}</h4></div>
          <div class="document-lifecycle-list mt-4">
            ${logs.map((log, index) => `
              <div class="document-lifecycle-log flex gap-3" data-current-module="${this.isCurrentModuleLifecycleLog(log, context) ? 'true' : 'false'}">
                <div class="flex w-8 shrink-0 flex-col items-center">
                  <span class="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white ${log.avatarTone}">${this.escapeHtml(log.avatarText)}</span>
                  ${index < logs.length - 1 ? '<span class="my-1 w-px flex-1 bg-gray-200"></span>' : ''}
                </div>
                <div class="min-w-0 flex-1 pb-5">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                    <span class="text-sm font-bold text-[#1d2129]">${this.escapeHtml(log.operator)}</span>
                    <span class="text-xs font-medium text-[#86909c]">${this.escapeHtml(log.actionName)}</span>
                  </div>
                  <div class="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm leading-6 text-[#4e5969]">
                    ${this.escapeHtml(log.action)}
                    ${log.status && !/已接收|已上传/.test(log.status) ? `<div class="mt-0.5 text-xs text-[#86909c]">状态：${this.escapeHtml(log.status)}</div>` : ''}
                  </div>
                  <div class="mt-2 text-xs text-[#a0a8b5]">${this.escapeHtml(log.time)}</div>
                </div>
              </div>
            `).join('')}
            <div class="document-lifecycle-empty ${logs.length ? 'hidden' : ''} py-8 text-center text-sm text-[#86909c]">暂无人工操作记录</div>
          </div>
        </section>
      </div>
    `;

    const overlay = Drawer.show({
      title: cn ? '单据详情' : '문서 상세',
      content,
      width: '680px'
    });

    if (typeof QAForcePass !== 'undefined' && row.forcePassId) {
      const button = document.createElement('button');
      button.className = 'px-3 py-2 text-brand';
      button.textContent = '查看强制通过操作日志及凭证';
      button.onclick = () => QAForcePass.history(row.forcePassRows ? null : row.id);
      overlay.appendChild(button);
    }

    overlay.querySelectorAll('.doc-source-attachment-trigger, .doc-source-zip-file-trigger').forEach(btn => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const emailId = btn.getAttribute('data-email-id');
        const attIdx = Number(btn.getAttribute('data-att-idx') || 0);
        const zipIndex = Number(btn.getAttribute('data-zip-index') || 0);
        const item = this.getInboxData().find(row => String(row.id) === String(emailId));
        const attachment = item?.attachments?.[attIdx];
        if (!item || !attachment) return;
        if (attachment.status === '驳回') {
          Dialog.toast(cn ? '文件异常、无法预览' : '파일 이상으로 미리볼 수 없습니다', 'warning');
          return;
        }
        this.showInboxAttachmentPreview(item, attachment, zipIndex);
      });
    });

    overlay.querySelectorAll('.doc-parent-zip-trigger').forEach(btn => {
      btn.addEventListener('click', event => {
        event.stopPropagation();
        const emailId = btn.dataset.emailId;
        const attachmentIndex = Number(btn.dataset.attIdx || 0);
        const currentZipIndex = Number(btn.dataset.currentZipIndex || 0);
        const item = this.getInboxData().find(candidate => String(candidate.id) === String(emailId));
        const attachment = item?.attachments?.[attachmentIndex];
        if (item && attachment) this.showParentZipFileDialog(item, attachment, currentZipIndex);
      });
    });

    overlay.querySelector('.doc-fallback-source-trigger')?.addEventListener('click', event => {
      event.stopPropagation();
      if (row && Object.keys(row).length) this.showStoreDataPreviewModal(row);
    });

    overlay.querySelector('.doc-trade-name-trigger')?.addEventListener('click', event => {
      event.stopPropagation();
      if (row && Object.keys(row).length) this.showStoreDataPreviewModal(row);
    });

    const sharedSplitContainer = overlay.querySelector('.document-source-split-shared-container');
    if (sharedSplitContainer) {
      overlay.querySelectorAll('.document-source-split-panel').forEach(panel => sharedSplitContainer.appendChild(panel));
    }

    overlay.querySelectorAll('.document-source-tree-toggle').forEach(btn => {
      btn.addEventListener('click', event => {
        event.stopPropagation();
        const target = btn.dataset.treeTarget;
        const children = overlay.querySelector(`.document-source-tree-children[data-tree="${target}"]`);
        if (!children) return;
        const wasExpanded = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!wasExpanded));
        children.classList.toggle('hidden', wasExpanded);
        const icon = btn.querySelector('i.fa-chevron-right, i.fa-chevron-down');
        icon?.classList.toggle('fa-chevron-right', wasExpanded);
        icon?.classList.toggle('fa-chevron-down', !wasExpanded);

        if (!wasExpanded) return;
        children.querySelectorAll('.document-source-split-toggle').forEach(toggle => {
          const panelKey = toggle.dataset.target;
          toggle.setAttribute('aria-expanded', 'false');
          toggle.querySelector('.document-source-split-label').textContent = '查看';
          toggle.querySelector('i')?.classList.replace('fa-chevron-up', 'fa-chevron-down');
          overlay.querySelector(`.document-source-split-panel[data-panel="${panelKey}"]`)?.classList.add('hidden');
          overlay.querySelector(`.document-source-table-row[data-source-key="${panelKey}"]`)?.classList.remove('bg-blue-50/70', 'ring-1', 'ring-inset', 'ring-blue-200');
        });
        if (!overlay.querySelector('.document-source-split-toggle[aria-expanded="true"]')) {
          sharedSplitContainer?.classList.add('hidden');
        }
      });
    });

    overlay.querySelectorAll('.document-source-split-toggle').forEach(btn => {
      btn.addEventListener('click', event => {
        event.stopPropagation();
        const target = btn.dataset.target;
        const wasExpanded = btn.getAttribute('aria-expanded') === 'true';
        overlay.querySelectorAll('.document-source-split-toggle').forEach(toggle => {
          toggle.setAttribute('aria-expanded', 'false');
          toggle.querySelector('.document-source-split-label').textContent = '查看';
          toggle.querySelector('i')?.classList.replace('fa-chevron-up', 'fa-chevron-down');
        });
        overlay.querySelectorAll('.document-source-split-panel').forEach(panel => panel.classList.add('hidden'));
        overlay.querySelectorAll('.document-source-table-row').forEach(tableRow => {
          tableRow.classList.remove('bg-blue-50/70', 'ring-1', 'ring-inset', 'ring-blue-200');
        });
        if (wasExpanded) {
          sharedSplitContainer?.classList.add('hidden');
          return;
        }
        btn.setAttribute('aria-expanded', 'true');
        btn.querySelector('.document-source-split-label').textContent = '收起';
        btn.querySelector('i')?.classList.replace('fa-chevron-down', 'fa-chevron-up');
        overlay.querySelector(`.document-source-split-panel[data-panel="${target}"]`)?.classList.remove('hidden');
        overlay.querySelector(`.document-source-table-row[data-source-key="${target}"]`)?.classList.add('bg-blue-50/70', 'ring-1', 'ring-inset', 'ring-blue-200');
        sharedSplitContainer?.classList.remove('hidden');
      });
    });

    overlay.querySelectorAll('.document-split-source-select').forEach(select => {
      select.addEventListener('change', () => {
        const group = select.dataset.group;
        overlay.querySelectorAll(`.document-split-source-panel[data-group="${group}"]`).forEach(panel => {
          panel.classList.toggle('hidden', panel.dataset.sourceIndex !== select.value);
        });
      });
    });

    overlay.querySelectorAll('.document-split-version-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const groupId = btn.dataset.splitGroup;
        const versionId = btn.dataset.splitVersion;
        overlay.querySelectorAll(`.document-split-version-tab[data-split-group="${groupId}"]`).forEach(tab => {
          const active = tab.dataset.splitVersion === versionId;
          tab.classList.toggle('border-blue-200', active);
          tab.classList.toggle('bg-blue-50', active);
          tab.classList.toggle('text-brand', active);
          tab.classList.toggle('border-gray-200', !active);
          tab.classList.toggle('bg-white', !active);
          tab.classList.toggle('text-[#4e5969]', !active);
        });
        overlay.querySelectorAll(`.document-split-version-panel[data-split-group="${groupId}"]`).forEach(panel => {
          panel.classList.toggle('hidden', panel.dataset.splitVersion !== versionId);
        });
      });
    });

    overlay.querySelectorAll('.store-split-preview-btn').forEach(btn => {
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        const previewKind = btn.dataset.previewKind;
        if (previewKind === 'matched') {
          const rowId = btn.dataset.rowId;
          const targetRow = this.data.find(item => String(item.id) === String(rowId));
          if (targetRow) this.showStoreDataPreviewModal(targetRow);
          return;
        }
        if (previewKind === 'stash') {
          const stashKey = btn.dataset.stashKey;
          const targetItem = this.getStashSourceRows().find(item => item.key === stashKey);
          if (targetItem) this.showStashStorePreview(targetItem);
          return;
        }
        const emailId = btn.dataset.emailId || inboxItem?.id;
        const attIdx = btn.dataset.attIdx !== '' ? Number(btn.dataset.attIdx) : sourceAttachmentIndex;
        const zipIndex = btn.dataset.zipIndex !== '' ? Number(btn.dataset.zipIndex) : 0;
        const item = this.getInboxData().find(row => String(row.id) === String(emailId));
        const attachment = item?.attachments?.[attIdx];
        if (item && attachment) this.showInboxAttachmentPreview(item, attachment, zipIndex);
      });
    });
  },

  openInboxDocumentDetail(inboxItem) {
    if (inboxItem) {
      this.openDocumentDetail({
        moduleName: this.getCurrentLang() === 'cn' ? '文件收取 - 文件箱' : '파일 수집 - 받은 편지함',
        currentNode: this.getCurrentLang() === 'cn' ? '文件箱' : '받은 편지함',
        title: inboxItem.emailSubject,
        nameLabel: this.getCurrentLang() === 'cn' ? '单据标题' : '문서 제목',
        statusText: inboxItem.statusText,
        row: { sourceEmailId: inboxItem.id },
        inboxItem,
        moduleFields: [
          { label: '单据标题', value: inboxItem.emailSubject || '-' },
          { label: '上传用户', value: inboxItem.provider || '-' },
          { label: '年月', value: inboxItem.month || '-' },
          { label: '附件数', value: inboxItem.attachmentCount ?? (inboxItem.attachments || []).length },
          { label: '上传时间', value: inboxItem.provideTime || '-' }
        ]
      });
      return;
    }
    if (!inboxItem || typeof Drawer === 'undefined') return;
    const cn = this.getCurrentLang() === 'cn';
    const statusClass = this.getInboxStatusStyle(inboxItem.statusText);
    const logs = this.buildInboxDocumentLogs(inboxItem);
    const logToneClass = {
      success: 'bg-green-50 text-green-700 border-green-100',
      warning: 'bg-amber-50 text-amber-700 border-amber-100',
      danger: 'bg-red-50 text-red-600 border-red-100',
      info: 'bg-blue-50 text-brand border-blue-100',
      muted: 'bg-slate-50 text-slate-500 border-slate-100'
    };
    const content = `
      <div class="space-y-5">
        <section class="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <div class="flex items-center gap-2 mb-4">
            <span class="h-7 w-7 rounded-lg bg-blue-50 text-brand flex items-center justify-center">
              <i class="fa-solid fa-file-lines text-xs"></i>
            </span>
            <h4 class="text-sm font-extrabold text-[#1d2129]">${cn ? '原始文件' : '원본 파일'}</h4>
          </div>
          <div class="space-y-2.5">
            ${this.renderInboxSourceAttachments(inboxItem)}
          </div>
        </section>

        <section class="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
          <h4 class="text-sm font-extrabold text-[#1d2129] mb-4">${cn ? '状态日志流转' : '상태 로그 흐름'}</h4>
          <div class="space-y-3">
            ${logs.map((log, index) => `
              <div class="flex gap-3">
                <div class="flex flex-col items-center">
                  <span class="w-7 h-7 rounded-full bg-blue-50 text-brand flex items-center justify-center text-xs font-bold">${index + 1}</span>
                  ${index < logs.length - 1 ? '<span class="flex-1 w-px bg-gray-200 my-1"></span>' : ''}
                </div>
                <div class="flex-1 rounded-xl border border-gray-100 bg-slate-50 px-4 py-3">
                  <div class="flex items-center justify-between gap-3">
                    <div class="font-bold text-sm text-[#1d2129]">${this.escapeHtml(log.node)}</div>
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold border ${logToneClass[log.tone] || logToneClass.muted}">${this.escapeHtml(log.status)}</span>
                  </div>
                  <div class="mt-1 text-sm leading-6 text-[#4e5969]">${this.escapeHtml(log.action)}</div>
                  <div class="mt-1 text-xs text-[#86909c]">${this.escapeHtml(log.time)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
      </div>
    `;

    const overlay = Drawer.show({
      title: cn ? '单据详情' : '문서 상세',
      content,
      width: '640px'
    });

    const bindPreview = (selector) => {
      overlay.querySelectorAll(selector).forEach(btn => {
        btn.addEventListener('click', (event) => {
          event.stopPropagation();
          const attIdx = Number(btn.getAttribute('data-att-idx') || 0);
          const attachment = inboxItem.attachments?.[attIdx];
          if (!attachment) return;
          if (attachment.status === '驳回') {
            Dialog.toast(cn ? '文件异常、无法预览' : '파일 이상으로 미리볼 수 없습니다', 'warning');
            return;
          }
          const zipIndex = Number(btn.getAttribute('data-zip-index') || 0);
          this.showInboxAttachmentPreview(inboxItem, attachment, zipIndex);
        });
      });
    };

    bindPreview('.doc-source-attachment-trigger');
    bindPreview('.doc-source-zip-file-trigger');
  },

  archiveInboxAttachment(emailId, attIdx) {
    const inboxItem = this.getInboxData().find(d => d.id === emailId);
    const attachment = inboxItem?.attachments?.[attIdx];
    const rowData = this.data.find(r => r.id === emailId);
    if (!inboxItem || !attachment || !rowData) return;

    attachment.status = '已归档';
    attachment.rejectReason = '-';
    rowData.status = '已归档';
    rowData.handler = rowData.team;

    this.updateStats();
    this.updateArchivedAttachmentRow(emailId, attIdx);
    Dialog.toast(this.getCurrentLang() === 'cn' ? '已归档到归档（非POS表）' : '보관(비POS표)으로 이동했습니다');
  },

  updateArchivedAttachmentRow(emailId, attIdx) {
    const rows = Array.from(document.querySelectorAll('.inbox-detail-row tr[data-email-id]'));
    const row = rows.find(el =>
      el.getAttribute('data-email-id') === emailId
      && String(el.getAttribute('data-att-idx')) === String(attIdx)
    );
    if (!row) return;

    const statusCell = row.querySelector('td:nth-child(2)');
    const reasonCell = row.querySelector('td:nth-child(3)');
    if (statusCell) {
      statusCell.innerHTML = `
          <span class="px-2 py-0.5 rounded-full text-xs font-semibold border bg-slate-50 text-slate-500 border-slate-100">
            已归档
          </span>
        `;
    }
    if (reasonCell) {
      reasonCell.className = 'px-4 py-2.5 text-[#86909c]';
      reasonCell.textContent = '-';
    }
  },

  moveArchivedToInbox(id) {
    const rowData = this.data.find(r => r.id === id);
    const inboxItem = this.getInboxData().find(d => d.id === id);
    if (!rowData) return;

    rowData.status = '待通过';
    rowData.handler = 'POS担当';
    if (inboxItem) {
      inboxItem.attachments.forEach((attachment) => {
        if (attachment.status === '已归档') {
          attachment.status = '正常';
          attachment.rejectReason = '-';
        }
      });
      this.recalcInboxItemStatus(inboxItem);
    }

    this.updateStats();
    this.applyFilters();
    Dialog.toast(this.getCurrentLang() === 'cn' ? '已移动到收件箱' : '받은 편지함으로 이동했습니다');
  },

  getIngestionPreviewRows(row) {
    const productNames = [
      '好丽友大粒大力跳跳糖葡萄',
      '好丽友果滋果心黄金奇异果味软糖70g',
      '好丽友果滋果心-百香果味软糖70g',
      '好丽友高纤坚果棒酸奶味30g',
      '好丽友Q蒂榛子蛋糕6枚（28g*6）',
      '好丽友果滋果心黄桃味软糖70g',
      '好丽友高蛋白坚果棒太妃味30g',
      '好丽友Q蒂摩卡蛋糕2枚（28g*12）'
    ];
    return Array.from({ length: 24 }, (_, index) => {
      const quantity = [3, 6, 4, 8, 5, 9, 7, 12][index % 8];
      const price = [1.8, 4.5, 3.9, 5.2, 6.8, 7.5, 6.2, 8.9][index % 8];
      return {
        month: '2026年05月',
        acc: this.getAccName(row.acc, index),
        dealer: row.dealer || '-',
        storeCode: row.storeCode || '-',
        storeName: row.storeName || '-',
        productCode: `69209${String(7871409 + index * 137).padStart(8, '0')}`,
        productName: productNames[index % productNames.length],
        barcode: `69209${String(7871409 + index * 137).padStart(8, '0')}`,
        quantity,
        amount: (quantity * price).toFixed(1),
        cost: (quantity * (price * 0.72)).toFixed(1),
        retailPrice: price.toFixed(1),
        remark: ''
      };
    });
  },

  getStashPreviewRows(row = {}, index = 0) {
    const productNames = [
      '好丽友果滋果心黄金奇异果味软糖70g',
      '好丽友果滋果心-百香果味软糖70g',
      '好丽友高纤坚果棒酸奶味30g',
      '好丽友高蛋白坚果棒太妃味30g',
      '好丽友Q蒂榛子蛋糕6枚（28g*6）',
      '好丽友Q蒂摩卡蛋糕2枚（28g*12）',
      '好丽友Q立方葡萄/西柚/菠萝木糖醇90g',
      '好丽友蛋黄派2枚（23g*12）'
    ];
    const displayMonth = row.month || this.getCurrentDisplayMonth();
    const rawStoreCode = this.getStashRawStoreCode(row, index);
    const numericIndex = Number.parseInt(String(index).replace(/\D/g, ''), 10) || 0;
    return Array.from({ length: 18 }, (_, rowIndex) => {
      const quantity = [3, 6, 4, 8, 5, 9][rowIndex % 6];
      const price = [1.8, 4.5, 3.9, 5.2, 6.8, 7.5][rowIndex % 6];
      return {
        month: displayMonth,
        acc: '',
        dealer: '',
        storeCode: '',
        storeName: '',
        productCode: `P${String(860100 + numericIndex + rowIndex).padStart(7, '0')}`,
        productName: productNames[rowIndex % productNames.length],
        barcode: `69209${String(7871409 + rowIndex * 137).padStart(8, '0')}`,
        quantity,
        amount: (quantity * price).toFixed(1),
        cost: (quantity * (price * 0.72)).toFixed(1),
        retailPrice: price.toFixed(1),
        remark: rowIndex % 3 === 0 ? `原始门店：${row.storeName || '-'}` : (rawStoreCode === '-' ? '' : `原始编码：${rawStoreCode}`)
      };
    });
  },

  bindEditablePreviewControls(overlay, options = {}) {
    const cn = this.getCurrentLang() === 'cn';
    const editBtn = overlay.querySelector(options.editButtonSelector || '.store-preview-edit-btn');
    if (!editBtn) {
      return {
        requestClose: (closeModal) => closeModal()
      };
    }

    const editIcon = editBtn.querySelector('i');
    const titleText = overlay.querySelector(options.titleTextSelector || '.store-preview-title-text');
    const titleInput = overlay.querySelector(options.titleInputSelector || '.store-preview-title-input');
    const editableCells = Array.from(overlay.querySelectorAll('[data-preview-editable="true"]'));
    let isEditing = false;

    const getSnapshot = () => JSON.stringify({
      title: titleInput ? titleInput.value.trim() : (titleText?.textContent || '').trim(),
      cells: editableCells.map(cell => (cell.textContent || '').trim())
    });
    let savedSnapshot = getSnapshot();

    const setDirtyState = (dirty) => {
      overlay.dataset.previewDirty = dirty ? 'true' : 'false';
    };
    const syncDirtyState = () => setDirtyState(getSnapshot() !== savedSnapshot);

    const setEditing = (nextEditing) => {
      isEditing = nextEditing;
      editBtn.title = isEditing ? (cn ? '保存' : '저장') : (cn ? '编辑' : '편집');
      editBtn.classList.toggle('bg-blue-50', isEditing);
      if (editIcon) editIcon.className = isEditing ? 'fa-solid fa-check' : 'fa-solid fa-pen-to-square';

      if (titleText && titleInput) {
        titleText.classList.toggle('hidden', isEditing);
        titleInput.classList.toggle('hidden', !isEditing);
        titleInput.disabled = !isEditing;
      }

      editableCells.forEach((cell) => {
        cell.contentEditable = isEditing ? 'true' : 'false';
        cell.classList.toggle('preview-cell-editing', isEditing);
        cell.classList.toggle('focus:outline-none', isEditing);
        cell.classList.toggle('focus:ring-2', isEditing);
        cell.classList.toggle('focus:ring-brand/20', isEditing);
        cell.classList.toggle('focus:border-brand', isEditing);
      });

      if (isEditing) {
        (titleInput || editableCells[0])?.focus();
      }
    };

    const savePreview = () => {
      if (titleText && titleInput) {
        const newTitle = titleInput.value.trim() || titleText.textContent.trim();
        titleInput.value = newTitle;
        if (newTitle) titleText.textContent = newTitle;
      }
      setEditing(false);
      savedSnapshot = getSnapshot();
      setDirtyState(false);
      options.onSave?.({
        title: titleInput?.value.trim() || titleText?.textContent?.trim() || '',
        cells: editableCells.map(cell => ({
          row: cell.dataset.row,
          field: cell.dataset.field,
          value: (cell.textContent || '').trim()
        }))
      });
      if (typeof Dialog !== 'undefined') {
        Dialog.toast(cn ? '预览数据已保存' : '미리보기 데이터가 저장되었습니다');
      }
    };

    editBtn.addEventListener('click', () => {
      if (!isEditing) {
        setEditing(true);
        return;
      }
      savePreview();
    });

    titleInput?.addEventListener('input', syncDirtyState);
    titleInput?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        savePreview();
      }
    });
    editableCells.forEach((cell) => {
      cell.addEventListener('input', syncDirtyState);
      cell.addEventListener('blur', syncDirtyState);
    });

    const showUnsavedConfirm = (onDiscard) => {
      const existingConfirm = document.querySelector('.preview-unsaved-confirm');
      if (existingConfirm) existingConfirm.remove();

      const confirmOverlay = document.createElement('div');
      confirmOverlay.className = 'preview-unsaved-confirm fixed inset-0 z-[10002] flex items-center justify-center bg-slate-900/35 backdrop-blur-sm px-6';
      confirmOverlay.innerHTML = `
        <div class="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div class="px-6 py-4 border-b border-gray-100">
            <h3 class="text-base font-bold text-[#1d2129]">${cn ? '存在未保存修改' : '저장되지 않은 변경사항'}</h3>
          </div>
          <div class="px-6 py-5 text-sm leading-6 text-[#4e5969]">
            ${cn ? '当前预览数据已修改但尚未保存，是否放弃修改并关闭？' : '현재 미리보기 데이터가 수정되었지만 저장되지 않았습니다. 변경사항을 버리고 닫을까요?'}
          </div>
          <div class="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
            <button type="button" class="preview-unsaved-keep px-4 py-2 rounded-lg text-sm text-[#4e5969] bg-white border border-gray-200 hover:bg-gray-50 transition-colors">${cn ? '继续编辑' : '계속 편집'}</button>
            <button type="button" class="preview-unsaved-discard px-4 py-2 rounded-lg text-sm text-white bg-red-500 hover:bg-red-600 transition-colors shadow-sm">${cn ? '放弃修改' : '변경사항 버리기'}</button>
          </div>
        </div>
      `;
      document.body.appendChild(confirmOverlay);
      confirmOverlay.querySelector('.preview-unsaved-keep')?.addEventListener('click', () => {
        confirmOverlay.remove();
      });
      confirmOverlay.querySelector('.preview-unsaved-discard')?.addEventListener('click', () => {
        confirmOverlay.remove();
        setDirtyState(false);
        onDiscard();
      });
    };

    return {
      requestClose: (closeModal) => {
        syncDirtyState();
        if (overlay.dataset.previewDirty === 'true') {
          showUnsavedConfirm(closeModal);
          return;
        }
        closeModal();
      }
    };
  },

  showStashStorePreview(item) {
    const cn = this.getCurrentLang() === 'cn';
    const row = item?.row || {};
    const index = item?.index || 0;
    const existing = document.querySelector('.inbox-preview-overlay');
    if (existing) existing.remove();

    const rawStoreCode = this.getStashRawStoreCode(row, index);
    const previewColumns = [
      { key: 'month', label: cn ? '年月' : '년월', className: 'min-w-24' },
      { key: 'acc', label: 'ACC名称', className: 'min-w-24' },
      { key: 'dealer', label: cn ? '经销商名称' : '대리점명', className: 'min-w-36' },
      { key: 'storeCode', label: cn ? '门店编码' : '매장 코드', className: 'min-w-28' },
      { key: 'storeName', label: cn ? '门店名称' : '매장명', className: 'min-w-44 text-left' },
      { key: 'productCode', label: cn ? '产品编码' : '제품 코드', className: 'min-w-32' },
      { key: 'productName', label: cn ? '产品名称' : '제품명', className: 'min-w-52 text-left' },
      { key: 'barcode', label: '69码', className: 'min-w-32' },
      { key: 'quantity', label: cn ? '销售数量（个）' : '판매 수량', className: 'min-w-24 text-right' },
      { key: 'amount', label: cn ? '销售金额（元）' : '판매 금액', className: 'min-w-24 text-right' },
      { key: 'cost', label: cn ? '成本（元）' : '판매 원가', className: 'min-w-24 text-right' },
      { key: 'retailPrice', label: cn ? '零售价' : '소매가', className: 'min-w-20 text-right' },
      { key: 'remark', label: cn ? '备注' : '비고', className: 'min-w-40 text-left' }
    ];
    const rows = this.getStashPreviewRows(row, index);
    const renderCell = (value, column, rowIndex) => {
      const content = value === undefined || value === null ? '' : String(value);
      return `<td class="border-b border-r border-gray-200 p-2 ${column.className}" data-preview-editable="true" data-field="${column.key}" data-row="${rowIndex}">${this.escapeHtml(content)}</td>`;
    };
    const renderRows = (dataRows) => dataRows.map((dataRow, rowIndex) => `
      <tr class="hover:bg-blue-50/30 transition-colors">
        ${previewColumns.map(column => renderCell(dataRow[column.key], column, rowIndex)).join('')}
      </tr>
    `).join('');

    const overlay = document.createElement('div');
    overlay.className = 'inbox-preview-overlay';
    overlay.innerHTML = `
      <div class="inbox-preview-backdrop"></div>
      <div class="inbox-preview-modal" style="width: min(1500px, calc(100vw - 48px)); height: min(680px, calc(100vh - 64px)); min-width: 820px; min-height: 420px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);">
        <div class="inbox-preview-header">
          <div class="flex items-center gap-3 min-w-0">
            <i class="fa-solid fa-store text-brand text-lg"></i>
            <div class="min-w-0">
              <h3 class="text-sm font-semibold text-slate-800 truncate">
                <span class="preview-title-text">${cn ? '原始门店数据预览' : '원본 매장 데이터 미리보기'}</span>
              </h3>
              <p class="text-xs text-[#86909c] truncate">${this.escapeHtml(row.storeName || '-')} · ${this.escapeHtml(rawStoreCode || '-')}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" class="inbox-preview-zoom-btn" title="${cn ? '全屏查看' : '전체 화면'}">
              <i class="fa-solid fa-expand"></i>
            </button>
            <button type="button" class="inbox-preview-close">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="inbox-preview-body">
          <div class="flex flex-col h-full bg-white shadow-sm overflow-hidden">
            <div class="flex-1 overflow-auto p-0">
              <table class="w-full min-w-[1380px] text-xs text-center border-collapse preview-data-table">
                <thead class="bg-gray-100 text-slate-600 sticky top-0 border-b border-gray-200 shadow-sm">
                  <tr>
                    ${previewColumns.map(column => `
                      <th class="border-r border-gray-200 p-2 ${column.className}">
                        ${this.escapeHtml(column.label)}
                      </th>
                    `).join('')}
                  </tr>
                </thead>
                <tbody class="text-slate-700 font-mono">
                  ${renderRows(rows)}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const zoomBtn = overlay.querySelector('.inbox-preview-zoom-btn');
    const zoomIcon = zoomBtn.querySelector('i');
    const modal = overlay.querySelector('.inbox-preview-modal');
    let isZoomed = false;
    let savedStyle = {};
    zoomBtn.addEventListener('click', () => {
      isZoomed = !isZoomed;
      if (isZoomed) {
        savedStyle = {
          width: modal.style.width || 'min(1500px, calc(100vw - 48px))',
          height: modal.style.height || 'min(680px, calc(100vh - 64px))',
          maxWidth: modal.style.maxWidth || 'calc(100vw - 32px)',
          maxHeight: modal.style.maxHeight || 'calc(100vh - 32px)',
          minWidth: modal.style.minWidth || '',
          minHeight: modal.style.minHeight || '',
          borderRadius: modal.style.borderRadius || '16px',
        };
        modal.style.width = '100vw';
        modal.style.height = '100vh';
        modal.style.maxWidth = '100vw';
        modal.style.minWidth = '100vw';
        modal.style.maxHeight = '100vh';
        modal.style.minHeight = '100vh';
        modal.style.borderRadius = '0';
        zoomIcon.className = 'fa-solid fa-compress';
        zoomBtn.title = cn ? '退出全屏' : '전체 화면 종료';
        zoomBtn.classList.add('bg-blue-50');
      } else {
        modal.style.width = savedStyle.width;
        modal.style.height = savedStyle.height;
        modal.style.maxWidth = savedStyle.maxWidth;
        modal.style.minWidth = savedStyle.minWidth;
        modal.style.maxHeight = savedStyle.maxHeight;
        modal.style.minHeight = savedStyle.minHeight;
        modal.style.borderRadius = savedStyle.borderRadius;
        zoomIcon.className = 'fa-solid fa-expand';
        zoomBtn.title = cn ? '全屏查看' : '전체 화면';
        zoomBtn.classList.remove('bg-blue-50');
      }
    });

    const previewEditor = this.bindEditablePreviewControls(overlay);
    const closeModal = () => {
      overlay.classList.add('inbox-preview-closing');
      setTimeout(() => overlay.remove(), 200);
    };
    const requestClose = () => previewEditor.requestClose(closeModal);
    overlay.querySelector('.inbox-preview-close')?.addEventListener('click', requestClose);
    overlay.querySelector('.inbox-preview-backdrop')?.addEventListener('click', requestClose);
    const escHandler = (event) => {
      if (event.key === 'Escape') {
        requestClose();
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);
  },

  // 收件箱附件预览弹窗（屏幕居中）
  showInboxAttachmentPreview(inboxItem, att, initialZipIndex = 0) {
    const self = this;
    const cn = this.getCurrentLang() === 'cn';

    // 移除已有弹窗
    const existing = document.querySelector('.inbox-preview-overlay');
    if (existing) existing.remove();

    const qaRows = (typeof QAView !== 'undefined' && Array.isArray(QAView.standardData))
      ? QAView.standardData
      : [];
    const sourceRow = qaRows.find((row) => inboxItem.emailSubject.includes(row.storeName)) || qaRows[0] || {
      storeName: '保定市聚昊商贸有限公司',
      storeCode: 'S0091005',
      confidence: '100%',
      dealer: '河北聚昊商贸',
      salesTeam: '华北 Team',
      region: '华北区域',
      salesOffice: '石家庄营业所'
    };
    const initialRows = (typeof QAView !== 'undefined' && typeof QAView.getStandardPreviewRows === 'function')
      ? QAView.getStandardPreviewRows(sourceRow)
      : this.getIngestionPreviewRows(sourceRow);
    const isZipPreview = /\.zip$/i.test(att.name);

    const previewColumns = [
      ...(isZipPreview ? [{ key: 'sourceFileName', label: cn ? '来源文件' : '원본 파일', className: 'min-w-52 text-left' }] : []),
      { key: 'month', label: cn ? '年月' : '년월', className: 'min-w-24' },
      { key: 'acc', label: 'ACC名称', className: 'min-w-24' },
      { key: 'dealer', label: cn ? '经销商名称' : '대리점명', className: 'min-w-36' },
      { key: 'storeCode', label: cn ? '门店编码' : '매장 코드', className: 'min-w-28' },
      { key: 'storeName', label: cn ? '门店名称' : '매장명', className: 'min-w-44 text-left' },
      { key: 'productCode', label: cn ? '产品编码' : '제품 코드', className: 'min-w-32' },
      { key: 'productName', label: cn ? '产品名称' : '제품명', className: 'min-w-52 text-left' },
      { key: 'barcode', label: '69码', className: 'min-w-32' },
      { key: 'quantity', label: cn ? '销售数量（个）' : '판매 수량', className: 'min-w-24 text-right' },
      { key: 'amount', label: cn ? '销售金额（元）' : '판매 금액', className: 'min-w-24 text-right' },
      { key: 'cost', label: cn ? '成本（元）' : '판매 원가', className: 'min-w-24 text-right' },
      { key: 'retailPrice', label: cn ? '零售价' : '소매가', className: 'min-w-20 text-right' },
      { key: 'remark', label: cn ? '备注' : '비고', className: 'min-w-28' }
    ];

    const renderPreviewRows = (rows) => rows.map((row, i) => `
      <tr class="hover:bg-blue-50/30 transition-colors">
        ${previewColumns.map((column) => `
          <td class="border-b border-r border-gray-200 p-2 ${column.className}" data-field="${column.key}" data-row="${i}">
            ${this.escapeHtml(row[column.key] || '-')}
          </td>
        `).join('')}
      </tr>
    `).join('');
    
    const sortIcon = '<i class="fa-solid fa-sort opacity-30"></i>';
    const zipFiles = isZipPreview ? this.getZipAttachmentFiles(inboxItem, att).map((file, fileIndex) => {
      const splitStore = att.splitStores?.[fileIndex];
      const isDuplicate = /重复|待处理/.test(`${file.status || ''} ${file.note || ''} ${splitStore?.reason || ''}`);
      return {
        ...file,
        type: file.type || 'XLSX',
        rows: initialRows.map((row, rowIndex) => ({
          ...row,
          sourceFileName: file.name,
          storeName: splitStore?.storeName || row.storeName,
          remark: isDuplicate
            ? (splitStore?.reason || file.note || (cn ? '与原始门店数据列表重复' : '원본 매장 데이터 목록과 중복'))
            : (file.note || row.remark),
          quantity: Number(row.quantity || 0) + (fileIndex ? rowIndex % 3 : 0)
        }))
      };
    }) : [];
    const isDuplicateZipFile = file => /重复|待处理/.test(`${file?.status || ''} ${file?.note || ''}`);
    const combinedZipRows = zipFiles.flatMap((file) => file.rows.map((row) => ({ ...row, sourceFileName: file.name })));
    const selectedZipIndex = isZipPreview
      ? (Number(initialZipIndex) === -1 ? -1 : Math.min(Math.max(Number(initialZipIndex) || 0, 0), zipFiles.length - 1))
      : 0;
    const renderZipFiles = () => `${zipFiles.length ? `<button type="button" class="zip-file-item w-full border-b border-gray-100 px-3 py-3 text-left transition-colors hover:bg-blue-50 ${selectedZipIndex === -1 ? 'bg-blue-50' : ''}" data-zip-index="-1"><div class="flex items-center justify-between gap-2"><span class="truncate text-xs font-semibold text-brand">全部文件</span><span class="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] text-brand">${zipFiles.length}</span></div></button>` : ''}${zipFiles.map((file, index) => `
      <button type="button" class="zip-file-item w-full text-left px-3 py-3 border-b border-gray-100 hover:bg-blue-50 transition-colors ${index === selectedZipIndex ? 'bg-blue-50' : ''}" data-zip-index="${index}">
        <div class="flex items-center justify-between gap-2">
          <span class="font-semibold text-xs text-[#1d2129] truncate" title="${this.escapeHtml(file.name)}">${this.escapeHtml(file.name)}</span>
          <span class="px-2 py-0.5 rounded-full text-[11px] ${file.status === '待处理' ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}">${this.escapeHtml(file.status)}</span>
        </div>
        <div class="mt-1 text-[11px] text-[#86909c]">${file.type.toUpperCase()}</div>
      </button>
    `).join('')}`;
    
    const overlay = document.createElement('div');
    overlay.className = 'inbox-preview-overlay';
    overlay.innerHTML = `
      <div class="inbox-preview-backdrop"></div>
      <div class="inbox-preview-modal" style="width: min(1500px, calc(100vw - 48px)); height: min(680px, calc(100vh - 64px)); min-width: 820px; min-height: 420px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);">
        <div class="inbox-preview-header">
          <div class="flex items-center gap-3">
            <i class="fa-solid fa-file-lines text-brand text-lg"></i>
            <div>
              <h3 class="text-sm font-semibold text-slate-800">
                <span class="preview-title-text">${this.escapeHtml(att.name)}</span>
              </h3>
              <p class="text-xs text-[#86909c]">${cn ? '来自' : '출처'}: ${this.escapeHtml(inboxItem.emailSubject)}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" class="inbox-preview-zoom-btn" title="${cn ? '全屏查看' : '전체 화면'}">
              <i class="fa-solid fa-expand"></i>
            </button>
            <button type="button" class="inbox-preview-close">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="inbox-preview-body">
          <div class="${isZipPreview ? 'grid grid-cols-[200px_1fr]' : 'flex flex-col'} h-full bg-white shadow-sm overflow-hidden">
            ${isZipPreview ? `
              <aside class="border-r border-gray-100 bg-slate-50 overflow-auto">
                <div class="px-4 py-3 border-b border-gray-100 bg-white">
                  <div class="text-xs font-bold text-[#1d2129]">${cn ? '文件列表' : '파일 목록'}</div>
                  <div class="mt-1 text-[11px] text-[#86909c]">${zipFiles.length} ${cn ? '个文件' : '개 파일'}</div>
                </div>
                <div id="zip-file-list">${renderZipFiles()}</div>
              </aside>
            ` : ''}
            <div class="flex-1 overflow-auto p-0">
              ${isZipPreview ? `
                <div id="zip-file-alert" class="${selectedZipIndex >= 0 && isDuplicateZipFile(zipFiles[selectedZipIndex]) ? '' : 'hidden'} sticky top-0 z-20 border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-700">
                  ${cn ? 'A门店、B门店 与原始门店数据列表重复，请确认是否覆盖或忽略。' : 'A/B 매장이 원본 매장 데이터 목록과 중복됩니다.'}
                </div>
              ` : ''}
              <table class="w-full min-w-[1380px] text-xs text-center border-collapse preview-data-table">
                  <thead class="bg-gray-100 text-slate-600 sticky top-0 border-b border-gray-200 shadow-sm">
                    <tr>
                      ${previewColumns.map((column) => `
                        <th class="border-r border-gray-200 p-2 ${column.className} preview-sort-th cursor-pointer hover:bg-gray-200 select-none transition-colors" data-sort="${column.key}">
                          ${column.label} <span class="sort-icon ml-1 opacity-40">${sortIcon}</span>
                        </th>
                      `).join('')}
                    </tr>
                  </thead>
                  <tbody class="text-slate-700 font-mono" id="preview-data-tbody">
                    ${renderPreviewRows(isZipPreview ? (selectedZipIndex === -1 ? combinedZipRows : zipFiles[selectedZipIndex].rows) : initialRows)}
                  </tbody>
                </table>
            </div>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    // ---- 列排序（三态：无排序→正序→倒序→无排序）----
    const tbody = overlay.querySelector('#preview-data-tbody');
    let originalRows = isZipPreview ? [...(selectedZipIndex === -1 ? combinedZipRows : zipFiles[selectedZipIndex].rows)] : [...initialRows];
    let currentRows = [...originalRows];
    let sortField = null;
    let sortState = 0; // 0=none, 1=asc, 2=desc
    
    const updateSortIcons = () => {
      // 恢复所有默认图标
      overlay.querySelectorAll('.preview-sort-th .sort-icon').forEach(icon => {
        icon.innerHTML = '<i class="fa-solid fa-sort opacity-30"></i>';
      });
      // 高亮当前排序列
      if (sortField && sortState > 0) {
        const activeTh = overlay.querySelector(`.preview-sort-th[data-sort="${sortField}"] .sort-icon`);
        if (activeTh) {
          if (sortState === 1) {
            activeTh.innerHTML = '<i class="fa-solid fa-sort-up text-brand"></i>';
          } else {
            activeTh.innerHTML = '<i class="fa-solid fa-sort-down text-brand"></i>';
          }
        }
      }
    };
    
    const sortRows = () => {
      if (!sortField || sortState === 0) {
        // 恢复原始顺序
        currentRows = [...originalRows];
        tbody.innerHTML = renderPreviewRows(currentRows);
        return;
      }
      currentRows = [...originalRows];
      currentRows.sort((a, b) => {
        let va = a[sortField], vb = b[sortField];
        if (typeof va === 'string') {
          return sortState === 1 ? va.localeCompare(vb) : vb.localeCompare(va);
        }
        return sortState === 1 ? va - vb : vb - va;
      });
      tbody.innerHTML = renderPreviewRows(currentRows);
    };
    
    overlay.querySelectorAll('.preview-sort-th').forEach(th => {
      th.addEventListener('click', () => {
        const field = th.getAttribute('data-sort');
        if (sortField === field) {
          // 同一列：0→1→2→0 循环
          sortState = (sortState + 1) % 3;
        } else {
          sortField = field;
          sortState = 1; // 首次点击升序
          currentRows = [...initialRows]; // 重置顺序
        }
        updateSortIcons();
        sortRows();
      });
    });

    if (isZipPreview) {
      const alert = overlay.querySelector('#zip-file-alert');
      overlay.querySelectorAll('.zip-file-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const index = Number(btn.getAttribute('data-zip-index') || 0);
          const file = index >= 0 ? zipFiles[index] : null;
          originalRows = [...(file ? file.rows : combinedZipRows)];
          currentRows = [...originalRows];
          sortField = null;
          sortState = 0;
          tbody.innerHTML = renderPreviewRows(currentRows);
          updateSortIcons();
          overlay.querySelectorAll('.zip-file-item').forEach(item => item.classList.remove('bg-blue-50'));
          btn.classList.add('bg-blue-50');
          if (alert) {
            alert.classList.toggle('hidden', !file || !isDuplicateZipFile(file));
          }
        });
      });
    }
    
    // ---- 全屏按钮 ----
    const zoomBtn = overlay.querySelector('.inbox-preview-zoom-btn');
    const zoomIcon = zoomBtn.querySelector('i');
    const modal = overlay.querySelector('.inbox-preview-modal');
    let isZoomed = false;
    let savedStyle = {};
    
    zoomBtn.addEventListener('click', () => {
      isZoomed = !isZoomed;
      if (isZoomed) {
        savedStyle = {
          width: modal.style.width || 'min(1500px, calc(100vw - 48px))',
          height: modal.style.height || 'min(680px, calc(100vh - 64px))',
          maxWidth: modal.style.maxWidth || 'calc(100vw - 32px)',
          maxHeight: modal.style.maxHeight || 'calc(100vh - 32px)',
          minWidth: modal.style.minWidth || '',
          minHeight: modal.style.minHeight || '',
          borderRadius: modal.style.borderRadius || '16px',
        };
        modal.style.width = '100vw';
        modal.style.maxWidth = '100vw';
        modal.style.minWidth = '100vw';
        modal.style.maxHeight = '100vh';
        modal.style.minHeight = '100vh';
        modal.style.borderRadius = '0';
        zoomIcon.className = 'fa-solid fa-compress';
        zoomBtn.title = cn ? '退出全屏' : '전체 화면 종료';
        zoomBtn.classList.add('bg-blue-50');
      } else {
        modal.style.width = savedStyle.width;
        modal.style.height = savedStyle.height;
        modal.style.maxWidth = savedStyle.maxWidth;
        modal.style.minWidth = savedStyle.minWidth;
        modal.style.maxHeight = savedStyle.maxHeight;
        modal.style.minHeight = savedStyle.minHeight;
        modal.style.borderRadius = savedStyle.borderRadius;
        zoomIcon.className = 'fa-solid fa-expand';
        zoomBtn.title = cn ? '全屏查看' : '전체 화면';
        zoomBtn.classList.remove('bg-blue-50');
      }
    });
    
    // ---- 关闭事件 ----
    const closeBtn = overlay.querySelector('.inbox-preview-close');
    const backdrop = overlay.querySelector('.inbox-preview-backdrop');
    
    const closeModal = () => {
      overlay.classList.add('inbox-preview-closing');
      setTimeout(() => overlay.remove(), 200);
    };
    
    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', closeModal);
    
    const escHandler = (e) => {
      if (e.key === 'Escape') { closeModal(); document.removeEventListener('keydown', escHandler); }
    };
    document.addEventListener('keydown', escHandler);
  },
  
  // 原始门店数据列表附件预览 - 居中弹窗
  showStoreDataPreviewModal(rowData) {
    const self = this;
    const cn = this.getCurrentLang() === 'cn';
    
    // 移除已有弹窗
    const existing = document.querySelector('.inbox-preview-overlay');
    if (existing) existing.remove();
    
    const dataRows = [
      { code: '6901234567890', name: '可口可乐 500ml', qty: 12, price: 3.50, total: 42.00 },
      { code: '6909876543210', name: '乐事薯片 330ml', qty: 5, price: 4.00, total: 20.00 },
      { code: '6905555555555', name: '未知商品', qty: 1, price: 15.00, total: 15.00, unknown: true },
      { code: '6901111222333', name: '康师傅红烧牛肉面', qty: 24, price: 4.50, total: 108.00 },
      { code: '6902222333444', name: '农夫山泉 550ml', qty: 36, price: 2.00, total: 72.00 },
    ];
    
    const renderTableRows = (rows) => rows.map((row, i) => `
      <tr class="${row.unknown ? 'bg-blue-50' : ''}">
        <td class="border-b border-r border-gray-200 p-2 text-center bg-gray-50 text-slate-400">${i + 1}</td>
        <td class="border-b border-r border-gray-200 p-2" data-preview-editable="true" data-row="${i}" data-field="code">${row.code}</td>
        <td class="border-b border-r border-gray-200 p-2 ${row.unknown ? 'text-brand' : ''}" data-preview-editable="true" data-row="${i}" data-field="name">${row.name}</td>
        <td class="border-b border-r border-gray-200 p-2 text-right" data-preview-editable="true" data-row="${i}" data-field="qty">${row.qty}</td>
        <td class="border-b border-r border-gray-200 p-2 text-right" data-preview-editable="true" data-row="${i}" data-field="price">${row.price.toFixed(2)}</td>
        <td class="border-b border-r border-gray-200 p-2 text-right" data-preview-editable="true" data-row="${i}" data-field="total">${row.total.toFixed(2)}</td>
      </tr>
    `).join('');
    
    const overlay = document.createElement('div');
    overlay.className = 'inbox-preview-overlay';
    overlay.innerHTML = `
      <div class="inbox-preview-backdrop"></div>
      <div class="inbox-preview-modal" style="width: min(1500px, calc(100vw - 48px)); height: min(680px, calc(100vh - 64px)); min-width: 820px; min-height: 420px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);">
        <div class="inbox-preview-header">
          <div class="flex items-center gap-3">
            <i class="fa-solid fa-file-excel text-green-600 text-lg"></i>
            <div>
              <h3 class="text-sm font-semibold text-slate-800">
                <span class="store-preview-title-text">${this.escapeHtml(rowData.fileName)}</span>
                <input type="text" class="store-preview-title-input hidden w-72 px-2 py-1 border border-gray-200 rounded text-sm font-semibold text-slate-800 focus:outline-none focus:border-brand" value="${this.escapeHtml(rowData.fileName)}">
              </h3>
              <p class="text-xs text-[#86909c]">${cn ? '营业Team' : '영업 Team'}: ${this.getLocalizedText(rowData.team)}</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" class="inbox-preview-zoom-btn" title="${cn ? '全屏查看' : '전체 화면'}">
              <i class="fa-solid fa-expand"></i>
            </button>
            <button type="button" class="inbox-preview-close">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="inbox-preview-body">
          <div class="flex flex-col h-full bg-white shadow-sm overflow-hidden">
            <div class="flex-1 overflow-auto p-0">
              <table class="w-full text-xs text-left border-collapse preview-data-table">
                <thead class="bg-gray-100 text-slate-600 sticky top-0 border-b border-gray-200 shadow-sm">
                  <tr>
                    <th class="border-r border-gray-200 p-2 w-10 text-center bg-gray-200">#</th>
                    <th class="border-r border-gray-200 p-2 w-36">${cn ? '条码' : '바코드'}</th>
                    <th class="border-r border-gray-200 p-2">${cn ? '商品名称' : '상품명'}</th>
                    <th class="border-r border-gray-200 p-2 w-20 text-right">${cn ? '数量' : '수량'}</th>
                    <th class="border-r border-gray-200 p-2 w-24 text-right">${cn ? '单价' : '단가'}</th>
                    <th class="border-r border-gray-200 p-2 w-24 text-right">${cn ? '总计' : '합계'}</th>
                  </tr>
                </thead>
                <tbody class="text-slate-700 font-mono">
                  ${renderTableRows(dataRows)}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
    
    document.body.appendChild(overlay);
    
    const previewEditor = this.bindEditablePreviewControls(overlay, {
      onSave: ({ title }) => {
        if (!title) return;
        self.data = self.data.map(r => {
          if (r.id === rowData.id) { r.fileName = title; }
          return r;
        });
      }
    });
    
    // ---- 全屏按钮 ----
    const zoomBtn = overlay.querySelector('.inbox-preview-zoom-btn');
    const zoomIcon = zoomBtn.querySelector('i');
    const modal = overlay.querySelector('.inbox-preview-modal');
    let isZoomed = false;
    let savedStyle = {};
    
    zoomBtn.addEventListener('click', () => {
      isZoomed = !isZoomed;
      if (isZoomed) {
        savedStyle = {
          width: modal.style.width || 'min(1500px, calc(100vw - 48px))',
          height: modal.style.height || 'min(680px, calc(100vh - 64px))',
          maxWidth: modal.style.maxWidth || 'calc(100vw - 32px)',
          maxHeight: modal.style.maxHeight || 'calc(100vh - 32px)',
          minWidth: modal.style.minWidth || '',
          minHeight: modal.style.minHeight || '',
          borderRadius: modal.style.borderRadius || '16px',
        };
        modal.style.width = '100vw';
        modal.style.maxWidth = '100vw';
        modal.style.minWidth = '100vw';
        modal.style.maxHeight = '100vh';
        modal.style.minHeight = '100vh';
        modal.style.borderRadius = '0';
        zoomIcon.className = 'fa-solid fa-compress';
        zoomBtn.title = cn ? '退出全屏' : '전체 화면 종료';
        zoomBtn.classList.add('bg-blue-50');
      } else {
        modal.style.width = savedStyle.width;
        modal.style.height = savedStyle.height;
        modal.style.maxWidth = savedStyle.maxWidth;
        modal.style.minWidth = savedStyle.minWidth;
        modal.style.maxHeight = savedStyle.maxHeight;
        modal.style.minHeight = savedStyle.minHeight;
        modal.style.borderRadius = savedStyle.borderRadius;
        zoomIcon.className = 'fa-solid fa-expand';
        zoomBtn.title = cn ? '全屏查看' : '전체 화면';
        zoomBtn.classList.remove('bg-blue-50');
      }
    });
    
    // ---- 关闭事件 ----
    const closeBtn = overlay.querySelector('.inbox-preview-close');
    const backdrop = overlay.querySelector('.inbox-preview-backdrop');
    
    const closeModal = () => {
      overlay.classList.add('inbox-preview-closing');
      setTimeout(() => overlay.remove(), 200);
    };
    
    const requestClose = () => previewEditor.requestClose(closeModal);
    closeBtn.addEventListener('click', requestClose);
    backdrop.addEventListener('click', requestClose);
    
    const escHandler = (e) => {
      if (e.key === 'Escape') { requestClose(); document.removeEventListener('keydown', escHandler); }
    };
    document.addEventListener('keydown', escHandler);
  },

  formatVersion(version) {
    if (!version) return '-';
    const match = version.match(/v?(\d+)\.(\d+)/i);
    if (match) {
      const [, major, minor] = match;
      return `V0.0.${major.padStart(2, '0')}.${minor.padStart(2, '0')}`;
    }
    return version;
  },

  getStoreDeliveryFields(row = {}, index = 0, options = {}) {
    const dealer = options.dealer || row.customerDealer || row.dealer || '-';
    const rawStoreCode = options.rawStoreCode || row.rawTradeCode || row.rawStoreCode || this.getRawStoreCode(row, index) || '-';
    const customerStoreName = options.customerStoreName || row.customerStoreName || row.storeName || '-';
    const customerStoreNo = row.customerStoreNo || row.customerStoreCode || row.storeCode || '-';
    const originalFileName = row.originalFileName || row.fileName || row.storeName || '-';
    const originalNameText = String(originalFileName || '-');
    const extensionMatch = originalNameText.match(/(\.[^./\\]+)$/);
    const extension = extensionMatch ? extensionMatch[1] : '.xlsx';
    const originalBaseName = extensionMatch
      ? originalNameText.slice(0, -extension.length)
      : originalNameText;
    const currentFileName = [originalBaseName, customerStoreName, rawStoreCode]
      .filter(value => value && value !== '-')
      .join('-') + extension;
    const partnerErp = row.partnerErp || (dealer !== '-' ? String(dealer).replace(/商贸|商业|集团|有限公司/g, '') : '-');
    return {
      time: row.time || row.provideTime || row.receivedAt || row.month || this.getDisplayMonth(row),
      partnerErp: String(partnerErp).replace(/\s*ERP\s*$/i, '') || '-',
      originalFileName,
      currentFileName,
      customerStoreNo,
      rawTradeCode: rawStoreCode,
      customerStoreName,
      salesTeam: String(row.salesTeam || row.team || '-').split(/\s*\/\s*/)[0] || '-',
      region: row.region || row.customerRegion || '-',
      salesOffice: row.salesOffice || row.customerSalesOffice || '-',
      acc: options.acc || row.customerAcc || row.acc || '-',
      orionTradeCode: row.orionStoreCode || row.matchedStoreCode || row.storeCode || '-',
      orionTradeName: this.getLocalizedText(row.orionStoreName || row.matchedStoreName || customerStoreName),
      judgment: row.judgmentNote || row.suggestion || row.aiNote || '-',
      abnormalDescription: row.abnormalDescription || row.abnormalReason || row.rejectNote || row.aiNote || '-'
    };
  },

  getOrionTradeMasterRecord(code = '') {
    const normalizedCode = String(code || '').trim().toUpperCase();
    if (!normalizedCode) return null;
    const matchedRows = Array.isArray(this.data) ? this.data : [];
    const standardRows = (typeof QAView !== 'undefined' && Array.isArray(QAView.standardData)) ? QAView.standardData : [];
    const candidates = [...matchedRows, ...standardRows];
    const matched = candidates.find((row, index) => [
      row.orionStoreCode,
      row.matchedStoreCode,
      row.storeCode,
      row.rawStoreCode,
      this.getRawStoreCode(row, index)
    ].some(value => String(value || '').trim().toUpperCase() === normalizedCode));
    if (!matched) return null;
    const index = candidates.indexOf(matched);
    return {
      code: normalizedCode,
      name: matched.orionStoreName || matched.matchedStoreName || matched.customerStoreName || matched.storeName || '-',
      salesTeam: String(matched.salesTeam || matched.team || '-').split(/\s*\/\s*/)[0] || '-',
      region: matched.region || matched.customerRegion || '-',
      salesOffice: matched.salesOffice || matched.customerSalesOffice || '-',
      acc: matched.customerAcc || this.getAccName(matched.acc, index)
    };
  },

  getTradeMasterEdits(record = {}) {
    return {
      orionStoreCode: record.code,
      matchedStoreCode: record.code,
      orionStoreName: record.name,
      matchedStoreName: record.name,
      salesTeam: record.salesTeam,
      team: record.salesTeam,
      region: record.region,
      salesOffice: record.salesOffice,
      acc: record.acc,
      customerAcc: record.acc
    };
  },

  getIngestionTradeMasterRecords() {
    const matchedRows = Array.isArray(this.data) ? this.data : [];
    const standardRows = (typeof QAView !== 'undefined' && Array.isArray(QAView.standardData)) ? QAView.standardData : [];
    const records = new Map();
    [...matchedRows, ...standardRows].forEach((row, index) => {
      const fields = this.getStoreDeliveryFields(row, index);
      const code = String(fields.orionTradeCode || '').trim().toUpperCase();
      if (!code || code === '-' || records.has(code)) return;
      records.set(code, {
        code,
        name: fields.orionTradeName || '-',
        salesTeam: fields.salesTeam || '-',
        region: fields.region || '-',
        salesOffice: fields.salesOffice || '-',
        acc: fields.acc || '-'
      });
    });
    return Array.from(records.values());
  },

  openIngestionModificationDialog({ mode, row, index = 0, key = '' }) {
    const isStash = mode === 'stash';
    const deliveryFields = this.getStoreDeliveryFields(row, index, isStash ? {
      rawStoreCode: this.getStashRawStoreCode(row, index),
      customerStoreName: row.customerStoreName || row.storeName || '-',
      dealer: row.customerDealer || row.dealer || '-',
      acc: row.customerAcc || row.acc || '-'
    } : {});
    const tradeRecords = this.getIngestionTradeMasterRecords();
    document.getElementById('ingestion-modification-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'ingestion-modification-overlay';
    overlay.className = 'data-modification-overlay';
    overlay.innerHTML = `<div class="data-modification-dialog qa-data-modification-dialog" role="dialog" aria-modal="true" aria-labelledby="ingestion-modification-title">
      <header class="data-modification-header"><div><h3 id="ingestion-modification-title">修改数据</h3><p>${this.escapeHtml(deliveryFields.customerStoreName || '当前单据')} · 门店级视图</p></div><button type="button" data-mod-close aria-label="关闭"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="data-modification-body">
        <div class="data-modification-grid qa-data-modification-grid">
          <section class="qa-modification-section" aria-labelledby="ingestion-store-section-title">
            <div class="qa-modification-section-head">
              <div><span class="qa-modification-section-icon"><i class="fa-solid fa-store"></i></span><h4 id="ingestion-store-section-title">门店信息</h4></div>
              <p>门店基础信息</p>
            </div>
            <div class="data-modification-group">
              <div class="qa-modification-common-field">${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('所属时间', deliveryFields.time)])}</div>
              <div class="qa-modification-compare-grid qa-modification-store-compare">
                <div class="qa-modification-column is-source">
                  <div class="qa-modification-column-head"><span><i class="fa-regular fa-file-lines"></i>提取结果</span></div>
                  <div class="qa-modification-column-body">
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店编码', deliveryFields.rawTradeCode)])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店名称', deliveryFields.customerStoreName)])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店号', deliveryFields.customerStoreNo)])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderText({ id: 'ingestion-mod-system', label: '系统名称', value: deliveryFields.partnerErp === '-' ? '' : deliveryFields.partnerErp, placeholder: '请输入系统名称' })])}
                  </div>
                </div>
                <div class="qa-modification-column is-match">
                  <div class="qa-modification-column-head"><span><i class="fa-solid fa-link"></i>匹配结果</span></div>
                  <div class="qa-modification-column-body">
                    ${DataModificationSelect.renderRow([DataModificationSelect.render({ id: 'ingestion-mod-trade', label: '好丽友交易处编码', value: deliveryFields.orionTradeCode === '-' ? '' : deliveryFields.orionTradeCode, options: tradeRecords })])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('好丽友交易处名称', deliveryFields.orionTradeName)])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('本部Team', deliveryFields.salesTeam)])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('区域', deliveryFields.region)])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('营业所', deliveryFields.salesOffice)])}
                    ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('ACC', deliveryFields.acc)])}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
      <footer class="data-modification-footer"><button type="button" data-mod-cancel>取消</button><button type="button" class="is-primary" data-mod-save>保存修改</button></footer>
    </div>`;
    document.body.appendChild(overlay);
    DataModificationSelect.bind(overlay, 'ingestion-mod-trade');
    DataModificationSelect.bindRecommendations(overlay, 'ingestion-mod-trade', tradeRecords);

    const close = () => overlay.remove();
    overlay.querySelectorAll('[data-mod-close],[data-mod-cancel]').forEach(button => button.addEventListener('click', close));
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    overlay.querySelector('[data-mod-save]')?.addEventListener('click', () => {
      if (isStash) {
        const currentItem = this.getFilteredStashRows().find(item => item.key === key);
        if (!currentItem || !this.canEditStashRow(currentItem)) return Dialog.toast('单据状态已变化，当前不可保存', 'warning');
      } else if (!this.canEditMatchedRow(row) || this.getMatchedQualityStatus(row) === '已质检') {
        return Dialog.toast('该单据已完成质检或状态已变化，不可保存', 'warning');
      }
      const systemName = overlay.querySelector('#ingestion-mod-system')?.value.trim() || '';
      const tradeCode = overlay.querySelector('#ingestion-mod-trade')?.value.trim().toUpperCase() || '';
      const tradeRecord = tradeRecords.find(item => item.code === tradeCode) || this.getOrionTradeMasterRecord(tradeCode);
      if (!systemName) return Dialog.toast('系统名称不能为空', 'warning');
      if (!tradeRecord) return Dialog.toast('请选择有效的好丽友交易处编码', 'warning');
      const edits = {
        partnerErp: systemName,
        ...this.getTradeMasterEdits(tradeRecord),
        lastOperatorName: Store.getState().userName || '系统',
        lastOperatorRole: Store.getState().userRole || '系统',
        lastAction: '修改数据',
        lastOperatedAt: this.formatNowDateTime()
      };
      MatchingRules.stage(row,[{type:'store',system:systemName,sourceCode:deliveryFields.rawTradeCode,sourceName:deliveryFields.customerStoreName,targetCode:tradeCode,targetName:tradeRecord.name,changed:tradeCode !== deliveryFields.orionTradeCode}]);
      if (isStash) {
        this.stashEdits.set(key, { ...(this.stashEdits.get(key) || {}), ...edits });
        this.saveStashWorkflow(key, {
          lastOperatorName: edits.lastOperatorName,
          lastOperatorRole: edits.lastOperatorRole,
          lastAction: edits.lastAction,
          lastOperatedAt: edits.lastOperatedAt
        });
        close();
        this.renderStashTable();
      } else {
        Object.assign(row, edits);
        this.data.forEach(item => { if (String(item.id) === String(row.id)) Object.assign(item, edits); });
        this.filteredData.forEach(item => { if (String(item.id) === String(row.id)) Object.assign(item, edits); });
        this.saveWorkflowState();
        close();
        this.renderTable();
      }
      Dialog.toast('数据修改成功', 'success');
    });
    overlay.querySelector('#ingestion-mod-system')?.focus();
  },

  openMatchedModificationDialog(row) {
    if (!row || !this.canEditMatchedRow(row)) return Dialog.toast('当前单据尚未流转至当前账号处理', 'warning');
    this.openIngestionModificationDialog({ mode: 'matched', row, index: Math.max(0, this.data.indexOf(row)) });
  },

  openStashModificationDialog(item) {
    if (!item || !this.canEditStashRow(item)) return Dialog.toast(item ? this.getStashEditDisabledReason(item) : '当前单据不可编辑', 'warning');
    this.openIngestionModificationDialog({ mode: 'stash', row: item.row, index: item.index, key: item.key });
  },

  matchedHeadquartersTeams: ['华北', '华东', '华中', '东北', '西北', '全国渠道'],

  getMatchedHeadquartersTeam(row = {}, index = 0) {
    const source = [
      row.headquarters,
      row.salesTeam,
      row.team,
      row.region,
      row.salesOffice
    ].filter(Boolean).join(' ');
    const matched = this.matchedHeadquartersTeams.find(team => team !== '全国渠道' && source.includes(team));
    if (matched) return matched;
    if (/全国|渠道|华南|西南/.test(source)) return '全国渠道';
    return this.matchedHeadquartersTeams[index % this.matchedHeadquartersTeams.length];
  },

  renderMatchedChildHeader() {
    const cn = this.getCurrentLang() === 'cn';
    return `
      <tr class="bg-[#f7f8fa] text-[#1d2129]">
        <th class="w-[52px] min-w-[52px] px-4 py-3"></th>
        <th class="min-w-36 px-4 py-3">${cn ? '所属时间' : '소속 시간'}</th>
        <th class="min-w-32 px-4 py-3">${cn ? '客户系统' : '고객 시스템'}</th>
        <th class="min-w-32 px-5 py-3">${cn ? '客户门店号' : '고객 매장 번호'}</th>
        <th class="min-w-40 px-5 py-3">${cn ? '客户门店编码' : '고객 매장 코드'}</th>
        <th class="min-w-48 px-5 py-3">${cn ? '客户门店名称' : '고객 매장명'}</th>
        <th class="min-w-32 px-5 py-3">${cn ? '营业Team' : '영업 Team'}</th>
        <th class="min-w-28 px-5 py-3">${cn ? '区域' : '지역'}</th>
        <th class="min-w-32 px-5 py-3">${cn ? '营业所' : '영업소'}</th>
        <th class="min-w-24 px-5 py-3">ACC</th>
        <th class="min-w-40 px-5 py-3">${cn ? '好丽友交易处编码' : '오리온 거래처 코드'}</th>
        <th class="min-w-48 px-5 py-3">${cn ? '好丽友交易处名称' : '오리온 거래처명'}</th>
        <th class="min-w-72 px-5 py-3">${cn ? '异常说明' : '이상 설명'}</th>
        <th class="min-w-32 px-5 py-3">${cn ? '最近操作人' : '최근 작업자'}</th>
        <th class="min-w-28 px-5 py-3">${cn ? '质检状态' : '품질 검사 상태'}</th>
        <th class="min-w-24 px-5 py-3">${cn ? '操作' : '조작'}</th>
      </tr>`;
  },

  renderTableHeader() {
    const headerRow = document.getElementById('ingestion-table-head-row');
    if (!headerRow) return;
    const cn = this.getCurrentLang() === 'cn';
    const isOriginalStoreList = this.activeDataMode === 'files';
    const table = document.getElementById('ingestion-table');
    table?.classList.toggle('min-w-[2900px]', !isOriginalStoreList);
    table?.classList.toggle('min-w-[900px]', isOriginalStoreList);
    const disableManualSelection = false;
    const commonStart = `
      <th class="px-5 py-4 w-[60px] min-w-[60px] rounded-tl-lg bg-[#f7f8fa]">
        <input type="checkbox" id="selectAll" class="rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40" ${disableManualSelection ? 'disabled title="当前为自动质检模式"' : ''}>
      </th>
      <th class="px-4 py-4 min-w-40">${cn ? '所属时间' : '소속 시간'}</th>
      <th class="px-4 py-4 min-w-64">${cn ? '原始文件名' : '원본 파일명'}</th>
      <th class="px-4 py-4 min-w-64">${cn ? '当前文件名' : '현재 파일명'}</th>
      <th class="px-4 py-4 min-w-36">${cn ? '客户系统' : '고객 시스템'}</th>
    `;
    headerRow.innerHTML = `
        ${commonStart}
        <th class="px-5 py-4 min-w-36">${cn ? '客户门店号' : '고객 매장 번호'}</th>
        <th class="px-5 py-4 min-w-40">${cn ? '客户门店编码' : '고객 매장 코드'}</th>
        <th class="px-5 py-4 min-w-48">${cn ? '客户门店名称' : '고객 매장명'}</th>
        <th class="px-5 py-4 min-w-40">${cn ? '好丽友交易处编码' : '오리온 거래처 코드'}</th>
        <th class="px-5 py-4 min-w-48">${cn ? '好丽友交易处名称' : '오리온 거래처명'}</th>
        <th class="px-5 py-4 min-w-64">${cn ? '异常说明' : '이상 설명'}</th>
        <th class="px-5 py-4 min-w-36">${cn ? '本部TEAM' : '본부 Team'}</th>
        <th class="px-5 py-4 min-w-32">${cn ? '区域' : '지역'}</th>
        <th class="px-5 py-4 min-w-36">${cn ? '营业所' : '영업소'}</th>
        <th class="px-5 py-4 min-w-24">ACC</th>
        <th class="px-5 py-4 min-w-32">${cn ? '最近操作人' : '최근 작업자'}</th>
        <th class="px-5 py-4 min-w-28">${cn ? '质检状态' : '품질 검사 상태'}</th>
        <th class="px-5 py-4 w-24 min-w-24 max-w-24 rounded-tr-lg sticky right-0 z-30 bg-[#f7f8fa] shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.45)]">
          <div class="flex items-center gap-1">
            ${cn ? '操作' : '조작'}
            <i class="fa-solid fa-circle-info text-xs text-[#86909c] cursor-help" title="${cn ? '操作按钮' : '조작 버튼'}"></i>
          </div>
        </th>
      `;
  },
  
  renderTable() {
    const tbody = document.getElementById('ingestion-tbody');
    if (!tbody) return;
    
    this.hideLoading();
    this.renderTableHeader();
    
    const isOriginalStoreList = this.activeDataMode === 'files';
    // 原始门店数据列表采用连续滚动，不再分页。
    const start = isOriginalStoreList ? 0 : (this.pagination.page - 1) * this.pagination.pageSize;
    const end = isOriginalStoreList ? this.filteredData.length : start + this.pagination.pageSize;
    const pageData = this.filteredData.slice(start, end);
    
    // 更新总数
    document.getElementById('total-count').textContent = this.pagination.total;
    this.renderQualityCheckingHint();
    
    if (pageData.length === 0) {
      tbody.innerHTML = '';
      this.showEmptyState();
      // Keep the empty-state header identical to the populated table. Without
      // this call the early return skips the user's matched-column visibility
      // settings and exposes every optional field only when there are no rows.
      this.applyMatchedColumnVisibility();
      this.renderPagination();
      return;
    }
    
    this.hideEmptyState();
    
    const renderedRows = pageData.map((row, index) => {
      const confidenceValue = Number.parseFloat(row.confidence || '0');
      const isConfidenceNormal = confidenceValue > 95;
      const isPending = row.status.includes('待处理');
      const isArchived = row.status.includes('已归档');
      const isApproved = row.status.includes('已通过');
      const isSynced = row.status.includes('已同步');
      const isChecking = row.status.includes('质量校验中');
      const isCheckFailed = row.status.includes('校验失败');
      const workflowStatus = this.getWorkflowStatus(row);
      const roleDisplayStatus = this.getRoleDisplayStatus(row);
      const responsibility = this.getMatchedResponsibility(row);
      const isRejected = workflowStatus === '营业担当处理中';
      const isActionLocked = isApproved || isSynced || isChecking || isRejected;
      
      let statusClass, statusText;
      if (isArchived) {
        statusClass = 'bg-gray-100 text-gray-600 border-gray-200';
        statusText = '已归档';
      } else if (isChecking) {
        statusClass = 'bg-blue-50 text-brand border-blue-100';
        statusText = '质检中';
      } else if (isSynced || isApproved) {
        statusClass = 'bg-green-50 text-green-700 border-green-100';
        statusText = '已同步';
      } else if (isCheckFailed) {
        statusClass = 'bg-red-50 text-red-600 border-red-100';
        statusText = '校验失败';
      } else if (isRejected) {
        statusClass = 'bg-red-50 text-red-600 border-red-100';
        statusText = '已驳回';
      } else {
        statusClass = 'bg-amber-50 text-amber-700 border-amber-100';
        statusText = '待通过';
      }

      if (isPending && !row.confidence) {
        statusClass = 'bg-amber-50 text-amber-700 border-amber-100';
        statusText = '待处理';
      }

      const confidenceClass = confidenceValue > 95 ? 'text-green-700 bg-green-50 border-green-100' : 'text-brand bg-blue-50 border-blue-100';
      const qualityRoute = row.qualityRoute || this.getQualityRoute(row);
      const suggestionText = row.suggestion || (confidenceValue > 95 ? '-' : '请复核原始文件字段完整性与门店匹配关系。');
      const rawStoreCode = row.rawStoreCode || this.getRawStoreCode(row);
      const customerStoreName = this.getLocalizedText(row.storeName) || '-';
      const customerStoreCode = rawStoreCode;
      const dealer = row.dealer || '-';
      const acc = this.getAccName(row.acc, index);
      const headquarters = row.headquarters || row.region || '-';
      const salesOffice = row.salesOffice || '-';
      const deliveryFields = this.getStoreDeliveryFields(row, index, {
        rawStoreCode,
        customerStoreName,
        dealer,
        acc
      });
      const aiExceptionDescription = row.aiResolution
        || row.aiNote
        || (confidenceValue <= 95
          ? '门店匹配置信度不足；AI已生成候选匹配，待人工确认'
          : (isApproved || isSynced
            ? '门店字段格式异常；AI已完成标准化与主数据匹配'
            : '-'));
      
      // 从收件箱数据中获取来源邮件和来源附件信息
      const inboxData = this.getInboxData();
      const sourceEmailId = row.sourceEmailId || row.id;
      const inboxItem = inboxData.find(item => item.id === sourceEmailId);
      const sourceEmail = inboxItem ? inboxItem.emailSubject : (row.fileName + ' 邮件');
      const sourceAttachments = inboxItem ? inboxItem.attachments : [];
      
      // 来源附件：每个文件只对应收件箱中的一个附件（一对一映射）
      const sourceAttIdx = typeof row.sourceAttIdx === 'number'
        ? row.sourceAttIdx
        : sourceAttachments.length > 0
          ? (parseInt(row.id.replace('F', '')) - 1) % sourceAttachments.length
          : 0;
      const mappedAtt = sourceAttachments.length > 0 ? sourceAttachments[sourceAttIdx] : null;
      
      const sourceAttHtml = mappedAtt
        ? `<span class="inbox-source-att-link inline-block px-1.5 py-0.5 rounded text-xs cursor-pointer text-brand bg-blue-50 hover:bg-blue-100 transition-all" 
                data-email-id="${sourceEmailId}" data-att-idx="${sourceAttIdx}" title="${this.escapeHtml(mappedAtt.name)}">
            ${this.escapeHtml(mappedAtt.name.length > 14 ? mappedAtt.name.substring(0, 14) + '...' : mappedAtt.name)}
          </span>`
        : '<span class="text-[#86909c] text-xs">-</span>';
      
      return `
        <tr class="hover:bg-slate-50 transition-colors group" data-id="${row.id}">
          <td class="px-4 py-3 w-[60px] min-w-[60px]">
            <input type="checkbox" class="row-cb rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40" value="${row.id}" ${isActionLocked ? 'disabled' : ''}>
          </td>
          <td class="px-4 py-3 text-[#4e5969]">${this.escapeHtml(deliveryFields.time)}</td>
          <td class="px-4 py-3"><span class="block max-w-[240px] truncate" title="${this.escapeHtml(deliveryFields.originalFileName)}">${this.escapeHtml(deliveryFields.originalFileName)}</span></td>
          <td class="px-4 py-3"><span class="block max-w-[240px] truncate" title="${this.escapeHtml(deliveryFields.currentFileName)}">${this.escapeHtml(deliveryFields.currentFileName)}</span></td>
          <td class="px-4 py-3">${this.escapeHtml(deliveryFields.partnerErp)}</td>
          <td class="px-5 py-3 font-mono">${this.escapeHtml(deliveryFields.customerStoreNo)}</td>
          <td class="px-5 py-3 font-mono">${this.escapeHtml(deliveryFields.rawTradeCode)}</td>
          <td class="px-5 py-3 font-medium text-[#1d2129]">${this.escapeHtml(deliveryFields.customerStoreName)}</td>
          <td class="px-5 py-3 font-mono text-[#1d2129]">${this.escapeHtml(deliveryFields.orionTradeCode)}</td>
          <td class="px-5 py-3">${this.escapeHtml(deliveryFields.orionTradeName)}</td>
          ${isOriginalStoreList ? `<td class="px-5 py-3"><span class="block max-w-[300px] truncate text-[#4e5969]" title="${this.escapeHtml(aiExceptionDescription)}">${this.escapeHtml(aiExceptionDescription)}</span></td>` : ''}
          <td class="px-5 py-3">${this.escapeHtml(deliveryFields.salesTeam)}</td>
          <td class="px-5 py-3">${this.escapeHtml(deliveryFields.region)}</td>
          <td class="px-5 py-3">${this.escapeHtml(deliveryFields.salesOffice)}</td>
          <td class="px-5 py-3 font-medium">${this.escapeHtml(deliveryFields.acc)}</td>
          <td class="px-5 py-3">${this.escapeHtml(responsibility.lastOperatorName || '-')}</td>
          ${isOriginalStoreList ? `
            <td class="px-5 py-3">
              <span class="inline-flex h-6 min-w-[64px] items-center justify-center gap-1 whitespace-nowrap px-2 rounded-full border text-xs font-semibold leading-none ${roleDisplayStatus === '已质检' ? 'bg-green-50 text-green-700 border-green-100' : roleDisplayStatus === '质检中' ? 'bg-blue-50 text-brand border-blue-100' : 'bg-amber-50 text-amber-700 border-amber-100'}"
                title="${roleDisplayStatus === '已质检' ? '已完成质量检查' : roleDisplayStatus === '质检中' ? '正在进行质量检查' : '等待质量检查'}">
                ${this.escapeHtml(roleDisplayStatus)}
              </span>
            </td>
          ` : ''}
          <td class="px-5 py-3 w-24 min-w-24 max-w-24 sticky right-0 z-20 bg-white group-hover:bg-slate-50 shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.35)]">
            <div class="flex items-center gap-1">
              ${this.activeDataMode !== 'files' || this.hasIngestionPermission('单门店已匹配数据', '单据详情') ? `<button class="px-2 py-1 text-xs rounded text-brand hover:bg-blue-50 action-btn" data-action="detail" data-id="${row.id}" title="${this.getCurrentLang() === 'cn' ? '单据详情' : '문서 상세'}">
                <i class="fa-solid fa-list-check"></i>
              </button>` : ''}
              ${this.activeStatusTab.files === 'all' ? '' : this.activeDataMode === 'archive' ? `
              <button class="px-2 py-1 text-xs rounded text-brand hover:bg-blue-50 action-btn" data-action="move-inbox" data-id="${row.id}" title="${this.getCurrentLang() === 'cn' ? '移动到收件箱' : '받은 편지함으로 이동'}">
                <i class="fa-solid fa-inbox"></i>
              </button>
              <button class="px-2 py-1 text-xs rounded text-amber-500 hover:bg-amber-50 action-btn row-edit-btn" data-action="edit" data-id="${row.id}" title="${this.getCurrentLang() === 'cn' ? '编辑' : '편집'}">
                <i class="fa-solid fa-pen-to-square row-edit-icon"></i>
              </button>
              ` : `
              ${this.renderMatchedWorkflowActions(row)}
              `}
            </div>
          </td>
        </tr>
      `;
    });

    if (isOriginalStoreList && this.loadMatchedGroupingFields().length) {
      const fields = this.loadMatchedGroupingFields();
      const labels = Object.fromEntries(this.getMatchedGroupingOptions().map(item => [item.value, item.label]));
      const entries = pageData.map((row, index) => ({ row, index, html: renderedRows[index] }));
      const renderGroups = (items, level = 0, parentKey = '') => {
        if (level >= fields.length) return items.map(item => item.html).join('');
        const field = fields[level];
        const groups = new Map();
        items.forEach(item => {
          const value = this.getMatchedGroupValue(item.row, field, item.index);
          if (!groups.has(value)) groups.set(value, []);
          groups.get(value).push(item);
        });
        return [...groups.entries()].map(([value, groupItems]) => {
          const key = `${parentKey}/${field}:${value}`;
          const expanded = !this.collapsedMatchedGroups.has(key);
          const ids = groupItems.map(item => item.row.id).join(',');
          return `<tr class="matched-dynamic-group-row border-b border-blue-100 bg-[#f7faff]" data-group-key="${this.escapeHtml(key)}">
            <td colspan="19" class="px-4 py-3">
              <div class="flex items-center gap-3" style="padding-left:${level * 22}px">
                <button type="button" class="matched-dynamic-expand-btn flex h-7 w-7 items-center justify-center rounded-md text-[#86909c] hover:bg-blue-100 hover:text-brand" data-group-key="${this.escapeHtml(key)}"><i class="fa-solid fa-chevron-right text-xs transition-transform ${expanded ? 'rotate-90' : ''}"></i></button>
                <input type="checkbox" class="matched-group-select rounded border-gray-300 text-brand" data-row-ids="${this.escapeHtml(ids)}">
                <span class="text-xs text-[#86909c]">${labels[field]}</span><strong class="text-sm text-[#1d2129]">${this.escapeHtml(value)}</strong>
                <span class="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand">${groupItems.length} 条</span>
              </div>
            </td>
          </tr>${expanded ? renderGroups(groupItems, level + 1, key) : ''}`;
        }).join('');
      };
      tbody.innerHTML = renderGroups(entries);
    } else {
      tbody.innerHTML = renderedRows.join('');
    }
    const expectedColumnCount = document.getElementById('ingestion-table-head-row')?.children.length || 0;
    Array.from(tbody.querySelectorAll(':scope > tr:not(.matched-dynamic-group-row)')).forEach((rowElement, rowIndex) => {
      if (expectedColumnCount && rowElement.children.length !== expectedColumnCount) {
        console.warn(`[文件收取] 第 ${rowIndex + 1} 行列数 ${rowElement.children.length} 与表头列数 ${expectedColumnCount} 不一致`);
      }
    });
    tbody.querySelectorAll('.matched-dynamic-expand-btn').forEach(button => {
      button.addEventListener('click', () => {
        const key = button.dataset.groupKey;
        if (this.collapsedMatchedGroups.has(key)) this.collapsedMatchedGroups.delete(key);
        else this.collapsedMatchedGroups.add(key);
        this.renderTable();
      });
    });

    tbody.querySelectorAll('.matched-group-select').forEach(groupCheckbox => {
      const ids = new Set(String(groupCheckbox.dataset.rowIds || '').split(',').filter(Boolean));
      const rows = Array.from(tbody.querySelectorAll('.row-cb')).filter(cb => ids.has(cb.value) && !cb.disabled);
      groupCheckbox.disabled = rows.length === 0;
      groupCheckbox.addEventListener('change', () => {
        rows.forEach(cb => { cb.checked = groupCheckbox.checked; });
        rows[0]?.dispatchEvent(new Event('change'));
      });
    });
    this.applyMatchedColumnVisibility();
    
    this.renderPagination();
    this.bindTableEvents();
    this.bindSourceLinks();
  },

  getStashPassDemoRows() {
    const names = ['金源路店', '华联中心店', '九州汇店', '商场东店', '金明店', '南方花园店', '八佰伴店', '崇信店'];
    const missing = [null, null, 'orionStoreCode', 'orionStoreName', 'salesTeam', null, null, null];
    const labels = {orionStoreCode:'好丽友交易处编码',orionStoreName:'好丽友交易处名称',salesTeam:'本部 Team',region:'区域',salesOffice:'营业所',acc:'ACC'};
    return names.map((name,index) => {
      const suffix = String(index + 1).padStart(3,'0');
      const row = {
        id:`STASH-PASS-DEMO-${suffix}`, month:'2026年08月',
        provideTime:`2026-08-${20 + index} 10:00:00`,
        customerStoreNo:`DEMO-${suffix}`, customerStoreCode:`DEMO-C${suffix}`,
        rawStoreCode:`DEMO-C${suffix}`, customerStoreName:`${name}（演示）`,
        storeName:`门店匹配演示-${suffix}.xlsx`, originalFileName:`门店匹配演示-${suffix}.xlsx`,
        orionStoreCode:`DEMO-T${suffix}`, orionStoreName:`${name}交易处（演示）`,
        salesTeam:'华北 Team', region:'华北区域', salesOffice:'石家庄营业所',
        acc:'演示连锁', customerAcc:'演示连锁', dealer:'演示商贸', partnerErp:'演示系统',
        handler:'POS担当', lastOperatorName:'系统',
        aiNote:missing[index] ? `缺少${labels[missing[index]]}，请补充后通过` : '门店映射信息已补全，待POS担当确认通过'
      };
      if (missing[index]) row[missing[index]] = '';
      if (missing[index] === 'acc') row.customerAcc = '';
      return {row,index:`pass-demo-${suffix}`};
    });
  },

  getStashSourceRows() {
    const rows = (typeof QAView !== 'undefined' && Array.isArray(QAView.standardData))
      ? QAView.standardData
      : [];
    const now = new Date();
    const fallbackSubmitTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const stashedAttachmentRows = this.getRoutedInboxAttachments('暂存').map(({ attachment, attachmentIndex, inboxItem, sourceRow }, index) => {
      const salesTeam = this.getLocalizedText(sourceRow.team || '华北 Team');
      return {
        row: {
          month: this.getDisplayMonth(sourceRow),
          storeName: attachment.name,
          storeCode: '-',
          aiNote: '附件已暂存，待补充门店字段后进入质量检查。',
          salesTeam,
          region: sourceRow.region || '华北区域',
          salesOffice: sourceRow.salesOffice || '石家庄营业所',
          dealer: sourceRow.dealer || this.getLocalizedText(sourceRow.storeName) || '-',
          sourceEmailId: inboxItem.id,
          sourceAttIdx: attachmentIndex
        },
        index: `stash-${inboxItem.id}-${attachmentIndex}-${index}`
      };
    });
    const reviewDemoRow = {
      row: {
        id: 'STASH-REVIEW-001',
        month: '2026年05月',
        partnerErp: '多客隆',
        customerStoreNo: 'S0316608',
        rawStoreCode: 'S1089276',
        customerStoreName: '多客隆金明店',
        storeName: '多客隆金明店-销售明细.xlsx',
        storeCode: 'C9001015',
        orionStoreCode: 'C9001015',
        orionStoreName: '多客隆金明店',
        aiNote: '门店映射信息已补充，等待POS担当复核',
        salesTeam: '华中 Team',
        region: '中部区域',
        salesOffice: '武汉营业所',
        acc: '南阳万德隆',
        handler: 'POS担当'
      },
      index: 'review-demo-001'
    };
    return [
      ...this.getStashPassDemoRows(),
      ...stashedAttachmentRows,
      ...rows.map((row, index) => ({ row, index })).slice(0, 5),
      reviewDemoRow
    ].map((item) => {
      const key = this.getStashRowKey(item.row, item.index);
      const failed = this.failedStashKeys.has(key);
      const savedEdits = this.stashEdits.get(key) || {};
      return {
        ...item,
        key,
        row: {
          ...(failed
          ? {
              ...item.row,
              aiNote: '未校验到门店编码/所属关系，请检查门店主数据。'
            }
          : item.row),
          provideTime: this.getRowSubmitTime(item.row) || fallbackSubmitTime,
          ...savedEdits
        }
      };
    }).filter(item => !this.promotedStashKeys.has(item.key));
  },

  getStashRowKey(row, index) {
    if (row?.sourceEmailId && typeof row.sourceAttIdx === 'number') {
      return `attachment-${row.sourceEmailId}-${row.sourceAttIdx}`;
    }
    if (row?.id) return `standard-${row.id}`;
    const name = row?.storeName || row?.fileName || 'row';
    return `standard-${index}-${name}`;
  },

  getStashWorkflow(key) {
    try {
      const state = JSON.parse(localStorage.getItem('pos_demo_stash_workflow') || '{}');
      const defaultStatus = key === 'standard-STASH-REVIEW-001' ? 'POS担当待处理' : '待处理';
      const workflow = state[key] || { workflowStatus: defaultStatus };
      if (!workflow.currentOwnerType) {
        workflow.currentOwnerType = workflow.workflowStatus === '营业担当处理中' ? 'sales' : 'pos';
      }
      if (!workflow.targetSalesTeam && workflow.currentOwnerType === 'sales') {
        workflow.targetSalesTeam = workflow.handler || '';
      }
      return workflow;
    } catch (error) { return { workflowStatus: '待处理' }; }
  },

  saveStashWorkflow(key, patch) {
    let state = {};
    try { state = JSON.parse(localStorage.getItem('pos_demo_stash_workflow') || '{}'); } catch (error) {}
    state[key] = { ...(state[key] || {}), ...patch };
    localStorage.setItem('pos_demo_stash_workflow', JSON.stringify(state));
    return state[key];
  },

  getStashDisplayStatus(key) {
    const status = this.getStashWorkflow(key).workflowStatus;
    return ({ 待处理: '待处理', 校验中: '校验中', 营业担当处理中: '驳回待处理', POS担当待处理: '待复核' })[status] || status;
  },

  getStashStatusStyle(key) {
    const status = this.getStashWorkflow(key).workflowStatus;
    return ({
      待处理: 'border-amber-200 bg-amber-50 text-amber-700',
      校验中: 'border-blue-200 bg-blue-50 text-blue-700',
      营业担当处理中: 'border-blue-200 bg-blue-50 text-blue-700',
      POS担当待处理: 'border-violet-200 bg-violet-50 text-violet-700',
      已通过: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      作废: 'border-red-200 bg-red-50 text-red-600'
    })[status] || 'border-slate-200 bg-slate-50 text-slate-600';
  },

  getStashResponsibility(row = {}, key = '') {
    const workflow = this.getStashWorkflow(key);
    const status = workflow.workflowStatus || '待处理';
    let currentOwnerName = workflow.currentOwnerName;
    const hasOwner = value => Boolean(String(value || '').trim()) && String(value).trim() !== '-';
    if (!hasOwner(currentOwnerName)) {
      if (workflow.currentOwnerType === 'sales') currentOwnerName = this.getStashOwnerTeam(row, workflow) || '营业担当';
      else if (workflow.currentOwnerType === 'system') currentOwnerName = '系统';
      else currentOwnerName = status === '已完成' ? '系统' : 'POS担当';
    }
    return {
      currentOwnerName,
      lastOperatorName: workflow.lastOperatorName || workflow.salesSubmittedBy || workflow.rejectedBy || '系统'
    };
  },

  getStashOwnerTeam(row = {}, workflow = {}) {
    const target = workflow.targetSalesTeam && workflow.targetSalesTeam !== 'POS担当'
      ? workflow.targetSalesTeam
      : '';
    return target || row.salesTeam || row.team || '';
  },

  hasStashEditPermission() {
    if (this.isPosActor()) return true;
    const role = typeof SettingsView !== 'undefined'
      ? SettingsView.roles?.find((item) => item.name === Store.getState().userRole)
      : null;
    return Boolean(role?.functions?.some((permission) => permission === '文件收取/单门店未匹配数据:编辑'));
  },

  canEditStashRow(item) {
    if (!item?.key) return false;
    const workflow = this.getStashWorkflow(item.key);
    const status = workflow.workflowStatus || '待处理';
    if (this.isPosActor()) return ['待处理', 'POS担当待处理'].includes(status);
    const actor = Store.getState();
    return this.hasStashEditPermission()
      && status === '营业担当处理中'
      && workflow.currentOwnerType === 'sales'
      && this.getStashOwnerTeam(item.row, workflow) === actor.team;
  },

  canSelectStashRow(item) {
    return this.canEditStashRow(item);
  },

  getStashEditDisabledReason(item) {
    const workflow = this.getStashWorkflow(item.key);
    const status = workflow.workflowStatus || '待处理';
    if (!this.isPosActor()) {
      if (status === '待处理') return '当前责任人为POS担当，驳回至所属Team后方可编辑';
      if (status === 'POS担当待处理') return '当前为待复核，营业担当不可修改';
      if (this.getStashOwnerTeam(item.row, workflow) !== Store.getState().team) return '该单据不属于当前账号处理范围';
    }
    return '当前状态不可编辑';
  },

  getFilteredStashRows() {
    const keyword = this.filters.fileName.trim().toLowerCase();
    return this.getStashSourceRows().filter(({ row, index }) => {
      if (!this.matchesPeriodFilters(row, 'stash')) return false;
      const key = this.getStashRowKey(row, index);
      const workflow = this.getStashWorkflow(key);
      const tabStatus = this.activeStatusTab.stash || 'all';
      const activeStatus = tabStatus === 'all' ? (this.filters.stashStatus || 'all') : tabStatus;
      const workflowStatus = workflow.workflowStatus || '待处理';
      const matchesStatus = activeStatus === 'all'
        ? (this.allStatusSelections.stash || []).includes(
            workflowStatus === '作废' ? 'voided'
              : workflowStatus === '待处理' ? 'pending'
              : workflowStatus === '校验中' ? 'checking'
              : workflowStatus === '营业担当处理中' ? 'processing' : 'review'
          )
        : activeStatus === 'pending'
        ? workflowStatus === '待处理'
        : activeStatus === 'checking'
        ? workflowStatus === '校验中'
        : activeStatus === 'processing'
        ? workflowStatus === '营业担当处理中'
        : activeStatus === 'review'
        ? workflowStatus === 'POS担当待处理'
        : workflowStatus === '作废';
      if (!matchesStatus) {
        return false;
      }
      if (!this.isPosActor()) {
        const actor = Store.getState();
        const sameScope = this.getStashOwnerTeam(row, workflow) === actor.team
          || row.salesOffice === actor.salesOffice;
        if (!sameScope) return false;
      }
      if (keyword) {
        return this.matchesStashSearch(row, index, keyword);
      }
      return true;
    });
  },

  renderStashTable() {
    const container = document.getElementById('ingestion-stash-container');
    if (!container) return;

    const rows = this.getFilteredStashRows();
    const totalCount = document.getElementById('total-count');
    if (totalCount) totalCount.textContent = String(rows.length);
    const tableRows = rows.map(({ row, index, key }) => {
      const stashWorkflow = this.getStashWorkflow(key);
      const handler = stashWorkflow.handler || row.handler || 'POS担当';
      const displayMonth = row.month || this.getCurrentDisplayMonth();
      const rawStoreCode = this.getStashRawStoreCode(row, index);
      const abnormalReason = this.getStashAbnormalReason(row);
      const customerStoreName = row.customerStoreName || '-';
      const customerStoreCode = row.customerStoreCode || '-';
      const dealer = row.customerDealer || row.dealer || '-';
      const acc = row.customerAcc || '-';
      const headquarters = row.customerHeadquarters || '-';
      const salesOffice = row.customerSalesOffice || '-';
      const isRejected = this.rejectedStashKeys.has(key);
      const stashStatus = stashWorkflow.workflowStatus || '待处理';
      const isProcessing = stashStatus === '营业担当处理中';
      const canPosReject = this.isPosActor() && this.hasIngestionPermission('单门店未匹配数据', '驳回') && ['待处理', 'POS担当待处理'].includes(stashStatus);
      const canPosApprove = this.isPosActor() && ['待处理', 'POS担当待处理'].includes(stashStatus);
      const item = { row, index, key };
      const responsibility = this.getStashResponsibility(row, key);
      const deliveryFields = this.getStoreDeliveryFields(row, index, {
        rawStoreCode,
        customerStoreName,
        dealer,
        acc
      });
      const canEdit = this.canEditStashRow(item);
      const canSalesSubmit = !this.isPosActor() && canEdit;
      const canVoid = ['待处理', 'POS担当待处理'].includes(stashStatus)
        && ['pending', 'review'].includes(this.activeStatusTab.stash)
        && this.hasIngestionPermission('单门店未匹配数据', '作废');
      const canSelect = this.canSelectStashRow(item);
      const editReason = canEdit ? '编辑' : this.getStashEditDisabledReason(item);
      return `
      <tr class="group bg-white hover:bg-slate-50 transition-colors ${isRejected ? 'bg-red-50/30' : ''}" data-stash-key="${this.escapeHtml(key)}">
        <td class="px-4 py-3 w-[60px]"><input type="checkbox" class="row-cb-ingestion-stash rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40" data-stash-key="${this.escapeHtml(key)}" title="${this.escapeHtml(canSelect ? '可选择处理' : editReason)}" ${canSelect ? '' : 'disabled'}></td>
        <td class="px-4 py-3 text-[#4e5969]">${this.escapeHtml(deliveryFields.time || displayMonth)}</td>
        <td class="px-4 py-3">
          <span class="font-medium text-[#4e5969] flex items-center gap-2" title="${this.escapeHtml(deliveryFields.originalFileName)}">
            <i class="fa-solid fa-file-excel text-green-600"></i>
            <span class="truncate max-w-[220px]">${this.escapeHtml(deliveryFields.originalFileName)}</span>
          </span>
        </td>
        <td class="px-4 py-3"><button type="button" class="ingestion-stash-preview-trigger truncate block max-w-[240px] text-brand hover:text-blue-700 hover:underline text-left transition-colors" data-index="${index}" data-email-id="${row.sourceEmailId || ''}" data-att-idx="${typeof row.sourceAttIdx === 'number' ? row.sourceAttIdx : ''}" title="预览 ${this.escapeHtml(deliveryFields.currentFileName)}">${this.escapeHtml(deliveryFields.currentFileName)}</button></td>
        <td class="px-4 py-3">${this.escapeHtml(deliveryFields.partnerErp)}</td>
        <td class="px-5 py-3 font-mono">${this.escapeHtml(deliveryFields.customerStoreNo)}</td>
        <td class="px-5 py-3 font-mono">${this.escapeHtml(deliveryFields.rawTradeCode)}</td>
        <td class="px-5 py-3"><span>${this.escapeHtml(deliveryFields.customerStoreName)}</span></td>
        <td class="px-5 py-3 font-mono text-brand">${this.escapeHtml(deliveryFields.orionTradeCode)}</td>
        <td class="px-5 py-3">${this.escapeHtml(deliveryFields.orionTradeName)}</td>
        <td class="px-5 py-3 text-amber-700">${this.renderStashAbnormalCell(row, index)}</td>
        <td class="px-5 py-3">${this.escapeHtml(deliveryFields.salesTeam)}</td>
        <td class="px-5 py-3">${this.escapeHtml(deliveryFields.region)}</td>
        <td class="px-5 py-3">${this.escapeHtml(deliveryFields.salesOffice)}</td>
        <td class="px-5 py-3">${this.escapeHtml(deliveryFields.acc)}</td>
        <td class="px-5 py-3 text-[#4e5969]">${this.escapeHtml(responsibility.lastOperatorName || '-')}</td>
        <td class="px-5 py-3"><span class="inline-flex rounded-full border px-2 py-1 text-xs font-semibold ${this.getStashStatusStyle(key)}">${this.escapeHtml(this.getStashDisplayStatus(key))}</span></td>
        <td class="px-5 py-3 sticky right-0 z-10 bg-white group-hover:bg-slate-50 shadow-[-6px_0_10px_-10px_rgba(15,23,42,0.45)]">
          <div class="flex items-center gap-1">
            ${this.hasIngestionPermission('单门店未匹配数据', '单据详情') ? `<button type="button" class="ingestion-stash-detail-btn px-2 py-1 text-xs rounded text-brand hover:bg-blue-50 transition-colors" data-stash-key="${this.escapeHtml(key)}" title="单据详情">
              <i class="fa-solid fa-list-check"></i>
            </button>` : ''}
            ${this.activeStatusTab.stash === 'all' ? '' : `
              ${this.canPassStash() && stashStatus === '待处理' ? `<button type="button" class="ingestion-stash-pass-btn px-2 py-1 text-xs rounded text-emerald-600 hover:bg-emerald-50" data-stash-key="${this.escapeHtml(key)}" data-menu-label="通过" title="通过"><i class="fa-solid fa-check"></i></button>` : ''}
              ${canPosApprove ? `<button type="button" class="ingestion-stash-approve-btn px-2 py-1 text-xs rounded text-emerald-600 hover:bg-emerald-50" data-stash-key="${this.escapeHtml(key)}" data-menu-label="校验" title="校验"><i class="fa-solid fa-check"></i></button>` : ''}
              ${canPosReject ? `<button type="button" class="ingestion-stash-reject-btn px-2 py-1 text-xs rounded text-red-500 hover:bg-red-50" data-stash-key="${this.escapeHtml(key)}" data-menu-label="驳回" title="${stashStatus === 'POS担当待处理' ? '再次驳回' : '驳回'}"><i class="fa-solid fa-reply"></i></button>` : ''}
              ${canEdit ? `<button type="button" class="ingestion-stash-edit-btn px-2 py-1 text-xs rounded text-amber-500 hover:bg-amber-50 transition-colors" data-stash-key="${this.escapeHtml(key)}" data-menu-label="编辑" title="编辑">
                <i class="fa-solid fa-pen-to-square stash-edit-icon"></i>
              </button>` : ''}
              ${canSalesSubmit ? `<button type="button" class="ingestion-stash-sales-submit-btn px-2 py-1 text-xs rounded text-green-600 hover:bg-green-50" data-stash-key="${this.escapeHtml(key)}" data-menu-label="提交" title="提交"><i class="fa-solid fa-check"></i></button>` : ''}
              ${canVoid ? `<button type="button" class="ingestion-stash-void-btn px-2 py-1 text-xs rounded text-red-500 hover:bg-red-50" data-stash-key="${this.escapeHtml(key)}" data-menu-label="作废" title="作废"><i class="fa-regular fa-circle-xmark"></i></button>` : ''}
            `}
          </div>
        </td>
      </tr>
    `;
    }).join('');

    container.innerHTML = `
      <div class="platform-section-gap"></div>
      <div class="flex shrink-0 items-center justify-end border-b border-gray-100 bg-white px-6 py-3">
        <div class="ml-auto flex items-center gap-2">
          <div class="relative">
            <button type="button" id="stash-column-button" class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#4e5969] hover:bg-blue-50 hover:text-brand"><i class="fa-solid fa-table-columns"></i><span>字段配置</span></button>
            <div id="stash-column-panel" class="hidden absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
              <div class="mb-2 flex items-center justify-between"><strong class="text-sm text-[#1d2129]">字段配置</strong><button type="button" id="stash-column-reset" class="text-xs text-brand hover:underline">恢复默认</button></div>
              <div id="stash-column-options" class="grid max-h-72 grid-cols-1 gap-0.5 overflow-auto"></div>
            </div>
          </div>
          ${this.canPassStash('批量通过') ? '<button type="button" id="stash-toolbar-pass" disabled class="settings-table-tool-button disabled:opacity-40 disabled:cursor-not-allowed"><i class="fa-solid fa-check"></i> 批量通过</button>' : ''}
          <button type="button" id="stash-toolbar-approve" disabled class="rounded-lg bg-[#86909c] px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>门店名称/编码校验</button>
        </div>
      </div>
      <div class="ingestion-stash-table-shell animate-[fadeIn_0.22s_ease-out] min-h-0 flex-1 overflow-auto bg-white">
        <table class="ingestion-stash-wide-table ${rows.length === 0 ? 'is-empty' : ''} w-full table-fixed text-left text-sm text-[#4e5969]">
          <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
            <tr>
              <th class="px-4 py-4 w-[60px] rounded-tl-lg sticky left-0 z-30 bg-[#f7f8fa]"><input type="checkbox" id="ingestion-stash-select-all" class="rounded border-gray-300 text-brand focus:ring-brand"></th>
              <th class="px-4 py-4 w-32">所属时间</th>
              <th class="px-4 py-4 w-64">原始文件名</th>
              <th class="px-4 py-4 w-64">当前文件名</th>
              <th class="px-4 py-4 w-36">客户系统</th>
              <th class="px-5 py-4 w-28">客户门店号</th>
              <th class="px-5 py-4 w-32">客户门店编码</th>
              <th class="px-5 py-4 w-40">客户门店名称</th>
              <th class="px-5 py-4 w-40">好丽友交易处编码</th>
              <th class="px-5 py-4 w-48">好丽友交易处名称</th>
              <th class="px-5 py-4 w-52">异常说明</th>
              <th class="px-5 py-4 w-36">本部TEAM</th>
              <th class="px-5 py-4 w-32">区域</th>
              <th class="px-5 py-4 w-36">营业所</th>
              <th class="px-5 py-4 w-24">ACC</th>
              <th class="px-5 py-4 w-28">最近操作人</th>
              <th class="px-5 py-4 w-32">匹配处理状态</th>
              <th class="px-5 py-4 w-24 rounded-tr-lg sticky right-0 z-30 bg-[#f7f8fa] shadow-[-6px_0_10px_-10px_rgba(15,23,42,0.45)]">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            ${tableRows}
          </tbody>
        </table>
        ${rows.length === 0 ? `
          <div class="ingestion-stash-empty-state">
            <i class="fa-regular fa-folder-open" aria-hidden="true"></i>
            <p>暂无符合条件的文件数据</p>
            <button type="button" id="stash-empty-reset">重置筛选</button>
          </div>
        ` : ''}
      </div>
    `;

    this.renderPagination();
    this.bindStashEvents();
    this.bindStashToolbarEvents();
  },

  applyStashColumnVisibility() {
    const table = document.querySelector('#ingestion-stash-container table');
    if (!table) return;
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr > th'));
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('ingestion_stash_visible_columns_v5') || 'null'); } catch (error) { saved = null; }
    const defaultVisible = [0, 1, 6, 7, 10, 15, 16, 17];
    const visible = new Set(Array.isArray(saved) ? saved.map(Number) : defaultVisible);
    headers.forEach((header, index) => {
      const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
      const label = header.textContent.trim();
      const required = stableIndex === 0 || label.endsWith('状态') || label === '操作';
      const show = required || visible.has(stableIndex);
      header.style.display = show ? '' : 'none';
      table.querySelectorAll(':scope > tbody > tr').forEach(row => {
        if (row.children.length === headers.length) (row.querySelector(`[data-platform-column-index="${stableIndex}"]`) || row.children[index]).style.display = show ? '' : 'none';
      });
    });
    const columnWidths = [60, 128, 224, 224, 128, 112, 128, 160, 160, 192, 208, 144, 128, 144, 96, 112, 96, 72];
    const visibleWidth = headers.reduce((total, header, index) => {
      const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
      return total + (getComputedStyle(header).display === 'none' ? 0 : columnWidths[stableIndex]);
    }, 0);
    const isEmpty = Boolean(document.querySelector('#ingestion-stash-container .ingestion-stash-empty-state'));
    table.classList.toggle('is-empty', isEmpty);
    table.style.width = isEmpty ? '100%' : `max(100%, ${visibleWidth}px)`;
    table.style.minWidth = isEmpty ? '100%' : `${visibleWidth}px`;
  },

  bindStashToolbarEvents() {
    const table = document.querySelector('#ingestion-stash-container table');
    const button = document.getElementById('stash-column-button');
    const panel = document.getElementById('stash-column-panel');
    const options = document.getElementById('stash-column-options');
    const sync = () => {
      if (!table || !options) return;
      const headers = Array.from(table.querySelectorAll(':scope > thead > tr > th'));
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('ingestion_stash_visible_columns_v5') || 'null'); } catch (error) { saved = null; }
      const defaultVisible = [0, 1, 6, 7, 10, 15, 16, 17];
      const visible = new Set(Array.isArray(saved) ? saved.map(Number) : defaultVisible);
      options.innerHTML = headers.map((header, index) => {
        const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
        const label = header.textContent.trim() || '选择';
        const required = stableIndex === 0 || label.endsWith('状态') || label === '操作';
        return `<label class="${required ? 'hidden ' : ''}flex cursor-pointer items-center gap-2 rounded-lg px-1 py-2 hover:bg-gray-50"><input type="checkbox" class="stash-column-option rounded border-gray-300 text-brand" value="${stableIndex}" ${visible.has(stableIndex) ? 'checked' : ''}><span class="text-sm text-[#4e5969]">${this.escapeHtml(label)}</span></label>`;
      }).join('');
      options.querySelectorAll('.stash-column-option').forEach(option => option.addEventListener('change', () => {
        const selected = Array.from(options.querySelectorAll('.stash-column-option:checked')).map(item => Number(item.value));
        headers.forEach((header, index) => {
          const label = header.textContent.trim();
          if (Number(header.dataset.platformColumnIndex ?? index) === 0 || label.endsWith('状态') || label === '操作') selected.push(Number(header.dataset.platformColumnIndex ?? index));
        });
        localStorage.setItem('ingestion_stash_visible_columns_v5', JSON.stringify([...new Set(selected)]));
        this.applyStashColumnVisibility();
      }));
    };
    button?.addEventListener('click', event => { event.stopPropagation(); sync(); panel?.classList.toggle('hidden'); });
    panel?.addEventListener('click', event => event.stopPropagation());
    document.getElementById('stash-column-reset')?.addEventListener('click', () => { localStorage.removeItem('ingestion_stash_visible_columns_v5'); sync(); this.applyStashColumnVisibility(); });
    document.getElementById('stash-toolbar-pass')?.addEventListener('click', () => this.passStashRows(this.getSelectedStashRows(), true));
    document.getElementById('stash-toolbar-approve')?.addEventListener('click', () => document.getElementById('btn-batch-approve')?.click());
    document.getElementById('stash-empty-reset')?.addEventListener('click', () => {
      this.resetFilters();
      this.syncSearchControlUI();
      this.syncOrgFilterUI();
    });
    this.applyStashColumnVisibility();
  },

  updateStashBatchButton() {
    const container = document.getElementById('ingestion-stash-container');
    const rowCheckboxes = Array.from(container?.querySelectorAll('.row-cb-ingestion-stash') || []);
    const actionableCheckboxes = rowCheckboxes.filter((checkbox) => !checkbox.disabled);
    const selected = actionableCheckboxes.filter((checkbox) => checkbox.checked).length;
    const passBtn = document.getElementById('stash-toolbar-pass');
    if (passBtn) passBtn.disabled = !selected || this.stashCheckState.active;
    const approveBtn = document.getElementById('btn-batch-approve');
    const toolbarApproveBtn = document.getElementById('stash-toolbar-approve');
    const checkingHint = document.getElementById('stash-checking-hint');
    const checkingCount = document.getElementById('stash-checking-count');
    const selectAll = container?.querySelector('#ingestion-stash-select-all');

    if (checkingHint) {
      const shouldShow = this.activeDataMode === 'stash' && this.stashCheckState.active;
      checkingHint.classList.toggle('hidden', !shouldShow);
      if (checkingCount) checkingCount.textContent = this.stashCheckState.count || selected || 0;
    }

    if (approveBtn) {
      if (this.stashCheckState.active) {
        approveBtn.disabled = true;
        approveBtn.className = 'px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
        approveBtn.innerHTML = this.isPosActor()
          ? '<i class="fa-solid fa-wand-magic-sparkles mr-1"></i>门店名称/编码校验'
          : '<i class="fa-solid fa-check mr-1"></i>批量提交处理结果';
      } else {
        approveBtn.disabled = selected === 0;
        approveBtn.className = selected > 0
        ? 'px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:bg-blue-700 hover:shadow-brand/30 hover:-translate-y-0.5'
        : 'px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
        approveBtn.innerHTML = this.isPosActor()
          ? '<i class="fa-solid fa-wand-magic-sparkles mr-1"></i>门店名称/编码校验'
          : '<i class="fa-solid fa-check mr-1"></i>批量提交处理结果';
      }
    }
    if (toolbarApproveBtn) {
      toolbarApproveBtn.disabled = this.stashCheckState.active || selected === 0;
      toolbarApproveBtn.className = selected > 0 && !this.stashCheckState.active
        ? 'rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700'
        : 'rounded-lg bg-[#86909c] px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50';
      toolbarApproveBtn.innerHTML = this.isPosActor()
        ? `<i class="fa-solid fa-wand-magic-sparkles mr-1"></i>门店名称/编码校验${selected ? `（${selected}）` : ''}`
        : `<i class="fa-solid fa-check mr-1"></i>批量提交处理结果${selected ? `（${selected}）` : ''}`;
    }

    if (selectAll) {
      selectAll.disabled = actionableCheckboxes.length === 0;
      selectAll.checked = selected > 0 && selected === actionableCheckboxes.length;
      selectAll.indeterminate = selected > 0 && selected < actionableCheckboxes.length;
    }
  },

  bindStashEvents() {
    const container = document.getElementById('ingestion-stash-container');
    const selectAll = container?.querySelector('#ingestion-stash-select-all');
    const rowCheckboxes = Array.from(container?.querySelectorAll('.row-cb-ingestion-stash') || []);

    selectAll?.addEventListener('change', (event) => {
      rowCheckboxes.forEach((checkbox) => {
        if (!checkbox.disabled) checkbox.checked = event.target.checked;
      });
      this.updateStashBatchButton();
    });

    rowCheckboxes.forEach((checkbox) => {
      checkbox.addEventListener('change', () => this.updateStashBatchButton());
    });

    container?.querySelectorAll('.ingestion-stash-preview-trigger').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const emailId = trigger.dataset.emailId;
        const attIdx = trigger.dataset.attIdx;
        if (emailId && attIdx !== '') {
          const inboxItem = this.getInboxData().find(item => String(item.id) === String(emailId));
          const attachment = inboxItem?.attachments?.[Number(attIdx)];
          if (inboxItem && attachment) {
            this.showInboxAttachmentPreview(inboxItem, attachment);
          }
          return;
        }
        const index = Number(trigger.dataset.index);
        const key = trigger.closest('tr')?.dataset.stashKey;
        const item = this.getFilteredStashRows().find(stashItem => stashItem.key === key)
          || this.getFilteredStashRows().find(stashItem => Number(stashItem.index) === index);
        if (item) this.showStashStorePreview(item);
      });
    });

    container?.querySelectorAll('.ingestion-stash-detail-btn').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const key = trigger.dataset.stashKey;
        const item = this.getFilteredStashRows().find(row => row.key === key);
        if (!item) return;
        if (!this.hasIngestionPermission('单门店未匹配数据', '查看') || !this.hasIngestionPermission('单门店未匹配数据', '单据详情')) {
          Dialog.toast('当前账号无单据详情权限', 'warning');
          return;
        }
        const row = item.row || {};
        const displayMonth = row.month || this.getCurrentDisplayMonth();
        const rawStoreCode = this.getStashRawStoreCode(row, item.index);
        const workflow = this.getStashWorkflow(key);
        const responsibility = this.getStashResponsibility(row, key);
        const deliveryFields = this.getStoreDeliveryFields(row, item.index, {
          rawStoreCode,
          customerStoreName: row.customerStoreName || row.storeName || '-',
          dealer: row.customerDealer || row.dealer || '-',
          acc: row.customerAcc || row.acc || '-'
        });
        this.openDocumentDetail({
          moduleName: '文件收取 - 单门店未匹配数据',
          currentNode: '单门店未匹配数据',
          title: row.storeName || '暂存单据',
          nameLabel: '原始门店名称',
          statusText: this.getStashDisplayStatus(key),
          row: { ...row, ...workflow },
          moduleFields: [
            { label: '时间', value: deliveryFields.time || displayMonth },
            { label: '客户系统', value: deliveryFields.partnerErp },
            { label: '原始文件名', value: deliveryFields.originalFileName },
            { label: '当前文件名', value: deliveryFields.currentFileName },
            { label: '客户门店号', value: deliveryFields.customerStoreNo },
            { label: '客户门店编码', value: deliveryFields.rawTradeCode },
            { label: '客户门店名称', value: deliveryFields.customerStoreName },
            { label: '营业Team', value: deliveryFields.salesTeam },
            { label: '区域', value: deliveryFields.region },
            { label: '营业所', value: deliveryFields.salesOffice },
            { label: 'ACC', value: deliveryFields.acc },
            { label: '好丽友交易处编码', value: deliveryFields.orionTradeCode },
            { label: '好丽友交易处名称', value: deliveryFields.orionTradeName },
            { label: '异常说明', value: this.getStashAbnormalReason(row) },
            { label: '当前责任人', value: responsibility.currentOwnerName || '-' },
            { label: '最近操作人', value: responsibility.lastOperatorName || '-' }
          ]
        });
      });
    });

    container?.querySelectorAll('.ingestion-stash-pass-btn').forEach(button => button.addEventListener('click', () => {
      const item = this.getFilteredStashRows().find(item => item.key === button.dataset.stashKey);
      if (item) this.passStashRows([item]);
    }));
    container?.querySelectorAll('.ingestion-stash-approve-btn').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const item = this.getFilteredStashRows().find(row => row.key === trigger.dataset.stashKey);
        this.approveStashRow(item);
      });
    });

    container?.querySelectorAll('.ingestion-stash-reject-btn').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const key = trigger.dataset.stashKey;
        const item = this.getFilteredStashRows().find(row => row.key === key);
        if (!item || !this.isPosActor() || !this.hasIngestionPermission('单门店未匹配数据', '驳回') || !['待处理', 'POS担当待处理'].includes(this.getStashWorkflow(key).workflowStatus)) {
          Dialog.toast('当前账号或单据状态不可驳回', 'warning');
          return;
        }
        this.openStashRejectConfirm(item);
      });
    });

    container?.querySelectorAll('.ingestion-stash-sales-submit-btn').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const key = trigger.dataset.stashKey;
        const item = this.getFilteredStashRows().find(row => row.key === key);
        if (!item || !this.canEditStashRow(item) || this.isPosActor()) {
          Dialog.toast('当前单据尚未流转至你处理', 'warning');
          return;
        }
        this.openStashSalesSubmitDialog(item);
      });
    });

    container?.querySelectorAll('.ingestion-stash-void-btn').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const item = this.getFilteredStashRows().find(row => row.key === trigger.dataset.stashKey);
        if (!item || !this.hasIngestionPermission('单门店未匹配数据', '作废')) return;
        const status = this.getStashWorkflow(item.key).workflowStatus || '待处理';
        this.confirmVoidBusinessRecord({
          moduleName: '单门店未匹配数据', nodeName: status === 'POS担当待处理' ? '待复核' : '待POS担当处理',
          storeName: item.row.storeName || item.row.customerStoreName || this.getStashRawStoreCode(item.row, item.index),
          onConfirm: () => {
            const actor = Store.getState();
            this.saveStashWorkflow(item.key, { workflowStatus: '作废', currentOwnerType: 'none', currentOwnerName: '无', lastOperatorName: actor.userName || '当前用户', lastOperatorRole: actor.userRole || '', lastAction: '作废', lastOperatedAt: this.formatNowDateTime() });
            this.recordBusinessVoidLog('单门店未匹配数据', status === 'POS担当待处理' ? '待复核' : '待POS担当处理', item.row.storeName || item.row.customerStoreName || this.getStashRawStoreCode(item.row, item.index));
            setTimeout(() => { this.renderStashTable(); Dialog.toast('门店单据已作废', 'success'); }, 80);
          }
        });
      });
    });

    container?.querySelectorAll('.stash-headquarters-select').forEach(select => {
      select.addEventListener('change', () => {
        const row = select.closest('tr');
        const salesOfficeSelect = row?.querySelector('.stash-sales-office-select');
        if (!salesOfficeSelect) return;
        salesOfficeSelect.innerHTML = this.renderSelectOptions(this.getSalesOfficeOptions(select.value), '', '请选择营业所');
        salesOfficeSelect.value = '';
        salesOfficeSelect.classList.remove('border-red-300', 'ring-2', 'ring-red-100');
      });
    });

    container?.querySelectorAll('.ingestion-stash-edit-btn').forEach(trigger => {
      trigger.addEventListener('click', event => {
        event.stopPropagation();
        const key = trigger.dataset.stashKey;
        if (!key) return;
        const item = this.getFilteredStashRows().find((stashItem) => stashItem.key === key);
        this.openStashModificationDialog(item);
      });
    });

    this.updateStashBatchButton();
  },

  canPassStash(action = '通过') {
    return this.isPosActor() && this.activeStatusTab.stash === 'pending'
      && this.hasIngestionPermission('单门店未匹配数据', action);
  },

  stashPassMissing(row) {
    const fields = [
      ['好丽友交易处编码', row.orionStoreCode || row.matchedStoreCode],
      ['好丽友交易处名称', row.orionStoreName || row.matchedStoreName],
      ['本部 Team', row.salesTeam || row.team], ['区域', row.region],
      ['营业所', row.salesOffice], ['ACC', row.acc || row.customerAcc]
    ];
    return fields.filter(([,value]) => value == null || ['', '-', '—'].includes(String(value).trim())).map(([label]) => label);
  },

  restoreStashPasses() {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem('ingestion_stash_passes_v1') || '[]'); } catch (_) {}
    const workflow = this.loadWorkflowState();
    for (const entry of saved) {
      this.promotedStashKeys.add(entry.key);
      if (!this.data.some(row => row.id === entry.row.id)) this.data.unshift({...entry.row, ...(workflow[entry.row.id] || {})});
    }
  },

  passStashRows(items, batch = false) {
    if (!this.canPassStash(batch ? '批量通过' : '通过') || this.stashCheckState.active) return;
    const keys = [...new Set(items.map(item => item.key))];
    if (!keys.length) return;
    const current = new Map(this.getFilteredStashRows().map(item => [item.key,item]));
    const passed = [];
    for (const key of keys) {
      const item = current.get(key);
      if (!item || !this.canSelectStashRow(item) || this.stashPassMissing(item.row).length) continue;
      passed.push(item);
    }
    const at = this.formatNowDateTime();
    const entries = passed.map((item,index) => ({key:item.key,row:{
      ...item.row, ...this.buildPromotedStashRow(item,index),
      storeCode:item.row.orionStoreCode || item.row.matchedStoreCode,
      storeName:item.row.orionStoreName || item.row.matchedStoreName,
      team:item.row.salesTeam || item.row.team,
      region:item.row.region, salesOffice:item.row.salesOffice,
      acc:item.row.acc || item.row.customerAcc,
      suggestion:'必填信息校验通过，已匹配', lastAction:'通过',
      lastOperatorName:Store.getState().userName || 'POS担当', lastOperatedAt:at
    }}));
    const saved = JSON.parse(localStorage.getItem('ingestion_stash_passes_v1') || '[]');
    localStorage.setItem('ingestion_stash_passes_v1',JSON.stringify([...saved,...entries]));
    this.restoreStashPasses();
    this.updateStats();
    this.renderStashTable();
    const failed = keys.length - passed.length;
    if (typeof SettingsView !== 'undefined') SettingsView.appendCompetitorProductLog(batch ? '批量通过' : '通过','单门店未匹配数据',`已选中${keys.length}条，校验通过${passed.length}条，失败${failed}条`);
    const successMessage = '已流至单门店已匹配列表。';
    const failureMessage = '仍停留在单门店未匹配列表，请补全必填信息后重试。';
    const resultMessage = batch
      ? `<p>已选中${keys.length}条，校验通过${passed.length}条，失败${failed}条。</p><p class="mt-3 text-xs text-slate-500">${passed.length ? '校验通过的数据' + successMessage : ''}${failed ? '失败的数据' + failureMessage : ''}</p>`
      : `<p>${passed.length ? '该门店' + successMessage : '该门店必填信息不完整，' + failureMessage}</p>`;
    Dialog.show({title:batch ? '批量通过结果' : (passed.length ? '通过成功' : '通过失败'),
      content:resultMessage,
      confirmText:'确定'});
    document.querySelector('#overlay-container .dialog-cancel')?.classList.add('hidden');
  },

  approveStashRow(item) {
    const workflow = item?.key ? this.getStashWorkflow(item.key) : null;
    if (!item || !this.isPosActor() || !this.hasIngestionPermission('单门店未匹配数据', '校验') || !['待处理', 'POS担当待处理'].includes(workflow?.workflowStatus || '')) {
      Dialog.toast('当前账号或单据状态不可校验', 'warning');
      return;
    }
    this.openStashAiCheckConfirm([item]);
  },

  openStashRejectConfirm(item) {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const row = item.row || {};
    const key = item.key;
    const handler = row.salesTeam || row.team || '华北 Team';
    const rejectAssignee = this.getRejectAssignee(handler);
    const abnormalReason = this.getStashAbnormalReason(row);

    overlay.innerHTML = `
      <div id="stash-reject-overlay" class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6">
        <div class="w-full max-w-xl rounded-2xl bg-white shadow-2xl overflow-hidden animate-[fadeIn_0.18s_ease-out]" role="dialog" aria-modal="true" aria-labelledby="stash-reject-title">
          <div class="px-6 py-5 border-b border-gray-100 flex items-start justify-between gap-4">
            <div class="min-w-0">
              <h3 id="stash-reject-title" class="text-lg font-bold text-[#1d2129]">驳回</h3>
              <p class="mt-1 text-sm text-[#86909c] truncate" title="${this.escapeHtml(row.storeName || '-')} · ${this.escapeHtml(row.storeCode || '-')}">${this.escapeHtml(row.storeName || '-')} · ${this.escapeHtml(row.storeCode || '-')}</p>
            </div>
            <button type="button" id="stash-reject-close" class="w-8 h-8 shrink-0 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" aria-label="关闭">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="px-6 py-5 space-y-4">
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">驳回影响范围</h4>
              <div class="rounded-xl bg-[#f7f8fa] px-4 py-3 text-sm leading-6 text-[#4e5969]">驳回按门店维度执行，该门店下所有未匹配数据将随门店一并同步驳回。</div>
            </section>
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">驳回信息</h4>
              <dl class="overflow-hidden rounded-xl bg-[#f7f8fa]">
                <div class="grid grid-cols-[96px_1fr] gap-3 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">AI 判断</dt>
                  <dd class="text-sm leading-6 text-[#1d2129]">${this.escapeHtml(abnormalReason)}</dd>
                </div>
                <div class="grid grid-cols-[96px_1fr] gap-3 border-t border-gray-200/70 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">营业担当</dt>
                  <dd class="text-sm font-semibold text-[#1d2129]">${this.escapeHtml(rejectAssignee.user)}</dd>
                </div>
              </dl>
            </section>
            <label class="block">
              <span class="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#86909c]">手动备注信息</span>
              <textarea id="stash-reject-manual-note" rows="3" maxlength="500"
                class="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm leading-6 text-[#1d2129] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                placeholder="请输入补充说明或处理建议"></textarea>
              <span class="mt-1.5 block text-xs text-[#86909c]">选填，可补充本次驳回的具体原因或处理建议</span>
            </label>
          </div>
          <div class="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button type="button" id="stash-reject-cancel" class="px-4 py-2 rounded-lg text-sm text-[#4e5969] bg-gray-100 hover:bg-gray-200 transition-colors">取消</button>
            <button type="button" id="stash-reject-submit" class="px-4 py-2 rounded-lg text-sm text-white bg-red-500 hover:bg-red-600 transition-colors shadow-sm">确认驳回</button>
          </div>
        </div>
      </div>
    `;

    const close = () => { overlay.innerHTML = ''; };
    const modalOverlay = overlay.querySelector('#stash-reject-overlay');
    const noteInput = overlay.querySelector('#stash-reject-manual-note');
    overlay.querySelector('#stash-reject-close')?.addEventListener('click', close);
    overlay.querySelector('#stash-reject-cancel')?.addEventListener('click', close);
    modalOverlay?.addEventListener('click', event => {
      if (event.target === modalOverlay) close();
    });
    overlay.querySelector('#stash-reject-submit')?.addEventListener('click', () => {
      const selectedTeam = rejectAssignee.team;
      row.rejectNote = noteInput?.value.trim() || '';
      row.handler = selectedTeam;
      this.stashEdits.set(key, {
        ...(this.stashEdits.get(key) || {}),
        handler: selectedTeam,
        rejectNote: row.rejectNote
      });
      this.rejectedStashKeys.add(key);
      this.saveStashWorkflow(key, {
        workflowStatus: '营业担当处理中', rejectNote: row.rejectNote,
        currentOwnerType: 'sales', targetSalesTeam: selectedTeam,
        currentOwnerName: rejectAssignee.label, currentOwnerTeam: selectedTeam,
        currentOwnerUserName: rejectAssignee.user,
        handler: selectedTeam, rejectedBy: Store.getState().userName, rejectedAt: this.formatNowDateTime(),
        lastOperatorName: Store.getState().userName, lastOperatorRole: Store.getState().userRole,
        lastAction: '驳回', lastOperatedAt: this.formatNowDateTime()
      });
      close();
      this.renderStashTable();
      Dialog.toast(`${row.storeName || '未匹配数据'} 已驳回至 ${rejectAssignee.user}`, 'success');
    });
    noteInput?.focus();
  },

  openStashSalesSubmitDialog(item) {
    if (this.isPosActor() || !this.canEditStashRow(item)) {
      Dialog.toast('当前单据尚未流转至你处理', 'warning');
      return;
    }
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const row = item.row || {};
    const workflow = this.getStashWorkflow(item.key);
    overlay.innerHTML = `<div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6"><div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden"><div class="px-6 py-5 border-b border-gray-100"><h3 class="text-lg font-bold">提交未匹配数据处理结果</h3><p class="mt-1 text-sm text-[#86909c]">${this.escapeHtml(row.storeName || '-')}</p></div><div class="px-6 py-5 space-y-4"><div class="rounded-xl border border-red-100 bg-red-50 px-4 py-3"><div class="text-xs font-semibold text-red-500">POS驳回原因</div><div class="mt-1 text-sm">${this.escapeHtml(workflow.rejectNote || '-')}</div></div><label class="block"><span class="block mb-2 text-xs font-semibold">处理说明 <em class="text-red-500">*</em></span><textarea id="stash-sales-note" rows="4" class="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"></textarea></label></div><div class="px-6 py-4 border-t border-gray-100 flex justify-end gap-3"><button id="stash-sales-cancel" class="px-4 py-2 rounded-lg bg-gray-100 text-sm">取消</button><button id="stash-sales-submit" class="px-4 py-2 rounded-lg bg-brand text-white text-sm">提交POS复核</button></div></div></div>`;
    const close = () => { overlay.innerHTML = ''; };
    overlay.querySelector('#stash-sales-cancel')?.addEventListener('click', close);
    overlay.querySelector('#stash-sales-submit')?.addEventListener('click', () => {
      const note = overlay.querySelector('#stash-sales-note')?.value.trim() || '';
      if (!note) { Dialog.toast('请填写处理说明', 'error'); return; }
      this.saveStashWorkflow(item.key, { workflowStatus: 'POS担当待处理', currentOwnerType: 'pos', currentOwnerName: 'POS担当', currentOwnerTeam: '', salesSubmitNote: note, salesSubmittedBy: Store.getState().userName, salesSubmittedAt: this.formatNowDateTime(), handler: 'POS担当', lastOperatorName: Store.getState().userName, lastOperatorRole: Store.getState().userRole, lastAction: '提交处理结果', lastOperatedAt: this.formatNowDateTime() });
      close(); this.renderStashTable(); Dialog.toast('已进入待复核，当前责任人为POS担当', 'success');
    });
  },

  getSelectedStashRows() {
    const container = document.getElementById('ingestion-stash-container');
    const selectedKeys = new Set(
      Array.from(container?.querySelectorAll('.row-cb-ingestion-stash:checked') || [])
        .map(checkbox => checkbox.dataset.stashKey)
        .filter(Boolean)
    );

    if (selectedKeys.size === 0) return [];
    return this.getFilteredStashRows().filter(item => selectedKeys.has(item.key));
  },

  buildPromotedStashRow(item, index) {
    const row = item.row || {};
    const workflow = this.getStashWorkflow(item.key);
    const promotedAt = this.formatNowDateTime();
    const fileName = row.storeName || `暂存数据-${index + 1}.xlsx`;
    const storeName = fileName.replace(/\.(xlsx|xls|csv|zip)$/i, '');
    return {
      id: `stash-promoted-${String(item.key).replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      month: this.getDisplayMonth(row),
      fileName,
      storeName,
      storeCode: row.storeCode && row.storeCode !== '-' ? row.storeCode : `S${String(9100 + index).padStart(7, '0')}`,
      team: row.salesTeam || '华北 Team / 화북 Team',
      status: '待通过',
      confidence: '98%',
      suggestion: 'AI校验通过，已从暂存数据流入原始门店数据列表。',
      handler: 'POS担当',
      region: row.region || '华北区域',
      salesOffice: row.salesOffice || '石家庄营业所',
      dealer: row.dealer || '河北聚昊商贸',
      matchSource: 'from-unmatched',
      entrySource: 'UNMATCHED_VALIDATED',
      sourceModule: 'INGESTION_UNMATCHED',
      initialMatchReason: this.getStashAbnormalReason(row),
      rejectNote: workflow.rejectNote || row.rejectNote || '',
      salesSubmitNote: workflow.salesSubmitNote || row.salesSubmitNote || '',
      salesSubmittedBy: workflow.salesSubmittedBy || row.salesSubmittedBy || '',
      salesSubmittedAt: workflow.salesSubmittedAt || row.salesSubmittedAt || '',
      lastOperatorName: workflow.lastOperatorName || row.lastOperatorName || 'POS担当',
      matchCorrectionNote: workflow.salesSubmitNote || row.salesSubmitNote || '已补全或修正门店映射信息',
      promotedAt,
      promotedBy: Store.getState().userName || 'POS担当',
      sourceEmailId: row.sourceEmailId,
      sourceAttIdx: row.sourceAttIdx,
      remark: ''
    };
  },

  promoteStashRows(successRows) {
    successRows.forEach((item, index) => {
      const promoted = {...item.row,...this.buildPromotedStashRow(item, index),...(this.stashEdits.get(item.key)||{})};
      MatchingRules.transfer(item.row,promoted);
      this.promotedStashKeys.add(item.key);

      if (!this.data.some(row => row.id === promoted.id)) {
        this.data.unshift(promoted);
      }

      if (item.row?.sourceEmailId && typeof item.row.sourceAttIdx === 'number') {
        const inboxItem = this.getInboxData().find(row => String(row.id) === String(item.row.sourceEmailId));
        const attachment = inboxItem?.attachments?.[item.row.sourceAttIdx];
        if (attachment) {
          attachment.status = '正常';
          attachment.rejectReason = '-';
        }
        if (inboxItem) this.recalcInboxItemStatus(inboxItem);
      }
    });
  },

  showStashAiCheckResult(successRows, failedRows) {
    const successList = successRows.length
      ? successRows.map(item => `<li class="truncate">${this.escapeHtml(item.row.storeName || '-')}</li>`).join('')
      : '<li class="text-[#86909c]">暂无</li>';
    const failedList = failedRows.length
      ? failedRows.map(item => `<li class="truncate">${this.escapeHtml(item.row.storeName || '-')}</li>`).join('')
      : '<li class="text-[#86909c]">暂无</li>';

    Dialog.show({
      title: 'AI校验结果',
      content: `
        <div class="space-y-4">
          <div class="rounded-lg border border-green-100 bg-green-50 p-3">
            <div class="flex items-center gap-2 text-sm font-bold text-green-700">
              <i class="fa-solid fa-circle-check"></i>
              校验成功 ${successRows.length} 条
            </div>
            <p class="mt-2 text-xs leading-5 text-green-700">以下数据已流入「已匹配数据」，请在已匹配数据中进入质检。</p>
            <ul class="mt-2 space-y-1 text-xs text-green-800">${successList}</ul>
          </div>
          <div class="rounded-lg border border-amber-100 bg-amber-50 p-3">
            <div class="flex items-center gap-2 text-sm font-bold text-amber-700">
              <i class="fa-solid fa-triangle-exclamation"></i>
              校验失败 ${failedRows.length} 条
            </div>
            <p class="mt-2 text-xs leading-5 text-amber-700">未校验到门店编码/所属关系，请检查门店主数据。</p>
            <ul class="mt-2 space-y-1 text-xs text-amber-800">${failedList}</ul>
          </div>
        </div>
      `,
      confirmText: successRows.length ? '跳转已匹配数据' : '知道了',
      cancelText: '留在未匹配数据',
      onConfirm: () => {
        if (successRows.length) {
          setTimeout(() => document.getElementById('tab-files')?.click(), 0);
        }
      }
    });
  },

  handleStashAiCheck() {
    if (!this.isPosActor() || !this.hasIngestionPermission('单门店未匹配数据', '校验')) {
      Dialog.toast('门店名称/编码校验仅由POS担当执行', 'warning');
      return;
    }
    if (this.stashCheckState.active) return;

    const selectedRows = this.getSelectedStashRows();
    if (selectedRows.length === 0) {
      Dialog.toast('请先选择需要校验的暂存数据', 'error');
      return;
    }

    this.openStashAiCheckConfirm(selectedRows);
  },

  openStashAiCheckConfirm(selectedRows = []) {
    if (!selectedRows.length || this.stashCheckState.active) return;

    const selectedCount = selectedRows.length;
    Dialog.show({
      title: '确认门店校验',
      content: `
        <div class="space-y-3 text-left">
          <div class="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
            <span class="text-sm text-gray-600">本次校验数据</span>
            <span class="text-base font-semibold text-blue-600">${selectedCount} 条</span>
          </div>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
              <div class="mb-1 text-sm font-medium text-emerald-700">校验成功</div>
              <div class="text-xs leading-5 text-emerald-700/80">流向“单门店已匹配数据”</div>
            </div>
            <div class="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3">
              <div class="mb-1 text-sm font-medium text-amber-700">校验失败</div>
              <div class="text-xs leading-5 text-amber-700/80">继续保留在“单门店未匹配数据”</div>
            </div>
          </div>
          <div class="rounded-lg bg-gray-50 px-4 py-3 text-xs leading-5 text-gray-500">
            校验将根据门店名称和门店编码匹配门店主数据。
          </div>
        </div>
      `,
      confirmText: '继续校验',
      cancelText: '取消',
      onConfirm: () => {
        selectedRows.forEach(item => this.saveStashWorkflow(item.key, {
          workflowStatus: '校验中',
          currentOwnerType: 'system',
          currentOwnerName: '系统'
        }));
        this.stashCheckState = {
          active: true,
          count: selectedCount
        };
        this.renderStashTable();

        setTimeout(() => {
          const successRows = selectedRows.slice(0, 1);
          const failedRows = selectedRows.slice(1);

          this.promoteStashRows(successRows);
          failedRows.forEach(item => {
            this.failedStashKeys.add(item.key);
            this.saveStashWorkflow(item.key, {
              workflowStatus: '待处理',
              currentOwnerType: 'pos',
              currentOwnerName: 'POS担当'
            });
          });
          this.stashCheckState = {
            active: false,
            count: 0
          };
          this.updateStats();
          this.renderStashTable();
          this.showStashAiCheckResult(successRows, failedRows);
        }, this.checkingMinDurationMs);
      }
    });
  },

  handleStashSalesBatchSubmit() {
    if (this.isPosActor()) return;
    const selectedRows = this.getSelectedStashRows().filter((item) => this.canEditStashRow(item));
    if (selectedRows.length === 0) {
      Dialog.toast('请选择已驳回至当前Team的待处理单据', 'warning');
      return;
    }
    Dialog.show({
      title: '批量提交处理结果',
      content: `<div class="space-y-3 text-left"><div class="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm">本次提交 <strong class="text-brand">${selectedRows.length}</strong> 条单据至POS担当复核</div><label class="block"><span class="mb-2 block text-xs font-semibold">统一处理说明 <em class="text-red-500">*</em></span><textarea id="stash-batch-sales-note" rows="4" class="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm" placeholder="请说明本次补充或修正内容"></textarea></label></div>`,
      confirmText: '提交POS复核', cancelText: '取消',
      onConfirm: () => {
        const note = document.getElementById('stash-batch-sales-note')?.value.trim() || '';
        if (!note) { Dialog.toast('请填写处理说明', 'error'); return false; }
        selectedRows.forEach((item) => this.saveStashWorkflow(item.key, {
          workflowStatus: 'POS担当待处理', currentOwnerType: 'pos', currentOwnerName: 'POS担当', currentOwnerTeam: '', handler: 'POS担当',
          salesSubmitNote: note, salesSubmittedBy: Store.getState().userName,
          salesSubmittedAt: this.formatNowDateTime(), lastOperatorName: Store.getState().userName,
          lastOperatorRole: Store.getState().userRole, lastAction: '批量提交处理结果', lastOperatedAt: this.formatNowDateTime()
        }));
        this.renderStashTable();
        Dialog.toast(`已提交 ${selectedRows.length} 条单据至POS担当复核`, 'success');
      }
    });
  },
  
  // 跳转到收件箱并高亮指定邮件/附件
  navigateToInbox(emailId, attIdx = null) {
    const self = this;
    
    // 切换到收件箱Tab
    const tabOriginal = document.getElementById('tab-original');
    if (tabOriginal) tabOriginal.click();
    
    // 等待DOM重建完成后操作
    setTimeout(() => {
      const masterRow = document.querySelector(`#inbox-tbody .inbox-master-row[data-id="${emailId}"]`);
      if (!masterRow) return;
      
      // 先清除旧高亮
      self._clearInboxHighlights();
      
      // 如果需要定位到具体附件，先展开detail
      if (attIdx !== null) {
        const expandBtn = masterRow.querySelector('.inbox-expand-btn');
        const detailRow = document.querySelector(`#inbox-tbody .inbox-detail-row[data-parent-id="${emailId}"]`);
        
        if (!detailRow || detailRow.classList.contains('hidden')) {
          if (expandBtn) expandBtn.click();
        }
        
        // 等待detail展开
        setTimeout(() => {
          self._doHighlight(masterRow, emailId, attIdx);
        }, 200);
      } else {
        self._doHighlight(masterRow, emailId, null);
      }
    }, 250);
  },
  
  _doHighlight(masterRow, emailId, attIdx) {
    const self = this;
    
    // 滚动到目标行（instant，不用smooth保证即时定位）
    masterRow.scrollIntoView({ behavior: 'instant', block: 'center' });
    
    // 用内联样式设置高亮背景色（优先级最高，不会被hover覆盖）
    masterRow.style.transition = 'background-color 0.4s ease-out';
    masterRow.style.backgroundColor = '#bfd6f6';
    
    // 1.8秒后逐渐恢复（原0.8秒+额外1秒）
    setTimeout(() => {
      masterRow.style.backgroundColor = '';
      // transition结束后清除
      setTimeout(() => {
        masterRow.style.transition = '';
      }, 500);
    }, 1800);
    
    // 高亮附件行
    if (attIdx !== null) {
      const detailRow = document.querySelector(`#inbox-tbody .inbox-detail-row[data-parent-id="${emailId}"]`);
      if (detailRow) {
        const attRow = detailRow.querySelector(`tr[data-email-id="${emailId}"][data-att-idx="${attIdx}"]`);
        if (attRow) {
          attRow.scrollIntoView({ behavior: 'instant', block: 'center' });
          attRow.style.transition = 'background-color 0.4s ease-out';
          attRow.style.backgroundColor = '#fce4a8';
          
          setTimeout(() => {
            attRow.style.backgroundColor = '';
            setTimeout(() => {
              attRow.style.transition = '';
            }, 500);
          }, 1800);
        }
      }
    }
  },
  
  _clearInboxHighlights() {
    document.querySelectorAll('#inbox-tbody tr').forEach(el => {
      el.style.backgroundColor = '';
      el.style.transition = '';
    });
  },
  
  bindSourceLinks() {
    const self = this;
    const tbody = document.getElementById('ingestion-tbody');
    if (!tbody) return;
    
    // 来源邮件链接点击
    tbody.querySelectorAll('.inbox-source-email-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.stopPropagation();
        const emailId = link.getAttribute('data-email-id');
        self.navigateToInbox(emailId);
      });
    });
    
    // 来源附件链接点击
    tbody.querySelectorAll('.inbox-source-att-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.stopPropagation();
        const emailId = link.getAttribute('data-email-id');
        const attIdx = parseInt(link.getAttribute('data-att-idx') || '0');
        self.navigateToInbox(emailId, attIdx);
      });
    });
  },
  
  renderPagination() {
    const paginationArea = document.getElementById('pagination-area');
    const pagerControls = document.getElementById('pagination-controls');
      if (this.activeDataMode === 'files' || this.activeDataMode === 'stash') {
      paginationArea?.classList.remove('justify-between');
      paginationArea?.classList.add('justify-end');
      pagerControls?.classList.add('hidden');
      return;
    }

    paginationArea?.classList.add('justify-between');
    paginationArea?.classList.remove('justify-end');
    pagerControls?.classList.remove('hidden');

    const container = document.getElementById('page-numbers');
    if (!container) return;
    
    const totalPages = Math.ceil(this.pagination.total / this.pagination.pageSize) || 1;
    let html = '';
    
    for (let i = 1; i <= totalPages; i++) {
      const isActive = i === this.pagination.page;
      html += `
        <button type="button" class="page-btn w-7 h-7 rounded text-xs font-medium transition-all ${isActive ? 'bg-brand text-white' : 'text-[#4e5969] hover:bg-gray-100'}">
          ${i}
        </button>
      `;
    }
    
    container.innerHTML = html;
    
    // 更新上一页/下一页状态
    document.getElementById('btn-prev-page').disabled = this.pagination.page <= 1;
    document.getElementById('btn-next-page').disabled = this.pagination.page >= totalPages;
  },

  renderQualityCheckingHint() {
    const hint = document.getElementById('quality-checking-hint');
    const countEl = document.getElementById('quality-checking-count');
    if (!hint || !countEl) return;

    const count = this.data.filter(row => row.status.includes('质量校验中')).length;
    countEl.textContent = count;
    hint.classList.toggle('hidden', this.activeDataMode !== 'files' || count === 0);
  },
  
  updateBatchButtons() {
    const selected = document.querySelectorAll('.row-cb:checked:not(:disabled)').length;
    const selectedCount = document.getElementById('matched-quality-selected-count');
    if (selectedCount) selectedCount.textContent = selected ? `（${selected}）` : '';
    const buttons = {
      'btn-batch-archive': { active: 'border-gray-200 text-[#4e5969] bg-white', inactive: 'border-gray-200 text-[#86909c] bg-gray-50' },
      'btn-batch-approve': { active: 'bg-brand text-white shadow-brand/20', inactive: 'bg-[#86909c] text-white' },
      'btn-batch-reject': { active: 'border-blue-100 bg-blue-50 text-[#165dff]', inactive: 'border-gray-200 bg-gray-100 text-[#86909c]' }
    };
    
    Object.keys(buttons).forEach(id => {
      const btn = document.getElementById(id);
      if (btn) {
        const isDisabled = selected === 0;
        btn.disabled = isDisabled;
        if (id === 'btn-batch-approve') btn.title = isDisabled ? '请先勾选至少一条数据' : `质检已选择的 ${selected} 条单据`;
        
        if (isDisabled) {
          btn.className = `px-4 py-2 rounded-lg text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed ${buttons[id].inactive}`;
        } else {
          btn.className = `px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm hover:-translate-y-0.5 ${buttons[id].active}`;
        }

        if (['btn-batch-archive', 'btn-batch-approve', 'btn-batch-reject'].includes(id) && document.getElementById('tab-original')?.classList.contains('font-medium')) {
          btn.classList.add('hidden');
        }
        if (id === 'btn-batch-archive' && (this.activeDataMode === 'files' || this.activeDataMode === 'archive')) {
          btn.classList.add('hidden');
        }
        if (id === 'btn-batch-approve' && this.activeDataMode === 'archive') {
          btn.classList.add('hidden');
        }
        if (id === 'btn-batch-approve' && this.activeIngestionTab === 'files' && this.activeStatusTab.files !== 'pending') {
          btn.classList.add('hidden');
        }
        if (id === 'btn-batch-reject' && this.activeDataMode === 'files') {
          btn.classList.add('hidden');
        }
      }
    });
  },
  
  bindTableEvents() {
    // 全选
    const selectAll = document.getElementById('selectAll');
    const rowCheckboxes = Array.from(document.querySelectorAll('.row-cb'));
    const selectableCheckboxes = rowCheckboxes.filter(cb => !cb.disabled);
    const syncSelectAllState = () => {
      if (!selectAll) return;
      const checkedCount = selectableCheckboxes.filter(cb => cb.checked).length;
      selectAll.disabled = selectableCheckboxes.length === 0;
      selectAll.checked = selectableCheckboxes.length > 0 && checkedCount === selectableCheckboxes.length;
      selectAll.indeterminate = checkedCount > 0 && checkedCount < selectableCheckboxes.length;
      document.querySelectorAll('.matched-group-select').forEach(groupCheckbox => {
        const ids = new Set(String(groupCheckbox.dataset.rowIds || '').split(',').filter(Boolean));
        const groupRows = selectableCheckboxes.filter(cb => ids.has(cb.value));
        const groupChecked = groupRows.filter(cb => cb.checked).length;
        groupCheckbox.disabled = groupRows.length === 0;
        groupCheckbox.checked = groupRows.length > 0 && groupChecked === groupRows.length;
        groupCheckbox.indeterminate = groupChecked > 0 && groupChecked < groupRows.length;
      });
    };

    if (selectAll) {
      selectAll.addEventListener('change', (e) => {
        selectableCheckboxes.forEach(cb => { cb.checked = e.target.checked; });
        selectAll.indeterminate = false;
        this.updateBatchButtons();
      });
    }
    
    // 行选择
    rowCheckboxes.forEach(cb => {
      cb.addEventListener('change', () => {
        syncSelectAllState();
        this.updateBatchButtons();
      });
    });
    syncSelectAllState();

    document.querySelectorAll('.row-headquarters-select').forEach(select => {
      select.addEventListener('change', () => {
        const row = select.closest('tr');
        const salesOfficeSelect = row?.querySelector('.row-sales-office-select');
        if (!salesOfficeSelect) return;
        salesOfficeSelect.innerHTML = this.renderSelectOptions(this.getSalesOfficeOptions(select.value), '', '请选择营业所');
        salesOfficeSelect.value = '';
        salesOfficeSelect.classList.remove('border-red-300', 'ring-2', 'ring-red-100');
      });
    });

    document.querySelectorAll('.row-sales-office-select').forEach(select => {
      select.addEventListener('change', () => {
        select.classList.remove('border-red-300', 'ring-2', 'ring-red-100');
      });
    });
    
    // 操作按钮事件
    document.querySelectorAll('.action-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const action = e.currentTarget.getAttribute('data-action');
        const id = e.currentTarget.getAttribute('data-id');
        const rowData = this.filteredData.find(r => String(r.id) === String(id)) || this.data.find(r => String(r.id) === String(id));
        if (action === 'header-mapping') {
          if (!rowData || !this.canEditMatchedRow(rowData)) return;
          HeaderMatchingView.editSource(rowData); return;
        }
        if (action === 'detail') {
          if (!rowData) return;
          const isArchive = this.activeDataMode === 'archive';
          if (!isArchive && (!this.hasIngestionPermission('单门店已匹配数据', '查看') || !this.hasIngestionPermission('单门店已匹配数据', '单据详情'))) {
            Dialog.toast('当前账号无单据详情权限', 'warning');
            return;
          }
          const responsibility = this.getMatchedResponsibility(rowData);
          const deliveryFields = this.getStoreDeliveryFields(rowData, this.data.indexOf(rowData));
          this.openDocumentDetail({
            moduleName: isArchive ? '文件收取 - 归档（非POS表）' : '文件收取 - 单门店已匹配数据',
            currentNode: isArchive ? '归档（非POS表）' : '单门店已匹配数据',
            title: rowData.storeName || rowData.fileName,
            nameLabel: '门店名称',
            statusText: isArchive ? '已归档' : this.getRoleDisplayStatus(rowData),
            row: rowData,
            moduleFields: [
              { label: '时间', value: deliveryFields.time },
              { label: '客户系统', value: deliveryFields.partnerErp },
              { label: '原始文件名', value: deliveryFields.originalFileName },
              { label: '当前文件名', value: deliveryFields.currentFileName },
              { label: '客户门店号', value: deliveryFields.customerStoreNo },
              { label: '客户门店编码', value: deliveryFields.rawTradeCode },
              { label: '客户门店名称', value: deliveryFields.customerStoreName },
              { label: '营业Team', value: deliveryFields.salesTeam },
              { label: '区域', value: deliveryFields.region },
              { label: '营业所', value: deliveryFields.salesOffice },
              { label: 'ACC', value: deliveryFields.acc },
              { label: '好丽友交易处编码', value: deliveryFields.orionTradeCode },
              { label: '好丽友交易处名称', value: deliveryFields.orionTradeName },
              { label: '当前责任人', value: isArchive ? (this.getLocalizedText(rowData.handler) || '-') : responsibility.currentOwnerName },
              { label: '最近操作人', value: isArchive ? '-' : responsibility.lastOperatorName },
              { label: '判断说明', value: deliveryFields.judgment }
            ]
          });
          return;
        }
        
        if (action === 'move-inbox') {
          this.moveArchivedToInbox(id);
        } else if (action === 'preview') {
          // 居中弹窗预览
          this.showStoreDataPreviewModal(rowData);
        } else if (action === 'edit') {
          this.openMatchedModificationDialog(rowData);
        } else if (action === 'reject') {
          this.openOriginalFileRejectConfirm(id);
        } else if (action === 'submit-sales-result') {
          this.openMatchedSalesSubmitDialog(rowData);
        } else {
          // 通过、归档操作
          const actionNames = this.getCurrentLang() === 'cn' 
            ? { approve: '通过并质量校验', archive: '归档' }
            : { approve: '승인', archive: '보관' };
          const toastMsgs = this.getCurrentLang() === 'cn'
            ? { approve: '已进入质量校验', archive: '归档成功' }
            : { approve: '승인 성공', archive: '보관 성공' };
          const confirmText = this.getCurrentLang() === 'cn' ? '确认' : '확인';
          const confirmContentText = this.getCurrentLang() === 'cn' ? '确认对文件「' : '파일「';
          const actionText = this.getCurrentLang() === 'cn' ? '」执行' : '」에 대해';
          const operationText = this.getCurrentLang() === 'cn' ? '操作？' : '조작하시겠습니까?';
          
          Dialog.show({
            title: action === 'approve' ? '确认质量校验' : `${confirmText}【${actionNames[action]}】`,
            content: action === 'approve'
              ? `
                <div class="space-y-3 text-left">
                  <div class="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
                    <span class="text-sm text-gray-600">本次校验数据</span>
                    <span class="text-base font-semibold text-blue-600">1 条</span>
                  </div>
                  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div class="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                      <div class="mb-1 text-sm font-medium text-emerald-700">正常数据</div>
                      <div class="text-xs leading-5 text-emerald-700/80">流向“质量检查 - 标准POS表”</div>
                    </div>
                    <div class="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3">
                      <div class="mb-1 text-sm font-medium text-amber-700">异常数据</div>
                      <div class="text-xs leading-5 text-amber-700/80">流向“质量检查 - 异常数据”</div>
                    </div>
                  </div>
                  <div class="rounded-lg bg-gray-50 px-4 py-3 text-xs leading-5 text-gray-500">
                    校验提交后将在后台执行，可通过数据状态查看处理进度。
                  </div>
                </div>
              `
              : `${confirmContentText}${rowData.fileName}${actionText}${actionNames[action]}${operationText}`,
            ...(action === 'approve' ? { confirmText: '继续校验', cancelText: '取消' } : {}),
            onConfirm: () => {
              if (action === 'approve' && this.activeDataMode === 'files') {
                this.startOriginalQualityCheck([id]);
              } else {
                this.data = this.data.map(row => {
                  if (row.id === id) {
                    row.status = '已归档';
                    row.handler = row.team;
                  }
                  return row;
                });
              }
              this.updateStats();
              // 延迟执行，等 Dialog.closeDialog 先清理掉弹窗 DOM
              setTimeout(() => {
                this.applyFilters();
                Dialog.toast(toastMsgs[action]);
              }, 100);
            }
          });
        }
      });
    });

    document.querySelectorAll('.matched-store-void-btn').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const row = this.data.find(item => String(item.id) === String(button.dataset.id));
        this.voidMatchedStore(row);
      });
    });

    document.querySelectorAll('.ingestion-row-preview-trigger').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = e.currentTarget.getAttribute('data-id');
        const rowData = this.filteredData.find(r => r.id === id) || this.data.find(r => r.id === id);
        if (!rowData) return;

        if (this.activeDataMode === 'archive' && rowData.sourceEmailId && typeof rowData.sourceAttIdx === 'number') {
          const inboxItem = this.getInboxData().find(item => item.id === rowData.sourceEmailId);
          const attachment = inboxItem?.attachments?.[rowData.sourceAttIdx];
          if (inboxItem && attachment) {
            this.showInboxAttachmentPreview(inboxItem, attachment);
            return;
          }
        }

        this.showStoreDataPreviewModal(rowData);
      });
    });
  },
  
  renderSearchFieldDropdown() {
    const dropdown = document.getElementById('search-field-dropdown');
    if (!dropdown) return;
    const current = this.getCurrentSearchField();
    dropdown.innerHTML = this.getSearchFieldOptions(this.activeDataMode).map(option => `
      <button type="button" data-search-field="${option.value}"
        class="search-field-option w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${current === option.value ? 'bg-blue-50 text-brand font-medium' : 'text-[#4e5969] hover:bg-gray-50'}"
        title="${this.escapeHtml(option.label)}">
        ${this.escapeHtml(option.label)}
      </button>
    `).join('');
  },

  syncSearchControlUI() {
    const wrapper = document.getElementById('search-combo-wrapper');
    const fieldBtn = document.getElementById('search-field-btn');
    const fieldLabel = document.getElementById('search-field-label');
    const fieldInput = document.getElementById('filter-filename');
    const dropdown = document.getElementById('search-field-dropdown');
    const isInboxVisible = !document.getElementById('original-attachment')?.classList.contains('hidden');
    const showFieldSelector = !isInboxVisible && (this.activeDataMode === 'files' || this.activeDataMode === 'stash');
    if (wrapper) wrapper.classList.toggle('w-[420px]', showFieldSelector);
    if (wrapper) wrapper.classList.toggle('w-56', !showFieldSelector);
    if (fieldBtn) fieldBtn.classList.toggle('hidden', !showFieldSelector);
    if (fieldBtn) fieldBtn.classList.toggle('flex', showFieldSelector);
    if (!showFieldSelector) {
      dropdown?.classList.add('hidden');
      dropdown?.classList.remove('dropdown-open');
      if (fieldInput) {
        fieldInput.placeholder = this.getCurrentLang() === 'cn' ? '请输入文件名称模糊搜索' : '파일명 검색';
      }
      return;
    }
    this.filters.searchField = this.getCurrentSearchField();
    const label = this.getSearchFieldLabel(this.activeDataMode, this.filters.searchField);
    if (fieldLabel) fieldLabel.textContent = label;
    if (fieldBtn) fieldBtn.title = label;
    if (fieldInput) {
      fieldInput.placeholder = this.getCurrentLang() === 'cn' ? '搜索' : '검색';
    }
    this.renderSearchFieldDropdown();
  },

  bindFilterEvents() {
    // 文件名称搜索
    const filenameInput = document.getElementById('filter-filename');
    const inboxColumnButton = document.getElementById('inbox-column-button');
    const inboxColumnPanel = document.getElementById('inbox-column-panel');
    const groupingButton = document.getElementById('btn-matched-grouping');
    const groupingPanel = document.getElementById('matched-grouping-panel');
    const columnButton = document.getElementById('btn-matched-columns');
    const columnPanel = document.getElementById('matched-column-panel');
    document.getElementById('btn-export-inbox')?.addEventListener('click', () => this.exportInboxFiles());
    inboxColumnButton?.addEventListener('click', event => { event.stopPropagation(); this.syncInboxColumnPanel(); inboxColumnPanel?.classList.toggle('hidden'); });
    inboxColumnPanel?.addEventListener('click', event => event.stopPropagation());
    document.getElementById('inbox-column-reset')?.addEventListener('click', () => { localStorage.removeItem('ingestion_inbox_visible_columns_v4'); this.syncInboxColumnPanel(); this.applyInboxColumnVisibility(); });
    const syncGroupingPanel = () => {
      const fields = this.loadMatchedGroupingFields();
      document.querySelectorAll('.matched-grouping-option').forEach(option => { option.checked = fields.length ? fields.includes(option.value) : option.value === 'none'; });
      const count = document.getElementById('matched-grouping-count');
      if (count) count.textContent = fields.length ? `(${fields.length})` : '';
    };
    syncGroupingPanel();
    groupingButton?.addEventListener('click', event => {
      event.stopPropagation();
      syncGroupingPanel();
      groupingPanel?.classList.toggle('hidden');
    });
    groupingPanel?.addEventListener('click', event => event.stopPropagation());
    const syncColumnPanel = () => {
      const visible = new Set(this.loadMatchedVisibleColumns());
      columnPanel?.querySelectorAll('.matched-column-option').forEach(option => { option.checked = visible.has(Number(option.value)); });
    };
    columnButton?.addEventListener('click', event => {
      event.stopPropagation();
      syncColumnPanel();
      columnPanel?.classList.toggle('hidden');
    });
    columnPanel?.addEventListener('click', event => event.stopPropagation());
    columnPanel?.querySelectorAll('.matched-column-option').forEach(option => option.addEventListener('change', () => {
      const selected = Array.from(columnPanel.querySelectorAll('.matched-column-option:checked')).map(item => Number(item.value));
      localStorage.setItem('ingestion_matched_visible_columns_v5', JSON.stringify(selected));
      this.applyMatchedColumnVisibility();
    }));
    document.getElementById('matched-column-reset')?.addEventListener('click', () => {
      localStorage.removeItem('ingestion_matched_visible_columns_v5');
      syncColumnPanel();
      this.applyMatchedColumnVisibility();
    });
    groupingPanel?.querySelectorAll('.matched-grouping-option').forEach(option => {
      option.addEventListener('change', () => {
        const selected = option.value || 'none';
        this.matchedGroupingFields = selected === 'none' ? [] : [selected];
        this.collapsedMatchedGroups.clear();
        this.saveMatchedGroupingFields();
        syncGroupingPanel();
        groupingPanel.classList.add('hidden');
        this.applyFilters();
      });
    });
    const runSearch = () => {
      if (!this.readPeriodFilterUI()) return;
      this.filters.fileName = filenameInput?.value || '';
      if (!document.getElementById('original-attachment')?.classList.contains('hidden')) {
        this.saveFiltersToCache();
        this.renderInbox();
        return;
      }
      this.applyFilters();
    };

    document.getElementById('btn-search')?.addEventListener('click', runSearch);
    filenameInput?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      runSearch();
    });

    ['submit', 'month'].forEach((kind) => {
      const button = document.getElementById(`ingestion-${kind}-range-button`);
      const picker = document.getElementById(`ingestion-${kind}-month-picker`);
      if (!button || !picker) return;
      let viewYear = Number((this.ensurePeriodFilters()[this.activeIngestionTab][`${kind}Start`] || this.getCurrentYearMonth()).slice(0, 4));
      let viewMonth = this.normalizeYearMonth(this.ensurePeriodFilters()[this.activeIngestionTab][`${kind}Start`]) || this.getCurrentYearMonth();
      let selectingEnd = false;

      const renderPicker = () => {
        picker.innerHTML = kind === 'submit'
          ? this.renderIngestionDatePicker(kind, viewMonth)
          : this.renderIngestionMonthPicker(kind, viewYear);
      };
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const willOpen = picker.classList.contains('hidden');
        document.querySelectorAll('.ingestion-period-range .analytics-month-picker').forEach(el => {
          if (el !== picker) el.classList.add('hidden');
        });
        if (willOpen) {
          const currentStart = this.ensurePeriodFilters()[this.activeIngestionTab][`${kind}Start`] || this.getCurrentYearMonth();
          viewYear = Number(currentStart.slice(0, 4));
          viewMonth = this.normalizeYearMonth(currentStart) || this.getCurrentYearMonth();
          selectingEnd = false;
          renderPicker();
        }
        picker.classList.toggle('hidden', !willOpen);
        button.setAttribute('aria-expanded', String(willOpen));
      });

      picker.addEventListener('click', (event) => {
        event.stopPropagation();
        const nav = event.target.closest('[data-ingestion-period-nav]');
        if (nav) {
          if (kind === 'submit') viewMonth = this.shiftYearMonth(viewMonth, Number(nav.dataset.ingestionPeriodNav || 0));
          else viewYear += Number(nav.dataset.ingestionPeriodNav || 0);
          renderPicker();
          return;
        }
        const option = kind === 'submit'
          ? event.target.closest('[data-ingestion-period-date]')
          : event.target.closest('[data-ingestion-period-month]');
        if (!option) return;
        const value = kind === 'submit' ? option.dataset.ingestionPeriodDate : option.dataset.ingestionPeriodMonth;
        const period = this.ensurePeriodFilters()[this.activeIngestionTab];
        if (!selectingEnd) {
          period[`${kind}Start`] = value;
          period[`${kind}End`] = value;
          selectingEnd = true;
          this.updatePeriodRangeButton(kind);
          renderPicker();
          return;
        }
        if (value < period[`${kind}Start`]) {
          period[`${kind}Start`] = value;
          period[`${kind}End`] = value;
          this.updatePeriodRangeButton(kind);
          renderPicker();
          return;
        }
        period[`${kind}End`] = value;
        selectingEnd = false;
        this.updatePeriodRangeButton(kind);
        this.saveFiltersToCache();
        picker.classList.add('hidden');
        button.setAttribute('aria-expanded', 'false');
      });
    });

    const searchFieldBtn = document.getElementById('search-field-btn');
    const searchFieldDropdown = document.getElementById('search-field-dropdown');
    searchFieldBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      if (!searchFieldDropdown || searchFieldBtn.classList.contains('hidden')) return;
      document.querySelectorAll('.dropdown-open').forEach(el => {
        if (el !== searchFieldDropdown) el.classList.add('hidden');
      });
      searchFieldDropdown.classList.toggle('hidden');
      searchFieldDropdown.classList.toggle('dropdown-open');
    });

    searchFieldDropdown?.addEventListener('click', (event) => {
      event.stopPropagation();
      const option = event.target.closest('[data-search-field]');
      if (!option) return;
      this.filters.searchField = option.dataset.searchField || 'all';
      this.pagination.page = 1;
      this.syncSearchControlUI();
      searchFieldDropdown.classList.add('hidden');
      searchFieldDropdown.classList.remove('dropdown-open');
      this.applyFilters();
    });
    
    // 本部/营业所级联筛选
    const teamBtn = document.getElementById('team-select-btn');
    const teamDropdown = document.getElementById('team-dropdown');
    
    if (teamBtn && teamDropdown) {
      teamBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.dropdown-open').forEach(el => {
          if (el !== teamDropdown) el.classList.add('hidden');
        });
        teamDropdown.classList.toggle('hidden');
        teamDropdown.classList.toggle('dropdown-open');
      });

      teamDropdown.addEventListener('click', (e) => {
        e.stopPropagation();
        const allOption = e.target.closest('[data-org-all]');
        const headquartersOption = e.target.closest('[data-headquarters]');
        const salesOfficeOption = e.target.closest('[data-sales-office]');

        if (allOption) {
          this.filters.headquarters = '';
          this.filters.salesOffice = '';
          this.syncOrgFilterUI();
          teamDropdown.classList.add('hidden');
          teamDropdown.classList.remove('dropdown-open');
          this.applyFilters();
          return;
        }

        if (headquartersOption) {
          this.filters.headquarters = headquartersOption.dataset.headquarters || '';
          this.filters.salesOffice = '';
          this.syncOrgFilterUI();
          this.applyFilters();
          return;
        }

        if (salesOfficeOption) {
          this.filters.salesOffice = salesOfficeOption.dataset.salesOffice || '';
          this.syncOrgFilterUI();
          teamDropdown.classList.add('hidden');
          teamDropdown.classList.remove('dropdown-open');
          this.applyFilters();
        }
      });
    }

    const approvalStatusWrapper = document.getElementById('approval-status-wrapper');
    approvalStatusWrapper?.addEventListener('click', (event) => {
      if (event.target.closest('#approval-status-btn')) {
        event.stopPropagation();
        document.getElementById('approval-status-dropdown')?.classList.toggle('hidden');
      }
    });
    approvalStatusWrapper?.addEventListener('change', (event) => {
      const directory = this.activeIngestionTab === 'stash' ? 'stash' : 'files';
      const normalValues = this.getAllStatusOptions(directory).filter((item) => item.value !== 'voided').map((item) => item.value);
      if (event.target.id === 'approval-status-all') {
        const keepVoided = (this.allStatusSelections[directory] || []).includes('voided');
        if (!event.target.checked && !keepVoided) {
          event.target.checked = true;
          return;
        }
        this.allStatusSelections[directory] = event.target.checked ? [...normalValues, ...(keepVoided ? ['voided'] : [])] : (keepVoided ? ['voided'] : []);
      } else if (event.target.classList.contains('approval-status-checkbox')) {
        const values = Array.from(approvalStatusWrapper.querySelectorAll('.approval-status-checkbox:checked')).map((item) => item.value);
        if (values.length === 0) {
          event.target.checked = true;
          return;
        }
        this.allStatusSelections[directory] = values;
      }
      approvalStatusWrapper.innerHTML = this.renderAllStatusFilter(directory);
      this.applyFilters();
    });

    document.getElementById('quality-checking-hint')?.addEventListener('click', () => {
      this.filters.approvalStatus = 'pending';
      this.activeStatusTab.files = 'pending';
      this.syncStatusTabs();
      document.getElementById('approval-status-wrapper')?.classList.add('hidden');
      this.applyFilters();
    });

    document.getElementById('upload-checking-hint')?.addEventListener('click', () => {
      Dialog.toast(this.getCurrentLang() === 'cn'
        ? '上传文件正在校验，完成后将同步到下方单据'
        : '업로드 파일 검사 중입니다');
    });
    
    // 收件箱状态多选下拉
    const inboxStatusBtn = document.getElementById('inbox-status-btn');
    const inboxStatusDropdown = document.getElementById('inbox-status-dropdown');
    const inboxStatusCheckboxes = document.querySelectorAll('.inbox-status-checkbox');
    const inboxStatusSelectAll = document.getElementById('inbox-status-select-all');
    
    if (inboxStatusBtn && inboxStatusDropdown) {
      inboxStatusBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.dropdown-open').forEach(el => {
          if (el !== inboxStatusDropdown) el.classList.add('hidden');
        });
        inboxStatusDropdown.classList.toggle('hidden');
        inboxStatusDropdown.classList.toggle('dropdown-open');
      });
      
      const updateInboxStatusLabel = () => {
        const checked = Array.from(document.querySelectorAll('.inbox-status-checkbox:checked')).map(cb => cb.value);
        this.inboxStatusFilter = checked;
        const activeStatuses = ['校验中', '正常', '待处理', '驳回'];
        const allActiveChecked = activeStatuses.every(status => checked.includes(status));
        if (inboxStatusSelectAll) {
          inboxStatusSelectAll.checked = allActiveChecked;
          inboxStatusSelectAll.indeterminate = checked.some(status => activeStatuses.includes(status)) && !allActiveChecked;
        }
        
        const label = document.getElementById('inbox-status-label');
        if (label) {
          if (allActiveChecked && !checked.includes('作废')) {
            label.textContent = this.getCurrentLang() === 'cn' ? '全部状态' : '전체 상태';
          } else if (checked.length === 0) {
            label.textContent = this.getCurrentLang() === 'cn' ? '未选择状态' : '상태 미선택';
          } else if (checked.length === 1) {
            label.textContent = checked[0];
          } else {
            label.textContent = this.getCurrentLang() === 'cn' ? `已选 ${checked.length} 个` : `${checked.length}개 선택`;
          }
        }
        
        this.renderInbox();
      };
      
      inboxStatusSelectAll?.addEventListener('change', (e) => {
        const activeStatuses = new Set(['校验中', '正常', '待处理', '驳回']);
        inboxStatusCheckboxes.forEach(cb => {
          if (activeStatuses.has(cb.value)) cb.checked = e.target.checked;
        });
        updateInboxStatusLabel();
      });
      
      inboxStatusCheckboxes.forEach(cb => {
        cb.addEventListener('change', updateInboxStatusLabel);
      });
      updateInboxStatusLabel();
      
      inboxStatusDropdown.addEventListener('click', (e) => e.stopPropagation());
    }

    const taskStatusSelect = document.getElementById('task-status-select');
    if (taskStatusSelect) {
      taskStatusSelect.value = this.taskStatusFilter || 'all';
      taskStatusSelect.addEventListener('change', () => {
        this.taskStatusFilter = taskStatusSelect.value || 'all';
        this.renderInbox();
      });
    }
    
    // 重置筛选
    const resetBtn = document.getElementById('btn-reset-filter');
    const emptyResetBtn = document.getElementById('btn-empty-reset');
    
    [resetBtn, emptyResetBtn].forEach(btn => {
      if (btn) {
        btn.addEventListener('click', () => {
          this.resetFilters();
          // 更新UI
          if (filenameInput) filenameInput.value = '';
          this.syncSearchControlUI();
          this.syncOrgFilterUI();
          this.allStatusSelections.files = ['pending', 'checking', 'completed'];
          this.allStatusSelections.stash = ['pending', 'checking', 'processing', 'review'];
          if (approvalStatusWrapper) approvalStatusWrapper.innerHTML = this.renderAllStatusFilter(this.activeIngestionTab);
        });
      }
    });

    document.getElementById('btn-upload-file')?.addEventListener('click', () => {
      this.showUploadModal();
    });
    
    // 点击其他地方关闭下拉
    document.addEventListener('click', () => {
      document.querySelectorAll('.dropdown-open').forEach(el => el.classList.add('hidden'));
      document.getElementById('matched-grouping-panel')?.classList.add('hidden');
      document.getElementById('matched-column-panel')?.classList.add('hidden');
      document.getElementById('stash-column-panel')?.classList.add('hidden');
      document.getElementById('inbox-column-panel')?.classList.add('hidden');
      document.querySelectorAll('.ingestion-period-range .analytics-month-picker').forEach(el => el.classList.add('hidden'));
      document.querySelectorAll('.ingestion-period-range .analytics-month-range-button').forEach(el => el.setAttribute('aria-expanded', 'false'));
    });
  },

  escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  showUploadModal(options = {}) {
    return this.showEnhancedUploadModal(options);
  },

  // 保留旧弹窗实现用于演示数据兼容；页面入口统一调用 showUploadModal。
  showLegacyUploadModal() {
    const cn = this.getCurrentLang() === 'cn';
    const currentDate = new Date();
    const previousMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    const defaultPeriod = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, '0')}`;
    const defaultYear = previousMonth.getFullYear();
    const defaultMonth = previousMonth.getMonth() + 1;
    const yearOptions = [2024, 2025, 2026].map(year => `<option value="${year}" ${year === defaultYear ? 'selected' : ''}>${year} 年</option>`).join('');
    const monthOptions = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      return `<option value="${String(month).padStart(2, '0')}" ${month === defaultMonth ? 'selected' : ''}>${month} 月</option>`;
    }).join('');
    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/35 p-4';
    overlay.innerHTML = `
      <div class="w-full max-w-xl overflow-hidden rounded-lg bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="upload-modal-title">
        <div class="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <h3 id="upload-modal-title" class="text-base font-bold text-[#1d2129]">${cn ? '上传文件' : '파일 업로드'}</h3>
            <p class="mt-1 text-xs text-[#86909c]">${cn ? '填写材料信息并上传本地文件' : '자료 정보를 입력하고 로컬 파일을 업로드하세요'}</p>
          </div>
          <button type="button" class="upload-modal-close flex h-8 w-8 items-center justify-center rounded-md text-[#86909c] hover:bg-gray-100" aria-label="${cn ? '关闭' : '닫기'}">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <form id="upload-material-form" class="space-y-5 px-6 py-5">
          <label class="block">
            <span class="mb-2 block text-sm font-medium text-[#1d2129]">${cn ? '标题' : '제목'} <span class="text-red-500">*</span></span>
            <input id="upload-material-title" type="text" maxlength="100" required
              class="w-full rounded-md border border-gray-200 px-3 py-2.5 text-sm outline-none transition-colors focus:border-brand"
              placeholder="${cn ? '请输入标题' : '제목을 입력하세요'}">
          </label>
          <label class="block">
            <span class="mb-2 block text-sm font-medium text-[#1d2129]">${cn ? '内容' : '내용'}</span>
            <textarea id="upload-material-content" rows="4" maxlength="500"
              class="w-full resize-none rounded-md border border-gray-200 px-3 py-2.5 text-sm outline-none transition-colors focus:border-brand"
              placeholder="${cn ? '请输入内容' : '내용을 입력하세요'}"></textarea>
          </label>
          <label class="block">
            <span class="mb-2 block text-sm font-medium text-[#1d2129]">${cn ? '所属时间' : '소속 시간'} <span class="text-red-500">*</span></span>
            <input id="upload-material-period" type="hidden" value="${defaultPeriod}" required>
            <div class="flex items-center gap-3">
              <div class="relative w-28">
                <select id="upload-material-year" class="w-full appearance-none rounded-xl border border-blue-100 bg-white px-4 py-3 pr-9 text-sm font-semibold text-[#1d2129] shadow-sm outline-none transition-colors focus:border-brand">
                  ${yearOptions}
                </select>
                <i class="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#86909c]"></i>
              </div>
              <div class="relative w-28">
                <select id="upload-material-month" class="w-full appearance-none rounded-xl border border-blue-100 bg-white px-4 py-3 pr-9 text-sm font-semibold text-[#1d2129] shadow-sm outline-none transition-colors focus:border-brand">
                  ${monthOptions}
                </select>
                <i class="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#86909c]"></i>
              </div>
            </div>
          </label>
          <div>
            <span class="mb-2 block text-sm font-medium text-[#1d2129]">${cn ? '本地文件' : '로컬 파일'} <span class="text-red-500">*</span></span>
            <input id="upload-material-files" type="file" multiple class="hidden" accept=".xlsx,.xls,.csv,.zip">
            <button type="button" id="upload-file-picker"
              class="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-blue-300 bg-blue-50/50 px-4 py-5 text-sm font-medium text-brand hover:bg-blue-50">
              <i class="fa-solid fa-cloud-arrow-up"></i>
              <span>${cn ? '选择本地文件' : '로컬 파일 선택'}</span>
            </button>
            <p class="mt-2 flex items-center gap-1.5 text-xs text-[#86909c]">
              <i class="fa-solid fa-circle-info text-[11px]"></i>
              <span>${cn ? '支持 .zip、.xls、.xlsx、.csv 文件上传' : '.zip, .xls, .xlsx, .csv 파일 업로드 지원'}</span>
            </p>
            <div id="upload-file-list" class="mt-3 hidden space-y-2"></div>
            <p id="upload-file-error" class="mt-2 hidden text-xs text-red-500">${cn ? '请至少选择一个文件' : '파일을 하나 이상 선택하세요'}</p>
          </div>
        </form>
        <div class="flex justify-end gap-2 border-t border-gray-100 bg-gray-50/60 px-6 py-4">
          <button type="button" class="upload-modal-close rounded-md border border-gray-200 bg-white px-4 py-2 text-sm text-[#4e5969] hover:bg-gray-50">${cn ? '取消' : '취소'}</button>
          <button type="submit" form="upload-material-form" class="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            <i class="fa-solid fa-upload mr-1"></i>${cn ? '确认上传' : '업로드'}
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    const fileInput = overlay.querySelector('#upload-material-files');
    const fileList = overlay.querySelector('#upload-file-list');
    const fileError = overlay.querySelector('#upload-file-error');
    const periodInput = overlay.querySelector('#upload-material-period');
    const yearSelect = overlay.querySelector('#upload-material-year');
    const monthSelect = overlay.querySelector('#upload-material-month');
    let selectedFiles = [];
    const syncPeriod = () => {
      periodInput.value = `${yearSelect.value}-${monthSelect.value}`;
    };

    const close = () => overlay.remove();
    const renderFiles = () => {
      fileList.classList.toggle('hidden', selectedFiles.length === 0);
      fileList.innerHTML = selectedFiles.map((file, index) => `
        <div class="flex items-center gap-3 rounded-md border border-gray-100 bg-gray-50 px-3 py-2">
          <i class="fa-regular fa-file-excel text-emerald-600"></i>
          <span class="min-w-0 flex-1 truncate text-sm text-[#4e5969]" title="${this.escapeHtml(file.name)}">${this.escapeHtml(file.name)}</span>
          <span class="text-xs text-[#86909c]">${(file.size / 1024).toFixed(1)} KB</span>
          <button type="button" class="upload-file-remove flex h-7 w-7 items-center justify-center rounded text-[#86909c] hover:bg-red-50 hover:text-red-500" data-index="${index}" title="${cn ? '移除' : '삭제'}">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `).join('');
      fileList.querySelectorAll('.upload-file-remove').forEach(button => {
        button.addEventListener('click', () => {
          selectedFiles.splice(Number(button.dataset.index), 1);
          renderFiles();
        });
      });
    };

    overlay.querySelectorAll('.upload-modal-close').forEach(button => button.addEventListener('click', close));
    overlay.addEventListener('click', event => {
      if (event.target === overlay) close();
    });
    overlay.querySelector('#upload-file-picker').addEventListener('click', () => fileInput.click());
    yearSelect.addEventListener('change', syncPeriod);
    monthSelect.addEventListener('change', syncPeriod);
    fileInput.addEventListener('change', () => {
      selectedFiles = Array.from(fileInput.files || []);
      fileError.classList.add('hidden');
      renderFiles();
    });
    overlay.querySelector('#upload-material-title').focus();

    overlay.querySelector('#upload-material-form').addEventListener('submit', event => {
      event.preventDefault();
      const titleInput = overlay.querySelector('#upload-material-title');
      const title = titleInput.value.trim();
      const content = overlay.querySelector('#upload-material-content').value.trim();
      const period = overlay.querySelector('#upload-material-period').value;
      if (!title) {
        titleInput.focus();
        return;
      }
      if (selectedFiles.length === 0) {
        fileError.classList.remove('hidden');
        return;
      }

      this.startUploadAutoCheck({
        title,
        content,
        period,
        files: selectedFiles.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type
        }))
      });
      close();
      Dialog.toast(cn ? '文件已上传，正在自动校验' : '파일 업로드 후 자동 검사 중입니다', 'success');
    });
  },

  getRejectedUploadDocuments() {
    return this.getInboxData()
      .map(item => ({
        ...item,
        rejectedAttachments: (item.attachments || [])
          .map((attachment, index) => ({ attachment, index }))
          .filter(entry => entry.attachment.status === '驳回' && !entry.attachment.isHistorical)
      }))
      .filter(item => item.rejectedAttachments.length > 0);
  },

  showEnhancedUploadModal(options = {}) {
    const cn = this.getCurrentLang() === 'cn';
    const rejectedDocuments = this.getRejectedUploadDocuments();
    const initialMode = options.mode === 'retry' ? 'retry' : 'new';
    const initialDocument = options.emailId
      ? rejectedDocuments.find(item => String(item.id) === String(options.emailId))
      : null;
    const currentDate = new Date();
    const previousMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    const defaultPeriod = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, '0')}`;
    const yearOptions = [2024, 2025, 2026].map(year => `<option value="${year}" ${year === previousMonth.getFullYear() ? 'selected' : ''}>${year} 年</option>`).join('');
    const monthOptions = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      return `<option value="${String(month).padStart(2, '0')}" ${month === previousMonth.getMonth() + 1 ? 'selected' : ''}>${month} 月</option>`;
    }).join('');

    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/35 p-4';
    overlay.innerHTML = `
      <div class="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl" role="dialog" aria-modal="true">
        <div class="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <h3 class="text-base font-bold text-[#1d2129]">${cn ? '上传文件' : '파일 업로드'}</h3>
            <p id="enhanced-upload-subtitle" class="mt-1 text-xs text-[#86909c]"></p>
          </div>
          <button type="button" class="enhanced-upload-close flex h-8 w-8 items-center justify-center rounded-md text-[#86909c] hover:bg-gray-100"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <form id="enhanced-upload-form" class="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <section id="upload-new-section" class="space-y-5">
            <div>
              <span class="mb-2 block text-sm font-medium text-[#1d2129]">${cn ? '所属时间' : '소속 시간'} <span class="text-red-500">*</span></span>
              <input id="enhanced-upload-period" type="hidden" value="${defaultPeriod}">
              <div class="flex gap-3">
                <select id="enhanced-upload-year" class="w-32 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand">${yearOptions}</select>
                <select id="enhanced-upload-month" class="w-28 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand">${monthOptions}</select>
              </div>
            </div>
          </section>

          <section id="upload-retry-section" class="hidden space-y-4">
            <div>
              <label class="mb-2 block text-sm font-medium text-[#1d2129]">${cn ? '历史驳回单据' : '이전 반려 문서'} <span class="text-red-500">*</span></label>
              <div class="relative">
                <div class="flex items-center rounded-lg border border-gray-200 bg-white px-3 focus-within:border-brand">
                  <i class="fa-solid fa-magnifying-glass text-xs text-[#86909c]"></i>
                  <input id="retry-document-search" type="text" autocomplete="off" class="min-w-0 flex-1 px-3 py-2.5 text-sm outline-none" placeholder="${cn ? '搜索单据编号、标题、文件名、年月或上传人' : '문서번호, 제목, 파일명 검색'}">
                  <i class="fa-solid fa-chevron-down text-xs text-[#86909c]"></i>
                </div>
                <div id="retry-document-dropdown" class="absolute z-20 mt-1 hidden max-h-64 w-full overflow-auto rounded-lg border border-gray-200 bg-white p-1 shadow-xl"></div>
              </div>
              <p id="retry-document-error" class="mt-2 hidden text-xs text-red-500">${cn ? '请选择历史驳回单据' : '이전 반려 문서를 선택하세요'}</p>
            </div>
            <div id="retry-document-summary" class="hidden rounded-xl border border-blue-100 bg-blue-50/50 p-4"></div>
          </section>

          <div>
            <span id="enhanced-file-label" class="mb-2 block text-sm font-medium text-[#1d2129]"></span>
            <input id="enhanced-upload-files" type="file" multiple class="hidden" accept=".xlsx,.xls,.csv,.zip">
            <button type="button" id="enhanced-file-picker" class="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 px-4 py-5 text-sm font-medium text-brand hover:bg-blue-50">
              <i class="fa-solid fa-cloud-arrow-up"></i><span>${cn ? '选择本地文件' : '로컬 파일 선택'}</span>
            </button>
            <p id="enhanced-file-help" class="mt-2 text-xs text-[#86909c]"></p>
            <div id="enhanced-file-list" class="mt-3 hidden space-y-2"></div>
            <p id="enhanced-file-error" class="mt-2 hidden text-xs text-red-500">${cn ? '请至少选择一个文件' : '파일을 하나 이상 선택하세요'}</p>
          </div>
        </form>
        <div class="flex justify-end gap-2 border-t border-gray-100 bg-gray-50/60 px-6 py-4">
          <button type="button" class="enhanced-upload-close rounded-md border border-gray-200 bg-white px-4 py-2 text-sm text-[#4e5969] hover:bg-gray-50">${cn ? '取消' : '취소'}</button>
          <button type="submit" form="enhanced-upload-form" class="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"><i class="fa-solid fa-upload mr-1"></i><span id="enhanced-submit-label"></span></button>
        </div>
      </div>`;

    document.body.appendChild(overlay);
    let mode = initialMode;
    let selectedDocument = initialDocument || null;
    let selectedFiles = [];
    const fileInput = overlay.querySelector('#enhanced-upload-files');
    const fileList = overlay.querySelector('#enhanced-file-list');
    const searchInput = overlay.querySelector('#retry-document-search');
    const dropdown = overlay.querySelector('#retry-document-dropdown');

    let handleOutsideClick = null;
    const close = () => {
      if (handleOutsideClick) document.removeEventListener('click', handleOutsideClick);
      overlay.remove();
    };
    const documentSearchText = item => [item.id, item.emailSubject, item.emailBody, item.month, item.provider, ...(item.attachments || []).map(att => att.name)].join(' ').toLowerCase();
    const renderDocumentOptions = (keyword = '') => {
      const normalized = keyword.trim().toLowerCase();
      const rows = rejectedDocuments.filter(item => !normalized || documentSearchText(item).includes(normalized));
      dropdown.innerHTML = rows.length ? rows.map(item => `
        <button type="button" class="retry-document-option w-full rounded-md px-3 py-2.5 text-left hover:bg-blue-50" data-document-id="${this.escapeHtml(item.id)}">
          <div class="flex items-center justify-between gap-3"><span class="truncate text-sm font-semibold text-[#1d2129]">${this.escapeHtml(item.emailSubject)}</span><span class="shrink-0 text-xs text-brand">${item.rejectedAttachments.length} 个驳回附件</span></div>
          <div class="mt-1 truncate text-xs text-[#86909c]">${this.escapeHtml(item.id)} · ${this.escapeHtml(item.month || '-')} · ${this.escapeHtml(item.provider || '-')}</div>
        </button>`).join('') : `<div class="px-3 py-8 text-center text-sm text-[#86909c]">${cn ? '未找到符合条件的驳回单据' : '조건에 맞는 문서가 없습니다'}</div>`;
      dropdown.classList.remove('hidden');
    };
    const renderSelectedDocument = () => {
      const summary = overlay.querySelector('#retry-document-summary');
      if (!selectedDocument) {
        summary.classList.add('hidden');
        return;
      }
      searchInput.value = `${selectedDocument.emailSubject}（${selectedDocument.id}）`;
      const rejectedRows = selectedDocument.rejectedAttachments.map(entry => `
        <div class="flex items-start gap-2 rounded-lg border border-red-100 bg-white px-3 py-2">
          <i class="fa-regular fa-file-excel mt-0.5 text-emerald-600"></i>
          <div class="min-w-0 flex-1"><div class="truncate text-xs font-medium text-[#1d2129]">${this.escapeHtml(entry.attachment.name)}</div><div class="mt-0.5 truncate text-[11px] text-red-500">${this.escapeHtml(entry.attachment.rejectReason || '文件校验未通过')}</div></div>
        </div>`).join('');
      summary.innerHTML = `<div class="grid grid-cols-2 gap-x-5 gap-y-2 text-xs"><div class="col-span-2"><span class="text-[#86909c]">年月：</span>${this.escapeHtml(selectedDocument.month || '2026年06月')}</div><div class="col-span-2"><span class="text-[#86909c]">标题：</span>${this.escapeHtml(selectedDocument.emailSubject)}</div><div class="col-span-2"><span class="text-[#86909c]">内容：</span>${this.escapeHtml(selectedDocument.emailBody || '-')}</div></div><div class="mt-3 border-t border-blue-100 pt-3"><div class="mb-2 flex items-center justify-between text-xs"><span class="font-medium text-[#4e5969]">驳回单据列表</span><span class="text-red-500">${selectedDocument.rejectedAttachments.length} 个</span></div><div class="space-y-2">${rejectedRows}</div></div>`;
      summary.classList.remove('hidden');
    };
    const renderFiles = () => {
      fileList.classList.toggle('hidden', selectedFiles.length === 0);
      const currentFiles = (selectedDocument?.attachments || []).filter(attachment => !attachment.isHistorical);
      fileList.innerHTML = selectedFiles.map((file, index) => {
        const sameNameFile = mode === 'retry'
          ? currentFiles.find(attachment => this.normalizeRetryFileName(attachment.name) === this.normalizeRetryFileName(file.name))
          : null;
        const compareResult = mode !== 'retry'
          ? ''
          : sameNameFile
            ? `<div class="mt-1 text-[11px] font-medium text-blue-600">找到同名文件 V${sameNameFile.version || 1}，将创建 V${Number(sameNameFile.version || 1) + 1}，原文件转为历史版本</div>`
            : '<div class="mt-1 text-[11px] font-medium text-emerald-600">父级内无同名文件，将作为新增附件 V1</div>';
        return `<div class="flex items-start gap-3 rounded-md border border-gray-100 bg-gray-50 px-3 py-2"><i class="fa-regular fa-file-excel mt-0.5 text-emerald-600"></i><span class="min-w-0 flex-1"><span class="block truncate text-sm text-[#4e5969]">${this.escapeHtml(file.name)}</span>${compareResult}</span><span class="shrink-0 text-xs text-[#86909c]">${(file.size / 1024).toFixed(1)} KB</span><button type="button" class="enhanced-file-remove shrink-0 text-slate-400 hover:text-red-500" data-index="${index}"><i class="fa-solid fa-xmark"></i></button></div>`;
      }).join('');
      fileList.querySelectorAll('.enhanced-file-remove').forEach(btn => btn.addEventListener('click', () => { selectedFiles.splice(Number(btn.dataset.index), 1); renderFiles(); }));
    };
    const renderMode = () => {
      overlay.querySelector('#upload-new-section').classList.toggle('hidden', mode !== 'new');
      overlay.querySelector('#upload-retry-section').classList.toggle('hidden', mode !== 'retry');
      overlay.querySelector('#enhanced-upload-subtitle').textContent = mode === 'new' ? '创建新的上传单据并进行文件校验' : '上传完整Excel新版本，保留历史原文件与已流转日志';
      overlay.querySelector('#enhanced-file-label').innerHTML = `本地文件 <span class="text-red-500">*</span>`;
      overlay.querySelector('#enhanced-file-help').textContent = '支持 .zip、.xls、.xlsx、.csv 文件上传';
      overlay.querySelector('#enhanced-submit-label').textContent = mode === 'new' ? '确认上传' : '上传新版本';
      fileInput.multiple = true;
      renderSelectedDocument();
      renderFiles();
    };

    overlay.querySelectorAll('.enhanced-upload-close').forEach(btn => btn.addEventListener('click', close));
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    overlay.querySelector('#enhanced-file-picker').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => { selectedFiles = Array.from(fileInput.files || []); overlay.querySelector('#enhanced-file-error').classList.add('hidden'); renderFiles(); });
    const syncPeriod = () => { overlay.querySelector('#enhanced-upload-period').value = `${overlay.querySelector('#enhanced-upload-year').value}-${overlay.querySelector('#enhanced-upload-month').value}`; };
    overlay.querySelector('#enhanced-upload-year').addEventListener('change', syncPeriod);
    overlay.querySelector('#enhanced-upload-month').addEventListener('change', syncPeriod);
    searchInput.addEventListener('focus', () => renderDocumentOptions(selectedDocument ? '' : searchInput.value));
    searchInput.addEventListener('input', () => { selectedDocument = null; renderSelectedDocument(); renderDocumentOptions(searchInput.value); });
    dropdown.addEventListener('click', event => {
      const option = event.target.closest('.retry-document-option');
      if (!option) return;
      selectedDocument = rejectedDocuments.find(item => String(item.id) === String(option.dataset.documentId)) || null;
      dropdown.classList.add('hidden');
      overlay.querySelector('#retry-document-error').classList.add('hidden');
      renderSelectedDocument();
      renderFiles();
    });
    handleOutsideClick = event => {
      if (!event.target.closest('#retry-document-search') && !event.target.closest('#retry-document-dropdown')) dropdown.classList.add('hidden');
    };
    document.addEventListener('click', handleOutsideClick);

    overlay.querySelector('#enhanced-upload-form').addEventListener('submit', event => {
      event.preventDefault();
      if (selectedFiles.length === 0) { overlay.querySelector('#enhanced-file-error').classList.remove('hidden'); return; }
      const files = selectedFiles.map(file => ({ name: file.name, size: file.size, type: file.type }));
      if (mode === 'retry') {
        if (!selectedDocument) { overlay.querySelector('#retry-document-error').classList.remove('hidden'); searchInput.focus(); return; }
        const duplicateUploadNames = files
          .map(file => this.normalizeRetryFileName(file.name))
          .filter((name, index, names) => names.indexOf(name) !== index);
        if (duplicateUploadNames.length) {
          const fileError = overlay.querySelector('#enhanced-file-error');
          fileError.textContent = '本次选择中存在重复文件名，请移除重复文件后再上传';
          fileError.classList.remove('hidden');
          return;
        }
        this.startRejectedBatchRetry({ documentId: selectedDocument.id, files });
        close();
        return;
      }
      const title = files.length === 1
        ? String(files[0].name || '文件上传').replace(/\.(xlsx|xls|csv|zip)$/i, '')
        : `批量文件上传（${files.length}个文件）`;
      this.startUploadAutoCheck({ title, content: '', period: overlay.querySelector('#enhanced-upload-period').value, files });
      close();
      Dialog.toast(cn ? '文件已上传，正在自动校验' : '파일 업로드 후 자동 검사 중입니다', 'success');
    });

    renderMode();
    if (initialMode === 'retry' && initialDocument) renderSelectedDocument();
  },

  normalizeRetryFileName(name = '') {
    return String(name || '').trim().toLowerCase();
  },

  buildRetrySplitStores(sourceAttachment = {}, file = {}) {
    sourceAttachment = sourceAttachment || {};
    const sourceStores = Array.isArray(sourceAttachment.splitStores) ? sourceAttachment.splitStores : [];
    if (!sourceAttachment.isMultiStore && !/多门店|multi/i.test(file.name || '')) return [];

    if (sourceStores.length) {
      return sourceStores.map((store, index) => {
        const wasInvalid = store.status === '驳回' || !store.storeName;
        if (wasInvalid) {
          return {
            ...store,
            storeName: store.storeName || `修正识别门店${index + 1}`,
            fileName: store.fileName || `修正识别门店${index + 1}-销售明细.xlsx`,
            status: '已匹配',
            reason: 'V2已补充门店名称/门店编码，匹配主数据成功'
          };
        }
        return {
          ...store,
          status: '重复',
          reason: '该年月、经销商和门店数据已由历史版本流转'
        };
      });
    }

    const baseName = String(file.name || '多门店数据').replace(/\.(xlsx|xls|csv|zip)$/i, '');
    return [
      { storeName: `${baseName}-门店A`, status: '重复', reason: '历史版本已流转' },
      { storeName: `${baseName}-门店B`, status: '重复', reason: '历史版本已流转' },
      { storeName: `${baseName}-新增门店`, status: '已匹配', reason: '本次首次识别成功' }
    ];
  },

  startRejectedBatchRetry(payload = {}) {
    const cn = this.getCurrentLang() === 'cn';
    const inboxItem = this.getInboxData().find(item => String(item.id) === String(payload.documentId));
    const files = Array.isArray(payload.files) ? payload.files : [];
    const currentAttachments = (inboxItem?.attachments || []).filter(attachment => !attachment.isHistorical);
    if (!inboxItem || !files.length || !currentAttachments.length) return;

    const nowText = this.formatNowDateTime(new Date());
    const remainingSources = [...currentAttachments];
    const retryBatchId = `${inboxItem.id}-RETRY-${Date.now()}`;
    const correctionAttachments = files.map((file, fileIndex) => {
      const normalizedFileName = this.normalizeRetryFileName(file.name);
      const sourceIndex = remainingSources.findIndex(source => this.normalizeRetryFileName(source.name) === normalizedFileName);
      const sourceAttachment = sourceIndex >= 0 ? remainingSources.splice(sourceIndex, 1)[0] : null;
      const previousVersion = sourceAttachment ? Number(sourceAttachment.version || 1) : 0;
      const nextVersion = sourceAttachment ? previousVersion + 1 : 1;
      const sourceGroupId = sourceAttachment?.sourceGroupId || `${inboxItem.id}-SOURCE-NEW-${Date.now()}-${fileIndex + 1}`;

      if (sourceAttachment) {
        sourceAttachment.sourceGroupId = sourceGroupId;
        sourceAttachment.version = previousVersion;
        sourceAttachment.previousStatus = sourceAttachment.status;
        sourceAttachment.status = '历史版本';
        sourceAttachment.isHistorical = true;
        sourceAttachment.isCurrentVersion = false;
        sourceAttachment.historicalAt = nowText;
        sourceAttachment.historicalReason = `V${previousVersion} 已由 V${nextVersion} 完整Excel接替，原文件及流转日志保留`;
      }

      return {
        name: file.name,
        status: '校验中',
        rejectReason: `V${nextVersion} 完整Excel正在进行可读性校验`,
        sourceMethod: '驳回重传',
        sourceGroupId,
        sourceVersionId: `${sourceGroupId}-V${nextVersion}`,
        version: nextVersion,
        previousVersion,
        isCurrentVersion: true,
        retryBatchId,
        uploadedAt: nowText,
        retrySourceAttachment: sourceAttachment,
        isMultiStore: Boolean(sourceAttachment?.isMultiStore || /多门店|multi/i.test(file.name || '')),
        originalFileName: sourceAttachment?.name || file.name,
        uploadFileIndex: fileIndex,
        isNewAttachment: !sourceAttachment,
        versionMatchType: sourceAttachment ? 'same-name' : 'new-file'
      };
    });
    inboxItem.attachments.push(...correctionAttachments);
    inboxItem.attachmentCount = inboxItem.attachments.filter(item => !item.isHistorical).length;
    inboxItem.currentVersion = Math.max(...correctionAttachments.map(item => item.version), Number(inboxItem.currentVersion || 1));
    inboxItem.retryBatches = Array.isArray(inboxItem.retryBatches) ? inboxItem.retryBatches : [];
    inboxItem.retryBatches.push({
      id: retryBatchId,
      version: inboxItem.currentVersion,
      previousVersion: Math.max(1, inboxItem.currentVersion - 1),
      uploadedAt: nowText,
      fileCount: files.length,
      historicalRejectedCount: correctionAttachments.filter(item => !item.isNewAttachment).length,
      newAttachmentCount: correctionAttachments.filter(item => item.isNewAttachment).length,
      status: '校验中'
    });
    this.recalcInboxItemStatus(inboxItem);
    this.uploadCheckState = { active: true, count: files.length };
    this.renderUploadCheckStatus();
    this.renderInbox();
    Dialog.toast(cn ? `已绑定历史单据 ${inboxItem.id}，${files.length} 个修正文件正在重新校验` : '이전 문서에 연결하여 일괄 재검사합니다', 'success');
    setTimeout(() => {
      correctionAttachments.forEach((attachment, index) => {
        const checkResult = this.getUploadAttachmentCheckResult(files[index]);
        Object.assign(attachment, checkResult);
        if (checkResult.status !== '正常') return;

        const splitStores = this.buildRetrySplitStores(attachment.retrySourceAttachment, files[index]);
        splitStores.forEach(store => MatchingRules.apply(store));
        attachment.splitStores = splitStores;
        attachment.isMultiStore = splitStores.length > 1 || attachment.isMultiStore;
        attachment.retrySourceAttachment = undefined;
        const duplicateCount = splitStores.filter(store => store.status === '重复').length;
        const matchedCount = splitStores.filter(store => store.status === '已匹配').length;
        if (duplicateCount > 0) {
          attachment.status = '待处理';
          attachment.rejectReason = `V${attachment.version} 已拆分 ${splitStores.length} 个门店，${matchedCount} 个新增已匹配，${duplicateCount} 个与历史流转数据重复，请覆盖或忽略`;
          attachment.pendingDuplicateCount = duplicateCount;
        } else {
          attachment.status = '正常';
          attachment.rejectReason = `V${attachment.version} 完整Excel校验通过，门店拆分与匹配完成`;
        }
      });
      const batch = inboxItem.retryBatches.find(item => item.id === retryBatchId);
      if (batch) {
        batch.status = correctionAttachments.some(item => item.status === '驳回')
          ? '驳回'
          : correctionAttachments.some(item => item.status === '待处理')
            ? '待处理'
            : '正常';
        batch.completedAt = this.formatNowDateTime(new Date());
      }
      this.recalcInboxItemStatus(inboxItem);
      this.uploadCheckState = { active: false, count: 0 };
      this.renderInbox();
      Dialog.toast(cn ? '批量修正文件重新校验完成' : '일괄 수정 파일 재검사가 완료되었습니다', 'success');
    }, this.checkingMinDurationMs);
  },

  getUploadAttachmentCheckResult(file = {}) {
    const name = file.name || '';
    const lowerName = name.toLowerCase();
    const supported = /\.(xlsx|xls|csv|zip)$/i.test(name);

    if (!supported) {
      return {
        status: '驳回',
        rejectReason: '文件类型不支持，仅支持 xlsx、xls、csv、zip'
      };
    }

    if (!file.size) {
      return {
        status: '驳回',
        rejectReason: '空表或空文件，无法解析'
      };
    }

    if (/损坏|打不开|corrupt|broken/.test(lowerName)) {
      return {
        status: '驳回',
        rejectReason: '文件损坏，打不开'
      };
    }

    if (/\.zip$/i.test(name)) {
      return {
        status: '待处理',
        rejectReason: 'ZIP文件已识别，待确认压缩包结构'
      };
    }

    if (/重复|duplicate|dup/.test(lowerName)) {
      return {
        status: '待处理',
        rejectReason: '该文件解析后发现原始门店数据列表中有重复'
      };
    }

    return {
      status: '正常',
      rejectReason: '-'
    };
  },

  startUploadAutoCheck(uploadPayload) {
    const files = uploadPayload.files || [];
    const now = new Date();
    const uploadedId = `local-${Date.now()}`;
    const checkingAttachments = files.map(file => ({
      name: file.name,
      status: '校验中',
      rejectReason: '系统正在解析并校验该附件',
      sourceMethod: '本地上传'
    }));
    const uploadedItem = {
      id: uploadedId,
      index: 1,
      emailSubject: uploadPayload.title,
      emailBody: uploadPayload.content || '-',
      month: uploadPayload.period ? `${uploadPayload.period.slice(0, 4)}年${uploadPayload.period.slice(5, 7)}月` : '',
      attachmentCount: files.length,
      isNormal: false,
      statusText: '校验中',
      suggestion: '存在附件正在校验中，请等待校验完成',
      provider: Store?.getState?.()?.userName || '当前用户',
      provideTime: this.formatNowDateTime(now),
      attachments: checkingAttachments
    };
    this.inboxDataCache = [uploadedItem, ...this.getInboxData()]
      .map((item, index) => ({ ...item, index: index + 1 }));
    this.uploadCheckState = {
      active: true,
      count: files.length
    };
    this.renderUploadCheckStatus();
    this.renderInbox();

    setTimeout(() => {
      const attachments = files.map(file => {
        const checkResult = this.getUploadAttachmentCheckResult(file);
        const attachment = { name: file.name, ...checkResult, sourceMethod: '本地上传' };
        if (!/\.zip$/i.test(file.name) || checkResult.status === '驳回') return attachment;
        const baseName = file.name.replace(/\.zip$/i, '');
        attachment.status = '正常';
        attachment.rejectReason = '-';
        attachment.repeatMultiStoreFlow = true;
        attachment.splitStores = [1, 2, 3].map(index => ({
          storeName: `${baseName}-${index}`,
          sourceFileName: `${baseName}-${index}-销售明细.xlsx`,
          status: '正常',
          reason: '-'
        }));
        return attachment;
      });
      const targetItem = this.getInboxData().find(item => item.id === uploadedId) || uploadedItem;
      targetItem.attachments = attachments;
      targetItem.attachmentCount = attachments.length;
      targetItem.isNormal = attachments.every(item => item.status === '正常');
      targetItem.statusText = '正常';
      targetItem.suggestion = '-';
      this.recalcInboxItemStatus(targetItem);
      this.inboxDataCache = this.getInboxData()
        .map(item => item.id === uploadedId ? targetItem : item)
        .map((item, index) => ({ ...item, index: index + 1 }));
      this.uploadCheckState = {
        active: false,
        count: 0
      };
      this.renderInbox();
      Dialog.toast(this.getCurrentLang() === 'cn' ? '上传文件校验完成' : '업로드 파일 검사가 완료되었습니다', 'success');
    }, this.checkingMinDurationMs);
  },

  buildExcelPreviewFiles(fileName) {
    const normalizedName = fileName.replace(/\.zip$/i, '');
    if (/\.zip$/i.test(fileName)) {
      return [
        `${normalizedName}-销售明细.xlsx`,
        `${normalizedName}-门店汇总.xlsx`,
        `${normalizedName}-异常清单.xlsx`
      ];
    }

    if (/\.(xlsx|xls)$/i.test(fileName)) {
      return [fileName];
    }

    return [`${normalizedName}.xlsx`];
  },

  renderExcelPreviewTable(fileName, index = 0) {
    const productNames = [
      '好丽友果滋果心黄金奇异果味软糖70g',
      '好丽友果滋果心-百香果味软糖70g',
      '好丽友高纤坚果棒酸奶味30g',
      '好丽友高蛋白坚果棒太妃味30g',
      '好丽友蛋黄派2枚（23g*12）',
      '好丽友Q立方葡萄/西柚/菠萝木糖醇90g',
      '好丽友Q立方草莓/香瓜/青梅木糖醇90g',
      '好丽友Q蒂榛子蛋糕6枚（28g*6）',
      '好丽友Q蒂榛子蛋糕2枚（28g*12）',
      '好丽友Q蒂巧克力莓果味6枚蛋糕',
      '好丽友Q蒂摩卡蛋糕6枚（28g*6）',
      '好丽友Q蒂摩卡蛋糕2枚（28g*12）',
      '好丽友Q蒂红丝绒派6枚（28g*6）'
    ];
    const getProductName = (offset) => productNames[(index * 5 + offset) % productNames.length];
    const rows = [
      ['2026-01-01', '6901028075763', getProductName(0), 42 + index * 3, '¥3.50', `¥${(147 + index * 10.5).toFixed(2)}`],
      ['2026-01-01', '6902083881085', getProductName(1), 68 + index * 2, '¥2.00', `¥${(136 + index * 4).toFixed(2)}`],
      ['2026-01-02', '6921168509256', getProductName(2), 26 + index, '¥6.90', `¥${(179.4 + index * 6.9).toFixed(2)}`],
      ['2026-01-02', '6934024510888', getProductName(3), 54 + index * 4, '¥3.20', `¥${(172.8 + index * 12.8).toFixed(2)}`],
      ['2026-01-03', '6954767413372', getProductName(4), 37 + index * 2, '¥4.00', `¥${(148 + index * 8).toFixed(2)}`]
    ];

    return `
      <div class="flex items-center justify-between mb-4">
        <div>
          <div class="text-sm font-bold text-[#1d2129]">${this.escapeHtml(fileName)}</div>
          <div class="text-xs text-[#86909c] mt-1">工作表：POS_DATA_${index + 1}，共 5 条预览记录</div>
        </div>
        <button type="button" class="px-3 py-1.5 rounded-lg bg-blue-50 text-brand text-xs font-semibold">
          <i class="fa-solid fa-table mr-1"></i>在线预览
        </button>
      </div>
      <div class="overflow-auto border border-gray-100 rounded-xl">
        <table class="w-full min-w-[720px] text-left text-xs">
          <thead class="bg-[#f7f8fa] text-[#1d2129] font-semibold">
            <tr>
              <th class="px-3 py-3">销售日期</th>
              <th class="px-3 py-3">商品条码</th>
              <th class="px-3 py-3">商品名称</th>
              <th class="px-3 py-3">销量</th>
              <th class="px-3 py-3">单价</th>
              <th class="px-3 py-3">销售额</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 text-[#4e5969]">
            ${rows.map(row => `
              <tr class="hover:bg-blue-50/40">
                ${row.map(cell => `<td class="px-3 py-3 whitespace-nowrap">${this.escapeHtml(cell)}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  showOriginalExcelPreview(rowEl) {
    const fileName = rowEl?.querySelector('td:nth-child(2) span')?.textContent?.trim() || '门店POS数据.xlsx';
    const files = this.buildExcelPreviewFiles(fileName);
    const overlay = document.getElementById('overlay-container');

    overlay.innerHTML = `
      <div class="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[82vh] overflow-hidden flex flex-col">
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white">
            <div>
              <h3 class="font-bold text-[#1d2129]">附件预览</h3>
              <p class="text-xs text-[#86909c] mt-1">${this.escapeHtml(fileName)}</p>
            </div>
            <button type="button" id="original-preview-close" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="grid grid-cols-[260px_1fr] min-h-0 flex-1">
            <aside class="border-r border-gray-100 bg-[#f7f8fa] p-4 overflow-auto">
              <div class="text-xs font-semibold text-[#86909c] mb-3">Excel 列表</div>
              <div class="flex flex-col gap-2" id="original-preview-file-list">
                ${files.map((file, index) => `
                  <button type="button" data-index="${index}" class="preview-file-item text-left px-3 py-3 rounded-xl border transition-all ${index === 0 ? 'bg-white border-blue-200 text-brand shadow-sm' : 'bg-transparent border-transparent text-[#4e5969] hover:bg-white'}">
                    <div class="flex items-center gap-2">
                      <i class="fa-solid fa-file-excel text-green-600"></i>
                      <span class="text-xs font-semibold truncate">${this.escapeHtml(file)}</span>
                    </div>
                    <div class="text-[11px] text-[#86909c] mt-1">${index === 0 ? '默认预览' : '可切换预览'}</div>
                  </button>
                `).join('')}
              </div>
            </aside>
            <main class="p-5 overflow-auto">
              <div id="original-preview-content">
                ${this.renderExcelPreviewTable(files[0], 0)}
              </div>
            </main>
          </div>
        </div>
      </div>
    `;

    overlay.querySelector('#original-preview-close')?.addEventListener('click', () => {
      overlay.innerHTML = '';
    });

    overlay.querySelectorAll('.preview-file-item').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.getAttribute('data-index') || 0);
        overlay.querySelectorAll('.preview-file-item').forEach((item) => {
          item.className = 'preview-file-item text-left px-3 py-3 rounded-xl border transition-all bg-transparent border-transparent text-[#4e5969] hover:bg-white';
        });
        button.className = 'preview-file-item text-left px-3 py-3 rounded-xl border transition-all bg-white border-blue-200 text-brand shadow-sm';
        const content = overlay.querySelector('#original-preview-content');
        if (content) {
          content.innerHTML = this.renderExcelPreviewTable(files[index], index);
        }
      });
    });
  },

  bindOriginalPreviewEvents() {
    document.querySelectorAll('.original-preview-btn').forEach((button) => {
      button.addEventListener('click', (e) => {
        const rowEl = e.currentTarget.closest('tr');
        this.showOriginalExcelPreview(rowEl);
      });
    });
  },

  hydrateOriginalAttachmentAuditColumns() {
    const table = document.querySelector('#original-attachment table');
    if (!table || table.dataset.auditColumnsReady === 'true') return;

    const headerRow = table.querySelector('thead tr');
    const filenameHeader = headerRow?.children?.[1];
    if (!headerRow || !filenameHeader) return;

    const statusHeader = document.createElement('th');
    statusHeader.className = 'px-4 py-3 w-24';
    statusHeader.textContent = '状态';

    const rejectReasonHeader = document.createElement('th');
    rejectReasonHeader.className = 'px-4 py-3 min-w-36';
    rejectReasonHeader.textContent = '异常说明';

    filenameHeader.after(statusHeader, rejectReasonHeader);

    table.querySelectorAll('tbody tr').forEach((row, index) => {
      const fileName = row.querySelector('td:nth-child(2) span')?.textContent?.trim() || '';
      const isZipReject = /\.zip$/i.test(fileName);
      const isOpenReject = [10, 17].includes(index);
      const isRejected = isZipReject || isOpenReject;
      const reason = isZipReject ? '压缩包不能解压' : (isOpenReject ? '文件无法打开' : '-');

      const statusCell = document.createElement('td');
      statusCell.className = 'px-4 py-3';
      statusCell.innerHTML = `
        <span class="px-2.5 py-1 rounded-full text-xs font-semibold border ${isRejected ? 'bg-red-50 text-red-600 border-red-100' : 'bg-green-50 text-green-700 border-green-100'}">
          ${isRejected ? '驳回' : '正常'}
        </span>
      `;

      const reasonCell = document.createElement('td');
      reasonCell.className = `px-4 py-3 ${isRejected ? 'text-red-600' : 'text-[#86909c]'}`;
      reasonCell.textContent = reason;

      row.children[1]?.after(statusCell, reasonCell);
    });

    table.dataset.auditColumnsReady = 'true';
  },
  
  syncOrgFilterUI() {
    const label = document.getElementById('team-select-label');
    if (label) {
      label.textContent = this.filters.salesOffice || this.filters.headquarters || '全部本部/营业所';
    }

    document.querySelectorAll('.org-headquarters-option').forEach(option => {
      const active = option.dataset.headquarters === this.filters.headquarters;
      option.classList.toggle('bg-blue-50', active);
      option.classList.toggle('text-brand', active);
      option.classList.toggle('font-medium', active);
      option.classList.toggle('text-[#4e5969]', !active);
    });

    const officeContainer = document.getElementById('sales-office-options');
    if (officeContainer) {
      officeContainer.innerHTML = this.filters.headquarters
        ? this.getSalesOfficeOptions(this.filters.headquarters).map(office => `
          <button type="button" data-sales-office="${this.escapeHtml(office)}"
            class="w-full px-3 py-2 text-left text-sm rounded-md hover:bg-gray-50 ${this.filters.salesOffice === office ? 'bg-blue-50 text-brand font-medium' : 'text-[#4e5969]'}">
            ${this.escapeHtml(office)}
          </button>
        `).join('')
        : '<div class="px-3 py-8 text-center text-xs text-[#86909c]">请先选择本部</div>';
    }
  },
  
  bindBatchEvents() {
    const handleBatchAction = (action) => {
      if (this.activeDataMode === 'files' && action === 'approve' && !this.hasIngestionPermission('单门店已匹配数据', '质检')) {
        Dialog.toast('当前账号无质检权限', 'warning');
        return;
      }
      if (this.activeDataMode === 'stash') {
        if (action !== 'approve') return;
        if (this.isPosActor()) this.handleStashAiCheck();
        else this.handleStashSalesBatchSubmit();
        return;
      }

      const selected = Array.from(document.querySelectorAll('.row-cb:checked:not(:disabled)')).map(cb => cb.value);
      if (selected.length === 0) return;

      if (this.activeDataMode === 'files' && action === 'archive') {
        return;
      }

      if (this.activeDataMode === 'archive' && action === 'reject') {
        const cn = this.getCurrentLang() === 'cn';
        Dialog.show({
          title: cn ? '确认批量【移动到收件箱】' : '일괄 확인【받은 편지함으로 이동】',
          content: cn
            ? `当前将对【${selected.length}】条归档数据执行移动到收件箱操作，确认后状态将恢复为正常，是否继续？`
            : `현재 ${selected.length}개 보관 데이터를 받은 편지함으로 이동하고 상태를 정상으로 복원합니다. 계속하시겠습니까?`,
          onConfirm: () => {
            selected.forEach((id) => {
              const rowData = this.data.find(row => row.id === id);
              const inboxItem = this.getInboxData().find(item => item.id === id);
              if (rowData) {
                rowData.status = '正常';
                rowData.handler = 'POS担当';
              }
              if (inboxItem) {
                inboxItem.attachments.forEach((attachment) => {
                  if (attachment.status === '已归档') {
                    attachment.status = '正常';
                    attachment.rejectReason = '-';
                  }
                });
                this.recalcInboxItemStatus(inboxItem);
              }
            });
            this.updateStats();
            this.applyFilters();
            document.getElementById('selectAll').checked = false;
            this.updateBatchButtons();
            Dialog.toast(cn ? `已移动 ${selected.length} 条数据到收件箱` : `${selected.length}개 데이터를 받은 편지함으로 이동했습니다`);
          }
        });
        return;
      }
      
      const actionNames = this.getCurrentLang() === 'cn' 
        ? { archive: '归档', approve: '通过并质量校验', reject: '驳回' }
        : { archive: '보관', approve: '승인', reject: '거부' };
      const statusMap = { archive: '已归档', reject: '已驳回' };
      const batchTitle = this.getCurrentLang() === 'cn' ? '确认批量' : '일괄 확인';
      const batchContent = this.getCurrentLang() === 'cn' ? '当前将对' : '현재';
      const batchMiddle = this.getCurrentLang() === 'cn' ? '】条数据执行' : '】개 데이터에 대해';
      const batchEnd = this.getCurrentLang() === 'cn' ? '操作，确认后不可撤销，是否继续？' : '조작을 실행하시겠습니까? 되돌릴 수 없습니다.';
      const successText = this.getCurrentLang() === 'cn' ? '已成功对' : '성공적으로';
      const successMiddle = this.getCurrentLang() === 'cn' ? '条数据执行' : '개 데이터에 대해';
      const successAction = this.getCurrentLang() === 'cn' ? '操作' : '조작';
      
      Dialog.show({
        title: action === 'approve' ? '确认质量校验' : `${batchTitle}【${actionNames[action]}】`,
        content: action === 'approve'
          ? `
            <div class="space-y-3 text-left">
              <div class="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
                <span class="text-sm text-gray-600">本次校验数据</span>
                <span class="text-base font-semibold text-blue-600">${selected.length} 条</span>
              </div>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div class="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                  <div class="mb-1 text-sm font-medium text-emerald-700">正常数据</div>
                  <div class="text-xs leading-5 text-emerald-700/80">流向“质量检查 - 标准POS表”</div>
                </div>
                <div class="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3">
                  <div class="mb-1 text-sm font-medium text-amber-700">异常数据</div>
                  <div class="text-xs leading-5 text-amber-700/80">流向“质量检查 - 异常数据”</div>
                </div>
              </div>
              <div class="rounded-lg bg-gray-50 px-4 py-3 text-xs leading-5 text-gray-500">
                校验提交后将在后台执行，可通过数据状态查看处理进度。
              </div>
            </div>
          `
          : `${batchContent}【${selected.length}${batchMiddle}${actionNames[action]}${batchEnd}`,
        ...(action === 'approve' ? { confirmText: '继续校验', cancelText: '取消' } : {}),
        onConfirm: async () => {
          // 显示loading
          this.showLoading();
          
          // 模拟接口调用
          await new Promise(resolve => setTimeout(resolve, 800));

          if (action === 'approve' && this.activeDataMode === 'files') {
            this.startOriginalQualityCheck(selected);
          } else {
            // 更新数据状态
            this.data = this.data.map(row => {
              if (selected.includes(row.id)) {
                row.status = statusMap[action];
                row.handler = row.team;
              }
              return row;
            });
          }
          
          // 更新统计
          this.updateStats();
          
          // 重新筛选和渲染
          this.hideLoading();
          this.applyFilters();
          
          // 清空选择
          document.getElementById('selectAll').checked = false;
          this.updateBatchButtons();
          
          Dialog.toast(action === 'approve'
            ? `已将 ${selected.length} 条数据送入质量校验`
            : `${successText}${selected.length}${successMiddle}${actionNames[action]}${successAction}`);
        }
      });
    };
    
    document.getElementById('btn-batch-archive')?.addEventListener('click', () => handleBatchAction('archive'));
    document.getElementById('btn-batch-approve')?.addEventListener('click', () => handleBatchAction('approve'));
    document.getElementById('btn-batch-reject')?.addEventListener('click', () => handleBatchAction('reject'));
  },
  
  bindPaginationEvents() {
    document.getElementById('btn-prev-page')?.addEventListener('click', () => {
      if (this.pagination.page > 1) {
        this.pagination.page--;
        this.saveFiltersToCache();
        this.renderTable();
      }
    });
    
    document.getElementById('btn-next-page')?.addEventListener('click', () => {
      const totalPages = Math.ceil(this.pagination.total / this.pagination.pageSize);
      if (this.pagination.page < totalPages) {
        this.pagination.page++;
        this.saveFiltersToCache();
        this.renderTable();
      }
    });
    
    document.getElementById('page-numbers')?.addEventListener('click', (e) => {
      if (e.target.classList.contains('page-btn')) {
        const page = parseInt(e.target.textContent);
        if (page !== this.pagination.page) {
          this.pagination.page = page;
          this.saveFiltersToCache();
          this.renderTable();
        }
      }
    });
  },
  
  updateStats() {
    const total = this.data.length;
    const pending = this.data.filter(r => r.status.includes('待处理')).length;
    const completed = this.data.filter(r => r.status.includes('已通过') || r.status.includes('已同步')).length;
    const rate = total > 0 ? ((completed / total) * 100).toFixed(1) : 0;
    
    const elTotal = document.getElementById('stat-total');
    const elPending = document.getElementById('stat-pending');
    const elRate = document.getElementById('stat-rate');
    if (elTotal) elTotal.textContent = total;
    if (elPending) elPending.textContent = pending;
    if (elRate) elRate.textContent = rate + '%';
    
    this.stats = { total, pending, daily: this.stats.daily, rate: parseFloat(rate) };
  },
  
  bindTabEvents() {
    const tabOriginal = document.getElementById('tab-original');
    const tabFiles = document.getElementById('tab-files');
    const tabStash = document.getElementById('tab-stash');
    const setActiveTab = (activeTab) => {
      this.activeIngestionTab = activeTab;
      if (activeTab === 'files') this.filters.approvalStatus = this.activeStatusTab.files || 'pending';
      if (activeTab === 'stash') this.filters.stashStatus = this.activeStatusTab.stash || 'pending';
      this.syncStatusTabs();
      document.querySelectorAll('[data-ingestion-directory]').forEach(link => link.classList.toggle('active', link.dataset.ingestionDirectory === activeTab));
      
      const showOriginal = activeTab === 'original';
      const showStash = activeTab === 'stash';
      const showTable = !showOriginal && !showStash;
      this.syncPeriodFilterUI();
      document.getElementById('original-attachment')?.classList.toggle('hidden', !showOriginal);
      document.getElementById('inbox-table-separator')?.classList.toggle('hidden', !showOriginal);
      document.getElementById('inbox-table-toolbar')?.classList.toggle('hidden', !showOriginal);
      document.getElementById('inbox-table-toolbar')?.classList.toggle('flex', showOriginal);
      document.getElementById('table-container')?.classList.toggle('hidden', !showTable);
      document.getElementById('ingestion-stash-container')?.classList.toggle('hidden', !showStash);
      document.getElementById('ingestion-stash-container')?.classList.toggle('flex', showStash);
      document.getElementById('pagination-area')?.classList.toggle('hidden', showOriginal);
      document.getElementById('btn-upload-file')?.classList.toggle('hidden', !showOriginal || this.activeStatusTab.original !== 'all' || !this.hasIngestionPermission('文件箱', '上传'));
      document.getElementById('btn-batch-archive')?.classList.toggle('hidden', showOriginal || showStash || activeTab === 'archive' || activeTab === 'files');
      document.getElementById('btn-batch-approve')?.classList.toggle('hidden', showOriginal || activeTab === 'archive' || (activeTab === 'files' && this.activeStatusTab.files !== 'pending'));
      document.getElementById('btn-batch-reject')?.classList.toggle('hidden', showOriginal || showStash || activeTab === 'files');
      document.getElementById('team-select-wrapper')?.classList.toggle('hidden', showOriginal || showStash);
      const approvalStatusWrapper = document.getElementById('approval-status-wrapper');
      document.getElementById('search-combo-wrapper')?.after(approvalStatusWrapper);
      approvalStatusWrapper?.classList.toggle('hidden', showOriginal || this.activeStatusTab[activeTab] !== 'all');
      document.getElementById('inbox-status-wrapper')?.classList.toggle('hidden', !showOriginal || this.activeStatusTab.original !== 'all');
      document.getElementById('task-status-wrapper')?.classList.toggle('hidden', !showOriginal || this.activeStatusTab.original !== 'tasks');
      document.getElementById('matched-grouping-wrapper')?.classList.toggle('hidden', activeTab !== 'files');
      document.getElementById('matched-table-separator')?.classList.toggle('hidden', activeTab !== 'files');
      document.getElementById('matched-table-toolbar')?.classList.toggle('hidden', activeTab !== 'files');
      document.getElementById('matched-table-toolbar')?.classList.toggle('flex', activeTab === 'files');
      document.getElementById('quality-checking-hint')?.classList.toggle('hidden', showOriginal || showStash);
      document.getElementById('upload-checking-hint')?.classList.toggle('hidden', !showOriginal || !this.uploadCheckState.active);
      document.getElementById('stash-checking-hint')?.classList.toggle('hidden', !showStash || !this.stashCheckState.active);
      if (this.activeStatusTab[activeTab] === 'all') {
        document.getElementById('btn-batch-approve')?.classList.add('hidden');
        document.getElementById('btn-batch-reject')?.classList.add('hidden');
        document.getElementById('btn-batch-archive')?.classList.add('hidden');
      }
      if (approvalStatusWrapper && !showOriginal) approvalStatusWrapper.innerHTML = this.renderAllStatusFilter(showStash ? 'stash' : 'files');
      const approveBtn = document.getElementById('btn-batch-approve');
      if (approveBtn) {
        approveBtn.innerHTML = showStash
          ? '<i class="fa-solid fa-wand-magic-sparkles mr-1"></i>门店名称/编码校验'
          : `<i class="fa-solid fa-check mr-1"></i>${this.getCurrentLang() === 'cn' ? '质检' : '검사'}`;
      }
      const rejectBtn = document.getElementById('btn-batch-reject');
      if (rejectBtn) {
        rejectBtn.innerHTML = activeTab === 'archive'
          ? `<i class="fa-solid fa-inbox mr-1"></i>${this.getCurrentLang() === 'cn' ? '移动到收件箱' : '받은 편지함으로 이동'}`
          : `<i class="fa-solid fa-xmark mr-1"></i>${this.getCurrentLang() === 'cn' ? '驳回' : '거부'}`;
      }
      
      if (showOriginal) {
        this.activeDataMode = 'files';
        this.filters.searchField = 'all';
        this.syncSearchControlUI();
        this.renderInbox();
      } else if (showStash) {
        this.activeDataMode = 'stash';
        this.filters.searchField = 'all';
        this.syncSearchControlUI();
        this.renderStashTable();
      } else {
        this.activeDataMode = activeTab;
        this.filters.searchField = 'all';
        this.syncSearchControlUI();
        this.applyFilters();
      }
      requestAnimationFrame(() => this.applyAllTabOperationVisibility());
    };
    
    tabOriginal?.addEventListener('click', () => {
      setActiveTab('original');
    });
    
    tabFiles?.addEventListener('click', () => {
      setActiveTab('files');
    });

    tabStash?.addEventListener('click', () => {
      setActiveTab('stash');
    });

    document.querySelectorAll('[data-ingestion-directory]').forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault();
        const targetTab = link.dataset.ingestionDirectory || 'original';

        // The directory links live in the global sidebar and remain available
        // after this view is unmounted. When they are clicked from another
        // route, remember the requested directory and navigate back to the
        // ingestion view instead of only updating the now-hidden view state.
        this.activeIngestionTab = targetTab;
        this.activeStatusTab[targetTab] = 'all';
        if (targetTab === 'files') this.filters.approvalStatus = 'all';
        if (targetTab === 'stash') this.filters.stashStatus = 'all';
        if (window.location.hash !== '#ingestion') {
          window.location.hash = '#ingestion';
          return;
        }

        setActiveTab(targetTab);
      });
    });

    document.getElementById('ingestion-status-tabs')?.addEventListener('click', event => {
      const button = event.target.closest('[data-ingestion-status]');
      if (!button) return;
      this.activeStatusTab[this.activeIngestionTab] = button.dataset.ingestionStatus;
      if (this.activeIngestionTab === 'files') this.filters.approvalStatus = button.dataset.ingestionStatus;
      if (this.activeIngestionTab === 'stash') this.filters.stashStatus = button.dataset.ingestionStatus;
      document.getElementById('approval-status-wrapper')?.classList.toggle('hidden', this.activeIngestionTab === 'original' || button.dataset.ingestionStatus !== 'all');
      this.syncStatusTabs();
      document.getElementById('btn-upload-file')?.classList.toggle('hidden', this.activeIngestionTab !== 'original' || this.activeStatusTab.original !== 'all' || !this.hasIngestionPermission('文件箱', '上传'));
      document.getElementById('inbox-status-wrapper')?.classList.toggle('hidden', this.activeIngestionTab !== 'original' || this.activeStatusTab.original !== 'all');
      document.getElementById('task-status-wrapper')?.classList.toggle('hidden', this.activeIngestionTab !== 'original' || this.activeStatusTab.original !== 'tasks');
      document.getElementById('btn-batch-approve')?.classList.toggle('hidden', this.activeIngestionTab === 'original' || (this.activeIngestionTab === 'files' && this.activeStatusTab.files !== 'pending'));
      if (button.dataset.ingestionStatus === 'all') {
        document.getElementById('btn-batch-approve')?.classList.add('hidden');
        document.getElementById('btn-batch-reject')?.classList.add('hidden');
        document.getElementById('btn-batch-archive')?.classList.add('hidden');
      }
      if (this.activeIngestionTab === 'original') this.renderInbox();
      else this.applyFilters();
      requestAnimationFrame(() => this.applyAllTabOperationVisibility());
    });
    
    // 初始加载时设置默认tab状态（收件箱），确保 inbox-status-wrapper 等元素正确显示
    setActiveTab(this.activeIngestionTab || 'original');
  },
  
  applyAllTabOperationVisibility() {
    document.querySelectorAll('#main-content table').forEach((table) => {
      const headers = Array.from(table.querySelectorAll(':scope > thead > tr:first-child > th'));
      const operationIndex = headers.findIndex((header) => header.textContent.trim().startsWith('操作'));
      if (operationIndex < 0) return;
      headers[operationIndex].classList.remove('hidden');
      table.querySelectorAll(':scope > tbody > tr').forEach((row) => {
        if (row.children.length !== headers.length) return;
        row.children[operationIndex]?.classList.remove('hidden');
      });
    });
  },

  bindEvents() {
    this.bindFilterEvents();
    this.renderInbox();
    this.operationVisibilityObserver?.disconnect();
    this.operationVisibilityObserver = new MutationObserver(() => this.applyAllTabOperationVisibility());
    const content = document.getElementById('ingestion-view-root');
    if (content) this.operationVisibilityObserver.observe(content, { childList: true, subtree: true });
    requestAnimationFrame(() => this.applyAllTabOperationVisibility());
    this.bindBatchEvents();
    this.bindPaginationEvents();
    this.bindTabEvents();
  }
};
