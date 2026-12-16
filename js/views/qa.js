const QAView = {
  data: [],
  compoundFiltersExpanded: false,
  compoundFilters: [],
  appliedCompoundFilters: [],
  compoundFilterMode: 'AND',
  appliedCompoundFilterMode: 'AND',
  compoundEventsBound: false,
  compoundFilterFieldOptions: [{'value': 'partnerErp', 'label': '客户系统'}, {'value': 'customerStoreNo', 'label': '客户门店号'}, {'value': 'customerStoreCode', 'label': '客户门店编码'}, {'value': 'customerStoreName', 'label': '客户门店名称'}, {'value': 'tradeCode', 'label': '好丽友交易处编码'}, {'value': 'tradeName', 'label': '好丽友交易处名称'}, {'value': 'customerProductCode', 'label': '客户产品号'}, {'value': 'customerProductName', 'label': '客户产品名称'}, {'value': 'customerBarcode', 'label': '客户条形码'}, {'value': 'orionProductCode', 'label': '好丽友产品编码'}, {'value': 'orionBarcode', 'label': '好丽友条形码'}, {'value': 'orionProductName', 'label': '好丽友产品名称'}, {'value': 'dealer', 'label': '经销商'}, {'value': 'acc', 'label': 'ACC'}],
  createCompoundFilter() {
    return {
      id: `condition-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      field: 'partnerErp',
      operator: 'contains',
      value: ''
    };
  },

  renderCompoundFilterPanel() {
    const conditions = this.compoundFilters.length
      ? this.compoundFilters
      : [this.createCompoundFilter()];
    if (!this.compoundFilters.length) this.compoundFilters = conditions;
    return `
      <div id="qa-compound-filter-panel" class="ledger-compound-filter-panel ${this.compoundFiltersExpanded ? '' : 'hidden'}">
        <div class="ledger-compound-filter-head">
          <div>
            <strong>组合筛选</strong>
          </div>
          <div class="ledger-compound-head-actions">
            <button type="button" class="ledger-compound-close" data-compound-action="close" aria-label="关闭组合筛选">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>
        <div class="ledger-compound-condition-group">
          <div class="ledger-compound-logic-column">
            <select data-compound-mode-select aria-label="条件关系">
              <option value="AND" ${this.compoundFilterMode === 'AND' ? 'selected' : ''}>且</option>
              <option value="OR" ${this.compoundFilterMode === 'OR' ? 'selected' : ''}>或</option>
            </select>
          </div>
          <div class="ledger-compound-logic-rail">
            <span class="ledger-compound-bracket" aria-hidden="true"></span>
          </div>
          <div class="ledger-compound-conditions">
            ${conditions.map((condition) => `
              <div class="ledger-compound-condition ledger-compound-tree-condition" data-condition-id="${this.escapeHtml(condition.id)}">
                <select class="ledger-compound-field" data-condition-property="field" aria-label="筛选字段">
                  ${this.compoundFilterFieldOptions.map((option) => `
                    <option value="${option.value}" ${condition.field === option.value ? 'selected' : ''}>${option.label}</option>
                  `).join('')}
                </select>
                <select class="ledger-compound-operator" data-condition-property="operator" aria-label="匹配方式">
                  <option value="contains" ${(condition.operator || 'contains') === 'contains' ? 'selected' : ''}>包含</option>
                  <option value="notContains" ${condition.operator === 'notContains' ? 'selected' : ''}>不包含</option>
                  <option value="equals" ${condition.operator === 'equals' ? 'selected' : ''}>等于</option>
                  <option value="notEquals" ${condition.operator === 'notEquals' ? 'selected' : ''}>不等于</option>
                  <option value="isEmpty" ${condition.operator === 'isEmpty' ? 'selected' : ''}>为空</option>
                  <option value="isNotEmpty" ${condition.operator === 'isNotEmpty' ? 'selected' : ''}>不为空</option>
                </select>
                <input class="ledger-compound-value" data-condition-property="value" type="text"
                  value="${this.escapeHtml(['isEmpty', 'isNotEmpty'].includes(condition.operator) ? '' : condition.value)}"
                  placeholder="${['isEmpty', 'isNotEmpty'].includes(condition.operator) ? '无需输入' : '请输入'}"
                  aria-label="筛选值" ${['isEmpty', 'isNotEmpty'].includes(condition.operator) ? 'disabled' : ''}>
                <button type="button" class="ledger-compound-remove" data-compound-action="remove" title="删除条件" aria-label="删除条件" ${conditions.length === 1 ? 'disabled' : ''}>
                  <i class="fa-solid fa-circle-minus"></i>
                </button>
              </div>
            `).join('')}
            <div class="ledger-compound-add-row">
              <button type="button" class="ledger-compound-add ledger-compound-add-compact" data-compound-action="add" title="添加条件" aria-label="添加条件" ${conditions.length >= 20 ? 'disabled' : ''}>
                <i class="fa-solid fa-circle-plus"></i>
              </button>
            </div>
          </div>
        </div>
        <div class="ledger-compound-actions">
          <button type="button" class="ledger-filter-secondary" data-compound-action="clear">清空</button>
          <button type="button" class="ledger-filter-primary" data-compound-action="apply">应用筛选</button>
        </div>
      </div>
    `;
  },

  renderCompoundFilterPanelIntoDom() {
    const current = document.getElementById('qa-compound-filter-panel');
    if (current) {
      current.outerHTML = this.renderCompoundFilterPanel();
      this.mountCompoundFilterPortal();
      this.positionCompoundFilterPanel();
    }
  },

  mountCompoundFilterPortal() {
    const inlinePanel = document.querySelector('#qa-compound-filter-wrap #qa-compound-filter-panel');
    const portalPanel = document.querySelector('body > #qa-compound-filter-panel');
    if (!inlinePanel) return;
    if (portalPanel && portalPanel !== inlinePanel) portalPanel.remove();
    document.body.appendChild(inlinePanel);
  },

  bindCompoundFilterPanelEvents() {
    if (this.compoundEventsBound) return;
    document.addEventListener('click', (event) => {
      const panel = event.target.closest('#qa-compound-filter-panel');
      if (!panel) {
        if (this.compoundFiltersExpanded && !event.target.closest('#qa-compound-filter-btn')) {
          this.compoundFiltersExpanded = false;
          this.renderCompoundFilterPanelIntoDom();
          this.updateCompoundFilterButton();
        }
        return;
      }
      const actionTarget = event.target.closest('[data-compound-action]');
      if (actionTarget) {
        this.handleCompoundFilterAction(actionTarget.dataset.compoundAction, actionTarget);
      }
    });
    document.addEventListener('input', (event) => {
      if (!event.target.closest('#qa-compound-filter-panel')) return;
      if (event.target.matches('[data-condition-property]')) this.syncCompoundCondition(event.target);
    });
    document.addEventListener('change', (event) => {
      if (!event.target.closest('#qa-compound-filter-panel')) return;
      if (event.target.matches('[data-compound-mode-select]')) {
        this.compoundFilterMode = event.target.value === 'OR' ? 'OR' : 'AND';
        return;
      }
      if (event.target.matches('[data-condition-property]')) this.syncCompoundCondition(event.target);
    });
    window.addEventListener('hashchange', () => {
      if (window.location.hash !== '#qa') {
        document.querySelector('body > #qa-compound-filter-panel')?.remove();
        this.compoundFiltersExpanded = false;
      }
    });
    this.compoundEventsBound = true;
  },

  positionCompoundFilterPanel() {
    if (!this.compoundFiltersExpanded) return;
    const button = document.getElementById('qa-compound-filter-btn');
    const panel = document.getElementById('qa-compound-filter-panel');
    if (!button || !panel) return;

    const margin = 12;
    const gap = 8;
    const buttonRect = button.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const panelWidth = Math.min(720, viewportWidth - margin * 2);
    const availableBelow = viewportHeight - buttonRect.bottom - gap - margin;
    const availableAbove = buttonRect.top - gap - margin;
    const openBelow = availableBelow >= 320 || availableBelow >= availableAbove;
    const availableHeight = Math.max(260, openBelow ? availableBelow : availableAbove);
    const maxHeight = Math.min(560, availableHeight);
    const left = Math.min(
      Math.max(margin, buttonRect.left),
      Math.max(margin, viewportWidth - panelWidth - margin)
    );

    panel.style.width = `${panelWidth}px`;
    panel.style.maxHeight = `${maxHeight}px`;
    panel.style.left = `${left}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    if (openBelow) {
      panel.style.top = `${buttonRect.bottom + gap}px`;
    } else {
      panel.style.top = `${Math.max(margin, buttonRect.top - gap - panel.getBoundingClientRect().height)}px`;
    }
    panel.dataset.placement = openBelow ? 'bottom' : 'top';
  },

  syncCompoundCondition(target) {
    const row = target.closest('[data-condition-id]');
    const condition = this.compoundFilters.find((item) => item.id === row?.dataset.conditionId);
    const property = target.dataset.conditionProperty;
    if (!condition || !property) return;
    condition[property] = target.value;
    if (property === 'operator') {
      const input = row.querySelector('[data-condition-property="value"]');
      const hasNoValue = ['isEmpty', 'isNotEmpty'].includes(condition.operator);
      if (hasNoValue) condition.value = '';
      if (input) {
        input.disabled = hasNoValue;
        input.value = hasNoValue ? '' : condition.value;
        input.placeholder = hasNoValue ? '无需输入' : '请输入';
      }
    }
  },

  handleCompoundFilterAction(action, target) {
    if (action === 'close') {
      this.compoundFiltersExpanded = false;
    } else if (action === 'add') {
      if (this.compoundFilters.length >= 20) {
        Dialog.toast('最多添加 20 个筛选条件', 'warning');
        return;
      }
      this.compoundFilters.push(this.createCompoundFilter());
    } else if (action === 'remove') {
      const id = target.closest('[data-condition-id]')?.dataset.conditionId;
      this.compoundFilters = this.compoundFilters.filter((item) => item.id !== id);
      if (!this.compoundFilters.length) this.compoundFilters = [this.createCompoundFilter()];
    } else if (action === 'clear') {
      this.compoundFilters = [this.createCompoundFilter()];
      this.appliedCompoundFilters = [];
      this.compoundFilterMode = 'AND';
      this.appliedCompoundFilterMode = 'AND';
      
      this.renderExceptionTable();
    } else if (action === 'apply') {
      this.appliedCompoundFilters = this.compoundFilters
        .map((item) => ({ ...item, value: item.value.trim() }))
        .filter((item) => ['isEmpty', 'isNotEmpty'].includes(item.operator) || item.value);
      this.appliedCompoundFilterMode = this.compoundFilterMode;
      this.compoundFiltersExpanded = false;
      
      this.renderExceptionTable();
      Dialog.toast(this.appliedCompoundFilters.length ? '组合筛选已应用' : '组合筛选已清空', 'success');
    }
    this.renderCompoundFilterPanelIntoDom();
    this.updateCompoundFilterButton();
  },

  updateCompoundFilterButton() {
    const button = document.getElementById('qa-compound-filter-btn');
    const label = document.getElementById('qa-compound-filter-label');
    if (button) button.setAttribute('aria-expanded', String(this.compoundFiltersExpanded));
    if (label) {
      label.textContent = this.appliedCompoundFilters.length
        ? `筛选（${this.appliedCompoundFilters.length} · ${this.appliedCompoundFilterMode}）`
        : '筛选（0）';
    }
  },

  getExceptionCompoundFields(row) {
    const index = Math.max(0, this.data.indexOf(row));
    const matched = this.standardData.find(item => item.storeCode === row.storeCode || item.storeName === row.storeName) || {};
    const source = { ...matched, ...row, dealer: row.dealer || matched.dealer };
    return { ...this.getQaBusinessFields(source, index), ...this.getQaProductFields(row, source, index) };
  },

  matchesExceptionCompoundFilters(row) {
    if (!this.appliedCompoundFilters.length) return true;
    const fields = this.getExceptionCompoundFields(row);
    const normalize = value => {
      const text = String(value ?? '').trim().toLowerCase();
      return ['-', '—'].includes(text) ? '' : text;
    };
    const matches = condition => {
      const actual = normalize(fields[condition.field]);
      const expected = normalize(condition.value);
      switch (condition.operator) {
        case 'contains': return actual.includes(expected);
        case 'notContains': return !actual.includes(expected);
        case 'equals': return actual === expected;
        case 'notEquals': return actual !== expected;
        case 'isEmpty': return !actual;
        case 'isNotEmpty': return !!actual;
        default: return false;
      }
    };
    return this.appliedCompoundFilterMode === 'OR'
      ? this.appliedCompoundFilters.some(matches) : this.appliedCompoundFilters.every(matches);
  },


  activeQaTab: 'standard',
  activeQaStatusTab: { standard: '', exception: '' },
  standardDisplayMode: 'table',
  exceptionDisplayMode: 'detail',
  rejectedStoreCodes: new Set(),
  approvedStandardStoreCodes: new Set(),
  standardProductEdits: new Map(),
  comparisonEdits: new Map(),
  fieldMappings: null,
  confidenceFilter: {
    preset: ''
  },
  searchField: 'all',
  searchKeyword: '',
  standardStatusFilter: '',
  allStatusSelections: {
    standard: ['待通过', '已通过'],
    exception: ['待处理', '驳回待处理', '待复核']
  },
  standardStatusOptions: ['待通过', '已通过', '作废'],
  exceptionTypeFilter: '',
  statusFilter: '',
  exceptionStatusOptions: ['待处理', '营业担当处理中', 'POS担当待处理'],
  exceptionDisplayStatusOptions: ['待处理', '驳回待处理', '待复核', '作废'],

  renderQaAllStatusFilter(scope) {
    const options = scope === 'standard' ? this.standardStatusOptions : this.exceptionDisplayStatusOptions;
    const selected = this.allStatusSelections[scope] || [];
    const idPrefix = scope === 'standard' ? 'qa-standard' : 'qa';
    const normal = options.filter((status) => status !== '作废');
    const allNormal = normal.every((status) => selected.includes(status));
    const hasVoided = selected.includes('作废');
    const displayLabel = (status) => status === '待处理' ? '待处理' : status === '待复核' ? '待复核' : status;
    const label = allNormal ? (hasVoided ? '全部状态 + 作废' : '全部状态') : selected.length === 1
      ? displayLabel(selected[0]) : `已选 ${selected.length} 项`;
    return `
      <button type="button" id="${idPrefix}-status-select-btn" class="px-4 py-2 w-44 border border-gray-200 rounded-lg text-sm text-[#4e5969] bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand transition-all">
        <span id="${idPrefix}-status-select-label" class="truncate">${label}</span><i class="fa-solid fa-chevron-down text-xs"></i>
      </button>
      <div id="${idPrefix}-status-dropdown" class="hidden absolute top-full left-0 mt-1 w-52 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-2">
        <label class="flex items-center gap-2 px-2 py-2 text-sm text-[#4e5969] border-b border-gray-100 cursor-pointer"><input type="checkbox" class="qa-all-status-toggle rounded border-gray-300 text-brand" data-scope="${scope}" ${allNormal ? 'checked' : ''}>全部状态</label>
        ${options.map((status) => `<label class="flex items-center gap-2 px-2 py-2 text-sm text-[#4e5969] cursor-pointer hover:bg-gray-50 rounded"><input type="checkbox" class="qa-all-status-checkbox rounded border-gray-300 text-brand" data-scope="${scope}" value="${status}" ${selected.includes(status) ? 'checked' : ''}>${displayLabel(status)}</label>`).join('')}
      </div>`;
  },
  hierarchyFilter: {
    teams: [],
    offices: [],
    dealers: []
  },
  hierarchyHover: {
    team: '',
    office: ''
  },
  periodFilters: null,
  qaGroupingFields: {},
  collapsedQaGroups: new Set(),

  getQaGroupingOptions(tab = this.activeQaTab) {
    const options = [
      { value: 'none', label: '不分组' },
      { value: 'team', label: '本部Team' },
      { value: 'region', label: '区域' },
      { value: 'salesOffice', label: '营业所' },
      { value: 'acc', label: 'ACC' }
    ];
    const isProductView = (tab === 'standard' && this.standardDisplayMode === 'detail')
      || (tab === 'exception' && this.exceptionDisplayMode === 'detail');
    if (isProductView) {
      options.splice(1, 0, { value: 'tradeName', label: '好丽友交易处名称' });
    }
    return options;
  },

  getQaGroupingScope(tab = this.activeQaTab) {
    if (tab === 'standard' && this.standardDisplayMode === 'detail') return 'standard-product-detail';
    if (tab === 'exception' && this.exceptionDisplayMode === 'detail') return 'exception-product-detail';
    return tab;
  },

  getQaGroupingField(tab = this.activeQaTab) {
    const scope = this.getQaGroupingScope(tab);
    if (Object.prototype.hasOwnProperty.call(this.qaGroupingFields, scope)) return this.qaGroupingFields[scope];
    const allowed = new Set(this.getQaGroupingOptions(tab).map(option => option.value));
    const fallback = ['standard-product-detail', 'exception-product-detail'].includes(scope) ? 'tradeName' : 'none';
    const saved = localStorage.getItem(`qa_grouping_${scope}`) || fallback;
    this.qaGroupingFields[scope] = allowed.has(saved) ? saved : fallback;
    return this.qaGroupingFields[scope];
  },

  setQaGroupingField(field, tab = this.activeQaTab) {
    const scope = this.getQaGroupingScope(tab);
    this.qaGroupingFields[scope] = field;
    localStorage.setItem(`qa_grouping_${scope}`, field);
    this.collapsedQaGroups.clear();
  },

  getQaGroupingValue(row = {}, field, index = 0) {
    const matched = this.standardData.find(item => item.storeCode === row.storeCode || item.storeName === row.storeName) || {};
    const source = { ...matched, ...row };
    if (field === 'team') return source.salesTeam || source.team || '未分类';
    if (field === 'region') return source.region || '未分类';
    if (field === 'salesOffice') return source.salesOffice || '未分类';
    if (field === 'acc') return this.getQaBusinessFields(source, index).acc || '未分类';
    if (field === 'tradeName') return this.getQaBusinessFields(source, index).tradeName || '未分类';
    return '未分类';
  },

  renderQaGroupedRows(sourceRows = [], renderedRows = [], columnCount = 1, tab = this.activeQaTab) {
    const field = this.getQaGroupingField(tab);
    if (field === 'none') return renderedRows.join('');
    const label = this.getQaGroupingOptions().find(option => option.value === field)?.label || field;
    const groups = new Map();
    sourceRows.forEach((item, index) => {
      const row = item?.row || item;
      const sourceIndex = Number.isInteger(item?.index) ? item.index : index;
      const value = this.getQaGroupingValue(row, field, sourceIndex);
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(renderedRows[index]);
    });
    return [...groups.entries()].map(([value, rows]) => {
      const key = `${tab}:${field}:${value}`;
      const expanded = !this.collapsedQaGroups.has(key);
      return `<tr class="qa-dynamic-group-row border-b border-blue-100 bg-[#f7faff]" data-group-key="${this.escapeHtml(key)}"><td colspan="${columnCount}" class="px-4 py-3"><div class="flex items-center gap-3"><button type="button" class="qa-group-expand-btn flex h-7 w-7 items-center justify-center rounded-md text-[#86909c] hover:bg-blue-100 hover:text-brand" data-group-key="${this.escapeHtml(key)}"><i class="fa-solid fa-chevron-right text-xs transition-transform ${expanded ? 'rotate-90' : ''}"></i></button><span class="text-xs text-[#86909c]">${label}</span><strong class="text-sm text-[#1d2129]">${this.escapeHtml(value)}</strong><span class="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand">${rows.length} 条</span></div></td></tr>${expanded ? rows.join('') : ''}`;
    }).join('');
  },

  bindQaGroupExpansion(container, render) {
    container?.querySelectorAll('.qa-group-expand-btn').forEach(button => button.addEventListener('click', () => {
      const key = button.dataset.groupKey;
      if (this.collapsedQaGroups.has(key)) this.collapsedQaGroups.delete(key);
      else this.collapsedQaGroups.add(key);
      render();
    }));
  },

  getQaCurrentMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  },

  getQaMonthEndDate(month = this.getQaCurrentMonth()) {
    const [year, monthNumber] = String(month).split('-').map(Number);
    if (!year || !monthNumber) return '';
    const lastDay = new Date(year, monthNumber, 0).getDate();
    return `${year}-${String(monthNumber).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  },

  ensureQaPeriodFilters() {
    if (this.periodFilters) return this.periodFilters;
    const currentMonth = this.getQaCurrentMonth();
    const currentMonthStart = '2026-08-01';
    const currentMonthEnd = '2026-08-31';
    const defaults = {
      standard: { submitStart: currentMonthStart, submitEnd: currentMonthEnd, periodStart: '', periodEnd: '' },
      exception: { submitStart: currentMonthStart, submitEnd: currentMonthEnd, periodStart: '', periodEnd: '' }
    };
    try {
      const saved = JSON.parse(localStorage.getItem('qa_period_filters_aug2026') || '{}');
      this.periodFilters = {
        standard: { ...defaults.standard, ...(saved.standard || {}) },
        exception: { ...defaults.exception, ...(saved.exception || {}) }
      };
    } catch (error) {
      this.periodFilters = defaults;
    }
    ['standard', 'exception'].forEach((tab) => {
      const period = this.periodFilters[tab];
      period.submitStart = this.normalizeQaSubmitBoundary(period.submitStart, 'start');
      period.submitEnd = this.normalizeQaSubmitBoundary(period.submitEnd, 'end');
    });
    const migrationKey = 'qa_period_default_full_current_month_20260808';
    if (localStorage.getItem(migrationKey) !== 'done') {
      ['standard', 'exception'].forEach((tab) => {
        this.periodFilters[tab].submitStart = currentMonthStart;
        this.periodFilters[tab].submitEnd = currentMonthEnd;
      });
      localStorage.setItem(migrationKey, 'done');
      localStorage.setItem('qa_period_filters_aug2026', JSON.stringify(this.periodFilters));
    }
    return this.periodFilters;
  },

  saveQaPeriodFilters() {
    localStorage.setItem('qa_period_filters_aug2026', JSON.stringify(this.ensureQaPeriodFilters()));
  },

  normalizeQaYearMonth(value) {
    const match = String(value || '').match(/(20\d{2})[-年/.](\d{1,2})/);
    return match ? `${match[1]}-${String(match[2]).padStart(2, '0')}` : '';
  },

  normalizeQaDate(value) {
    const text = String(value || '').trim();
    const match = text.match(/(20\d{2})[-年/.](\d{1,2})[-月/.](\d{1,2})/);
    if (match) return `${match[1]}-${String(match[2]).padStart(2, '0')}-${String(match[3]).padStart(2, '0')}`;
    const digits = text.replace(/\D/g, '');
    return digits.length >= 8 && /^20\d{6}/.test(digits)
      ? `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`
      : '';
  },

  normalizeQaSubmitBoundary(value, boundary = 'start') {
    const date = this.normalizeQaDate(value);
    if (date) return date;
    const month = this.normalizeQaYearMonth(value);
    if (!month) return '';
    if (boundary === 'start') return `${month}-01`;
    const [year, monthNumber] = month.split('-').map(Number);
    return `${month}-${String(new Date(year, monthNumber, 0).getDate()).padStart(2, '0')}`;
  },

  matchesQaMonthRange(value, start, end) {
    if (!start && !end) return true;
    const month = this.normalizeQaYearMonth(value);
    if (!month) return false;
    return (!start || month >= start) && (!end || month <= end);
  },

  matchesQaDateRange(value, start, end) {
    if (!start && !end) return true;
    const date = this.normalizeQaDate(value);
    if (!date) return false;
    return (!start || date >= start) && (!end || date <= end);
  },

  getQaSubmitTime(row = {}, index = 0) {
    return row.submittedAt || row.uploadTime || row.uploadedAt || row.createdAt || this.getStandardSourceTime(index);
  },

  getQaBelongingTime(row = {}) {
    return row.yearMonth || row.month || row.transactionDate || row.date || '2026-05';
  },

  matchesQaPeriodFilters(row, index, tab = this.activeQaTab) {
    const period = this.ensureQaPeriodFilters()[tab];
    return this.matchesQaDateRange(this.getQaSubmitTime(row, index), period.submitStart, period.submitEnd)
      && this.matchesQaMonthRange(this.getQaBelongingTime(row), period.periodStart, period.periodEnd);
  },

  formatQaRangeMonth(value, placeholder) {
    if (!value) return placeholder;
    const [year, month] = value.split('-').map(Number);
    return `${year}年${month}月`;
  },

  formatQaRangeDate(value, placeholder) {
    return this.normalizeQaDate(value) || placeholder;
  },

  shiftQaYearMonth(value, amount = 0) {
    const normalized = this.normalizeQaYearMonth(value) || this.getQaCurrentMonth();
    const [year, month] = normalized.split('-').map(Number);
    const shifted = new Date(year, month - 1 + amount, 1);
    return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`;
  },

  renderQaDatePanel(kind, yearMonth) {
    const period = this.ensureQaPeriodFilters()[this.activeQaTab];
    const start = period[`${kind}Start`] || '';
    const end = period[`${kind}End`] || '';
    const [year, month] = yearMonth.split('-').map(Number);
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const dayCount = new Date(year, month, 0).getDate();
    const blanks = Array.from({ length: firstWeekday }, () => '<span class="ingestion-date-blank"></span>').join('');
    const days = Array.from({ length: dayCount }, (_, index) => {
      const value = `${yearMonth}-${String(index + 1).padStart(2, '0')}`;
      return `<button type="button" class="ingestion-date-option ${value === start || value === end ? 'selected' : ''} ${start && end && value > start && value < end ? 'in-range' : ''}" data-qa-period-date="${value}">${index + 1}</button>`;
    }).join('');
    return `<section class="ingestion-date-panel" aria-label="${year}年${month}月"><div class="ingestion-date-weekdays">${['日', '一', '二', '三', '四', '五', '六'].map(day => `<span>${day}</span>`).join('')}</div><div class="ingestion-date-grid">${blanks}${days}</div></section>`;
  },

  renderQaDatePicker(kind, viewMonth) {
    const nextMonth = this.shiftQaYearMonth(viewMonth, 1);
    const title = value => {
      const [year, month] = value.split('-').map(Number);
      return `${year}年${month}月`;
    };
    return `<div class="analytics-month-picker-header"><button type="button" class="analytics-month-nav" data-qa-period-nav="-1" aria-label="上一个月"><i class="fa-solid fa-chevron-left"></i></button><span>${title(viewMonth)}</span><span>${title(nextMonth)}</span><button type="button" class="analytics-month-nav" data-qa-period-nav="1" aria-label="下一个月"><i class="fa-solid fa-chevron-right"></i></button></div><div class="analytics-month-picker-panels ingestion-date-picker-panels">${this.renderQaDatePanel(kind, viewMonth)}${this.renderQaDatePanel(kind, nextMonth)}</div>`;
  },

  renderQaPeriodPanel(kind, year) {
    const period = this.ensureQaPeriodFilters()[this.activeQaTab];
    const start = period[`${kind}Start`] || '';
    const end = period[`${kind}End`] || '';
    const names = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
    return `<section class="analytics-month-panel" aria-label="${year}年"><div class="analytics-month-grid">${names.map((name, index) => {
      const value = `${year}-${String(index + 1).padStart(2, '0')}`;
      return `<button type="button" class="analytics-month-option ${value === start || value === end ? 'selected' : ''} ${start && end && value > start && value < end ? 'in-range' : ''}" data-qa-period-month="${value}">${name}</button>`;
    }).join('')}</div></section>`;
  },

  renderQaPeriodPicker(kind, year) {
    return `<div class="analytics-month-picker-header"><button type="button" class="analytics-month-nav" data-qa-period-nav="-1"><i class="fa-solid fa-angles-left"></i></button><span>${year}年</span><span>${year + 1}年</span><button type="button" class="analytics-month-nav" data-qa-period-nav="1"><i class="fa-solid fa-angles-right"></i></button></div><div class="analytics-month-picker-panels">${this.renderQaPeriodPanel(kind, year)}${this.renderQaPeriodPanel(kind, year + 1)}</div>`;
  },

  syncQaPeriodButtons() {
    const period = this.ensureQaPeriodFilters()[this.activeQaTab];
    ['submit', 'period'].forEach(kind => {
      const labels = document.querySelectorAll(`#qa-${kind}-range-button [data-qa-period-label]`);
      const formatter = kind === 'submit' ? this.formatQaRangeDate.bind(this) : this.formatQaRangeMonth.bind(this);
      if (labels[0]) labels[0].textContent = formatter(period[`${kind}Start`], kind === 'submit' ? '开始日期' : '开始月份');
      if (labels[1]) labels[1].textContent = formatter(period[`${kind}End`], kind === 'submit' ? '结束日期' : '结束月份');
    });
  },
  standardData: [
    { storeName: '保定市聚昊商贸有限公司', storeCode: 'S0091005', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '河北聚昊商贸', salesTeam: '华北 Team', region: '华北区域', salesOffice: '石家庄营业所' },
    { storeName: '多客隆购物中心（会盟大街）', storeCode: 'S0219489', confidence: '97.9%', aiNote: '产品名称缺失，依据产品编码反检索且唯一性，已回填', dealer: '洛阳多客隆商贸', salesTeam: '华中 Team', region: '华中区域', salesOffice: '郑州营业所' },
    { storeName: '邯郸市格耀商贸有限公司', storeCode: 'F0807952', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '邯郸格耀商贸', salesTeam: '华北 Team', region: '华北区域', salesOffice: '石家庄营业所' },
    { storeName: '韩百（韩百商场）', storeCode: 'S1018566', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '韩百商业集团', salesTeam: '东北 Team', region: '东北区域', salesOffice: '沈阳营业所' },
    { storeName: '家得乐（新民友谊商城）', storeCode: 'S0210780', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '家得乐商贸', salesTeam: '东北 Team', region: '东北区域', salesOffice: '沈阳营业所' },
    { storeName: '家家乐超市（大市场）', storeCode: 'F0514986', confidence: '98.2%', aiNote: '缺失“销售数量”，依据零售价和销售数量计算，已回填', dealer: '家家乐连锁商业', salesTeam: '华东 Team', region: '华东区域', salesOffice: '南京营业所' },
    { storeName: '利好果蔬生活广场（鞍山腾鳌店）', storeCode: 'F0714211', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '利好果蔬生活广场', salesTeam: '东北 Team', region: '东北区域', salesOffice: '沈阳营业所' },
    { storeName: '台安家得乐超市', storeCode: 'F0775134', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '台安家得乐商贸', salesTeam: '东北 Team', region: '东北区域', salesOffice: '沈阳营业所' },
    { storeName: '利好生活广场（太和）', storeCode: 'F0872160', confidence: '80%', aiNote: '缺少“产品名称”，通过产品编码反检产品编码，已修改', dealer: '利好生活广场', salesTeam: '华北 Team', region: '华北区域', salesOffice: '北京营业所' },
    { storeName: '中心城大卖场（金鼎）', storeCode: 'F0888730', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '中心城商业管理', salesTeam: '华北 Team', region: '华北区域', salesOffice: '北京营业所' },
    { storeName: '欧亚长青城（浑南中路）', storeCode: 'F0515524', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '欧亚长青城商贸', salesTeam: '东北 Team', region: '东北区域', salesOffice: '沈阳营业所' },
    { storeName: '维多利（赤峰松山万达）', storeCode: 'F0528553', confidence: '97.1%', aiNote: '产品名称缺失，依据产品编码反检索且唯一性，已回填', dealer: '维多利商业', salesTeam: '华北 Team', region: '华北区域', salesOffice: '呼和浩特营业所' },
    { storeName: '煊超市邻里中心店（乐桃路）', storeCode: 'F0582802', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '煊超市连锁', salesTeam: '华东 Team', region: '华东区域', salesOffice: '杭州营业所' },
    { storeName: '好乐福超市（177县道）', storeCode: 'F0696540', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '好乐福商贸', salesTeam: '华中 Team', region: '华中区域', salesOffice: '武汉营业所' },
    { storeName: '家乐惠超市（宁县早胜店）', storeCode: 'F0779616', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '家乐惠商业', salesTeam: '西北 Team', region: '西北区域', salesOffice: '西安营业所' },
    { storeName: '四海一家生活超市（南方花园）', storeCode: 'S0074170', confidence: '97.7%', aiNote: '缺失“销售数量”，依据零售价和销售数量计算，已回填', dealer: '四海一家生活超市', salesTeam: '华南 Team', region: '华南区域', salesOffice: '广州营业所' },
    { storeName: '新世纪商厦（崇信县）', storeCode: 'S0280536', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '新世纪商厦', salesTeam: '西北 Team', region: '西北区域', salesOffice: '兰州营业所' },
    { storeName: '旺鲜生八佰伴店', storeCode: 'S0282108', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '旺鲜生商业', salesTeam: '华东 Team', region: '华东区域', salesOffice: '上海营业所' },
    { storeName: '益尚客（太阳城）', storeCode: 'S0328228', confidence: '96.9%', aiNote: '缺少“产品名称”，通过产品编码反检产品编码，已修改', dealer: '益尚客商贸', salesTeam: '华北 Team', region: '华北区域', salesOffice: '天津营业所' },
    { storeName: '每日惠北塔', storeCode: 'S0489019', confidence: '100%', aiNote: 'POS表数据完整，校验合规，AI未发现异常', dealer: '每日惠商贸', salesTeam: '东北 Team', region: '东北区域', salesOffice: '沈阳营业所' }
  ],

  getStandardSourceFileName(index, row = {}) {
    const sourceFiles = [
      '保定市聚昊商贸有限公司-S0091005.xlsx',
      '多客隆购物中心(会盟大街)-S0219489-12月.XLS',
      '邯郸市格耀商贸有限公司-F0807952.xls',
      '韩百 (韩百商场)S1018566.xlsx',
      '家得乐 (新民友谊商城)S0210780.xls',
      '其他-12月 POS.xls',
      '其他-F0514986-家家乐超市（大市场）12月 POS.xls',
      '其他-F0714211-利好果蔬生活广场（鞍山腾鳌店）12月 POS.xlsx',
      '其他-F0775134-台安家得乐超市 12月 POS.XLS',
      '其他-F0872160-利好生活广场（太和）12月 POS.xlsx',
      '其他-F0888730-中心城大卖场（金鼎）12月 POS.xls',
      'F0515524 欧亚长青城（浑南中路）.xls.xls',
      'F0528553 维多利（赤峰松山万达）-12月.xlsx',
      'F0582802-煊超市邻里中心店（乐桃路）.xlsx',
      'F0696540-好乐福超市（177县道）(2).xls',
      'F0779616-家乐惠超市（宁县早胜店）.xlsx',
      'S0074170 四海一家生活超市(南方花园).xls',
      'S0280536-新世纪商厦（崇信县）.xls',
      'S0282108 旺鲜生八佰伴店 12月.xlsx',
      'S0328228-益尚客（太阳城）-12月 POS.xlsx'
    ];
    return sourceFiles[index] || `${row.storeName || '原始门店'}-${row.storeCode || index + 1}.xlsx`;
  },

  getStandardSourceTime(index) {
    const [year, month] = this.getQaCurrentMonth().split('-');
    const totalMinutes = 22 * 60 + 15 + (Number(index) || 0) * 3;
    const hour = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
    const minute = String(totalMinutes % 60).padStart(2, '0');
    return `${year}-${month}-20 ${hour}:${minute}:00`;
  },
  
  async loadData() {
    try {
      const res = await fetch('data/qa_conflicts_mock.json?v=20260611-qa-exception-reject-stash');
      this.data = await res.json();
      const resolvedMappingIds = new Set(Object.values(this.loadQaFieldMappings())
        .flatMap((record) => Array.isArray(record?.resolvedIds) ? record.resolvedIds : []));
      this.data = this.data.filter((row) => !resolvedMappingIds.has(row.id));
      const saved = this.loadWorkflowState();
      this.data.forEach((row) => {
        if (!saved[row.id]) { HeaderMatching.apply(row, this.getQaRawHeaders(row)); MatchingRules.apply(row); }
        Object.assign(row, saved[row.id] || {});
        if (!row.uploadUser) row.uploadUser = this.getRejectAssignee(this.getRejectTeam(row)).user;
      });
      this.loadRejectedStandardRows().forEach((row) => {
        if (this.data.some((item) => item.id === row.id)) return;
        if (!saved[row.id]) { HeaderMatching.apply(row, this.getQaRawHeaders(row)); MatchingRules.apply(row); }
        Object.assign(row, saved[row.id] || {});
        this.data.push(row);
      });
      this.ensureExceptionWorkflowDemoRows(saved);
      this.ensurePendingExceptionDemoRows(saved, resolvedMappingIds);
      const pendingDemoMigrationKey = 'qa_product_detail_pending_samples_20260808_v1';
      if (localStorage.getItem(pendingDemoMigrationKey) !== 'done') {
        const pendingSampleIds = new Set(this.data.slice(0, 3).map((row) => row.id));
        this.data.forEach((row) => {
          if (!pendingSampleIds.has(row.id)) return;
          Object.assign(row, {
            workflowStatus: '待处理',
            exceptionResolutionStatus: '',
            currentOwnerType: 'pos',
            currentOwnerName: 'POS担当',
            lastOperatorName: '系统',
            lastAction: '进入待处理',
            lastOperatedAt: new Date().toLocaleString()
          });
        });
        this.saveWorkflowState();
        localStorage.setItem(pendingDemoMigrationKey, 'done');
      }
      await QAForcePass.restore();
      QABatchActions.restore();
      this.renderTable();
    } catch (e) {
      console.error('Failed to load QA data', e);
    }
  },

  ensurePendingExceptionDemoRows(saved = {}, resolvedIds = new Set()) {
    const scenarios = [
      ['产品级', '客户产品名称与标准名称不一致，请核对产品映射'],
      ['产品级', '同一条形码对应多个产品规格，请确认具体产品'],
      ['字段级', '客户产品号缺失，请补充后重新检查'],
      ['数据级', '销售金额与数量乘以单价不一致，请核实金额'],
      ['数据级', '销售成本高于销售金额，请核实成本'],
      ['字段级', '客户条形码位数异常，请核对原始文件']
    ];
    const sources = this.data.filter(row => !String(row.id).startsWith('QA-DEMO-'));
    scenarios.forEach(([conflictType, description], index) => {
      const id = `QA-DEMO-PENDING-20261012-${index + 1}`;
      if (resolvedIds.has(id) || this.data.some(row => row.id === id)) return;
      const source = sources[index] || sources[0];
      if (!source) return;
      const row = {
        ...source, id, isDemo: true, yearMonth: '2026-08', transactionDate: '2026-08-20',
        submittedAt: `2026-08-20 10:${String(index * 5).padStart(2, '0')}:00`,
        customerProductCode: `DEMO-P${index + 1}`, customerProductName: source.productName,
        customerBarcode: source.barcode, conflictType, remark: description, aiJudgment: description,
        abnormalDescription: description,
        abnormalItems: [{ problem: description, resolution: '待POS担当确认并处理' }],
        workflowStatus: '待处理', exceptionResolutionStatus: '',
        currentOwnerType: 'pos', currentOwnerName: 'POS担当',
        lastOperatorName: '系统', lastAction: '进入待处理',
        rejectNote: '', rejectedBy: '', rejectedAt: '', approvedBy: '', approvedAt: ''
      };
      if (index === 2) row.customerProductCode = '-';
      if (index === 3) row.amount = Number(row.quantity) * Number(row.retailPrice) + 100;
      if (index === 4) row.cost = Number(row.amount) + 100;
      if (index === 5) row.customerBarcode = '69209078';
      Object.assign(row, saved[id] || {});
      this.data.push(row);
    });
  },

  ensureExceptionWorkflowDemoRows(saved = {}) {
    const samples = [
      { sourceIndex: 0, id: 'QA-DEMO-REJECT-001', workflowStatus: '营业担当处理中', submittedAt: '2026-08-20 22:31:00', remark: '客户产品名称与标准产品名称不一致，等待营业T确认' },
      { sourceIndex: 3, id: 'QA-DEMO-REJECT-002', workflowStatus: '营业担当处理中', submittedAt: '2026-08-20 22:34:00', remark: '产品规格信息缺失，已驳回营业T补充处理' },
      { sourceIndex: 6, id: 'QA-DEMO-REJECT-003', workflowStatus: '营业担当处理中', submittedAt: '2026-08-20 22:37:00', remark: '销售金额与系统计算金额不一致，等待营业T核实' },
      { sourceIndex: 1, id: 'QA-DEMO-REVIEW-001', workflowStatus: 'POS担当待处理', submittedAt: '2026-08-20 22:40:00', remark: '营业T已补充销售数量，等待POS担当复核' },
      { sourceIndex: 4, id: 'QA-DEMO-REVIEW-002', workflowStatus: 'POS担当待处理', submittedAt: '2026-08-20 22:43:00', remark: '营业T已修正产品条形码，等待POS担当复核' },
      { sourceIndex: 8, id: 'QA-DEMO-REVIEW-003', workflowStatus: 'POS担当待处理', submittedAt: '2026-08-20 22:46:00', remark: '营业T已完善产品主数据映射，等待POS担当复核' }
    ];
    samples.forEach(({ sourceIndex, ...sample }) => {
      if (this.data.some((row) => row.id === sample.id)) return;
      const source = this.data[sourceIndex] || this.data[0] || {};
      const row = {
        ...source,
        ...sample,
        yearMonth: source.yearMonth || '2025-08',
        exceptionResolutionStatus: '',
        currentOwnerType: sample.workflowStatus === '营业担当处理中' ? 'sales' : 'pos',
        currentOwnerName: sample.workflowStatus === '营业担当处理中' ? '营业T' : 'POS担当',
        lastOperatorName: sample.workflowStatus === '营业担当处理中' ? 'POS担当' : '营业T',
        lastAction: sample.workflowStatus === '营业担当处理中' ? '驳回待处理' : '提交复核'
      };
      Object.assign(row, saved[row.id] || {});
      this.data.push(row);
    });
  },

  loadWorkflowState() {
    try { return JSON.parse(localStorage.getItem('pos_demo_qa_workflow') || '{}'); }
    catch (error) { return {}; }
  },

  loadRejectedStandardRows() {
    try {
      const rows = JSON.parse(localStorage.getItem('pos_demo_qa_rejected_standard_rows') || '[]');
      return Array.isArray(rows) ? rows : [];
    } catch (error) {
      return [];
    }
  },

  saveRejectedStandardRows() {
    const rows = this.data.filter((row) => row.sourceType === 'standard-rejection');
    localStorage.setItem('pos_demo_qa_rejected_standard_rows', JSON.stringify(rows));
  },

  moveStandardRowToException(row = {}, patch = {}) {
    const id = `standard-reject-${row.storeCode || row.storeName}`;
    const existing = this.data.find((item) => item.id === id);
    const rejected = existing || {
      id,
      sourceType: 'standard-rejection',
      storeCode: row.storeCode,
      storeName: row.storeName,
      confidence: row.confidence,
      conflictType: '标准POS表驳回',
      issue: patch.rejectNote || row.aiNote || '标准POS表复核驳回',
      reason: patch.rejectNote || row.aiNote || '标准POS表复核驳回',
      salesTeam: row.salesTeam,
      region: row.region,
      salesOffice: row.salesOffice,
      dealer: row.dealer,
      workflowStatus: '营业担当处理中',
      exceptionResolutionStatus: '',
      currentOwnerType: 'sales'
    };
    Object.assign(rejected, patch, {
      workflowStatus: '营业担当处理中',
      exceptionResolutionStatus: '',
      lastAction: '标准POS表驳回'
    });
    if (!existing) this.data.push(rejected);
    this.saveRejectedStandardRows();
    this.saveWorkflowState();
    return rejected;
  },

  saveWorkflowState() {
    const state = {};
    this.data.forEach((row) => {
      if (!row.workflowStatus && !row.exceptionResolutionStatus) return;
      state[row.id] = {
        workflowStatus: row.workflowStatus, rejectNote: row.rejectNote || '',
        exceptionResolutionStatus: row.exceptionResolutionStatus || '', resolvedBy: row.resolvedBy || '', resolvedAt: row.resolvedAt || '',
        rejectedBy: row.rejectedBy || '', rejectedAt: row.rejectedAt || '',
        salesSubmitNote: row.salesSubmitNote || '', salesSubmittedBy: row.salesSubmittedBy || '',
        salesSubmittedAt: row.salesSubmittedAt || '', approvedBy: row.approvedBy || '', approvedAt: row.approvedAt || '',
        currentOwnerType: row.currentOwnerType || '', currentOwnerName: row.currentOwnerName || '', currentOwnerTeam: row.currentOwnerTeam || '',
        lastOperatorName: row.lastOperatorName || '', lastOperatorRole: row.lastOperatorRole || '', lastAction: row.lastAction || '', lastOperatedAt: row.lastOperatedAt || ''
      };
    });
    localStorage.setItem('pos_demo_qa_workflow', JSON.stringify(state));
  },
  
  renderAction() {
    return '';
  },

  getConfidenceSummary() {
    const total = this.standardData.length;
    const passed = this.standardData.filter((row) => Number.parseFloat(row.confidence) > 95).length;
    const rate = total > 0 ? Math.round((passed / total) * 1000) / 10 : 0;
    return { total, passed, rate: Number.isInteger(rate) ? rate.toFixed(0) : rate.toFixed(1) };
  },

  getRegionCollectionStats() {
    const items = [
      { region: '华北区域', passed: 18, rejected: 2, target: 50 },
      { region: '东北区域', passed: 14, rejected: 2, target: 35 },
      { region: '华东区域', passed: 16, rejected: 2, target: 45 },
      { region: '华中区域', passed: 11, rejected: 1, target: 30 },
      { region: '华南区域', passed: 9, rejected: 1, target: 25 },
      { region: '西北区域', passed: 8, rejected: 1, target: 20 }
    ];
    return items.map(({ region, passed, rejected, target }) => {
      const collected = passed + rejected;
      const collectedRate = Math.round((collected / target) * 100);
      const passedRate = Math.round((passed / target) * 100);
      const rejectedRate = Math.round((rejected / target) * 100);
      return { region, passed, rejected, target, collectedRate, passedRate, rejectedRate };
    });
  },

  renderQaStatsPanel() {
    const regionStats = this.getRegionCollectionStats();
    const confidenceStats = { rate: 90, passed: 18, total: 20 };
    return `
      <div class="grid grid-cols-1 xl:grid-cols-[1.6fr_0.7fr] gap-3 mb-3 animate-[fadeIn_0.4s_ease-out]">
        <section class="bg-white/90 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-white px-4 py-3">
          <div class="flex items-center justify-between mb-2">
            <div class="flex items-center min-w-0">
              <h3 class="text-sm font-bold text-[#1d2129] whitespace-nowrap">各区域门店数据校验量</h3>
            </div>
            <div class="w-8 h-8 rounded-lg bg-blue-50 text-brand flex items-center justify-center">
              <i class="fa-solid fa-chart-column"></i>
            </div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            ${regionStats.map((item) => `
              <div class="rounded-lg border border-gray-100 bg-[#f7f9fc] px-3 py-2">
                <div class="flex items-center justify-between mb-1">
                  <span class="text-xs font-semibold text-[#1d2129]">${item.region}</span>
                  <span class="text-[11px] font-bold text-brand">${item.collectedRate}%</span>
                </div>
                <div class="flex items-baseline gap-1.5 whitespace-nowrap">
                  <span class="text-xs text-[#86909c]">通过</span>
                  <span class="text-sm font-black text-brand">${item.passed}</span>
                  <span class="text-xs text-[#86909c]">/ 异常</span>
                  <span class="text-sm font-black text-red-500">${item.rejected}</span>
                  <span class="text-xs text-[#86909c]">/ 应收${item.target}</span>
                </div>
                <div class="mt-1.5 h-1.5 rounded-full bg-gray-100 overflow-hidden flex">
                  <div class="h-full bg-brand" style="width: ${item.passedRate}%"></div>
                  <div class="h-full bg-red-500" style="width: ${item.rejectedRate}%"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </section>
        <section class="bg-white/90 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-white px-4 py-3 flex flex-col justify-between">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h3 class="text-sm font-bold text-[#1d2129]">置信度通过率</h3>
              <p class="text-[11px] text-[#86909c] mt-0.5">通过文件 / 全部文件</p>
            </div>
            <div class="w-8 h-8 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
              <i class="fa-solid fa-shield-check"></i>
            </div>
          </div>
          <div class="mt-2 flex flex-1 items-center justify-between gap-4">
            <div class="min-w-0">
              <div class="text-[34px] leading-none font-black text-brand">${confidenceStats.rate}%</div>
              <div class="mt-5 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs text-[#4e5969]">
                <span class="font-bold text-[#1d2129]">${confidenceStats.passed}</span>
                <span class="text-[#86909c]">/ ${confidenceStats.total} 文件</span>
              </div>
            </div>
            <div class="relative w-[72px] h-[72px] rounded-full flex items-center justify-center shrink-0"
              style="background: conic-gradient(#165dff ${confidenceStats.rate * 3.6}deg, #e8f0ff 0deg);">
              <div class="w-12 h-12 rounded-full bg-white shadow-inner flex items-center justify-center text-sm font-bold text-brand">${confidenceStats.rate}%</div>
            </div>
          </div>
          <div class="mt-2 h-2 rounded-full bg-blue-100 overflow-hidden">
            <div class="h-full rounded-full bg-brand" style="width: ${confidenceStats.rate}%"></div>
          </div>
        </section>
      </div>
    `;
  },

  getHierarchyOptions(context = {}) {
    const activeTeam = context.team || this.hierarchyHover.team || '';
    const activeOffice = context.office || this.hierarchyHover.office || '';
    const rowsForOffices = activeTeam
      ? this.standardData.filter((row) => row.salesTeam === activeTeam)
      : [];
    const rowsForDealers = activeOffice
      ? rowsForOffices.filter((row) => row.region === activeOffice)
      : [];
    return {
      teams: [...new Set(this.standardData.map((row) => row.salesTeam))],
      offices: [...new Set(rowsForOffices.map((row) => row.region))],
      dealers: [...new Set(rowsForDealers.map((row) => row.salesOffice))],
      activeTeam,
      activeOffice
    };
  },

  renderHierarchyCheckboxGroup(title, items, selected, className, emptyText, activeValue = '') {
    const itemHtml = items.length > 0
      ? items.map((item) => `
          <label class="flex items-center gap-2 px-2 py-1.5 hover:bg-blue-50 ${activeValue === item ? 'bg-blue-50 text-brand' : ''} rounded cursor-pointer transition-colors" data-cascade-value="${item}">
            <input type="checkbox" value="${item}" class="${className} rounded border-gray-300 text-brand focus:ring-brand" ${selected.includes(item) ? 'checked' : ''}>
            <span class="text-sm text-[#4e5969] truncate" title="${item}">${item}</span>
          </label>
        `).join('')
      : `<div class="px-2 py-6 text-center text-xs text-[#86909c]">${emptyText}</div>`;

    return `
      <div class="min-w-0">
        <div class="mb-2 flex items-center justify-between px-2">
          <span class="text-xs font-semibold text-[#1d2129]">${title}</span>
          <span class="text-[11px] text-[#86909c]">${selected.length ? `已选 ${selected.length}` : '全部'}</span>
        </div>
        <div class="max-h-64 overflow-auto rounded-lg border border-gray-100 bg-gray-50/50 p-1">
          ${itemHtml}
        </div>
      </div>
    `;
  },

  renderHierarchyDropdownContent() {
    const options = this.getHierarchyOptions();
    const columns = 1 + (options.activeTeam ? 1 : 0) + (options.activeOffice ? 1 : 0);
    return `
      <div class="grid gap-3" style="grid-template-columns: repeat(${columns}, minmax(210px, 1fr));">
        ${this.renderHierarchyCheckboxGroup('一级：本部Team', options.teams, this.hierarchyFilter.teams, 'qa-team-checkbox', '暂无本部Team', options.activeTeam)}
        ${options.activeTeam ? this.renderHierarchyCheckboxGroup('二级：区域', options.offices, this.hierarchyFilter.offices, 'qa-office-checkbox', '暂无区域', options.activeOffice) : ''}
        ${options.activeOffice ? this.renderHierarchyCheckboxGroup('三级：营业所', options.dealers, this.hierarchyFilter.dealers, 'qa-dealer-checkbox', '暂无营业所') : ''}
      </div>
    `;
  },

  pruneHierarchyFilter() {
    const options = this.getHierarchyOptions();
    this.hierarchyFilter.offices = this.hierarchyFilter.offices.filter((office) => options.offices.includes(office));
    const dealerOptions = this.getHierarchyOptions().dealers;
    this.hierarchyFilter.dealers = this.hierarchyFilter.dealers.filter((dealer) => dealerOptions.includes(dealer));
  },
  
  render() {
    this.loadData();
    const confidenceSummary = this.getConfidenceSummary();
    const statusTabs = this.activeQaTab === 'standard'
      ? [
          { value: '', label: '全部' },
          { value: '待通过', label: '待通过' },
          { value: '已通过', label: '已通过' },
          { value: '作废', label: '废件箱' }
        ]
      : [
          { value: '', label: '全部' },
          { value: '待处理', label: '待POS担当处理' },
          { value: '驳回待处理', label: '驳回待处理' },
          { value: '待复核', label: '待POS担当复核' },
          { value: '作废', label: '废件箱' }
        ];
    const activeStatus = this.activeQaStatusTab[this.activeQaTab] || '';
    return `
      <div>
      <div class="bg-white/90 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-white flex flex-col h-[calc(100vh-170px)] min-h-[620px] overflow-hidden animate-[fadeIn_0.4s_ease-out]">
        <div id="qa-status-tabs" class="px-7 py-4 border-b border-gray-100 flex gap-2 bg-white shrink-0">
          ${statusTabs.map((tab) => `<button type="button" class="qa-status-tab px-4 py-2 text-sm rounded-lg transition-all border ${activeStatus === tab.value ? 'font-medium text-brand bg-blue-50 border-blue-200' : 'text-[#86909c] hover:text-[#1d2129] hover:bg-gray-50 border-transparent'}" data-status="${tab.value}">${tab.label}</button>`).join('')}
        </div>
        <div class="px-7 py-4 border-b border-gray-100 bg-white shrink-0">
          <div class="flex items-center gap-4 flex-wrap">
            <div id="qa-search-combo-wrapper" class="relative flex h-10 w-[360px] items-center rounded-lg border border-gray-200 bg-white transition-all focus-within:border-brand">
              <button type="button" id="qa-search-field-btn"
                class="flex h-full w-36 shrink-0 items-center justify-between gap-2 border-r border-gray-100 px-3 text-left text-sm text-[#4e5969] hover:bg-gray-50 rounded-l-lg"
                title="${this.getQaSearchFieldLabel()}">
                <span id="qa-search-field-label" class="truncate">${this.getQaSearchFieldLabel()}</span>
                <i class="fa-solid fa-chevron-down text-[10px] text-[#86909c]"></i>
              </button>
              <div class="relative min-w-0 flex-1">
                <input type="text" id="qa-filter-filename" placeholder="搜索"
                  class="h-10 w-full border-0 bg-transparent pl-9 pr-10 text-sm text-[#4e5969] focus:outline-none">
                <i class="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-[#86909c]"></i>
              </div>
              <div id="qa-search-field-dropdown" class="hidden absolute top-full left-0 mt-1 w-48 rounded-lg border border-gray-200 bg-white p-2 shadow-lg z-50"></div>
            </div>
            <div class="flex items-center gap-4" id="qa-hierarchy-block">
            <span class="text-sm font-medium text-[#4e5969]" id="qa-team-label">组织架构</span>
            <div class="relative" id="qa-team-select-wrapper">
              <button type="button" id="qa-team-select-btn"
                class="px-4 py-2 w-40 border border-gray-200 rounded-lg text-sm text-[#4e5969] bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand transition-all">
                <span id="qa-team-select-label">全部 Team</span>
                <i class="fa-solid fa-chevron-down text-xs"></i>
              </button>
              <div id="qa-team-dropdown" class="hidden absolute top-full left-0 mt-1 min-w-[240px] w-max max-w-[720px] bg-white border border-gray-200 rounded-xl shadow-xl z-50 p-3">
                ${this.renderHierarchyDropdownContent()}
              </div>
            </div>
            </div>
            <span class="text-sm font-medium text-[#4e5969]" id="qa-confidence-label-group">置信度</span>
            <div class="relative" id="qa-confidence-select-wrapper">
              <button type="button" id="qa-confidence-select-btn"
                class="px-4 py-2 w-36 border border-gray-200 rounded-lg text-sm text-[#4e5969] bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand transition-all">
                <span id="qa-confidence-select-label">全部</span>
                <i class="fa-solid fa-chevron-down text-xs"></i>
              </button>
              <div id="qa-confidence-dropdown" class="hidden absolute top-full left-0 mt-1 w-36 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-2">
                <button type="button" class="qa-confidence-option w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-sm text-[#4e5969]" data-value="">全部</button>
                <button type="button" class="qa-confidence-option w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-sm text-[#4e5969]" data-value="high">高</button>
                <button type="button" class="qa-confidence-option w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-sm text-[#4e5969]" data-value="medium">中</button>
                <button type="button" class="qa-confidence-option w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-sm text-[#4e5969]" data-value="low">低</button>
              </div>
            </div>
            <span class="text-sm font-medium text-[#4e5969] hidden" id="qa-standard-status-label-group">状态</span>
            <div class="relative hidden" id="qa-standard-status-select-wrapper">
              ${this.renderQaAllStatusFilter('standard')}
            </div>
            <span class="text-sm font-medium text-[#4e5969] hidden" id="qa-exception-type-label-group">异常类型</span>
            <div class="relative hidden" id="qa-exception-type-select-wrapper">
              <button type="button" id="qa-exception-type-select-btn"
                class="px-4 py-2 w-36 border border-gray-200 rounded-lg text-sm text-[#4e5969] bg-white text-left flex items-center justify-between gap-2 focus:outline-none focus:border-brand transition-all">
                <span class="truncate" id="qa-exception-type-select-label">全部</span>
                <i class="fa-solid fa-chevron-down text-xs"></i>
              </button>
              <div id="qa-exception-type-dropdown" style="width:360px;max-width:80vw;max-height:320px;overflow:auto;white-space:normal;overflow-wrap:anywhere" class="hidden absolute top-full left-0 mt-1 w-36 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-2">

              </div>
            </div>
            <span class="text-sm font-medium text-[#4e5969] hidden" id="qa-status-label-group">状态</span>
            <div class="relative hidden" id="qa-status-select-wrapper">
              ${this.renderQaAllStatusFilter('exception')}
            </div>
            <div class="ledger-month-range-filter qa-period-range" data-qa-period-kind="period">
              <span class="ledger-main-filter-caption">所属时间</span>
              <div class="analytics-month-picker-wrap">
                <button id="qa-period-range-button" class="analytics-month-range-button ledger-month-range-button" type="button" aria-expanded="false">
                  <i class="fa-regular fa-calendar"></i>
                  <span data-qa-period-label>开始月份</span><span class="analytics-range-to">至</span><span data-qa-period-label>结束月份</span>
                </button>
                <div id="qa-period-month-picker" class="analytics-month-picker hidden"></div>
              </div>
            </div>
            <div class="ledger-month-range-filter qa-period-range" data-qa-period-kind="submit">
              <span class="ledger-main-filter-caption">提交时间</span>
              <div class="analytics-month-picker-wrap">
                <button id="qa-submit-range-button" class="analytics-month-range-button ledger-month-range-button" type="button" aria-expanded="false">
                  <i class="fa-regular fa-calendar"></i>
                  <span data-qa-period-label>开始日期</span><span class="analytics-range-to">至</span><span data-qa-period-label>结束日期</span>
                </button>
                <div id="qa-submit-month-picker" class="analytics-month-picker ingestion-date-picker hidden"></div>
              </div>
            </div>
            <div id="qa-compound-filter-wrap" class="ledger-compound-filter-wrap hidden">
              <button id="qa-compound-filter-btn" class="ledger-filter-secondary ledger-compound-filter-btn" type="button" aria-expanded="false"><i class="fa-solid fa-filter"></i><span id="qa-compound-filter-label">筛选（${this.appliedCompoundFilters.length}）</span></button>
              ${this.renderCompoundFilterPanel()}
            </div>
            <button type="button" id="qa-btn-search"
              class="px-4 py-2 bg-brand hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:shadow-brand/30 hover:-translate-y-0.5">
              <i class="fa-solid fa-magnifying-glass mr-1"></i>检索
            </button>
            <button type="button" id="qa-btn-reset-filter"
              class="px-4 py-2 text-sm text-[#86909c] hover:text-[#1d2129] hover:bg-gray-50 rounded-lg transition-all">
              <i class="fa-solid fa-rotate-left mr-1"></i>重置筛选
            </button>
          </div>
        </div>
        <div class="platform-section-gap"></div>
        <div class="flex shrink-0 items-center justify-end border-b border-gray-100 bg-white px-6 py-3" id="qa-table-toolbar">
          <div class="ml-auto flex items-center gap-2">
            <div class="relative" id="qa-column-wrapper">
              <button type="button" id="qa-column-button" class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#4e5969] hover:bg-blue-50 hover:text-brand"><i class="fa-solid fa-table-columns"></i><span>字段配置</span></button>
              <div id="qa-column-panel" class="hidden absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
                <div class="mb-2 flex items-center justify-between"><strong class="text-sm text-[#1d2129]">字段配置</strong><button type="button" id="qa-column-reset" class="text-xs text-brand hover:underline">恢复默认</button></div>
                <div id="qa-column-options" class="grid max-h-72 grid-cols-1 gap-0.5 overflow-auto"></div>
              </div>
            </div>
            <div class="relative" id="qa-grouping-wrapper">
              <button type="button" id="qa-grouping-button" class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#4e5969] hover:bg-blue-50 hover:text-brand">
                <i class="fa-solid fa-layer-group"></i><span>分组</span><span id="qa-grouping-count" class="text-xs text-[#86909c]"></span>
              </button>
              <div id="qa-grouping-panel" class="hidden absolute right-0 top-full z-50 mt-2 w-48 rounded-xl border border-blue-100 bg-white p-3 shadow-xl">
                <strong class="mb-2 block text-sm font-semibold text-[#1d2129]">选择分组方式</strong>
                <div id="qa-grouping-options" class="space-y-0.5"></div>
              </div>
            </div>
            <button type="button" id="qa-btn-export" class="table-export-button"><i class="fa-solid fa-download"></i><span>导出</span></button>
            <button type="button" id="qa-btn-batch-approve" disabled class="px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"><i class="fa-solid fa-check mr-1"></i>通过</button>
            <button type="button" id="qa-standard-display-toggle" class="w-10 h-10 rounded-lg border border-blue-100 bg-blue-50 text-brand hover:bg-blue-100 hover:border-blue-200 transition-all flex items-center justify-center" title="${this.standardDisplayMode === 'table' ? '门店视图' : '产品视图'}" aria-label="${this.standardDisplayMode === 'table' ? '当前为门店视图，点击切换为产品视图' : '当前为产品视图，点击切换为门店视图'}"><i id="qa-standard-display-toggle-icon" class="fa-solid ${this.standardDisplayMode === 'table' ? 'fa-table-cells-large' : 'fa-list-ul'}"></i></button>
            <button type="button" id="qa-exception-display-toggle" class="hidden w-10 h-10 rounded-lg border border-blue-100 bg-blue-50 text-brand hover:bg-blue-100 hover:border-blue-200 transition-all flex items-center justify-center" title="${this.exceptionDisplayMode === 'detail' ? '产品视图' : '门店视图'}" aria-label="${this.exceptionDisplayMode === 'detail' ? '当前为产品视图，点击切换为门店视图' : '当前为门店视图，点击切换为产品视图'}"><i id="qa-exception-display-toggle-icon" class="fa-solid ${this.exceptionDisplayMode === 'detail' ? 'fa-list-ul' : 'fa-table-cells-large'}"></i></button>
          </div>
        </div>
        <div class="flex-1 min-h-0 flex flex-col px-2" id="qa-standard-container"></div>
        <div class="flex flex-1 min-h-0 flex-col px-2 hidden" id="qa-exception-container"></div>
      </div>
    `;
  },
  
  renderTable() {
    this.renderStandardTable();
    this.renderExceptionTable();
    this.syncQaStatusTabCounts();
  },

  syncQaStatusTabCounts() {
    const counts = {};
    if (this.activeQaTab === 'standard') {
      const rows = this.getFilteredStandardData({ ignoreStatus: true }).map((item) => item.row);
      counts.all = rows.length;
      rows.forEach((row) => {
        const status = this.getStandardDisplayStatus(this.getStandardStatus(row));
        counts[status] = (counts[status] || 0) + 1;
      });
    } else {
      const rows = this.getFilteredExceptionData({ ignoreStatus: true });
      counts.all = rows.length;
      rows.forEach((row) => {
        const status = this.getExceptionDisplayStatus(this.getExceptionStatus(row));
        counts[status] = (counts[status] || 0) + 1;
      });
    }
    document.querySelectorAll('[data-status-count]').forEach((node) => {
      node.textContent = String(counts[node.dataset.statusCount] || 0);
    });
  },

  renderQaTableSummary(count) {
    return `
      <div class="flex h-10 shrink-0 items-center justify-end border-t border-gray-100 bg-white px-5 text-xs text-[#86909c]">
        共 ${count} 条数据
      </div>
    `;
  },

  getHeadquarter(row = {}) {
    if (row.headquarters) return row.headquarters;
    if (row.region) return row.region.replace('区域', '本部');
    if (row.salesTeam) return row.salesTeam.replace(/\s*Team$/, '本部');
    return '';
  },

  normalizeHeadquarterToTeam(headquarters = '') {
    return headquarters ? headquarters.replace('本部', ' Team') : '';
  },

  normalizeHeadquarterToRegion(headquarters = '') {
    return headquarters ? headquarters.replace('本部', '区域') : '';
  },

  getQaAccOptions() {
    return ['其它', '北京物美', '怀化佳惠', '南阳万德隆', '新玛特'];
  },

  getQaAccName(row = {}, index = 0) {
    const source = String(row?.acc || '').trim();
    const options = this.getQaAccOptions();
    if (source && source !== '-') {
      if (source === '其他') return '其它';
      const codeMatch = source.match(/^ACC-(\d+)$/i);
      if (codeMatch) {
        const numeric = Number.parseInt(codeMatch[1], 10);
        return options[Math.max(0, numeric - 100) % options.length];
      }
      if (['华北', '东北', '华东', '华中', '华南', '西北', '西南'].includes(source)) {
        return options[Math.abs(source.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)) % options.length];
      }
      return source;
    }
    const seed = `${row?.storeCode || ''}${row?.storeName || ''}${row?.region || ''}`;
    const hashed = seed
      ? seed.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
      : index;
    return options[Math.abs(hashed) % options.length];
  },

  getOrganizationRows() {
    const matchedExceptionRows = this.data.map((row) => {
      const matched = this.standardData.find((item) => item.storeCode === row.storeCode || item.storeName === row.storeName) || {};
      return {
        ...row,
        headquarters: this.getHeadquarter(matched) || this.getHeadquarter(row),
        salesOffice: matched.salesOffice || row.salesOffice,
        dealer: matched.dealer || row.dealer
      };
    });
    return [...this.standardData, ...matchedExceptionRows].filter(row => this.getHeadquarter(row) || row.salesOffice || row.dealer);
  },

  getInlineEditOptions(field, context = {}) {
    const fromStandard = (key) => [...new Set(this.standardData.map(row => row[key]).filter(Boolean))];
    const fromException = (key) => [...new Set(this.data.map(row => row[key]).filter(Boolean))];
    const orgRows = this.getOrganizationRows();
    const selectedHeadquarter = context.headquarters || '';
    const selectedOffice = context.salesOffice || '';
    const officeRows = selectedHeadquarter
      ? orgRows.filter((row) => this.getHeadquarter(row) === selectedHeadquarter)
      : orgRows;
    const dealerRows = selectedOffice
      ? orgRows.filter((row) => row.salesOffice === selectedOffice)
      : officeRows;
    const options = {
      acc: [...this.getQaAccOptions(), ...fromException('acc')],
      conflictType: ['产品级', '字段级', '数据级'],
      mainConflictType: ['产品级', '字段级', '数据级'],
      headquarters: orgRows.map((row) => this.getHeadquarter(row)).filter(Boolean),
      salesTeam: fromStandard('salesTeam'),
      region: fromStandard('region'),
      salesOffice: officeRows.map((row) => row.salesOffice).filter(Boolean),
      dealer: dealerRows.map((row) => row.dealer).filter(Boolean),
      workflowStatus: this.exceptionStatusOptions
    };
    return [...new Set(options[field] || [])];
  },

  renderEditableText(value, className = '', title = '') {
    const safeValue = value || '-';
    const titleAttr = title || safeValue;
    return `<span class="qa-inline-display ${className}" title="${titleAttr}">${safeValue}</span>`;
  },

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  getQaAbnormalItems(row = {}, index = 0, options = {}) {
    if (row.recheckedAt && Array.isArray(row.abnormalItems)) return row.abnormalItems;
    if (Array.isArray(row.abnormalItems) && row.abnormalItems.length) return row.abnormalItems;
    const resolved = options.resolved === true;
    const product = options.product === true;
    const seedText = String(row.storeCode || row.customerStoreNo || row.id || row.storeName || index);
    const seed = [...seedText].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const storeScenarios = resolved ? [
      { problem: '客户门店名称与主数据标准名称不一致', resolution: '已通过客户门店号核验并替换为标准门店名称' },
      { problem: '客户门店编码缺失', resolution: '已根据经销商、门店名称及地址匹配门店主数据并补全编码' },
      { problem: '交易处归属与当前组织关系不一致', resolution: '已依据最新门店主数据更新交易处、营业Team及ACC归属' },
      { problem: '同一门店存在重复销售明细', resolution: '已按销售日期、门店及产品编码去重并保留最新有效记录' }
    ] : [
      { problem: '客户门店编码缺失，无法匹配门店主数据', resolution: '待营业担当补充有效门店编码并提交复核' },
      { problem: '客户门店名称与主数据标准名称不一致', resolution: '待根据客户门店号核对并修正标准门店名称' },
      { problem: '交易处归属与当前组织关系不一致', resolution: '待核对门店所属营业Team、区域及营业所' },
      { problem: '同一门店存在重复销售明细', resolution: '待确认覆盖历史数据或忽略本次重复数据' }
    ];
    const productScenarios = resolved ? [
      { problem: '客户产品编码缺失', resolution: '已通过客户条形码匹配产品主数据并补全标准产品编码' },
      { problem: '客户产品名称与产品主数据不一致', resolution: '已通过条形码核验并替换为标准产品名称' },
      { problem: '销售金额与销售数量×零售单价不一致', resolution: '已复核原始销售明细并修正销售金额' },
      { problem: '销售成本高于销售金额', resolution: '已依据原始进销存明细重新核算并修正销售成本' }
    ] : [
      { problem: '客户产品编码缺失，无法匹配产品主数据', resolution: '待根据客户条形码补充有效产品编码' },
      { problem: '客户产品名称与条形码对应的主数据不一致', resolution: '待核对原始销售明细并修正客户产品名称' },
      { problem: '销售金额与销售数量×零售单价不一致', resolution: '待复核原始销售明细并修正销售金额' },
      { problem: '销售成本高于销售金额', resolution: '待核对进销存明细并重新计算销售成本' }
    ];
    const scenarios = product ? productScenarios : storeScenarios;
    const explicit = row.abnormalDescription || row.remark || row.aiJudgment;
    const items = [];
    if (explicit && explicit !== '-') {
      const parts = String(explicit).split(/[；;]\s*/).filter(Boolean);
      parts.forEach((part) => {
        const [problem, resolution] = part.split(/[，,]\s*(?:已|待)/, 2);
        items.push({
          problem: problem.replace(/^发现/, '').replace(/[。.]$/, ''),
          resolution: resolution ? `${part.includes('待') ? '待' : '已'}${resolution.replace(/[。.]$/, '')}` : (resolved ? '已完成数据核验与修正' : '待人工核对并完成修正')
        });
      });
    }
    for (let offset = 0; items.length < 3; offset += 1) {
      const item = scenarios[(seed + offset) % scenarios.length];
      if (!items.some(current => current.problem === item.problem)) items.push(item);
    }
    return items;
  },

  renderQaAbnormalCell(row = {}, index = 0, options = {}) {
    const items = this.getQaAbnormalItems(row, index, options);
    const first = items[0] || { problem: '-', resolution: '' };
    return `<div class="anomaly-list-cell" tabindex="0">
      <span class="anomaly-list-cell__summary">${this.escapeHtml(first.problem)}</span>
      <div class="anomaly-list-cell__popover" role="tooltip">
        <ul>${items.map(item => `<li><div class="anomaly-list-cell__problem">${this.escapeHtml(item.problem)}</div></li>`).join('')}</ul>
      </div>
    </div>`;
  },

  renderStorePreviewTrigger(scope, value, index = '', id = '') {
    const safeValue = this.escapeHtml(value || '-');
    if (scope === 'exception') {
      return `<button type="button" class="qa-exception-preview-trigger max-w-full truncate text-brand hover:text-blue-700 hover:underline transition-colors text-left font-medium" data-id="${this.escapeHtml(id)}" title="预览 ${safeValue}">${safeValue}</button>`;
    }
    return `<button type="button" class="qa-standard-preview-trigger max-w-full truncate text-brand hover:text-blue-700 hover:underline transition-colors text-left font-medium" data-index="${this.escapeHtml(index)}" title="预览 ${safeValue}">${safeValue}</button>`;
  },

  renderQaActionButtons({ scope, index = '', id = '', row = null, hideDetail = false, productKey = '' } = {}) {
    const safeScope = this.escapeHtml(scope || '');
    const safeIndex = this.escapeHtml(index);
    const safeId = this.escapeHtml(id);
    const isAllStatusView = (this.activeQaStatusTab[scope === 'exception' ? 'exception' : 'standard'] || '') === '';
    if (scope === 'exception') {
      const isRejectedProcessingView = (this.activeQaStatusTab.exception || '') === '驳回待处理';
      if (isAllStatusView) return `<div class="flex items-center gap-1">
        ${hideDetail || !this.hasQaPermission('异常数据', '单据详情') ? '' : `<button type="button" class="qa-exception-document-detail-trigger px-2 py-1 text-xs rounded text-brand hover:bg-blue-50" data-id="${safeId}" data-menu-label="单据详情" title="单据详情"><i class="fa-solid fa-list-check"></i></button>`}
      </div>`;
      const actions = this.getExceptionActions(row || this.data.find((item) => item.id === id) || {});
      return `
        <div class="flex items-center gap-1">
          ${hideDetail || !this.hasQaPermission('异常数据', '单据详情') ? '' : `
            <button type="button" class="qa-exception-document-detail-trigger px-2 py-1 text-xs rounded text-brand hover:bg-blue-50" data-id="${safeId}" data-menu-label="单据详情" title="单据详情">
              <i class="fa-solid fa-list-check"></i>
            </button>
          `}
          ${actions.canEdit ? `
            <button type="button" class="qa-inline-edit-trigger px-2 py-1 text-xs rounded text-amber-500 hover:bg-amber-50" data-scope="${safeScope}" data-id="${safeId}" data-menu-label="修改数据" title="修改数据">
              <i class="fa-regular fa-pen-to-square"></i>
            </button>
          ` : ''}
          ${!isRejectedProcessingView && this.hasQaPermission('异常数据', '调整字段映射') ? `
            <button type="button" class="qa-field-mapping-trigger px-2 py-1 text-xs rounded text-violet-600 hover:bg-violet-50" data-id="${safeId}" data-menu-label="字段映射" title="调整字段映射">
              <i class="fa-solid fa-code-branch"></i>
            </button>
          ` : ''}
          ${QABatchActions.deleteButton(this.data.find(item=>item.id===id)||{})}
          ${actions.buttons.map((button) => `
            <button type="button" class="px-2 py-1 text-xs rounded action-btn ${button.className}" data-action="${button.action}" data-id="${safeId}" data-menu-label="${button.label || ''}" title="${button.title}" ${button.disabled ? 'disabled' : ''}>
              <i class="${button.icon}"></i>
            </button>
          `).join('')}
          ${['待处理', '待复核'].includes(this.activeQaStatusTab.exception || '') && this.hasQaPermission('异常数据', '作废') ? `<button type="button" class="qa-business-void-trigger px-2 py-1 text-xs rounded text-red-500 hover:bg-red-50" data-scope="exception" data-id="${safeId}" data-menu-label="作废" title="作废"><i class="fa-regular fa-circle-xmark"></i></button>` : ''}
        </div>
      `;
    }
    const standardRow = this.standardData[Number(index)] || {};
    const isApprovedStatusView = (this.activeQaStatusTab.standard || '') === '已通过';
    if (isAllStatusView || isApprovedStatusView) return `<div class="flex items-center gap-1">
      ${this.hasQaPermission('标准POS表', '单据详情') ? `<button type="button" class="qa-standard-detail-trigger px-2 py-1 text-xs rounded text-brand hover:bg-blue-50" data-index="${safeIndex}" data-menu-label="单据详情" title="单据详情"><i class="fa-solid fa-list-check"></i></button>` : ''}
    </div>`;
    const standardActions = this.getStandardActions(standardRow, index);
    return `
      <div class="flex items-center gap-1">
        ${this.hasQaPermission('标准POS表', '单据详情') ? `<button type="button" class="qa-standard-detail-trigger px-2 py-1 text-xs rounded text-brand hover:bg-blue-50" data-index="${safeIndex}" title="单据详情">
          <i class="fa-solid fa-list-check"></i>
        </button>` : ''}
        ${standardActions.canEdit ? `<button type="button" class="qa-inline-edit-trigger px-2 py-1 text-xs rounded text-amber-500 hover:bg-amber-50" data-scope="${safeScope}" data-index="${safeIndex}" data-product-key="${this.escapeHtml(productKey)}" data-menu-label="修改数据" title="修改数据">
          <i class="fa-regular fa-pen-to-square"></i>
        </button>` : ''}
        ${this.hasQaPermission('标准POS表', '调整字段映射') ? `<button type="button" class="qa-standard-field-mapping-trigger px-2 py-1 text-xs rounded text-violet-600 hover:bg-violet-50" data-index="${safeIndex}" data-menu-label="字段映射" title="调整字段映射">
          <i class="fa-solid fa-code-branch"></i>
        </button>` : ''}
        ${standardActions.buttons.map((button) => `<button type="button" class="qa-standard-workflow-action px-2 py-1 text-xs rounded ${button.className}" data-action="${button.action}" data-index="${safeIndex}" title="${button.title}"><i class="${button.icon}"></i></button>`).join('')}
        ${this.activeQaStatusTab.standard === '待通过' && this.hasQaPermission('标准POS表', '作废') ? `<button type="button" class="qa-business-void-trigger px-2 py-1 text-xs rounded text-red-500 hover:bg-red-50" data-scope="standard" data-index="${safeIndex}" data-menu-label="作废" title="作废"><i class="fa-regular fa-circle-xmark"></i></button>` : ''}
      </div>
    `;
  },

  getInlineEditContext(row) {
    const valueFor = (field) => {
      const cell = row.querySelector(`[data-edit-field="${field}"]`);
      return (cell?.dataset.editValue || cell?.textContent || '').replace(/^￥/, '').trim();
    };
    return {
      headquarters: valueFor('headquarters'),
      salesOffice: valueFor('salesOffice'),
      dealer: valueFor('dealer')
    };
  },

  renderInlineSelectOptions(options, value, placeholder = '') {
    const items = placeholder
      ? [`<option value="" ${value ? '' : 'selected'}>${placeholder}</option>`]
      : [];
    return items.concat(options.map(option => `<option value="${this.escapeHtml(option)}" ${option === value ? 'selected' : ''}>${this.escapeHtml(option)}</option>`)).join('');
  },

  renderQaEditableCell(field, value, className = '', title = '') {
    const rawValue = value || '';
    const displayValue = ['amount', 'cost', 'retailPrice'].includes(field) && rawValue && rawValue !== '-' && !String(rawValue).startsWith('￥')
      ? `￥${rawValue}`
      : rawValue;
    return `<td class="${className}" data-edit-field="${field}" data-edit-value="${rawValue}">${this.renderEditableText(displayValue, '', title || displayValue)}</td>`;
  },

  openQaModificationDialog(button, options = {}) {
    const scope = button.dataset.scope;
    const index = Number(button.dataset.index);
    const target = scope === 'standard' ? this.standardData[index] : this.data.find(item => item.id === button.dataset.id);
    if (!target) return;
    if (scope === 'standard' && !this.canEditStandard(target)) return Dialog.toast('当前标准POS数据尚未流转至当前账号处理', 'warning');
    if (scope === 'exception' && !this.getExceptionActions(target).canEdit) return Dialog.toast('当前异常数据尚未流转至当前账号处理', 'warning');
    const business = this.getQaBusinessFields(target, Number.isFinite(index) ? index : 0);
    const productKey = button.dataset.productKey || '';
    const isProductView = scope === 'standard' ? Boolean(productKey) : this.exceptionDisplayMode === 'detail';
    const productIndex = productKey ? Number(productKey.split(':').pop()) : 0;
    const productSource = scope === 'standard' && isProductView
      ? { ...this.getStandardPreviewRows(target)[productIndex], ...(this.standardProductEdits.get(productKey) || {}) }
      : target;
    const product = isProductView ? this.getQaProductFields(productSource, target, productIndex) : null;
    const tradeRecords = [...new Map(this.standardData.map((row, rowIndex) => {
      const fields = this.getQaBusinessFields(row, rowIndex); return [fields.tradeCode, { code: fields.tradeCode, name: fields.tradeName, dealer: fields.dealer, acc: fields.acc, salesTeam: row.salesTeam, region: row.region, salesOffice: row.salesOffice }];
    })).values()].filter(item => item.code && item.code !== '-');
    const productRecords = isProductView ? [...new Map(this.getStandardPreviewRows(this.standardData[0] || {}).map((detail, rowIndex) => {
      const fields = this.getQaProductFields(detail, this.standardData[0] || {}, rowIndex); return [fields.orionProductCode, { code: fields.orionProductCode, name: fields.orionProductName, barcode: fields.orionBarcode }];
    })).values()].filter(item => item.code && item.code !== '-') : [];
    const customerStoreName = target.customerStoreName || target.storeName || '-';
    const customerStoreCode = target.rawTradeCode || target.rawStoreCode || target.customerStoreCode || target.storeCode || '-';
    const quantity = productSource?.quantity ?? productSource?.salesQuantity ?? target.quantity ?? target.salesQuantity ?? '-';
    const amount = productSource?.amount ?? productSource?.salesAmount ?? target.amount ?? target.salesAmount ?? '-';
    const cost = productSource?.cost ?? productSource?.salesCost ?? target.cost ?? target.salesCost ?? '-';
    const retailPrice = productSource?.retailPrice ?? productSource?.unitPrice ?? target.retailPrice ?? target.unitPrice ?? '-';
    const systemMetrics = this.getSystemCalculatedMetrics({
      quantity,
      amount,
      retailPrice,
      systemCalculatedQuantity: productSource?.systemCalculatedQuantity ?? target.systemCalculatedQuantity,
      systemCalculatedAmount: productSource?.systemCalculatedAmount ?? target.systemCalculatedAmount
    });
    document.getElementById('qa-modification-overlay')?.remove();
    const overlay = document.createElement('div');
    const currentSystemName = String(business.partnerErp || '').replace(/\s*ERP\s*$/i, '');
    const systemOptions = [...new Set([
      currentSystemName,
      ...[...(this.data || []), ...(this.standardData || [])]
        .map(item => String(item.partnerErp || '').replace(/\s*ERP\s*$/i, '').trim())
    ].filter(Boolean))];
    const toDealerEnterpriseName = (value) => {
      const name = String(value || '').trim();
      if (!name) return '';
      return /(?:有限公司|股份公司|集团|公司)$/.test(name) ? name : `${name}有限公司`;
    };
    const currentDealer = toDealerEnterpriseName(business.dealer);
    const dealerPool = [...new Set([
      currentDealer,
      ...[...(this.standardData || []), ...(this.data || [])]
        .map(item => toDealerEnterpriseName(item.dealer))
    ].filter(Boolean))];
    const alternativeDealers = dealerPool.filter(name => name !== currentDealer);
    const simulatedAlternativeDealer = alternativeDealers.length
      ? alternativeDealers[(Number.isFinite(index) ? index : 0) % alternativeDealers.length]
      : '好丽友区域经销商二部有限公司';
    const dealerOptions = [...new Set([currentDealer || '好丽友区域经销商一部有限公司', simulatedAlternativeDealer])].slice(0, 2);
    ['好丽友区域经销商一部有限公司', '好丽友区域经销商二部有限公司'].forEach((name) => {
      if (dealerOptions.length < 2 && !dealerOptions.includes(name)) dealerOptions.push(name);
    });
    const savedProductDealer = toDealerEnterpriseName(productSource?.productDealer || productSource?.dealer);
    const productDealer = dealerOptions.includes(savedProductDealer) ? savedProductDealer : dealerOptions[0];
    overlay.id = 'qa-modification-overlay'; overlay.className = 'data-modification-overlay';
    overlay.innerHTML = `<div class="data-modification-dialog qa-data-modification-dialog" role="dialog" aria-modal="true" aria-labelledby="qa-modification-title"><header class="data-modification-header"><div><h3 id="qa-modification-title">修改数据</h3><p>${this.escapeHtml(business.tradeName || target.storeName || '当前单据')} · ${isProductView ? '产品级视图' : '门店级视图'}</p></div><button type="button" data-mod-close aria-label="关闭"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="data-modification-body"><div class="data-modification-grid qa-data-modification-grid">
        <section class="qa-modification-section" aria-labelledby="qa-store-section-title">
          <div class="qa-modification-section-head">
            <div><span class="qa-modification-section-icon"><i class="fa-solid fa-store"></i></span><h4 id="qa-store-section-title">门店信息</h4></div>
            <p>门店基础信息</p>
          </div>
          <div class="data-modification-group">
            <div class="qa-modification-common-field">${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('所属时间', isProductView ? business.productDate : business.storeMonth)])}</div>
            <div class="qa-modification-compare-grid qa-modification-store-compare">
              <div class="qa-modification-column is-source">
                <div class="qa-modification-column-head"><span><i class="fa-regular fa-file-lines"></i>提取结果</span></div>
                <div class="qa-modification-column-body">
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店编码', customerStoreCode)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店名称', customerStoreName)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店号', business.customerStoreNo)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.render({ id: 'qa-mod-system', label: '系统名称', value: currentSystemName, options: systemOptions, placeholder: '请选择系统', searchPlaceholder: '搜索系统' })])}
                </div>
              </div>
              <div class="qa-modification-column is-match">
                <div class="qa-modification-column-head"><span><i class="fa-solid fa-link"></i>匹配结果</span></div>
                <div class="qa-modification-column-body">
                  ${DataModificationSelect.renderRow([DataModificationSelect.render({ id: 'qa-mod-trade', label: '好丽友交易处编码', value: business.tradeCode, options: tradeRecords })])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('好丽友交易处名称', business.tradeName)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('本部Team', target.salesTeam || target.team || '-')])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('区域', target.region || '-')])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('营业所', target.salesOffice || '-')])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('ACC', business.acc)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('经销商名称', dealerOptions.join('、'))])}
                </div>
              </div>
            </div>
          </div>
        </section>
        ${isProductView && product ? `
          <section class="qa-modification-section" aria-labelledby="qa-product-section-title">
            <div class="qa-modification-section-head">
              <div><span class="qa-modification-section-icon is-product"><i class="fa-solid fa-box"></i></span><h4 id="qa-product-section-title">产品及销售信息</h4></div>
              <p>当前产品明细</p>
          </div>
          <div class="data-modification-group">
            <div class="qa-modification-compare-grid">
              <div class="qa-modification-column is-source">
                <div class="qa-modification-column-head"><span><i class="fa-regular fa-file-lines"></i>提取结果</span></div>
                <div class="qa-modification-column-body">
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户产品编码', product.customerProductCode)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户条形码', product.customerBarcode)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户产品名称', product.customerProductName)])}
                  <div class="qa-modification-subtitle">销售数据</div>
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('销售数量（个）', quantity)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('销售金额（元）', amount)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('成本（元）', cost)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('零售单价（元）', retailPrice)])}
                </div>
              </div>
              <div class="qa-modification-column is-match">
                <div class="qa-modification-column-head"><span><i class="fa-solid fa-link"></i>匹配结果</span></div>
                <div class="qa-modification-column-body">
                  ${DataModificationSelect.renderRow([DataModificationSelect.render({ id: 'qa-mod-product', label: '好丽友产品编码', value: product.orionProductCode || '', options: productRecords })])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('好丽友条形码', product.orionBarcode)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('好丽友产品名称', product.orionProductName)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.render({ id: 'qa-mod-product-dealer', label: '经销商名称', value: productDealer, options: dealerOptions, placeholder: '请选择经销商', searchPlaceholder: '搜索经销商' })])}
                  <div class="qa-modification-subtitle">销售数据</div>
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('系统计算数量（个）', systemMetrics.systemCalculatedQuantity)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('系统计算金额（元）', systemMetrics.systemCalculatedAmount)])}
                </div>
              </div>
            </div>
          </div>
          </section>
        ` : ''}
      </div></div>
      <footer class="data-modification-footer"><button type="button" data-mod-cancel>取消</button><button type="button" class="is-primary" data-mod-save>保存修改</button></footer></div>`;
    document.body.appendChild(overlay);
    DataModificationSelect.bind(overlay, 'qa-mod-system');
    DataModificationSelect.bind(overlay, 'qa-mod-trade');
    DataModificationSelect.bindRecommendations(overlay, 'qa-mod-trade', tradeRecords, record => this.getQaTradeMasterRecord(record.code));
    if (isProductView) {
      DataModificationSelect.bind(overlay, 'qa-mod-product');
      DataModificationSelect.bindRecommendations(overlay, 'qa-mod-product', productRecords);
      DataModificationSelect.bind(overlay, 'qa-mod-product-dealer');
    }
    const close = () => overlay.remove(); overlay.querySelectorAll('[data-mod-close],[data-mod-cancel]').forEach(item => item.addEventListener('click', close));
    overlay.querySelector('[data-mod-save]')?.addEventListener('click', () => {
      const systemName = overlay.querySelector('#qa-mod-system').value.trim();
      const tradeCode = overlay.querySelector('#qa-mod-trade').value.trim();
      const tradeRecord = tradeRecords.find(item => item.code === tradeCode);
      if (!systemName) return Dialog.toast('系统名称不能为空', 'warning');
      if (!tradeRecord) return Dialog.toast('请选择有效的好丽友交易处编码', 'warning');
      target.partnerErp = `${systemName} ERP`; this.applyQaTradeMaster(target, tradeRecord);
      if (isProductView) {
        const productCode = overlay.querySelector('#qa-mod-product').value.trim();
        const selectedProductDealer = overlay.querySelector('#qa-mod-product-dealer').value.trim();
        const productRecord = productRecords.find(item => item.code === productCode);
        if (!productRecord) return Dialog.toast('请选择有效的好丽友产品编码', 'warning');
        if (!dealerOptions.includes(selectedProductDealer)) return Dialog.toast('请选择有效的产品经销商名称', 'warning');
        if (scope === 'standard') this.standardProductEdits.set(productKey, { ...(this.standardProductEdits.get(productKey) || {}), orionProductCode: productRecord.code, orionProductName: productRecord.name, orionBarcode: productRecord.barcode, productDealer: selectedProductDealer });
        else Object.assign(target, { orionProductCode: productRecord.code, orionProductName: productRecord.name, orionBarcode: productRecord.barcode, productDealer: selectedProductDealer });
      }
      const actor = Store.getState();
      if (scope === 'standard') this.saveStandardWorkflow(target, { lastOperatorName: actor.userName || '系统', lastAction: '修改数据', lastOperatedAt: new Date().toLocaleString() });
      else { target.lastOperatorName = actor.userName || '系统'; target.lastAction = '修改数据'; this.saveWorkflowState(); }
      MatchingRules.stage(target, [
        {type:'store',system:systemName,sourceCode:customerStoreCode,sourceName:customerStoreName,targetCode:tradeCode,targetName:tradeRecord.name,changed:tradeCode !== business.tradeCode},
        ...(isProductView ? [{type:'product',system:systemName,sourceCode:product.customerProductCode,sourceBarcode:product.customerBarcode,sourceName:product.customerProductName,targetCode:overlay.querySelector('#qa-mod-product').value,targetName:productRecords.find(r=>r.code===overlay.querySelector('#qa-mod-product').value)?.name,targetBarcode:productRecords.find(r=>r.code===overlay.querySelector('#qa-mod-product').value)?.barcode,changed:overlay.querySelector('#qa-mod-product').value !== product.orionProductCode}] : [])
      ]);
      close();
      scope === 'standard' ? this.renderStandardTable() : this.renderExceptionTable();
      options.onSaved?.();
      Dialog.toast('数据修改成功', 'success');
    });
  },

  bindQaPreviewModification(overlay, options = {}) {
    const editButton = overlay.querySelector('#qa-compare-edit');
    if (!editButton) return;
    const target = options.scope === 'standard'
      ? this.standardData[Number(options.index)]
      : this.data.find((item) => item.id === options.id);
    const canEdit = options.scope === 'standard'
      ? Boolean(target && this.canEditStandard(target))
      : Boolean(target && this.getExceptionActions(target).canEdit);
    editButton.disabled = !canEdit;
    editButton.classList.toggle('opacity-40', !canEdit);
    editButton.classList.toggle('cursor-not-allowed', !canEdit);
    editButton.title = canEdit ? '修改数据' : '当前数据尚未流转至当前账号处理';
    editButton.addEventListener('click', () => {
      if (!canEdit) return Dialog.toast(editButton.title, 'warning');
      this.openQaModificationDialog({
        dataset: {
          scope: options.scope,
          index: String(options.index ?? ''),
          id: options.id || '',
          productKey: options.productKey || ''
        }
      }, { onSaved: options.onSaved });
    });
  },

  enterQaInlineEdit(button) {
    return this.openQaModificationDialog(button);
    const row = button.closest('tr');
    if (!row || row.dataset.editing === 'true') return;
    if (button.dataset.scope === 'exception') {
      const item = this.data.find((entry) => entry.id === button.dataset.id);
      if (!item || !this.getExceptionActions(item).canEdit) {
        Dialog.toast('当前异常数据尚未流转至当前账号处理', 'warning');
        return;
      }
    }
    if (button.dataset.scope === 'standard') {
      const item = this.standardData[Number(button.dataset.index)];
      if (!item || !this.canEditStandard(item)) {
        Dialog.toast('当前标准POS数据尚未流转至当前账号处理', 'warning');
        return;
      }
    }
    row.dataset.editing = 'true';
    const originalHtml = row.innerHTML;
    const allowedDocumentFields = new Set([
      'partnerErp', 'orionTradeCode', 'orionProductCode',
      'quantity', 'amount', 'cost', 'retailPrice'
    ]);
    const editableCells = Array.from(row.querySelectorAll('[data-edit-field]'))
      .filter(cell => allowedDocumentFields.has(cell.dataset.editField));
    const actionCell = button.closest('td');
    const editContext = this.getInlineEditContext(row);

    editableCells.forEach((cell) => {
      const field = cell.dataset.editField;
      const rawValue = (cell.dataset.editValue || cell.textContent || '').replace(/^￥/, '').trim();
      const options = this.getInlineEditOptions(field, editContext);
      if (options.length > 0) {
        const placeholder = field === 'salesOffice' ? '请选择营业所' : field === 'dealer' ? '请选择经销商' : '';
        cell.innerHTML = `
          <select class="qa-inline-input w-full rounded-lg border border-blue-100 bg-white px-2 py-1 text-sm text-[#1d2129] outline-none focus:border-brand" data-field="${field}">
            ${this.renderInlineSelectOptions(options, rawValue === '-' ? '' : rawValue, placeholder)}
          </select>
        `;
      } else if (field === 'aiJudgment') {
        cell.innerHTML = `<textarea rows="2" class="qa-inline-input w-full min-w-[220px] rounded-lg border border-blue-100 bg-white px-2 py-1 text-sm leading-5 text-[#1d2129] outline-none focus:border-brand resize-none" data-field="${field}">${rawValue === '-' ? '' : rawValue}</textarea>`;
      } else if (field === 'yearMonth') {
        cell.innerHTML = `<input type="month" class="qa-inline-input w-full rounded-lg border border-blue-100 bg-white px-2 py-1 text-sm text-[#1d2129] outline-none focus:border-brand" data-field="${field}" value="${rawValue === '-' ? '' : rawValue}">`;
      } else if (['quantity', 'amount', 'cost', 'retailPrice', 'exceptionCount'].includes(field)) {
        cell.innerHTML = `<input type="text" inputmode="decimal" class="qa-inline-input qa-inline-numeric w-full rounded-lg border border-blue-100 bg-white px-2 py-1 text-sm text-[#1d2129] outline-none focus:border-brand" data-field="${field}" value="${rawValue === '-' ? '' : rawValue}">`;
      } else {
        cell.innerHTML = `<input class="qa-inline-input w-full rounded-lg border border-blue-100 bg-white px-2 py-1 text-sm text-[#1d2129] outline-none focus:border-brand" data-field="${field}" value="${rawValue === '-' ? '' : rawValue}">`;
      }
    });

    const refreshOrgSelect = (field, options, placeholder) => {
      const select = row.querySelector(`.qa-inline-input[data-field="${field}"]`);
      if (!select) return;
      select.innerHTML = this.renderInlineSelectOptions(options, '', placeholder);
    };
    row.querySelector('.qa-inline-input[data-field="headquarters"]')?.addEventListener('change', (event) => {
      refreshOrgSelect('salesOffice', this.getInlineEditOptions('salesOffice', { headquarters: event.target.value }), '请选择营业所');
      refreshOrgSelect('dealer', [], '请选择经销商');
    });
    row.querySelector('.qa-inline-input[data-field="salesOffice"]')?.addEventListener('change', (event) => {
      const headquarters = row.querySelector('.qa-inline-input[data-field="headquarters"]')?.value || editContext.headquarters;
      refreshOrgSelect('dealer', this.getInlineEditOptions('dealer', { headquarters, salesOffice: event.target.value }), '请选择经销商');
    });

    if (actionCell) {
      actionCell.innerHTML = `
        <div class="flex items-center gap-1">
          <button type="button" class="qa-inline-save px-2 py-1 text-xs rounded text-green-600 hover:bg-green-50" title="保存">
            <i class="fa-solid fa-check"></i>
          </button>
          <button type="button" class="qa-inline-cancel px-2 py-1 text-xs rounded text-[#86909c] hover:bg-gray-50" title="取消">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `;
      actionCell.querySelector('.qa-inline-cancel')?.addEventListener('click', () => {
        row.innerHTML = originalHtml;
        row.dataset.editing = 'false';
        this.bindStandardPreviewEvents();
        this.bindExceptionEvents();
        this.bindQaInlineEditEvents();
      });
      actionCell.querySelector('.qa-inline-save')?.addEventListener('click', () => {
        const values = {};
        row.querySelectorAll('.qa-inline-input').forEach(input => {
          values[input.dataset.field] = input.value.trim();
        });
        if (Object.values(values).some(value => !value)) {
          Dialog.toast('编辑字段不能为空', 'warning');
          return;
        }
        const numericFields = ['quantity', 'amount', 'cost', 'retailPrice'];
        for (const field of numericFields) {
          if (values[field] === undefined) continue;
          const value = values[field];
          if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) < 0) {
            Dialog.toast('数值字段必须大于等于 0，且最多保留两位小数', 'warning');
            return;
          }
          values[field] = field === 'quantity'
            ? String(Number(value))
            : Number(value).toFixed(2);
        }
        const consistencyWarnings = [];
        if (['quantity', 'amount', 'retailPrice'].every((field) => values[field] !== undefined)
          && Math.abs(Number(values.amount) - Number(values.quantity) * Number(values.retailPrice)) > 0.01) {
          consistencyWarnings.push('销售金额与销售数量×零售单价不一致');
        }
        if (values.cost !== undefined && values.amount !== undefined && Number(values.cost) > Number(values.amount)) {
          consistencyWarnings.push('成本高于销售金额');
        }
        const showInlineSaveResult = () => Dialog.toast(
          consistencyWarnings.length ? `已保存当前行；${consistencyWarnings.join('；')}` : '已保存当前行',
          consistencyWarnings.length ? 'warning' : 'success'
        );
        const tradeRecord = values.orionTradeCode !== undefined ? this.getQaTradeMasterRecord(values.orionTradeCode) : null;
        if (values.orionTradeCode !== undefined && !tradeRecord) {
          Dialog.toast('好丽友交易处编码不存在，请输入有效编码', 'warning');
          return;
        }
        const productRecord = values.orionProductCode !== undefined ? this.getQaProductMasterRecord(values.orionProductCode) : null;
        if (values.orionProductCode !== undefined && !productRecord) {
          Dialog.toast('好丽友产品编码不存在，请输入有效编码', 'warning');
          return;
        }
        const actor = Store?.getState?.() || {};
        const operatedAt = new Date().toLocaleString();
        if (button.dataset.scope === 'exception') {
          const target = this.data.find(item => item.id === button.dataset.id);
          if (target) {
            MatchingRules.capture(target,tradeRecord,productRecord);
            const relatedRows = this.data.filter(item => item.id === target.id || (target.storeCode && item.storeCode === target.storeCode));
            relatedRows.forEach((item) => {
              if (values.partnerErp !== undefined) item.partnerErp = values.partnerErp;
              if (tradeRecord) this.applyQaTradeMaster(item, tradeRecord);
              item.lastOperatorName = actor.userName || '系统';
              item.lastOperatorRole = actor.userRole || '系统';
              item.lastAction = '编辑单据';
              item.lastOperatedAt = operatedAt;
            });
            if (productRecord) Object.assign(target, {
              orionProductCode: productRecord.code,
              orionBarcode: productRecord.barcode,
              orionProductName: productRecord.name
            });
            numericFields.forEach((field) => {
              if (values[field] !== undefined) target[field] = values[field];
            });
            this.saveWorkflowState();
          }
          row.dataset.editing = 'false';
          if (typeof Dialog !== 'undefined') showInlineSaveResult();
          this.renderExceptionTable();
          return;
        } else if (button.dataset.scope === 'standard') {
          const target = this.standardData[Number(button.dataset.index)];
          if (target) {
            MatchingRules.capture(target,tradeRecord,productRecord);
            if (values.partnerErp !== undefined) target.partnerErp = values.partnerErp;
            if (tradeRecord) this.applyQaTradeMaster(target, tradeRecord);
            if (productRecord && row.dataset.productKey) this.standardProductEdits.set(row.dataset.productKey, {
              ...(this.standardProductEdits.get(row.dataset.productKey) || {}),
              orionProductCode: productRecord.code,
              orionBarcode: productRecord.barcode,
              orionProductName: productRecord.name
            });
            if (row.dataset.productKey && numericFields.some((field) => values[field] !== undefined)) {
              const productEdit = { ...(this.standardProductEdits.get(row.dataset.productKey) || {}) };
              numericFields.forEach((field) => {
                if (values[field] !== undefined) productEdit[field] = values[field];
              });
              this.standardProductEdits.set(row.dataset.productKey, productEdit);
            }
            this.saveStandardWorkflow(target, {
              lastOperatorName: actor.userName || '系统', lastOperatorRole: actor.userRole || '系统',
              lastAction: '编辑单据', lastOperatedAt: operatedAt
            });
          }
          row.dataset.editing = 'false';
          if (typeof Dialog !== 'undefined') showInlineSaveResult();
          this.renderStandardTable();
          return;
        }
        row.dataset.editing = 'false';
        if (actionCell) {
          const targetRow = button.dataset.scope === 'exception' ? this.data.find(item => item.id === button.dataset.id) : null;
          actionCell.innerHTML = this.renderQaActionButtons({
            scope: button.dataset.scope || '',
            index: button.dataset.index || '',
            id: button.dataset.id || '',
            row: targetRow,
            hideDetail: button.dataset.scope === 'exception' && this.exceptionDisplayMode === 'detail'
          });
        }
        if (typeof Dialog !== 'undefined') Dialog.toast('已保存当前行', 'success');
        this.bindStandardPreviewEvents();
        this.bindExceptionEvents();
        this.bindQaInlineEditEvents();
      });
    }
  },

  bindQaInlineEditEvents() {
    document.querySelectorAll('.qa-inline-edit-trigger').forEach((button) => {
      if (button.dataset.boundInlineEdit === 'true') return;
      button.dataset.boundInlineEdit = 'true';
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        this.enterQaInlineEdit(button);
      });
    });
  },

  getQaSearchFieldOptions() {
    return [
      { value: 'all', label: '全部' },
      { value: 'acc', label: 'ACC' },
      { value: 'storeName', label: '门店名称' },
      { value: 'storeCode', label: '门店编码' },
      { value: 'dealer', label: '经销商' }
    ];
  },

  getQaSearchFieldLabel(value = this.searchField) {
    return this.getQaSearchFieldOptions().find(option => option.value === value)?.label || '全部';
  },

  getQaSearchValue(row = {}, field = this.searchField) {
    const values = {
      acc: this.getQaAccName(row),
      storeName: row.storeName || '',
      storeCode: row.storeCode || '',
      dealer: row.dealer || ''
    };
    return values[field] || '';
  },

  matchesQaSearch(row = {}) {
    const keyword = (this.searchKeyword || '').trim().toLowerCase();
    if (!keyword) return true;
    if (this.searchField === 'all') {
      return ['acc', 'storeName', 'storeCode', 'dealer']
        .some(field => String(this.getQaSearchValue(row, field)).toLowerCase().includes(keyword));
    }
    return String(this.getQaSearchValue(row, this.searchField)).toLowerCase().includes(keyword);
  },

  renderQaSearchFieldDropdown() {
    const dropdown = document.getElementById('qa-search-field-dropdown');
    if (!dropdown) return;
    dropdown.innerHTML = this.getQaSearchFieldOptions().map(option => `
      <button type="button" data-qa-search-field="${option.value}"
        class="qa-search-field-option w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${this.searchField === option.value ? 'bg-blue-50 text-brand font-medium' : 'text-[#4e5969] hover:bg-gray-50'}"
        title="${option.label}">
        ${option.label}
      </button>
    `).join('');
  },

  syncQaSearchControlUI() {
    const label = document.getElementById('qa-search-field-label');
    const button = document.getElementById('qa-search-field-btn');
    const input = document.getElementById('qa-filter-filename');
    const fieldLabel = this.getQaSearchFieldLabel();
    if (label) label.textContent = fieldLabel;
    if (button) button.title = fieldLabel;
    if (input) input.value = this.searchKeyword || '';
    this.renderQaSearchFieldDropdown();
  },

  formatQaStoreMonth(value = '') {
    const match = String(value || '').match(/(\d{4})\D?(\d{1,2})/);
    if (!match) return '2026年05月';
    return `${match[1]}年${String(match[2]).padStart(2, '0')}月`;
  },

  formatQaProductDate(value = '', seed = 0) {
    const match = String(value || '').match(/(\d{4})\D?(\d{1,2})(?:\D+(\d{1,2}))?/);
    const year = match?.[1] || '2026';
    const month = Number(match?.[2] || 5);
    const day = match?.[3] ? Number(match[3]) : new Date(Number(year), month, 0).getDate();
    return `${year}年${String(month).padStart(2, '0')}月${String(day).padStart(2, '0')}日`;
  },

  getQaBusinessFields(row = {}, index = 0) {
    const dealer = row.dealer || '-';
    const partnerErp = row.partnerErp || (dealer !== '-' ? String(dealer).replace(/有限公司|商贸|商业|集团/g, '') : '-');
    const stableSeed = String(row.storeCode || row.storeName || index || 0)
      .split('')
      .reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const tradeCode = row.orionTradeCode || row.matchedStoreCode || `C${String(9001000 + stableSeed % 9000).padStart(7, '0')}`;
    return {
      storeMonth: this.formatQaStoreMonth(row.yearMonth || row.month || '2026-05'),
      productDate: this.formatQaProductDate(row.transactionDate || row.date || row.yearMonth || row.month || '2026-05', index),
      partnerErp,
      customerStoreNo: row.customerStoreNo || row.storeCode || '-',
      customerStoreCode: row.rawStoreCode || row.customerStoreCode || row.storeCode || '-',
      customerStoreName: this.toChineseText(row.rawStoreName || row.customerStoreName || row.storeName || '-'),
      dealer,
      acc: this.getQaAccName(row, index),
      tradeCode,
      tradeName: this.toChineseText(row.orionTradeName || row.matchedStoreName || row.storeName || '-'),
      abnormalDescription: row.abnormalDescription || row.remark || row.aiJudgment || '-'
    };
  },

  getStandardResolvedIssue(row = {}, index = 0, detailIndex = null) {
    const explicit = row.abnormalDescription || row.resolutionDescription || row.remark;
    if (explicit && explicit !== '-') return explicit;
    const seed = String(row.storeCode || row.storeName || index || 0)
      .split('')
      .reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const storeScenarios = [
      '发现客户门店名称与主数据不一致；已通过客户门店号匹配门店主数据，并统一为标准门店名称',
      '发现客户门店编码缺失；已根据经销商、门店名称及地址匹配门店主数据并补全编码',
      '发现经销商名称使用历史简称；已通过客户系统编码核验，并更新为标准经销商名称',
      '发现同一门店存在重复销售明细；已按销售日期、门店及产品编码去重，保留最新有效记录',
      '发现交易处归属与当前组织关系不一致；已根据门店主数据重新匹配交易处及所属ACC'
    ];
    const productScenarios = [
      '发现客户产品编码缺失；已通过客户条形码匹配产品主数据，并补全标准产品编码',
      '发现客户产品名称与产品主数据不一致；已通过条形码核验，并替换为标准产品名称',
      '发现商品条形码位数异常；已根据客户产品编码匹配产品主数据，并更新为有效69码',
      '发现销售金额与销售数量×零售单价不一致；已复核原始销售明细，并修正销售金额',
      '发现销售成本高于销售金额；已依据原始进销存明细重新核算并修正销售成本',
      '发现同一产品在同一销售日期重复上报；已按门店、日期及产品编码去重，保留最新记录'
    ];
    const scenarios = detailIndex === null ? storeScenarios : productScenarios;
    return scenarios[(seed + (detailIndex || 0)) % scenarios.length];
  },

  getQaProductFields(detail = {}, row = {}, index = 0) {
    const barcode = detail.barcode || row.barcode || '-';
    const productName = detail.productName || row.productName || '-';
    return {
      customerProductCode: detail.customerProductCode || row.customerProductCode || `CP${String(100000 + index).padStart(6, '0')}`,
      customerProductName: detail.customerProductName || row.customerProductName || productName.replace(/^好丽友/, '') || '-',
      customerBarcode: detail.customerBarcode || row.customerBarcode || barcode,
      orionProductCode: detail.orionProductCode || row.orionProductCode || `A${String(6678000 + index * 37).padStart(7, '0')}`,
      orionBarcode: detail.orionBarcode || row.orionBarcode || barcode,
      orionProductName: detail.orionProductName || row.orionProductName || productName
    };
  },

  getQaBusinessColumnWidth(header = '') {
    return ({
      所属时间: 128, 客户系统: 150, 客户门店号: 140, 客户门店编码: 160, 客户门店名称: 220, 置信度: 100, 本部Team: 150, 区域: 130, 营业所: 150, 经销商: 170, ACC: 110,
      好丽友交易处编码: 170, 好丽友交易处名称: 220,
      客户产品号: 150, 客户产品名称: 220, 客户条形码: 170,
      好丽友产品编码: 170, 好丽友条形码: 170, 好丽友产品名称: 240,
      '销售数量（个）': 120, '销售金额（元）': 130, '成本（元）': 120, '零售单价（元）': 130, '系统计算数量（个）': 150, '系统计算金额（元）': 150,
      异常说明: 280, 最近操作人: 130, 状态: 100, 操作: 150
    })[header] || 144;
  },

  renderQaBusinessColGroup(headers = []) {
    return `<colgroup><col style="width:48px">${headers.map(header => `<col style="width:${this.getQaBusinessColumnWidth(header)}px">`).join('')}</colgroup>`;
  },

  getQaBusinessTableWidth(headers = []) {
    return 48 + headers.reduce((sum, header) => sum + this.getQaBusinessColumnWidth(header), 0);
  },

  getQaBusinessHeaderClass(header = '', index = 0, total = 0) {
    const numeric = ['销售数量（个）', '销售金额（元）', '成本（元）', '零售单价（元）', '系统计算数量（个）', '系统计算金额（元）'].includes(header);
    const centered = ['异常说明', '状态', '操作'].includes(header);
    return `px-4 py-3 align-middle whitespace-nowrap ${numeric ? 'text-right tabular-nums' : centered ? 'text-center' : 'text-left'} ${index === total - 1 ? 'rounded-tr-lg' : ''}`;
  },

  getQaConfidenceLevel(row = {}) {
    const value = Number.parseFloat(row.confidence);
    if (!Number.isFinite(value)) return { label: '-', className: 'border-slate-200 bg-slate-50 text-slate-500' };
    if (value >= 90) return { label: '高', className: 'border-emerald-100 bg-emerald-50 text-emerald-700' };
    if (value >= 70) return { label: '中', className: 'border-amber-100 bg-amber-50 text-amber-700' };
    return { label: '低', className: 'border-red-100 bg-red-50 text-red-600' };
  },

  renderQaConfidenceBadge(row = {}) {
    const level = this.getQaConfidenceLevel(row);
    return `<span class="inline-flex h-6 min-w-[48px] items-center justify-center rounded-full border px-2 text-xs font-semibold ${level.className}">${level.label}</span>`;
  },

  formatQaMetric(value, decimals = 2) {
    if (value === '' || value === null || value === undefined || value === '-') return '-';
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric.toFixed(decimals) : String(value);
  },

  parseSystemMetric(value) {
    if (value === '' || value === null || value === undefined || value === '-') return null;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : null;
  },

  getSystemCalculatedMetrics(row = {}) {
    const explicitQuantity = this.parseSystemMetric(row.systemCalculatedQuantity);
    const explicitAmount = this.parseSystemMetric(row.systemCalculatedAmount);
    const quantity = this.parseSystemMetric(row.quantity);
    const amount = this.parseSystemMetric(row.amount);
    const retailPrice = this.parseSystemMetric(row.retailPrice);
    return {
      systemCalculatedQuantity: explicitQuantity !== null ? explicitQuantity.toFixed(2) : amount !== null && retailPrice !== null && retailPrice !== 0 ? (amount / retailPrice).toFixed(2) : '-',
      systemCalculatedAmount: explicitAmount !== null ? explicitAmount.toFixed(2) : quantity !== null && retailPrice !== null ? (quantity * retailPrice).toFixed(2) : '-'
    };
  },

  renderSystemCalculatedCell(value, money = false) {
    const display = value === '-' ? '-' : `${money ? '￥' : ''}${value}`;
    return `<td class="px-3 py-3 text-right tabular-nums whitespace-nowrap bg-blue-50/40 text-[#4e5969]" title="系统自动计算，只读">${this.escapeHtml(display)}</td>`;
  },

  getQaTradeMasterRecord(code = '') {
    const normalized = String(code || '').trim().toUpperCase();
    const index = this.standardData.findIndex((row, rowIndex) => this.getQaBusinessFields(row, rowIndex).tradeCode.toUpperCase() === normalized);
    if (index < 0) return null;
    const row = this.standardData[index];
    const fields = this.getQaBusinessFields(row, index);
    return { code: normalized, name: fields.tradeName, dealer: fields.dealer, acc: fields.acc, salesTeam: row.salesTeam, region: row.region, salesOffice: row.salesOffice };
  },

  getQaProductMasterRecord(code = '') {
    const normalized = String(code || '').trim().toUpperCase();
    const sample = this.standardData[0] || {};
    for (const [index, detail] of this.getStandardPreviewRows(sample).entries()) {
      const product = this.getQaProductFields(detail, sample, index);
      if (String(product.orionProductCode).toUpperCase() === normalized) return { code: normalized, barcode: product.orionBarcode, name: product.orionProductName };
    }
    return null;
  },

  applyQaTradeMaster(target = {}, record = {}) {
    Object.assign(target, {
      orionTradeCode: record.code, orionTradeName: record.name,
      dealer: record.dealer, acc: record.acc, salesTeam: record.salesTeam,
      region: record.region, salesOffice: record.salesOffice
    });
  },

  renderStandardBusinessViews(container) {
    const rows = this.getFilteredStandardData();
    const isProductView = this.standardDisplayMode === 'detail';
    const body = isProductView
      ? rows.flatMap(({ row, index }) => this.getStandardPreviewRows(row).map((detail, detailIndex) => {
          const business = this.getQaBusinessFields(row, index);
          const productEditKey = `${row.storeCode}:${detailIndex}`;
          const editedDetail = { ...detail, ...(this.standardProductEdits.get(productEditKey) || {}) };
          const product = this.getQaProductFields(editedDetail, row, detailIndex);
          const systemMetrics = this.getSystemCalculatedMetrics(editedDetail);
          const responsibility = this.getStandardResponsibility(row);
          const resolvedIssue = this.getStandardResolvedIssue(row, index, detailIndex);
          return `<tr class="hover:bg-slate-50 transition-colors" data-product-index="${detailIndex}" data-product-key="${this.escapeHtml(productEditKey)}">
            <td class="px-4 py-3"><input type="checkbox" class="row-cb-qa-standard rounded border-gray-300 text-brand focus:ring-brand disabled:opacity-40" value="${this.escapeHtml(row.storeCode)}" ${this.canSelectStandard(row) ? '' : 'disabled'}></td>
            <td class="px-4 py-3 whitespace-nowrap">${business.productDate}</td>
            <td class="px-4 py-3" data-edit-field="partnerErp" data-edit-value="${this.escapeHtml(business.partnerErp)}">${this.escapeHtml(business.partnerErp)}</td>
            <td class="px-4 py-3 font-mono">${this.escapeHtml(business.customerStoreNo)}</td>
            <td class="px-4 py-3 font-mono">${this.escapeHtml(business.customerStoreCode)}</td>
            <td class="px-4 py-3 truncate" title="${this.escapeHtml(business.customerStoreName)}">${this.escapeHtml(business.customerStoreName)}</td>
            <td class="px-4 py-3 font-mono" data-edit-field="orionTradeCode" data-edit-value="${this.escapeHtml(business.tradeCode)}">${this.escapeHtml(business.tradeCode)}</td>
            <td class="px-4 py-3 align-middle"><button type="button" class="qa-standard-preview-trigger block w-full max-w-full truncate text-left text-brand hover:underline" data-index="${index}" title="${this.escapeHtml(business.tradeName)}">${this.escapeHtml(business.tradeName)}</button></td>
            <td class="px-4 py-3 align-middle text-amber-700">${this.renderQaAbnormalCell({ ...row, abnormalDescription: resolvedIssue }, detailIndex, { resolved: true, product: true })}</td>
            <td class="px-4 py-3 text-center">${this.renderQaConfidenceBadge(row)}</td>
            <td class="px-4 py-3 font-mono">${this.escapeHtml(product.customerProductCode)}</td>
            <td class="px-4 py-3 truncate" title="${this.escapeHtml(product.customerProductName)}">${this.escapeHtml(product.customerProductName)}</td>
            <td class="px-4 py-3 font-mono">${this.escapeHtml(product.customerBarcode)}</td>
            <td class="px-4 py-3 font-mono" data-edit-field="orionProductCode" data-edit-value="${this.escapeHtml(product.orionProductCode)}">${this.escapeHtml(product.orionProductCode)}</td>
            <td class="px-4 py-3 font-mono">${this.escapeHtml(product.orionBarcode)}</td>
            <td class="px-4 py-3 truncate" title="${this.escapeHtml(product.orionProductName)}">${this.escapeHtml(product.orionProductName)}</td>
            ${this.renderQaEditableCell('quantity', editedDetail.quantity, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
            ${this.renderQaEditableCell('amount', editedDetail.amount, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
            ${this.renderQaEditableCell('cost', editedDetail.cost, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
            ${this.renderQaEditableCell('retailPrice', editedDetail.retailPrice, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
            ${this.renderSystemCalculatedCell(systemMetrics.systemCalculatedQuantity)}
            ${this.renderSystemCalculatedCell(systemMetrics.systemCalculatedAmount, true)}
            <td class="px-4 py-3">${this.escapeHtml(row.salesTeam || row.team || '-')}</td>
            <td class="px-4 py-3">${this.escapeHtml(row.region || '-')}</td>
            <td class="px-4 py-3">${this.escapeHtml(row.salesOffice || '-')}</td>
            <td class="px-4 py-3">${this.escapeHtml(business.dealer)}</td>
            <td class="px-4 py-3">${this.escapeHtml(business.acc)}</td>
            <td class="px-4 py-3">${this.escapeHtml(responsibility.lastOperatorName || '-')}</td>
            <td class="px-4 py-3 text-center">${this.renderStandardStatusBadge(row)}</td>
            <td class="px-4 py-3 text-center">${this.renderQaActionButtons({ scope: 'standard', index, productKey: productEditKey })}</td>
          </tr>`;
        }))
      : rows.map(({ row, index }) => {
          const business = this.getQaBusinessFields(row, index);
          const responsibility = this.getStandardResponsibility(row);
          const resolvedIssue = this.getStandardResolvedIssue(row, index);
          return `<tr class="hover:bg-slate-50 transition-colors">
            <td class="px-4 py-3"><input type="checkbox" class="row-cb-qa-standard rounded border-gray-300 text-brand focus:ring-brand disabled:opacity-40" value="${this.escapeHtml(row.storeCode)}" ${this.canSelectStandard(row) ? '' : 'disabled'}></td>
            <td class="px-4 py-3 whitespace-nowrap">${business.storeMonth}</td>
            <td class="px-4 py-3" data-edit-field="partnerErp" data-edit-value="${this.escapeHtml(business.partnerErp)}">${this.escapeHtml(business.partnerErp)}</td>
            <td class="px-4 py-3 font-mono">${this.escapeHtml(business.customerStoreNo)}</td>
            <td class="px-4 py-3 font-mono">${this.escapeHtml(business.customerStoreCode)}</td>
            <td class="px-4 py-3 truncate" title="${this.escapeHtml(business.customerStoreName)}">${this.escapeHtml(business.customerStoreName)}</td>
            <td class="px-4 py-3 font-mono" data-edit-field="orionTradeCode" data-edit-value="${this.escapeHtml(business.tradeCode)}">${this.escapeHtml(business.tradeCode)}</td>
            <td class="px-4 py-3 align-middle"><button type="button" class="qa-standard-preview-trigger block w-full max-w-full truncate text-left text-brand hover:underline" data-index="${index}" title="${this.escapeHtml(business.tradeName)}">${this.escapeHtml(business.tradeName)}</button></td>
            <td class="px-4 py-3 align-middle text-amber-700">${this.renderQaAbnormalCell({ ...row, abnormalDescription: resolvedIssue }, index, { resolved: true })}</td>
            <td class="px-4 py-3 text-center">${this.renderQaConfidenceBadge(row)}</td>
            <td class="px-4 py-3">${this.escapeHtml(row.salesTeam || row.team || '-')}</td>
            <td class="px-4 py-3">${this.escapeHtml(row.region || '-')}</td>
            <td class="px-4 py-3">${this.escapeHtml(row.salesOffice || '-')}</td>
            <td class="px-4 py-3">${this.escapeHtml(business.dealer)}</td>
            <td class="px-4 py-3">${this.escapeHtml(business.acc)}</td>
            <td class="px-4 py-3">${this.escapeHtml(responsibility.lastOperatorName || '-')}</td>
            <td class="px-4 py-3 text-center">${this.renderStandardStatusBadge(row)}</td>
            <td class="px-4 py-3 text-center">${this.renderQaActionButtons({ scope: 'standard', index })}</td>
          </tr>`;
        });
    const headers = isProductView
      ? ['所属时间','客户系统','客户门店号','客户门店编码','客户门店名称','好丽友交易处编码','好丽友交易处名称','异常说明','置信度','客户产品号','客户产品名称','客户条形码','好丽友产品编码','好丽友条形码','好丽友产品名称','销售数量（个）','销售金额（元）','成本（元）','零售单价（元）','系统计算数量（个）','系统计算金额（元）','本部Team','区域','营业所','经销商','ACC','最近操作人','状态','操作']
      : ['所属时间','客户系统','客户门店号','客户门店编码','客户门店名称','好丽友交易处编码','好丽友交易处名称','异常说明','置信度','本部Team','区域','营业所','经销商','ACC','最近操作人','状态','操作'];
    const count = isProductView ? body.length : rows.length;
    const groupingRows = isProductView
      ? rows.flatMap(item => this.getStandardPreviewRows(item.row).map(() => item))
      : rows;
    const bodyHtml = body.length
      ? this.renderQaGroupedRows(groupingRows, body, headers.length + 1, 'standard')
      : body.join('');
    container.innerHTML = `<div class="animate-[fadeIn_0.22s_ease-out] flex min-h-0 flex-1 flex-col"><div class="min-h-0 flex-1 overflow-auto"><table class="table-fixed text-left text-sm text-[#4e5969]" style="width:${this.getQaBusinessTableWidth(headers)}px;min-width:100%;">${this.renderQaBusinessColGroup(headers)}<thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10"><tr><th class="px-4 py-3 w-12 rounded-tl-lg"><input type="checkbox" id="qa-standard-select-all" class="rounded border-gray-300 text-brand focus:ring-brand"></th>${headers.map((header, index) => `<th class="${this.getQaBusinessHeaderClass(header, index, headers.length)}">${header}</th>`).join('')}</tr></thead><tbody id="qa-standard-tbody" class="divide-y divide-gray-100">${body.length ? bodyHtml : `<tr><td colspan="${headers.length + 1}" class="px-4 py-16 text-center text-[#86909c]">暂无符合条件的${isProductView ? '产品' : '门店'}数据</td></tr>`}</tbody></table></div>${this.renderQaTableSummary(count)}</div>`;
    this.bindStandardSelectionEvents();
    this.bindStandardPreviewEvents();
    this.bindQaInlineEditEvents();
    this.bindQaGroupExpansion(container, () => this.renderStandardTable());
    this.updateStandardDisplayToggle();
  },

  renderStandardTable() {
    const container = document.getElementById('qa-standard-container');
    if (!container) return;
    this.renderStandardBusinessViews(container);
    this.syncQaStatusTabCounts();
    return;
    const rows = this.getFilteredStandardData();
    const modeClass = 'animate-[fadeIn_0.22s_ease-out]';

    if (this.standardDisplayMode === 'detail') {
      const detailRows = rows.flatMap(({ row, index }) =>
        this.getStandardPreviewRows(row).map((detail, detailIndex) => ({
          ...detail,
          sourceIndex: index,
          detailIndex,
          aiNote: row.aiNote,
          changedFields: this.getAiChangedFields(row)
        }))
      );
      container.innerHTML = `
        <div class="${modeClass} flex min-h-0 flex-1 flex-col">
          <div class="min-h-0 flex-1 overflow-auto">
          <table class="w-full table-fixed min-w-[1800px] text-left text-sm text-[#4e5969]">
            <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
              <tr>
                <th class="px-4 py-3 w-12 rounded-tl-lg">
                  <input type="checkbox" id="qa-standard-select-all" class="rounded border-gray-300 text-brand focus:ring-brand">
                </th>
                <th class="px-4 py-3 w-24">年月</th>
                <th class="px-4 py-3 w-20">ACC</th>
                <th class="px-4 py-3 w-36">经销商</th>
                <th class="px-4 py-3 w-36">门店编码</th>
                <th class="px-4 py-3 w-52">门店名称</th>
                <th class="px-4 py-3 w-36">69码</th>
                <th class="px-4 py-3 w-56">产品名称</th>
                <th class="px-4 py-3 w-24">销售数量（个）</th>
                <th class="px-4 py-3 w-24">销售金额（元）</th>
                <th class="px-4 py-3 w-24">成本（元）</th>
                <th class="px-4 py-3 w-20">零售单价（元）</th>
                <th class="px-4 py-3 w-24">状态</th>
                <th class="px-4 py-3 w-32">最近操作人</th>
                <th class="px-4 py-3 w-64">AI判断</th>
                <th class="px-4 py-3 w-40 rounded-tr-lg">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              ${detailRows.length === 0 ? `
                <tr>
                  <td colspan="16" class="px-4 py-16 text-center text-[#86909c]">
                    <i class="fa-regular fa-folder-open text-3xl mb-3 block text-gray-300"></i>
                    暂无符合条件的明细数据
                  </td>
                </tr>
              ` : detailRows.map((item) => `
                <tr class="hover:bg-slate-50 transition-colors">
                  <td class="px-4 py-3">
                    <input type="checkbox" class="row-cb-qa-standard rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40" value="${item.storeCode}" ${this.canSelectStandard(rows.find(({ index }) => index === item.sourceIndex)?.row || {}) ? '' : 'disabled'}>
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">${item.month}</td>
                  ${this.renderQaEditableCell('acc', item.acc, 'px-4 py-3')}
                  ${this.renderQaEditableCell('dealer', item.dealer, 'px-4 py-3 max-w-[150px] truncate', item.dealer)}
                  ${this.renderQaEditableCell('storeCode', item.storeCode, 'px-4 py-3 font-mono text-xs text-[#1d2129]')}
                  <td class="px-4 py-3 max-w-[180px]" data-edit-field="storeName" data-edit-value="${item.storeName}">
                    <button type="button" class="qa-standard-preview-trigger max-w-full truncate text-brand hover:text-blue-700 hover:underline transition-colors text-left font-medium" data-index="${item.sourceIndex}" title="预览 ${item.storeName}">
                      ${item.storeName}
                    </button>
                  </td>
                  ${this.renderQaEditableCell('barcode', item.barcode, 'px-4 py-3 font-mono text-xs')}
                  ${this.renderQaEditableCell('productName', item.productName, `px-4 py-3 max-w-[240px] truncate ${item.changedFields.productName ? 'text-green-600 font-semibold' : ''}`, item.productName)}
                  ${this.renderQaEditableCell('quantity', item.quantity, `px-4 py-3 text-right ${item.changedFields.quantity ? 'text-green-600 font-semibold' : ''}`)}
                  ${this.renderQaEditableCell('amount', item.amount, 'px-4 py-3 text-right')}
                  ${this.renderQaEditableCell('cost', item.cost, 'px-4 py-3 text-right')}
                  ${this.renderQaEditableCell('retailPrice', item.retailPrice, 'px-4 py-3 text-right')}
                  <td class="px-4 py-3">${this.renderStandardStatusBadge(rows.find(({ index }) => index === item.sourceIndex)?.row || {})}</td>
                  <td class="px-4 py-3">${this.escapeHtml(this.getStandardResponsibility(rows.find(({ index }) => index === item.sourceIndex)?.row || {}).lastOperatorName || '-')}</td>
                  <td class="px-4 py-3 max-w-xs truncate text-[#1d2129]" title="${item.aiNote}">${item.aiNote}</td>
                  <td class="px-4 py-3">
                    ${this.renderQaActionButtons({ scope: 'standard', index: item.sourceIndex })}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          </div>
          ${this.renderQaTableSummary(rows.length)}
        </div>
      `;
      this.bindStandardSelectionEvents();
      this.bindStandardPreviewEvents();
      this.bindQaInlineEditEvents();
      return;
    }

    const tableRows = rows.map(({ row, index }) => {
      const confidenceValue = Number.parseFloat(row.confidence);
      const confidenceLabel = confidenceValue >= 90 ? '高' : confidenceValue >= 70 ? '中' : '低';
      const confidenceClass = confidenceValue >= 90
        ? 'bg-blue-50 text-brand border-blue-100'
        : confidenceValue >= 70
        ? 'bg-green-50 text-green-700 border-green-100'
        : 'bg-orange-50 text-orange-700 border-orange-100';
      const headquarter = this.getHeadquarter(row);
      return `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3">
            <input type="checkbox" class="row-cb-qa-standard rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40" value="${row.storeCode}" ${this.canSelectStandard(row) ? '' : 'disabled'}>
          </td>
          <td class="px-4 py-3" data-edit-field="storeName" data-edit-value="${row.storeName}">
            <button type="button" class="qa-standard-preview-trigger font-medium text-brand flex items-center gap-2 hover:text-blue-700 hover:underline transition-colors" data-index="${index}" title="预览 ${row.storeName}">
              <i class="fa-solid fa-store text-brand"></i>
              <span class="truncate max-w-[176px]">${row.storeName}</span>
            </button>
          </td>
          ${this.renderQaEditableCell('storeCode', row.storeCode, 'px-4 py-3 font-mono text-[#1d2129]')}
          <td class="px-4 py-3">
            <span class="px-2.5 py-1 rounded-full text-xs font-semibold border ${confidenceClass}">${confidenceLabel}</span>
          </td>
          <td class="px-4 py-3">${this.renderStandardStatusBadge(row)}</td>
          <td class="px-4 py-3">${this.escapeHtml(this.getStandardResponsibility(row).lastOperatorName || '-')}</td>
          <td class="px-4 py-3 min-w-64">
            <div class="max-w-sm truncate" title="${row.aiNote}">${row.aiNote}</div>
          </td>
          ${this.renderQaEditableCell('acc', this.getQaAccName(row, index), 'px-4 py-3 max-w-[120px] truncate', this.getQaAccName(row, index))}
          ${this.renderQaEditableCell('headquarters', headquarter, 'px-4 py-3 max-w-[160px] truncate', headquarter)}
          ${this.renderQaEditableCell('salesOffice', row.salesOffice, 'px-4 py-3 max-w-[160px] truncate', row.salesOffice)}
          ${this.renderQaEditableCell('dealer', row.dealer, 'px-4 py-3 max-w-[180px] truncate', row.dealer)}
          <td class="px-4 py-3">
            ${this.renderQaActionButtons({ scope: 'standard', index })}
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="${modeClass} flex min-h-0 flex-1 flex-col">
        <div class="min-h-0 flex-1 overflow-auto">
        <table class="w-full table-fixed min-w-[1600px] text-left text-sm text-[#4e5969]">
          <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
            <tr>
              <th class="px-4 py-3 w-12 rounded-tl-lg">
                <input type="checkbox" id="qa-standard-select-all" class="rounded border-gray-300 text-brand focus:ring-brand">
              </th>
              <th class="px-4 py-3 w-56">门店名称</th>
              <th class="px-4 py-3 w-36">门店编码</th>
              <th class="px-4 py-3 w-20">置信度</th>
              <th class="px-4 py-3 w-36">状态</th>
              <th class="px-4 py-3 w-32">最近操作人</th>
              <th class="px-4 py-3 w-64">AI判断</th>
              <th class="px-4 py-3 w-28">ACC</th>
              <th class="px-4 py-3 w-36">本部</th>
              <th class="px-4 py-3 w-36">营业所</th>
              <th class="px-4 py-3 w-36">经销商</th>
              <th class="px-4 py-3 w-40 rounded-tr-lg">操作</th>
            </tr>
          </thead>
          <tbody id="qa-standard-tbody" class="divide-y divide-gray-100">
            ${rows.length === 0 ? `
              <tr>
                <td colspan="12" class="px-4 py-16 text-center text-[#86909c]">
                  <i class="fa-regular fa-folder-open text-3xl mb-3 block text-gray-300"></i>
                  暂无符合条件的标准POS表数据
                </td>
              </tr>
            ` : tableRows}
          </tbody>
        </table>
        </div>
        ${this.renderQaTableSummary(rows.length)}
      </div>
    `;
    this.bindStandardSelectionEvents();
    this.bindStandardPreviewEvents();
    this.bindQaInlineEditEvents();
  },

  getAiChangedFields(row) {
    const aiNote = row.aiNote || '';
    const hasAiChange = row.confidence !== '100%' && !aiNote.includes('AI未发现异常');
    return {
      productName: hasAiChange && aiNote.includes('产品名称'),
      quantity: hasAiChange && aiNote.includes('销售数量'),
      aiNote: hasAiChange
    };
  },

  renderStashTable() {
    const container = document.getElementById('qa-stash-container');
    if (!container) return;
    const rows = this.getFilteredStandardData().slice(0, 5);
    const fixedAiNote = '门店编码缺失： 标准门店编码字段为空，且无法通过门店名称反向匹配 ERP 系统数据，导致数据无法关联。';
    const tableRows = rows.map(({ row, index }) => {
      return `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3"><input type="checkbox" class="row-cb-qa-stash rounded border-gray-300 text-brand focus:ring-brand"></td>
          <td class="px-4 py-3">
            <button type="button" class="qa-standard-preview-trigger font-medium text-brand flex items-center gap-2 hover:text-blue-700 hover:underline transition-colors" data-index="${index}" title="预览 ${row.storeName}">
              <i class="fa-solid fa-store text-brand"></i>
              <span class="truncate max-w-[176px]">${row.storeName}</span>
            </button>
          </td>
          <td class="px-4 py-3 font-mono text-[#1d2129]">-</td>
          <td class="px-4 py-3 min-w-64"><div class="max-w-sm truncate" title="${fixedAiNote}">${fixedAiNote}</div></td>
          <td class="px-4 py-3 max-w-[160px] text-[#86909c]">-</td>
          <td class="px-4 py-3 max-w-[160px] text-[#86909c]">-</td>
          <td class="px-4 py-3 max-w-[180px] text-[#86909c]">-</td>
          <td class="px-4 py-3 text-[#d1d5db]">-</td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <div class="animate-[fadeIn_0.22s_ease-out]">
        <table class="w-full table-fixed min-w-[1160px] text-left text-sm text-[#4e5969]">
          <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
            <tr>
              <th class="px-4 py-3 w-12 rounded-tl-lg"><input type="checkbox" id="qa-stash-select-all" class="rounded border-gray-300 text-brand focus:ring-brand"></th>
              <th class="px-4 py-3 w-56">门店名称</th>
              <th class="px-4 py-3 w-36">门店编码</th>
              <th class="px-4 py-3 w-64">AI判断</th>
              <th class="px-4 py-3 w-36">本部</th>
              <th class="px-4 py-3 w-36">营业所</th>
              <th class="px-4 py-3 w-36">经销商</th>
              <th class="px-4 py-3 w-20 rounded-tr-lg">操作</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            ${rows.length === 0 ? `
              <tr>
                <td colspan="8" class="px-4 py-16 text-center text-[#86909c]">
                  <i class="fa-regular fa-folder-open text-3xl mb-3 block text-gray-300"></i>
                  暂无暂存数据
                </td>
              </tr>
            ` : tableRows}
          </tbody>
        </table>
      </div>
    `;
    this.bindStandardPreviewEvents();

    const selectAll = document.getElementById('qa-stash-select-all');
    const rowCheckboxes = Array.from(document.querySelectorAll('.row-cb-qa-stash'));
    const approveBtn = document.getElementById('qa-btn-batch-approve');

    const updateBtn = () => {
      const checked = rowCheckboxes.filter((cb) => cb.checked).length;
      if (approveBtn) {
        approveBtn.disabled = checked === 0;
        approveBtn.className = checked > 0
          ? 'px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:bg-blue-700 hover:shadow-brand/30 hover:-translate-y-0.5'
          : 'px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
      }
      if (selectAll) {
        selectAll.checked = checked > 0 && checked === rowCheckboxes.length;
        selectAll.indeterminate = checked > 0 && checked < rowCheckboxes.length;
      }
    };

    selectAll?.addEventListener('change', (e) => {
      rowCheckboxes.forEach((cb) => { cb.checked = e.target.checked; });
      updateBtn();
    });
    rowCheckboxes.forEach((cb) => cb.addEventListener('change', updateBtn));
    updateBtn();
  },

  getFilteredStandardData({ ignoreStatus = false } = {}) {
    return this.standardData
      .map((row, index) => ({ row, index }))
      .filter(({ row, index }) => {
        if (!['待通过', '已通过', '作废'].includes(this.getStandardStatus(row))) return false;
        if (!this.matchesQaPeriodFilters(row, index, 'standard')) return false;
        if (!this.isPosActor() && row.salesTeam !== Store.getState().team) return false;
        if (!this.matchesQaSearch(row)) return false;
        if (this.hierarchyFilter.teams.length > 0 && !this.hierarchyFilter.teams.includes(row.salesTeam)) {
          return false;
        }
        if (this.hierarchyFilter.offices.length > 0 && !this.hierarchyFilter.offices.includes(row.region)) {
          return false;
        }
        if (this.hierarchyFilter.dealers.length > 0 && !this.hierarchyFilter.dealers.includes(row.salesOffice)) {
          return false;
        }

        const confidence = Number.parseFloat(row.confidence);
        if (this.confidenceFilter.preset === 'high') {
          return confidence >= 90;
        }
        if (this.confidenceFilter.preset === 'medium') {
          return confidence >= 70 && confidence < 90;
        }
        if (this.confidenceFilter.preset === 'low') {
          return confidence < 70;
        }
        if (!this.standardStatusFilter && !ignoreStatus && !this.allStatusSelections.standard.includes(this.getStandardDisplayStatus(this.getStandardStatus(row)))) return false;
        if (this.standardStatusFilter && !ignoreStatus && this.getStandardDisplayStatus(this.getStandardStatus(row)) !== this.standardStatusFilter) {
          return false;
        }
        return true;
      });
  },

  getStandardStatus(row = {}) {
    return this.getStandardWorkflow(row).workflowStatus || '待通过';
  },

  loadStandardWorkflowState() {
    try { return JSON.parse(localStorage.getItem('pos_demo_qa_standard_workflow') || '{}'); }
    catch (error) { return {}; }
  },

  getStandardWorkflow(row = {}) {
    const key = row.forcePassRows ? row.id : (row.storeCode || row.storeName || '');
    const saved = this.loadStandardWorkflowState()[key] || {};
    const workflowStatus = saved.workflowStatus || (!row.forcePassRows && this.approvedStandardStoreCodes.has(row.storeCode) ? '已通过' : '待通过');
    const currentOwnerType = saved.currentOwnerType || (workflowStatus === '营业担当处理中' ? 'sales' : workflowStatus === '已通过' ? 'none' : 'pos');
    return { workflowStatus, currentOwnerType, ...saved };
  },

  saveStandardWorkflow(row = {}, patch = {}) {
    const key = row.forcePassRows ? row.id : (row.storeCode || row.storeName || '');
    if (!key) return {};
    const state = this.loadStandardWorkflowState();
    state[key] = { ...(state[key] || {}), ...patch };
    localStorage.setItem('pos_demo_qa_standard_workflow', JSON.stringify(state));
    if (patch.workflowStatus === '已通过') {
      if (!HeaderMatching.read().pending[HeaderMatching.doc(row)]) HeaderMatching.stage(row, this.getQaInitialFieldMapping(row), this.getQaFieldMappingFileContext(row).name);
      const posted = this.getStandardPreviewRows(row).map((detail,index) => {
        const product = this.getQaProductFields({...detail,...(this.standardProductEdits.get(`${row.storeCode}:${index}`)||{})},row,index);
        const business = this.getQaBusinessFields(row,Math.max(0,this.standardData.indexOf(row)));
        return {...row,...detail,storeCode:business.tradeCode,storeName:business.tradeName,productCode:product.orionProductCode,productName:product.orionProductName,barcode:product.orionBarcode,customerProductCode:product.customerProductCode,customerProductName:product.customerProductName,customerBarcode:product.customerBarcode,transactionDate:row.transactionDate || row.time || '2026-08-31'};
      });
      if (row.forcePassRows) {
        row.forcePassRows.forEach((source, index) => MatchingRules.commit(source, [posted[index]]));
        const data = MatchingRules.read();
        const sourceIds = new Set(row.forcePassRows.map(source => MatchingRules.identity(source)));
        data.postings = data.postings.filter(posting => posting.documentId !== row.id && !sourceIds.has(posting.documentId));
        data.postings.push({ documentId: row.id, at: new Date().toISOString(), rows: posted });
        MatchingRules.write(data);
      } else MatchingRules.commit(row,posted);
    }
    return state[key];
  },

  getStandardDisplayStatus(status) {
    return ({
      待通过: '待通过',
      营业担当处理中: '驳回待处理',
      POS担当待处理: '待复核',
      已通过: '已通过'
      ,作废: '作废'
    })[status] || status;
  },

  getStandardResponsibility(row = {}) {
    const workflow = this.getStandardWorkflow(row);
    const status = workflow.workflowStatus || '待通过';
    let currentOwnerName = workflow.currentOwnerName;
    const hasOwner = value => Boolean(String(value || '').trim()) && String(value).trim() !== '-';
    if (!hasOwner(currentOwnerName)) {
      if (status === '已通过') currentOwnerName = '系统';
      else if (workflow.currentOwnerType === 'sales') currentOwnerName = [workflow.currentOwnerTeam, row.salesTeam].find(hasOwner) || '营业担当';
      else currentOwnerName = 'POS担当';
    }
    return {
      currentOwnerName,
      currentOwnerType: workflow.currentOwnerType,
      lastOperatorName: workflow.lastOperatorName || workflow.salesSubmittedBy || workflow.rejectedBy || workflow.approvedBy || '系统'
    };
  },

  canSalesHandleStandard(row = {}) {
    const workflow = this.getStandardWorkflow(row);
    return !this.isPosActor()
      && this.hasQaPermission('标准POS表', '编辑')
      && workflow.workflowStatus === '营业担当处理中'
      && workflow.currentOwnerType === 'sales'
      && (workflow.currentOwnerTeam || row.salesTeam) === Store.getState().team;
  },

  canEditStandard(row = {}) {
    const status = this.getStandardStatus(row);
    if (this.isPosActor()) {
      return this.hasQaPermission('标准POS表', '编辑') && ['待通过', 'POS担当待处理'].includes(status);
    }
    return this.canSalesHandleStandard(row);
  },

  canSelectStandard(row = {}) {
    const status = this.getStandardStatus(row);
    if (this.isPosActor()) return this.hasQaPermission('标准POS表', '通过') && ['待通过', 'POS担当待处理'].includes(status);
    return this.canSalesHandleStandard(row) && this.hasQaPermission('标准POS表', '提交复核');
  },

  getStandardActions(row = {}, index = '') {
    const status = this.getStandardStatus(row);
    const buttons = [];
    if (this.isPosActor() && ['待通过', 'POS担当待处理'].includes(status)) {
      if (this.hasQaPermission('标准POS表', '驳回')) {
        buttons.push({ action: 'reject-standard', title: status === 'POS担当待处理' ? '再次驳回' : '驳回', icon: 'fa-solid fa-reply', className: 'text-red-500 hover:bg-red-50' });
      }
      if (this.hasQaPermission('标准POS表', '通过')) {
        buttons.push({ action: 'approve-standard', title: '通过', icon: 'fa-solid fa-check', className: 'text-green-600 hover:bg-green-50' });
      }
    } else if (!this.isPosActor() && this.canSalesHandleStandard(row) && this.hasQaPermission('标准POS表', '提交复核')) {
      buttons.push({ action: 'submit-standard-review', title: '提交POS复核', icon: 'fa-solid fa-check', className: 'text-green-600 hover:bg-green-50' });
    }
    return { canEdit: this.canEditStandard(row), buttons, index };
  },

  updateStandardStatus(row = {}, status, patch = {}) {
    const actor = Store.getState();
    const responsibility = status === '营业担当处理中'
      ? { currentOwnerType: 'sales', currentOwnerName: row.salesTeam || '-', currentOwnerTeam: row.salesTeam || '' }
      : status === '作废'
        ? { currentOwnerType: 'none', currentOwnerName: '无', currentOwnerTeam: '' }
      : status === '已通过'
        ? { currentOwnerType: 'system', currentOwnerName: '系统', currentOwnerTeam: '' }
        : { currentOwnerType: 'pos', currentOwnerName: 'POS担当', currentOwnerTeam: '' };
    return this.saveStandardWorkflow(row, {
      workflowStatus: status,
      ...responsibility,
      lastOperatorName: actor.userName || '系统',
      lastOperatorRole: actor.userRole || '系统',
      lastAction: status === '营业担当处理中' ? '驳回' : status === 'POS担当待处理' ? '提交复核' : status === '已通过' ? '通过' : '状态更新',
      lastOperatedAt: new Date().toLocaleString(),
      ...patch
    });
  },

  renderStandardStatusBadge(row = {}) {
    const status = this.getStandardStatus(row);
    const displayStatus = this.getStandardDisplayStatus(status);
    const className = status === '作废' ? 'bg-red-50 text-red-600 border-red-100'
      : status === '已通过' ? 'bg-green-50 text-green-700 border-green-100'
      : status === '营业担当处理中' ? 'bg-blue-50 text-brand border-blue-100'
      : status === 'POS担当待处理' ? 'bg-violet-50 text-violet-700 border-violet-100'
      : 'bg-amber-50 text-amber-700 border-amber-100';
    return `<span class="inline-flex h-6 min-w-[56px] items-center justify-center whitespace-nowrap rounded-full border px-2 text-xs font-semibold leading-none ${className}">${displayStatus}</span>`;
  },

  getCurrentQaActorType() {
    const state = typeof Store !== 'undefined' ? Store.getState() : {};
    const roleName = state.userRole || '';
    const userName = state.userName || '';
    const roleByName = typeof SettingsView !== 'undefined'
      ? SettingsView.roles?.find((role) => role.name === roleName)
      : null;
    if (roleByName?.dataScope === '全部数据') return 'pos';
    if (roleByName?.dataScope === '按组织范围') return 'sales';
    if (/POS|系统管理员|管理员/.test(roleName)) return 'pos';
    const matchedUser = typeof SettingsView !== 'undefined'
      ? SettingsView.users?.find((user) => user.role === roleName || user.name === userName || user.name?.startsWith(userName))
      : null;
    const matchedRole = typeof SettingsView !== 'undefined'
      ? SettingsView.roles?.find((role) => role.name === matchedUser?.role)
      : null;
    if (matchedRole?.dataScope === '全部数据') return 'pos';
    if (matchedRole?.dataScope === '按组织范围') return 'sales';
    return 'sales';
  },

  isPosActor() {
    return this.getCurrentQaActorType() === 'pos';
  },

  hasFullDataScope() {
    const actor = Store?.getState?.() || {};
    if (actor.isAdmin || actor.team === '全部数据') return true;
    const role = typeof SettingsView !== 'undefined'
      ? SettingsView.roles?.find((item) => item.name === actor.userRole)
      : null;
    return role?.dataScope === '全部数据';
  },

  hasQaPermission(child, action) {
    return typeof SettingsView !== 'undefined'
      && SettingsView.hasCurrentPermission('质量检查', child, action);
  },

  getExceptionStatus(row) {
    if (row?.exceptionResolutionStatus === '已解决') return '已解决';
    if (row?.workflowStatus) return row.workflowStatus;
    if (this.rejectedStoreCodes.has(row.storeCode)) return '营业担当处理中';
    return '待处理';
  },

  getExceptionStatusBadge(status) {
    const classMap = {
      待处理: 'bg-orange-50 text-orange-600 border-orange-100',
      营业担当处理中: 'bg-blue-50 text-brand border-blue-100',
      POS担当待处理: 'bg-violet-50 text-violet-700 border-violet-100',
      已通过: 'bg-green-50 text-green-700 border-green-100'
      ,作废: 'bg-red-50 text-red-600 border-red-100'
      ,已解决: 'bg-green-50 text-green-700 border-green-100'
      ,待整单通过: 'bg-cyan-50 text-cyan-700 border-cyan-100'
    };
    const displayStatus = this.getExceptionDisplayStatus(status);
    return `<span class="inline-flex h-6 min-w-[72px] items-center justify-center rounded-full border px-2 text-xs font-semibold whitespace-nowrap ${classMap[status] || classMap.待处理}">${displayStatus}</span>`;
  },

  getExceptionDisplayStatus(status) {
    return ({
      待处理: '待处理',
      营业担当处理中: '驳回待处理',
      POS担当待处理: '待复核'
      ,作废: '作废'
    })[status] || status;
  },

  getExceptionResponsibility(row = {}) {
    const status = this.getExceptionStatus(row);
    if (status === '待处理') return { currentOwnerType: 'pos', currentOwnerName: 'POS担当', lastOperatorName: '系统' };
    if (status === '营业担当处理中') {
      const assignee = this.getRejectAssignee(row.currentOwnerTeam || this.getRejectTeam(row));
      return {
        currentOwnerType: 'sales',
        currentOwnerName: row.currentOwnerUserName || assignee.user,
        lastOperatorName: row.uploadUser || row.uploader || row.provider || assignee.user
      };
    }
    if (status === 'POS担当待处理') return {
      currentOwnerType: 'pos',
      currentOwnerName: 'POS担当',
      lastOperatorName: row.salesSubmittedBy || row.lastOperatorName || '营业担当'
    };
    return { currentOwnerType: 'system', currentOwnerName: '系统', lastOperatorName: row.approvedBy || row.lastOperatorName || '系统' };
  },

  hasExceptionEditPermission() {
    if (this.isPosActor()) return true;
    const role = typeof SettingsView !== 'undefined' ? SettingsView.roles?.find((item) => item.name === Store.getState().userRole) : null;
    return Boolean(role?.functions?.some((permission) => permission === '质量检查/异常数据:编辑'));
  },

  canSalesHandleException(row = {}) {
    const responsibility = this.getExceptionResponsibility(row);
    return !this.isPosActor() && this.hasExceptionEditPermission()
      && this.getExceptionStatus(row) === '营业担当处理中'
      && responsibility.currentOwnerType === 'sales'
      && (row.currentOwnerTeam || this.getRejectTeam(row)) === Store.getState().team;
  },

  getExceptionActions(row = {}) {
    const status = this.getExceptionStatus(row);
    const isPos = this.isPosActor();
    if (status === '已通过' || status === '已解决') {
      return { canEdit: false, buttons: [] };
    }
    if (isPos && status === '待处理') {
      return {
        canEdit: this.hasQaPermission('异常数据', '编辑'),
        buttons: [
          ...(this.hasQaPermission('异常数据', '驳回') ? [{ action: 'reject', title: '驳回给营业', icon: 'fa-solid fa-reply', className: 'text-red-500 hover:bg-red-50' }] : []),
          ...(QAForcePass.visible() && QAForcePass.allowed(row) ? [{ action: 'force-pass', label: '通过', title: '通过', icon: 'fa-solid fa-check', className: 'text-green-600 hover:bg-green-50' }] : [])
        ]
      };
    }
    if (isPos && status === '营业担当处理中') {
      return {
        canEdit: false,
        buttons: []
      };
    }
    if (isPos && status === 'POS担当待处理') {
      return {
        canEdit: this.hasQaPermission('异常数据', '编辑'),
        buttons: [
          ...(this.hasQaPermission('异常数据', '驳回') ? [{ action: 'reject', title: '再次驳回给营业', icon: 'fa-solid fa-reply', className: 'text-red-500 hover:bg-red-50' }] : []),
          ...(this.hasQaPermission('异常数据', '通过') ? [{ action: 'approve', label: '复核通过', title: '复核通过', icon: 'fa-solid fa-check', className: 'text-green-600 hover:bg-green-50' }] : [])
        ]
      };
    }
    if (!isPos && this.canSalesHandleException(row)) {
      return {
        canEdit: true,
        buttons: this.hasQaPermission('异常数据', '提交复核') ? [
          { action: 'submit-sales-result', title: '通过', icon: 'fa-solid fa-check', className: 'text-green-600 hover:bg-green-50' }
        ] : []
      };
    }
    return { canEdit: false, buttons: [] };
  },

  getQaMappingFields() {
    return HeaderMatching.fields.map(([key,name,aliases])=>({key,name,required:false,
      types: ['quantity'].includes(key)?['number']:['amount','cost','unitPrice'].includes(key)?['money','number']:key==='barcode69'?['barcode']:['customerStoreNo','storeCode','customerProductCode'].includes(key)?['code']:['text'],
      aliases:[name,...aliases]}));
  },

  getQaFieldMappingFileContext(row = {}) {
    const standardIndex = this.standardData.findIndex((item) => item.storeCode === row.storeCode || item.storeName === row.storeName);
    const sourceIndex = standardIndex >= 0 ? standardIndex : 0;
    const exceptionRows = this.data.filter((item) => item.storeCode === row.storeCode || item.storeName === row.storeName);
    return {
      key: this.getStandardSourceFileName(sourceIndex, row),
      name: this.getStandardSourceFileName(sourceIndex, row),
      sourceIndex,
      scope: this.standardData.includes(row) ? 'standard' : 'exception',
      rows: exceptionRows.length ? exceptionRows : [row]
    };
  },

  loadQaFieldMappings() {
    if (this.fieldMappings) return this.fieldMappings;
    try { this.fieldMappings = JSON.parse(localStorage.getItem('pos_demo_qa_field_mappings_v1') || '{}'); }
    catch (error) { this.fieldMappings = {}; }
    return this.fieldMappings;
  },

  saveQaFieldMappings() {
    localStorage.setItem('pos_demo_qa_field_mappings_v1', JSON.stringify(this.fieldMappings || {}));
  },

  getQaRawHeaders(row = {}) {
    if (Array.isArray(row.rawHeaders)) return row.rawHeaders;
    if (row.rawRecord) return Object.keys(row.rawRecord);
    const preferred = ['门店编号', '门店', '商品名称', 'Barcode', '销量', '含税销售额', '成本金额'];
    const anomaly = String(row.aiJudgment || row.conflictType || '');
    if (/产品名称/.test(anomaly)) preferred.splice(preferred.indexOf('商品名称'), 1, '品名');
    if (/数量/.test(anomaly)) preferred.splice(preferred.indexOf('销量'), 1, '销售数');
    return preferred;
  },

  getQaRawHeaderType(header = '') {
    const name = String(header).trim();
    if (/条形码|barcode|69码/i.test(name)) return 'barcode';
    if (/金额|销售额|成本|价格|单价|含税|小计|实收/i.test(name)) return 'money';
    if (/数量|销量|销售数|件数|个数/i.test(name)) return 'number';
    if (/编码|编号|门店号|代码|code|sku/i.test(name)) return 'code';
    return 'text';
  },

  isQaMappingTypeCompatible(field, header = '') {
    if (!header) return true;
    const headerType = this.getQaRawHeaderType(header);
    return (field.types || ['text']).includes(headerType);
  },

  getQaInitialFieldMapping(row = {}) {
    const staged = HeaderMatching.read().pending[HeaderMatching.doc(row)];
    if (staged) return staged.mapping;
    const context = this.getQaFieldMappingFileContext(row);
    const saved = this.loadQaFieldMappings()[context.key];
    if (saved?.mapping) {
      return Object.fromEntries(this.getQaMappingFields().map((field) => [field.key, saved.mapping[field.key] || '']));
    }
    const headers = this.getQaRawHeaders(row);
    const resolved = HeaderMatching.resolve(row, headers);
    if (resolved?.mapping) return resolved.mapping;
    if (resolved?.conflict) return Object.fromEntries(this.getQaMappingFields().map(f=>[f.key,'']));
    return Object.fromEntries(this.getQaMappingFields().map((field, index) => {
      const matched = field.aliases.find((alias) => headers.includes(alias)) || '';
      return [field.key, matched];
    }));
  },

  appendQaFieldMappingLog(context, beforeMapping, afterMapping, summary, result = '成功') {
    const state = Store.getState();
    const fields = this.getQaMappingFields();
    const describe = (mapping) => fields.map((field) => `${field.name}→${mapping[field.key] || '未匹配'}`).join('；');
    let logs = [];
    try { logs = JSON.parse(localStorage.getItem('pos_demo_qa_field_mapping_logs_v1') || '[]'); }
    catch (error) { logs = []; }
    logs.unshift({
      id: `qa-mapping-log-${Date.now()}`,
      time: new Date().toLocaleString('zh-CN', { hour12: false }).replaceAll('/', '-'),
      user: state.userName || '-', account: state.account || '-', module: '质量检查', action: '调整字段映射',
      target: `文件 ${context.name}`,
      detail: `调整当前文件字段映射并重新检查全部数据；${summary}`,
      before: describe(beforeMapping), after: describe(afterMapping),
      ip: '127.0.0.1', device: `${navigator.platform || 'Web'} / Chrome`, result
    });
    localStorage.setItem('pos_demo_qa_field_mapping_logs_v1', JSON.stringify(logs.slice(0, 100)));
  },

  openQaFieldMappingDialog(row, draftMapping = null) {
    if (!row || !this.hasQaPermission('异常数据', '调整字段映射')) {
      Dialog.toast('当前账号无调整字段映射权限', 'warning');
      return;
    }
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const context = this.getQaFieldMappingFileContext(row);
    const fields = this.getQaMappingFields();
    const headers = this.getQaRawHeaders(row);
    const headerResult = HeaderMatching.resolve(row, headers);
    if (headerResult?.conflict) Dialog.toast('命中多套表头规则，请人工确认本次字段映射', 'warning');
    const originalMapping = this.getQaInitialFieldMapping(row);
    const mapping = draftMapping ? { ...draftMapping } : { ...originalMapping };
    const renderRows = () => fields.map((field) => {
      const value = mapping[field.key] || '';
      const compatibleHeaders = headers.filter((header) => this.isQaMappingTypeCompatible(field, header));
      return `<tr data-mapping-row="${this.escapeHtml(field.key)}" class="border-b border-gray-100">
        <td class="w-1/2 px-5 py-4"><div class="font-semibold text-[#1d2129]">${this.escapeHtml(field.name)}</div></td>
        <td class="w-1/2 px-5 py-4"><select class="qa-mapping-select w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none" data-field-key="${this.escapeHtml(field.key)}"><option value="">未匹配</option>${compatibleHeaders.map((header) => `<option value="${this.escapeHtml(header)}" ${header === value ? 'selected' : ''}>${this.escapeHtml(header)}</option>`).join('')}</select><p class="qa-mapping-error mt-1 hidden text-xs text-red-500"></p></td>
      </tr>`;
    }).join('');
    const business = this.getQaBusinessFields(row, context.sourceIndex);
    overlay.innerHTML = `<div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-6"><div class="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><header class="flex items-start justify-between border-b border-gray-100 px-6 py-5"><div><h3 class="text-lg font-bold text-[#1d2129]">调整字段映射</h3><button type="button" id="qa-mapping-trade-preview" class="mt-1 inline-flex max-w-[560px] items-center gap-1.5 truncate text-sm font-medium text-brand hover:underline" title="预览 ${this.escapeHtml(business.tradeName || '')}"><i class="fa-regular fa-eye text-xs"></i><span class="truncate">${this.escapeHtml(business.tradeName || '未匹配交易处')}</span></button></div><button id="qa-mapping-close" class="h-8 w-8 rounded-lg text-[#86909c] hover:bg-gray-100"><i class="fa-solid fa-xmark"></i></button></header><div class="min-h-0 flex-1 overflow-auto px-6 py-4"><table class="w-full table-fixed text-left"><thead class="sticky top-0 z-10 bg-[#f7f8fa] text-sm"><tr><th class="w-1/2 px-5 py-3">标准字段</th><th class="w-1/2 px-5 py-3">原始文件字段</th></tr></thead><tbody id="qa-mapping-tbody">${renderRows()}</tbody></table></div><footer class="flex items-center justify-end border-t border-gray-100 px-6 py-4"><div class="flex gap-3"><button id="qa-mapping-cancel" class="rounded-lg bg-gray-100 px-4 py-2 text-sm">取消</button><button id="qa-mapping-save" class="rounded-lg bg-brand px-4 py-2 text-sm text-white shadow-sm">保存并重新检查</button></div></footer></div></div>`;
    const close = () => { overlay.innerHTML = ''; };
    const bindRows = () => {
      overlay.querySelectorAll('.qa-mapping-select').forEach((select) => select.addEventListener('change', () => {
        mapping[select.dataset.fieldKey] = select.value;
        overlay.querySelector('#qa-mapping-tbody').innerHTML = renderRows();
        bindRows();
      }));
    };
    bindRows();
    overlay.querySelector('#qa-mapping-close')?.addEventListener('click', close);
    overlay.querySelector('#qa-mapping-cancel')?.addEventListener('click', close);
    const tradePreviewButton = overlay.querySelector('#qa-mapping-trade-preview');
    if (!business.tradeName || business.tradeName === '-') {
      tradePreviewButton.disabled = true;
      tradePreviewButton.classList.add('cursor-not-allowed', 'text-[#86909c]');
    } else {
      tradePreviewButton.addEventListener('click', () => {
        this.openExceptionOriginalPreview(row, () => this.openQaFieldMappingDialog(row, mapping));
      });
    }
    overlay.querySelector('#qa-mapping-save')?.addEventListener('click', () => {
      const selected = Object.values(mapping).filter(Boolean);
      const duplicates = [...new Set(selected.filter((value, index) => selected.indexOf(value) !== index))];
      overlay.querySelectorAll('.qa-mapping-error').forEach((item) => item.classList.add('hidden'));
      if (duplicates.length) {
        fields.forEach((field) => {
          if (!duplicates.includes(mapping[field.key])) return;
          const message = overlay.querySelector(`[data-mapping-row="${field.key}"] .qa-mapping-error`);
          if (message) { message.textContent = `“${mapping[field.key]}”已被其他标准字段使用`; message.classList.remove('hidden'); }
        });
        Dialog.toast('原始字段与标准字段必须严格一对一，请处理重复映射', 'warning');
        return;
      }
      const incompatible = fields.filter((field) => mapping[field.key] && !this.isQaMappingTypeCompatible(field, mapping[field.key]));
      if (incompatible.length) {
        incompatible.forEach((field) => {
          const message = overlay.querySelector(`[data-mapping-row="${field.key}"] .qa-mapping-error`);
          if (message) {
            message.textContent = `“${mapping[field.key]}”与${field.name}的数据类型不兼容`;
            message.classList.remove('hidden');
          }
        });
        Dialog.toast('存在数据类型不兼容的字段映射，请调整后保存', 'warning');
        return;
      }
      const changed = fields.some((field) => (mapping[field.key] || '') !== (originalMapping[field.key] || ''));
      if (!changed) { Dialog.toast('映射关系未修改', 'warning'); return; }
      const missing = [];
      const saveButton = overlay.querySelector('#qa-mapping-save');
      saveButton.disabled = true;
      saveButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2"></i>正在重新检查当前文件…';
      window.setTimeout(() => {
        const actor = Store.getState();
        const checkedAt = new Date().toLocaleString();
        context.rows.forEach((item) => Object.assign(item, {
          fieldMappingVersion: Date.now(), mappingRecheckedAt: checkedAt,
          lastOperatorName: actor.userName || '系统', lastAction: '调整字段映射并重新检查',
          aiJudgment: missing.length ? `标准字段缺失：${missing.map((field) => field.name).join('、')}` : '已按调整后的字段映射重新提取并完成质量检查',
          conflictType: missing.length ? '标准字段缺失' : item.conflictType
        }));
        const resolvedIds = missing.length ? [] : context.rows.map((item) => item.id).filter(Boolean);
        this.loadQaFieldMappings()[context.key] = {
          mapping: { ...mapping }, updatedAt: checkedAt, updatedBy: actor.userName || '系统', resolvedIds,
          recheckSummary: { total: Math.max(context.rows.length * 50, context.rows.length), remaining: missing.length }
        };
        this.saveQaFieldMappings();
        const mappingTargets = [...context.rows, row];
        const standard = this.standardData.find(item => item.storeCode === row.storeCode);
        if (standard) mappingTargets.push(standard);
        mappingTargets.forEach(item => HeaderMatching.stage(item, mapping, context.name));
        this.saveWorkflowState();
        const total = Math.max(context.rows.length * 50, 1);
        const resolved = missing.length ? Math.max(0, context.rows.length - missing.length) : context.rows.length;
        const remaining = missing.length;
        const summary = `共处理 ${total} 条，解决 ${resolved} 条异常，新增 0 条异常，剩余 ${remaining} 条异常`;
        this.appendQaFieldMappingLog(context, originalMapping, mapping, summary);
        if (!missing.length) {
          const resolvedSet = new Set(resolvedIds);
          this.data = this.data.filter((item) => !resolvedSet.has(item.id));
        }
        close();
        context.scope === 'standard' ? this.renderStandardTable() : this.renderExceptionTable();
        Dialog.show({
          title: '重新检查完成',
          content: `<div class="space-y-3"><p>${this.escapeHtml(summary)}</p><p class="text-xs text-[#86909c]">字段映射仅对当前文件生效。${remaining ? '未匹配的必填标准字段已生成“标准字段缺失”异常。' : (context.scope === 'standard' ? '当前标准POS文件已按新映射完成重新检查。' : '已解决异常已移出异常列表，合格数据同步进入标准POS表。')}</p></div>`,
          confirmText: remaining ? '查看剩余异常' : '关闭'
        });
      }, 700);
    });
  },

  canSelectExceptionRow(row = {}) {
    const status = this.getExceptionStatus(row);
    const isPos = this.isPosActor();
    // “驳回待处理”支持按产品勾选并批量提交，是否可提交由当前状态的功能权限控制。
    if (status === '营业担当处理中') return this.hasQaPermission('异常数据', '提交复核');
    if (isPos) return status === '待处理' || status === 'POS担当待处理';
    return this.canSalesHandleException(row);
  },

  getExceptionSelectionReason(row = {}) {
    const status = this.getExceptionStatus(row);
    if (this.canSelectExceptionRow(row)) return status === '营业担当处理中' ? '可选择后批量提交' : '可选择后点击通过';
    if (status === '营业担当处理中' && this.isPosActor()) return '等待营业担当处理';
    if (status === '待处理' && !this.isPosActor()) return '等待POS担当处理';
    if (status === 'POS担当待处理' && !this.isPosActor()) return '等待POS担当复核';
    if (status === '已通过') return '已通过，仅可查看';
    return '当前账号不可处理该状态';
  },

  updateExceptionStoreStatus(row, status, patch = {}) {
    const actor = Store.getState();
    const responsibilityPatch = status === '营业担当处理中'
      ? { currentOwnerType: 'sales', currentOwnerName: this.getRejectTeam(row), currentOwnerTeam: this.getRejectTeam(row) }
      : status === 'POS担当待处理'
        ? { currentOwnerType: 'pos', currentOwnerName: 'POS担当', currentOwnerTeam: '' }
        : status === '作废'
          ? { currentOwnerType: 'none', currentOwnerName: '无', currentOwnerTeam: '' }
        : status === '已通过'
          ? { currentOwnerType: 'system', currentOwnerName: '系统', currentOwnerTeam: '' }
          : { currentOwnerType: 'pos', currentOwnerName: 'POS担当', currentOwnerTeam: '' };
    this.data.forEach((item) => {
      const sameStore = row.storeCode
        ? item.storeCode === row.storeCode
        : item.id === row.id;
      if (!sameStore) return;
      item.workflowStatus = status;
      Object.assign(item, responsibilityPatch, {
        lastOperatorName: actor.userName || '系统', lastOperatorRole: actor.userRole || '系统',
        lastAction: status === '营业担当处理中' ? '驳回' : status === 'POS担当待处理' ? '提交处理结果' : status === '已通过' ? '通过' : '状态更新',
        lastOperatedAt: new Date().toLocaleString()
      }, patch);
    });
    if (status === '已通过') {
      const standardRow = this.standardData.find((item) => item.storeCode === row.storeCode || item.storeName === row.storeName);
      const posted = this.data.filter(item => row.storeCode ? item.storeCode===row.storeCode : item.id===row.id).map((item,index)=>{
        const business=this.getQaBusinessFields(item,index), product=this.getQaProductFields(item,item,index);
        return {...item,storeCode:business.tradeCode,storeName:business.tradeName,productCode:product.orionProductCode,productName:product.orionProductName,barcode:product.orionBarcode,customerBarcode:product.customerBarcode,customerProductName:product.customerProductName};
      });
      this.data.filter(item => row.storeCode ? item.storeCode===row.storeCode : item.id===row.id).forEach((item,index)=>MatchingRules.commit(item,[posted[index]]));
      if (standardRow) this.updateStandardStatus(standardRow, '已通过', patch);
    }
    this.saveRejectedStandardRows();
    this.saveWorkflowState();
  },

  confirmExceptionApproval(rows = []) {
    const selectedRows = rows.filter(Boolean);
    if (!selectedRows.length || typeof Dialog === 'undefined') return;
    Dialog.show({
      title: '复核通过确认',
      content: '<p>确认将该产品单据复核通过。仅当门店全部异常问题已解决且复核通过后，该门店数据才会流向标准 POS 表。</p>',
      confirmText: '确认复核通过',
      cancelText: '取消',
      onConfirm: () => {
        const handledStores = new Set();
        selectedRows.forEach((row) => {
          const storeKey = row.storeCode || row.storeName || row.id;
          if (handledStores.has(storeKey)) return;
          handledStores.add(storeKey);
          this.updateExceptionStoreStatus(row, '已通过', {
            approvedBy: Store.getState().userName || 'POS担当',
            approvedAt: new Date().toLocaleString()
          });
        });
        this.renderExceptionTable();
        setTimeout(() => Dialog.toast(`已复核通过 ${selectedRows.length} 条产品单据`, 'success'), 0);
      }
    });
  },

  confirmRejectedExceptionSubmit(rows = []) {
    const selectedRows = rows.filter(Boolean);
    if (!selectedRows.length || typeof Dialog === 'undefined') return;
    Dialog.show({
      title: '提交确认',
      content: `<p>确认提交已选择的 ${selectedRows.length} 条产品单据至 POS担当复核吗？</p>`,
      confirmText: '确认提交',
      cancelText: '取消',
      onConfirm: () => {
        const handledStores = new Set();
        selectedRows.forEach((row) => {
          const storeKey = row.storeCode || row.storeName || row.id;
          if (handledStores.has(storeKey)) return;
          handledStores.add(storeKey);
          this.updateExceptionStoreStatus(row, 'POS担当待处理', {
            salesSubmittedBy: Store.getState().userName || '营业担当',
            salesSubmittedAt: new Date().toLocaleString()
          });
        });
        this.renderExceptionTable();
        setTimeout(() => Dialog.toast(`已提交 ${selectedRows.length} 条产品单据至 POS担当复核`, 'success'), 0);
      }
    });
  },

  getRejectTeam(row) {
    const matched = this.standardData.find((item) => item.storeCode === row.storeCode);
    return matched?.salesTeam || `${row.acc || '营业'} Team`;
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

  getExceptionBatchKey(row = {}) { return QAForcePass.key(row); },

  getExceptionBatchRows(rowOrKey = {}) {
    const key = typeof rowOrKey === 'string' ? rowOrKey : this.getExceptionBatchKey(rowOrKey);
    return this.data.filter((item) => this.getExceptionBatchKey(item) === key);
  },

  getExceptionBatchSummary(row = {}) {
    const rows = this.getExceptionBatchRows(row);
    const unresolvedRows = rows.filter((item) => item.exceptionResolutionStatus !== '已解决' && item.workflowStatus !== '已通过');
    const statuses = unresolvedRows.map((item) => this.getExceptionStatus(item));
    const status = statuses.length > 0 && statuses.every(item => item === '作废')
      ? '作废'
      : unresolvedRows.length === 0
      ? '待整单通过'
      : statuses.includes('POS担当待处理')
        ? 'POS担当待处理'
        : statuses.includes('营业担当处理中')
          ? '营业担当处理中'
          : '待处理';
    const owners = [...new Set(unresolvedRows.map((item) => this.getExceptionResponsibility(item).currentOwnerName).filter((name) => name && name !== '-'))];
    const operators = [...new Set(unresolvedRows.map((item) => this.getExceptionResponsibility(item).lastOperatorName).filter((name) => name && name !== '-'))];
    return {
      rows,
      unresolvedRows,
      unresolvedCount: unresolvedRows.length,
      status,
      currentOwnerName: unresolvedRows.length ? (owners.join('、') || 'POS担当') : 'POS担当',
      lastOperatorName: operators.join('、') || '系统'
    };
  },

  getExceptionDescription(row) {
    return String(row.remark || row.aiJudgment || row.abnormalDescription || '').trim();
  },

  getExceptionDescriptionOptions() {
    const tab = this.activeQaStatusTab.exception || '';
    return [...new Set(this.data.filter(row =>
      this.getExceptionStatus(row) !== '已通过' &&
      row.exceptionResolutionStatus !== '已解决' &&
      (!tab || this.getExceptionDisplayStatus(this.getExceptionStatus(row)) === tab) &&
      (this.isPosActor() || this.getRejectTeam(row) === Store.getState().team)
    ).map(row => this.getExceptionDescription(row)).filter(value => value && value !== '-'))];
  },

  syncExceptionDescriptionOptions() {
    const options = this.getExceptionDescriptionOptions();
    if (this.exceptionTypeFilter && !options.includes(this.exceptionTypeFilter)) this.exceptionTypeFilter = '';
    const menu = document.getElementById('qa-exception-type-dropdown');
    if (menu) {
      menu.innerHTML = ['', ...options].map(value => `<button type="button" class="qa-exception-type-option w-full text-left px-2 py-1.5 hover:bg-gray-50 rounded text-sm text-[#4e5969]" data-value="${this.escapeHtml(value)}">${this.escapeHtml(value || '全部')}</button>`).join('');
      menu.querySelectorAll('button').forEach(button => {
        button.onclick = () => {
          this.exceptionTypeFilter = button.dataset.value;
          const label = document.getElementById('qa-exception-type-select-label');
          if (label) { label.textContent = this.exceptionTypeFilter || '全部'; label.title = this.exceptionTypeFilter || '全部'; }
          menu.classList.add('hidden');
        };
      });
    }
    const label = document.getElementById('qa-exception-type-select-label');
    if (label) { label.textContent = this.exceptionTypeFilter || '全部'; label.title = this.exceptionTypeFilter || '全部'; }
  },

  getFilteredExceptionData({ includeResolved = false, ignoreStatus = false } = {}) {
    // 异常页签只展示尚未闭环的数据。复核通过后数据进入标准 POS 表，
    // 内部保留“已通过”用于审计，但不再作为异常列表的页面状态。
    let filteredData = this.data.filter((row) => this.getExceptionStatus(row) !== '已通过' && (includeResolved || row.exceptionResolutionStatus !== '已解决'));
    if (!this.statusFilter && !ignoreStatus) {
      filteredData = filteredData.filter((row) => this.allStatusSelections.exception.includes(this.getExceptionDisplayStatus(this.getExceptionStatus(row))));
    }
    filteredData = filteredData.filter((row, index) => this.matchesQaPeriodFilters(row, index, 'exception'));
    if (this.exceptionTypeFilter) {
      filteredData = filteredData.filter((row) => this.getExceptionDescription(row) === this.exceptionTypeFilter);
    }
    
    if (this.statusFilter && !ignoreStatus) {
      filteredData = filteredData.filter(row => this.getExceptionDisplayStatus(this.getExceptionStatus(row)) === this.statusFilter);
    }
    filteredData = filteredData.filter(row => this.matchesQaSearch(row));
    if (!this.isPosActor()) {
      const team = Store.getState().team;
      filteredData = filteredData.filter((row) => this.getRejectTeam(row) === team);
    }
    return filteredData.filter(row => this.matchesExceptionCompoundFilters(row));
  },

  getGroupedExceptionRows(rows = []) {
    const groups = new Map();
    rows.forEach((row) => {
      const key = QAForcePass.key(row);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    });

    return Array.from(groups.values()).map((items) => {
      const first = items[0] || {};
      const matched = this.standardData.find((item) => item.storeCode === first.storeCode || item.storeName === first.storeName) || {};
      const typeCounts = items.reduce((acc, item) => {
        const type = item.conflictType || '异常';
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {});
      const mainType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || first.conflictType || '-';
      return {
        ...first,
        exceptionCount: items.length,
        mainConflictType: mainType,
        aiJudgment: first.aiJudgment || '-',
        salesTeam: matched.salesTeam || this.getRejectTeam(first),
        region: matched.region || `${first.acc || '所属'}区域`,
        salesOffice: matched.salesOffice || '-',
        dealer: matched.dealer || first.dealer || '-',
        representativeId: first.id,
        batchSummary: this.getExceptionBatchSummary(first)
      };
    });
  },

  renderExceptionDetailRows(filteredData) {
    return filteredData.map(row => {
      const conflictType = row.conflictType || '';
      const aiJudgment = row.aiJudgment || '';
      const status = this.getExceptionStatus(row);
      const selectable = this.canSelectExceptionRow(row);
      const responsibility = this.getExceptionResponsibility(row);
      return `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3"><input type="checkbox" class="row-cb-qa rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40" value="${row.id}" data-status="${status}" title="${this.getExceptionSelectionReason(row)}" ${selectable ? '' : 'disabled'}></td>
          ${this.renderQaEditableCell('yearMonth', row.yearMonth || '-', 'px-4 py-3 whitespace-nowrap')}
          ${this.renderQaEditableCell('acc', this.getQaAccName(row), 'px-4 py-3 max-w-[120px] truncate', this.getQaAccName(row))}
          ${this.renderQaEditableCell('dealer', row.dealer || '-', 'px-4 py-3 max-w-[140px] truncate', row.dealer || '')}
          ${this.renderQaEditableCell('storeCode', row.storeCode || '-', 'px-4 py-3 font-mono text-xs')}
          <td class="px-4 py-3 max-w-[140px]" data-edit-field="storeName" data-edit-value="${row.storeName || ''}">
            <button type="button" class="qa-exception-preview-trigger max-w-full truncate text-brand hover:text-blue-700 hover:underline transition-colors text-left" data-id="${row.id}" title="预览 ${row.storeName || ''}">${row.storeName || '-'}</button>
          </td>
          ${this.renderQaEditableCell('barcode', row.barcode || '-', 'px-4 py-3 font-mono text-xs')}
          ${this.renderQaEditableCell('productName', row.productName || '-', 'px-4 py-3 max-w-xs truncate', row.productName || '')}
          ${this.renderQaEditableCell('quantity', row.quantity || '-', 'px-4 py-3 text-right')}
          ${this.renderQaEditableCell('amount', row.amount ? Number(row.amount).toFixed(2) : '-', 'px-4 py-3 text-right')}
          ${this.renderQaEditableCell('cost', row.cost ? Number(row.cost).toFixed(2) : '-', 'px-4 py-3 text-right')}
          ${this.renderQaEditableCell('retailPrice', row.retailPrice ? Number(row.retailPrice).toFixed(2) : '-', 'px-4 py-3 text-right')}
          <td class="px-4 py-3" data-edit-field="workflowStatus" data-edit-value="${status}">
            ${this.getExceptionStatusBadge(status)}
          </td>
          <td class="px-4 py-3 text-[#4e5969]">${responsibility.lastOperatorName || '-'}</td>
          <td class="px-4 py-3" data-edit-field="conflictType" data-edit-value="${conflictType}">
            <span class="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-700 border border-red-200 whitespace-nowrap">${conflictType}</span>
          </td>
          <td class="px-4 py-3 text-xs max-w-xs truncate" data-edit-field="aiJudgment" data-edit-value="${aiJudgment}" title="${aiJudgment}">${aiJudgment || '-'}</td>
          <td class="px-4 py-3">
            ${this.renderQaActionButtons({ scope: 'exception', id: row.id, row, hideDetail: true })}
          </td>
        </tr>
      `;
    }).join('');
  },

  renderExceptionFileRows(groupedRows) {
    return groupedRows.map((row) => {
      const status = this.getExceptionStatus(row);
      const headquarter = this.getHeadquarter(row);
      const selectable = this.canSelectExceptionRow(row);
      const responsibility = this.getExceptionResponsibility(row);
      return `
        <tr class="hover:bg-slate-50 transition-colors">
          <td class="px-4 py-3"><input type="checkbox" class="row-cb-qa rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40" value="${row.representativeId}" data-status="${status}" title="${this.getExceptionSelectionReason(row)}" ${selectable ? '' : 'disabled'}></td>
          <td class="px-4 py-3" data-edit-field="storeName" data-edit-value="${row.storeName || ''}">
            <button type="button" class="qa-exception-preview-trigger font-medium text-brand flex items-center gap-2 hover:text-blue-700 hover:underline transition-colors text-left" data-id="${row.representativeId}" title="预览 ${row.storeName || ''}">
              <i class="fa-solid fa-store text-brand"></i>
              <span class="truncate max-w-[176px]">${row.storeName || '-'}</span>
            </button>
          </td>
          ${this.renderQaEditableCell('storeCode', row.storeCode || '-', 'px-4 py-3 font-mono text-xs text-[#1d2129]')}
          <td class="px-4 py-3 text-center">
            <span class="inline-flex h-6 min-w-[40px] items-center justify-center rounded-full bg-red-50 px-2 text-xs font-semibold text-red-600">${row.exceptionCount}</span>
          </td>
          <td class="px-4 py-3" data-edit-field="mainConflictType" data-edit-value="${row.mainConflictType || ''}">
            <span class="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-700 border border-red-200 whitespace-nowrap">${row.mainConflictType}</span>
          </td>
          <td class="px-4 py-3 min-w-64" data-edit-field="aiJudgment" data-edit-value="${row.aiJudgment || ''}">
            <div class="max-w-sm truncate" title="${row.aiJudgment || ''}">${row.aiJudgment || '-'}</div>
          </td>
          ${this.renderQaEditableCell('acc', this.getQaAccName(row), 'px-4 py-3 max-w-[120px] truncate', this.getQaAccName(row))}
          ${this.renderQaEditableCell('headquarters', headquarter, 'px-4 py-3 max-w-[160px] truncate', headquarter)}
          ${this.renderQaEditableCell('salesOffice', row.salesOffice, 'px-4 py-3 max-w-[160px] truncate', row.salesOffice)}
          ${this.renderQaEditableCell('dealer', row.dealer, 'px-4 py-3 max-w-[180px] truncate', row.dealer)}
          <td class="px-4 py-3" data-edit-field="workflowStatus" data-edit-value="${status}">
            ${this.getExceptionStatusBadge(status)}
          </td>
          <td class="px-4 py-3 text-[#4e5969]">${responsibility.lastOperatorName || '-'}</td>
          <td class="px-4 py-3">
            ${this.renderQaActionButtons({ scope: 'exception', id: row.representativeId, row })}
          </td>
        </tr>
      `;
    }).join('');
  },

  renderExceptionBatchActionButtons(row = {}) {
    const summary = row.batchSummary || this.getExceptionBatchSummary(row);
    const id = this.escapeHtml(row.representativeId || row.id || '');
    const target = this.data.find((item) => String(item.id) === String(row.representativeId || row.id)) || row;
    const canEdit = this.getExceptionActions(target).canEdit;
    const canPass = this.isPosActor() && this.hasQaPermission('异常数据', '通过') && summary.unresolvedCount === 0;
    const canReject = this.isPosActor() && this.hasQaPermission('异常数据', '驳回')
      && summary.unresolvedCount > 0 && ['待处理', 'POS担当待处理'].includes(summary.status);
    const isRejectedProcessingView = (this.activeQaStatusTab.exception || '') === '驳回待处理';
    if ((this.activeQaStatusTab.exception || '') === '') return `<div class="flex items-center justify-center gap-1">
      ${this.hasQaPermission('异常数据', '单据详情') ? `<button type="button" class="qa-exception-document-detail-trigger px-2 py-1 text-xs rounded text-brand hover:bg-blue-50" data-id="${id}" data-menu-label="单据详情" title="单据详情"><i class="fa-solid fa-list-check"></i></button>` : ''}
    </div>`;
    return `<div class="flex items-center justify-center gap-1">
      ${this.hasQaPermission('异常数据', '单据详情') ? `<button type="button" class="qa-exception-document-detail-trigger px-2 py-1 text-xs rounded text-brand hover:bg-blue-50" data-id="${id}" title="单据详情"><i class="fa-solid fa-list-check"></i></button>` : ''}
      ${canEdit ? `<button type="button" class="qa-inline-edit-trigger px-2 py-1 text-xs rounded text-amber-500 hover:bg-amber-50" data-scope="exception" data-id="${id}" data-menu-label="修改数据" title="修改数据"><i class="fa-regular fa-pen-to-square"></i></button>` : ''}
      ${!isRejectedProcessingView && this.hasQaPermission('异常数据', '调整字段映射') ? `<button type="button" class="qa-field-mapping-trigger px-2 py-1 text-xs rounded text-violet-600 hover:bg-violet-50" data-id="${id}" data-menu-label="字段映射" title="调整字段映射"><i class="fa-solid fa-code-branch"></i></button>` : ''}
      ${!isRejectedProcessingView ? `<button type="button" class="px-2 py-1 text-xs rounded action-btn ${canReject ? 'text-red-500 hover:bg-red-50' : 'text-gray-300 cursor-not-allowed'}" data-action="reject-batch" data-id="${id}" data-menu-label="驳回" title="${canReject ? '驳回该门店未解决异常' : '当前状态不可驳回'}" ${canReject ? '' : 'disabled'}><i class="fa-solid fa-reply"></i></button>` : ''}
      ${QAForcePass.visible() ? (QAForcePass.allowed(target) ? `<button type="button" class="px-2 py-1 text-xs rounded action-btn text-green-600" data-action="force-pass" data-id="${id}" data-menu-label="通过" title="通过">通过</button>` : '') : `<button type="button" class="px-2 py-1 text-xs rounded action-btn ${canPass ? 'text-green-600 hover:bg-green-50' : 'text-gray-300 cursor-not-allowed'}" data-action="approve-batch" data-id="${id}" data-menu-label="复核通过" title="${canPass ? '整单复核通过并流入标准POS表' : `仍有${summary.unresolvedCount}条未解决异常`}" ${canPass ? '' : 'disabled'}><i class="fa-solid fa-check-double"></i></button>`}
      ${['待处理', '待复核'].includes(this.activeQaStatusTab.exception || '') && this.hasQaPermission('异常数据', '作废') ? `<button type="button" class="qa-business-void-trigger px-2 py-1 text-xs rounded text-red-500 hover:bg-red-50" data-scope="exception" data-id="${id}" data-menu-label="作废" title="作废"><i class="fa-regular fa-circle-xmark"></i></button>` : ''}
    </div>`;
  },

  renderExceptionBusinessViews(container) {
    const isProductView = this.exceptionDisplayMode === 'detail';
    const filteredData = this.getFilteredExceptionData({ includeResolved: !isProductView, ignoreStatus: !isProductView });
    let groupedRows = this.getGroupedExceptionRows(filteredData);
    if (!isProductView && !this.statusFilter) {
      groupedRows = groupedRows.filter((row) => this.allStatusSelections.exception.includes(this.getExceptionDisplayStatus(row.batchSummary.status)));
    }
    if (!isProductView && this.statusFilter) {
      groupedRows = groupedRows.filter((row) => this.getExceptionDisplayStatus(row.batchSummary.status) === this.statusFilter);
    }
    const sourceRows = isProductView ? filteredData : groupedRows;
    const body = sourceRows.map((row, index) => {
      const matched = this.standardData.find(item => item.storeCode === row.storeCode || item.storeName === row.storeName) || {};
      const source = { ...matched, ...row, dealer: row.dealer || matched.dealer };
      const fieldIndex = Math.max(0, this.data.findIndex(item => item.id === row.id));
      const business = this.getQaBusinessFields(source, fieldIndex);
      const batchSummary = !isProductView ? row.batchSummary : null;
      const status = batchSummary?.status || this.getExceptionStatus(row);
      const responsibility = batchSummary ? batchSummary : this.getExceptionResponsibility(row);
      const selectable = QAForcePass.visible() ? QAForcePass.allowed(row) : (isProductView ? this.canSelectExceptionRow(row) : false);
      const id = isProductView ? row.id : row.representativeId;
      const common = `
        <td class="px-4 py-3"><input type="checkbox" class="row-cb-qa rounded border-gray-300 text-brand focus:ring-brand disabled:opacity-40" value="${this.escapeHtml(id)}" data-status="${status}" ${selectable ? '' : 'disabled'}></td>
        <td class="px-4 py-3 whitespace-nowrap">${isProductView ? business.productDate : business.storeMonth}</td>
        <td class="px-4 py-3" data-edit-field="partnerErp" data-edit-value="${this.escapeHtml(business.partnerErp)}">${this.escapeHtml(business.partnerErp)}</td>
        <td class="px-4 py-3 font-mono">${this.escapeHtml(business.customerStoreNo)}</td>
        <td class="px-4 py-3 font-mono">${this.escapeHtml(business.customerStoreCode)}</td>
        <td class="px-4 py-3 truncate" title="${this.escapeHtml(business.customerStoreName)}">${this.escapeHtml(business.customerStoreName)}</td>
        <td class="px-4 py-3 font-mono" data-edit-field="orionTradeCode" data-edit-value="${this.escapeHtml(business.tradeCode)}">${this.escapeHtml(business.tradeCode)}</td>
        <td class="px-4 py-3 align-middle"><button type="button" class="qa-exception-preview-trigger block w-full max-w-full truncate text-left text-brand hover:underline" data-id="${this.escapeHtml(id)}" title="${this.escapeHtml(business.tradeName)}">${this.escapeHtml(business.tradeName)}</button></td>`;
      const product = this.getQaProductFields(row, source, fieldIndex);
      const systemMetrics = this.getSystemCalculatedMetrics(row);
      const productCells = isProductView ? `
        <td class="px-4 py-3 font-mono">${this.escapeHtml(product.customerProductCode)}</td>
        <td class="px-4 py-3 truncate" title="${this.escapeHtml(product.customerProductName)}">${this.escapeHtml(product.customerProductName)}</td>
        <td class="px-4 py-3 font-mono">${this.escapeHtml(product.customerBarcode)}</td>
        <td class="px-4 py-3 font-mono" data-edit-field="orionProductCode" data-edit-value="${this.escapeHtml(product.orionProductCode)}">${this.escapeHtml(product.orionProductCode)}</td>
        <td class="px-4 py-3 font-mono">${this.escapeHtml(product.orionBarcode)}</td>
        <td class="px-4 py-3 truncate" title="${this.escapeHtml(product.orionProductName)}">${this.escapeHtml(product.orionProductName)}</td>
        ${this.renderQaEditableCell('quantity', row.quantity, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
        ${this.renderQaEditableCell('amount', row.amount, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
        ${this.renderQaEditableCell('cost', row.cost, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
        ${this.renderQaEditableCell('retailPrice', row.retailPrice, 'px-3 py-3 text-right tabular-nums whitespace-nowrap')}
        ${this.renderSystemCalculatedCell(systemMetrics.systemCalculatedQuantity)}
        ${this.renderSystemCalculatedCell(systemMetrics.systemCalculatedAmount, true)}` : '';
      const abnormal = row.remark || row.aiJudgment || row.abnormalDescription || '-';
      const productQualityCells = isProductView ? `
        <td class="px-4 py-3 align-middle text-left text-amber-700">${this.renderQaAbnormalCell({ ...row, abnormalDescription: abnormal }, index, { product: true })}</td>
        <td class="px-4 py-3 text-center">${this.renderQaConfidenceBadge(source)}</td>` : '';
      const unresolvedCell = isProductView ? '' : `<td class="px-4 py-3 text-center font-semibold tabular-nums ${batchSummary.unresolvedCount ? 'text-red-600' : 'text-green-600'}">${batchSummary.unresolvedCount}</td>`;
      const actions = isProductView
        ? this.renderQaActionButtons({ scope: 'exception', id, row, hideDetail: false })
        : this.renderExceptionBatchActionButtons(row);
      return `<tr class="hover:bg-slate-50 transition-colors">${common}${productQualityCells}${productCells}${unresolvedCell}
        ${isProductView ? '' : `<td class="px-4 py-3 align-middle text-left text-amber-700">${this.renderQaAbnormalCell({ ...row, abnormalDescription: abnormal }, index)}</td>
        <td class="px-4 py-3 text-center">${this.renderQaConfidenceBadge(source)}</td>`}
        ${isProductView ? `
        <td class="px-4 py-3">${this.escapeHtml(source.salesTeam || source.team || '-')}</td>
        <td class="px-4 py-3">${this.escapeHtml(source.region || '-')}</td>
        <td class="px-4 py-3">${this.escapeHtml(source.salesOffice || '-')}</td>
        <td class="px-4 py-3">${this.escapeHtml(business.dealer)}</td>
        <td class="px-4 py-3">${this.escapeHtml(business.acc)}</td>` : `
        <td class="px-4 py-3">${this.escapeHtml(source.salesTeam || source.team || '-')}</td>
        <td class="px-4 py-3">${this.escapeHtml(source.region || '-')}</td>
        <td class="px-4 py-3">${this.escapeHtml(source.salesOffice || '-')}</td>
        <td class="px-4 py-3">${this.escapeHtml(business.dealer)}</td>
        <td class="px-4 py-3">${this.escapeHtml(business.acc)}</td>`}
        <td class="px-4 py-3">${this.escapeHtml(responsibility.lastOperatorName || '-')}</td>
        <td class="px-4 py-3 text-center">${this.getExceptionStatusBadge(status)}</td>
        <td class="px-4 py-3 text-center">${actions}</td>
      </tr>`;
    });
    const headers = isProductView
      ? ['所属时间','客户系统','客户门店号','客户门店编码','客户门店名称','好丽友交易处编码','好丽友交易处名称','异常说明','置信度','客户产品号','客户产品名称','客户条形码','好丽友产品编码','好丽友条形码','好丽友产品名称','销售数量（个）','销售金额（元）','成本（元）','零售单价（元）','系统计算数量（个）','系统计算金额（元）','本部Team','区域','营业所','经销商','ACC','最近操作人','状态','操作']
      : ['所属时间','客户系统','客户门店号','客户门店编码','客户门店名称','好丽友交易处编码','好丽友交易处名称','未解决','异常说明','置信度','本部Team','区域','营业所','经销商','ACC','最近操作人','状态','操作'];
    const bodyHtml = body.length
      ? this.renderQaGroupedRows(sourceRows, body, headers.length + 1, 'exception')
      : body.join('');
    container.innerHTML = `<div class="flex-1 min-h-0 overflow-auto"><table class="table-fixed text-left text-sm text-[#4e5969]" style="width:${this.getQaBusinessTableWidth(headers)}px;min-width:100%;">${this.renderQaBusinessColGroup(headers)}<thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10"><tr><th class="px-4 py-3 w-12 rounded-tl-lg"><input type="checkbox" id="qa-exception-select-all" class="rounded border-gray-300 text-brand focus:ring-brand"></th>${headers.map((header, index) => `<th class="${this.getQaBusinessHeaderClass(header, index, headers.length)}">${header}</th>`).join('')}</tr></thead><tbody id="qa-tbody" class="divide-y divide-gray-100">${body.length ? bodyHtml : `<tr><td colspan="${headers.length + 1}" class="px-4 py-16 text-center text-[#86909c]">暂无符合条件的${isProductView ? '产品' : '门店'}异常数据</td></tr>`}</tbody></table></div>${this.renderQaTableSummary(body.length)}`;
    this.bindTableEvents();
    this.bindExceptionEvents();
    this.bindExceptionSelectionEvents();
    this.bindQaInlineEditEvents();
    this.bindQaGroupExpansion(container, () => this.renderExceptionTable());
    this.updateExceptionDisplayToggle();
    QAForcePass.sync(); QABatchActions.sync(); QABatchActions.bind();
  },

  renderExceptionTable() {
    this.syncExceptionDescriptionOptions();
    const container = document.getElementById('qa-exception-container');
    if (!container) return;
    this.renderExceptionBusinessViews(container);
    this.syncQaStatusTabCounts();
    return;

    const filteredData = this.getFilteredExceptionData();
    const isDetailMode = this.exceptionDisplayMode === 'detail';
    const groupedRows = this.getGroupedExceptionRows(filteredData);
    const displayCount = isDetailMode ? filteredData.length : groupedRows.length;

    container.innerHTML = isDetailMode ? `
      <div class="flex-1 min-h-0 overflow-auto">
        <table class="w-full table-fixed min-w-[1880px] text-left text-sm text-[#4e5969]">
          <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
            <tr>
              <th class="px-4 py-3 w-12 rounded-tl-lg"><input type="checkbox" id="qa-exception-select-all" class="rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40"></th>
              <th class="px-4 py-3 w-24">年月</th>
              <th class="px-4 py-3 w-20">ACC</th>
              <th class="px-4 py-3 w-36">经销商</th>
              <th class="px-4 py-3 w-36">门店编码</th>
              <th class="px-4 py-3 w-52">门店名称</th>
              <th class="px-4 py-3 w-32">69 码</th>
              <th class="px-4 py-3 w-48">产品名称</th>
              <th class="px-4 py-3 w-20">销售数量（个）</th>
              <th class="px-4 py-3 w-24">销售金额（元）</th>
              <th class="px-4 py-3 w-24">成本（元）</th>
              <th class="px-4 py-3 w-20">零售单价（元）</th>
              <th class="px-4 py-3 w-36">状态</th>
              <th class="px-4 py-3 w-32">最近操作人</th>
              <th class="px-4 py-3 w-24">异常类型</th>
              <th class="px-4 py-3 w-64">AI判断</th>
              <th class="px-4 py-3 w-40 rounded-tr-lg">操作</th>
            </tr>
          </thead>
          <tbody id="qa-tbody" class="divide-y divide-gray-100">
            ${filteredData.length === 0 ? `
              <tr><td colspan="17" class="px-4 py-16 text-center text-[#86909c]"><i class="fa-regular fa-folder-open text-3xl mb-3 block text-gray-300"></i>暂无符合条件的异常数据</td></tr>
            ` : this.renderExceptionDetailRows(filteredData)}
          </tbody>
        </table>
      </div>
      ${this.renderQaTableSummary(displayCount)}
    ` : `
      <div class="flex-1 min-h-0 overflow-auto">
        <table class="w-full table-fixed min-w-[1740px] text-left text-sm text-[#4e5969]">
          <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10">
            <tr>
              <th class="px-4 py-3 w-12 rounded-tl-lg"><input type="checkbox" id="qa-exception-select-all" class="rounded border-gray-300 text-brand focus:ring-brand disabled:cursor-not-allowed disabled:opacity-40"></th>
              <th class="px-4 py-3 w-56">门店名称</th>
              <th class="px-4 py-3 w-36">门店编码</th>
              <th class="px-4 py-3 w-20">异常数</th>
              <th class="px-4 py-3 w-28">主要异常类型</th>
              <th class="px-4 py-3 w-64">AI判断</th>
              <th class="px-4 py-3 w-28">ACC</th>
              <th class="px-4 py-3 w-36">本部</th>
              <th class="px-4 py-3 w-36">营业所</th>
              <th class="px-4 py-3 w-36">经销商</th>
              <th class="px-4 py-3 w-36">状态</th>
              <th class="px-4 py-3 w-32">最近操作人</th>
              <th class="px-4 py-3 w-32 rounded-tr-lg">操作</th>
            </tr>
          </thead>
          <tbody id="qa-tbody" class="divide-y divide-gray-100">
            ${groupedRows.length === 0 ? `
              <tr><td colspan="13" class="px-4 py-16 text-center text-[#86909c]"><i class="fa-regular fa-folder-open text-3xl mb-3 block text-gray-300"></i>暂无符合条件的异常文件数据</td></tr>
            ` : this.renderExceptionFileRows(groupedRows)}
          </tbody>
        </table>
      </div>
      ${this.renderQaTableSummary(displayCount)}
    `;
    
    this.bindTableEvents();
    this.bindExceptionEvents();
    this.bindExceptionSelectionEvents();
    this.bindQaInlineEditEvents();
    this.updateExceptionDisplayToggle();
  },
  
  bindTableEvents() {
    this.bindStandardSelectionEvents();
    this.bindStandardPreviewEvents();
  },

  getStandardPreviewRows(row) {
    if (row.recheckRows) return row.recheckRows;
    if (row.forcePassRows) return row.forcePassRows;
    const productNames = [
      '好丽友大粒大力跳跳糖葡萄',
      '好丽友果滋果心黄金奇异果味软糖70g',
      '好丽友果滋果心-百香果味软糖70g',
      '好丽友高纤坚果棒酸奶味30g',
      '好丽友Q蒂榛子蛋糕6枚（28g*6）',
      '好丽友果滋果心黄桃味软糖70g',
      '好丽友高蛋白坚果棒太妃味30g',
      '好丽友Q蒂摩卡蛋糕2枚（28g*12）',
      '好丽友Q蒂红丝绒派6枚（28g*6）',
      '好丽友派巧克力味12枚',
      '好丽友薯愿蜂蜜黄油味104g',
      '好丽友好多鱼番茄味33g'
    ];
    return Array.from({ length: 24 }, (_, index) => {
      const productName = productNames[index % productNames.length];
      const quantity = [3, 6, 4, 8, 5, 9, 7, 12][index % 8];
      const price = [1.8, 4.5, 3.9, 5.2, 6.8, 7.5, 6.2, 8.9][index % 8];
      return {
        month: '2026年05月',
        acc: this.getQaAccName(row, index),
        dealer: row.dealer,
        storeCode: row.storeCode,
        storeName: row.storeName,
        productCode: `69209${String(7871409 + index * 137).padStart(8, '0')}`,
        productName,
        barcode: `69209${String(7871409 + index * 137).padStart(8, '0')}`,
        quantity,
        amount: (quantity * price).toFixed(1),
        cost: (quantity * (price * 0.72)).toFixed(1),
        retailPrice: price.toFixed(1),
        remark: index === 0 && row.confidence !== '100%' ? 'AI已回填' : ''
      };
    });
  },

  getOriginalPreviewRows(row) {
    return this.getStandardPreviewRows(row).map((item, index) => {
      const originalItem = { ...item };
      originalItem.productName = '';
      originalItem.remark = '原始缺失商品名称';
      if ([3, 11, 19].includes(index) && row.confidence !== '100%') {
        originalItem.quantity = '';
        originalItem.remark = '原始缺失销售数量';
      }
      if ([4, 12, 20].includes(index) && row.confidence !== '100%') {
        originalItem.quantity = '销售小计';
        originalItem.remark = '字段名异常';
      }
      return originalItem;
    });
  },

  getExceptionPreviewRows(exceptionRow) {
    if (exceptionRow.recheckedAt) return this.data.filter(item => QABatchActions.key(item) === QABatchActions.key(exceptionRow));
    const matched = this.standardData.find((item) => item.storeCode === exceptionRow.storeCode || item.storeName === exceptionRow.storeName) || {
      storeName: exceptionRow.storeName,
      storeCode: exceptionRow.storeCode,
      confidence: '98%',
      dealer: exceptionRow.dealer,
      salesTeam: this.getRejectTeam(exceptionRow),
      region: `${exceptionRow.acc || '华北'}区域`,
      salesOffice: '-'
    };
    const rows = this.getStandardPreviewRows(matched);
    const conflictType = exceptionRow.conflictType || '异常';
    const judgment = exceptionRow.aiJudgment || '异常数据待处理';
    return rows.map((item, index) => {
      if (index !== 0) return { ...item, remark: conflictType };
      return {
        ...item,
        productName: exceptionRow.productName || item.productName,
        barcode: exceptionRow.barcode || item.barcode,
        quantity: exceptionRow.quantity || item.quantity,
        amount: exceptionRow.amount || item.amount,
        cost: exceptionRow.cost || item.cost,
        retailPrice: exceptionRow.retailPrice || item.retailPrice,
        remark: `${conflictType}：${judgment}`
      };
    });
  },

  getQaComparisonColumns() {
    return [
      { key: 'transactionDate', label: '时间', width: 112 },
      { key: 'partnerErp', label: '客户系统', width: 130 },
      { key: 'dealer', label: '经销商', width: 150 },
      { key: 'customerStoreNo', label: '客户门店号', width: 130 },
      { key: 'rawTransactionCode', label: '原始交易出码', width: 150 },
      { key: 'customerStoreName', label: '客户门店名称', width: 190 },
      { key: 'team', label: 'TEAM', width: 120 },
      { key: 'region', label: '区域', width: 120 },
      { key: 'salesOffice', label: '营业所', width: 140 },
      { key: 'acc', label: 'ACC', width: 110 },
      { key: 'orionStoreCode', label: '好丽友交易处编码', width: 170, editable: true },
      { key: 'orionStoreName', label: '好丽友交易处名称', width: 210 },
      { key: 'customerProductCode', label: '客户产品号', width: 150 },
      { key: 'customerProductName', label: '客户产品名称', width: 210 },
      { key: 'customerBarcode', label: '客户条形码', width: 165 },
      { key: 'orionProductCode', label: '好丽友产品编码', width: 165, editable: true },
      { key: 'orionBarcode', label: '好丽友条形码', width: 165 },
      { key: 'orionProductName', label: '好丽友产品名称', width: 230 },
      { key: 'quantity', label: '销售数量（个）', width: 120, editable: true, numeric: true },
      { key: 'amount', label: '销售金额（元）', width: 130, editable: true, numeric: true },
      { key: 'cost', label: '成本（元）', width: 120, editable: true, numeric: true },
      { key: 'retailPrice', label: '零售单价（元）', width: 130, editable: true, numeric: true },
      { key: 'systemCalculatedQuantity', label: '系统计算数量（个）', width: 150, numeric: true },
      { key: 'systemCalculatedAmount', label: '系统计算金额（元）', width: 150, numeric: true }
    ].map((column) => column.key === 'partnerErp' ? { ...column, editable: true } : column);
  },

  buildQaComparisonRows(row, exceptionRow = null, contextKey = '') {
    const source = exceptionRow ? { ...row, ...exceptionRow } : row;
    const originalDetails = this.getOriginalPreviewRows(row);
    const cleanedDetails = exceptionRow ? this.getExceptionPreviewRows(exceptionRow) : this.getStandardPreviewRows(row);
    const business = this.getQaBusinessFields(source);
    const unresolvedText = `${exceptionRow?.conflictType || ''} ${exceptionRow?.aiJudgment || ''}`;

    const originalRows = originalDetails.map((detail, index) => ({
      transactionDate: detail.month || '',
      partnerErp: row.partnerErp || '',
      dealer: row.dealer || '',
      customerStoreNo: row.customerStoreNo || row.storeCode || '',
      rawTransactionCode: row.rawTransactionCode || '',
      customerStoreName: row.customerStoreName || row.storeName || '',
      team: row.salesTeam || '',
      region: row.region || '',
      salesOffice: row.salesOffice || '',
      acc: detail.acc || '',
      orionStoreCode: row.orionTradeCode || row.matchedStoreCode || '',
      orionStoreName: row.orionTradeName || row.matchedStoreName || '',
      customerProductCode: detail.customerProductCode || '',
      customerProductName: detail.customerProductName || '',
      customerBarcode: detail.customerBarcode || '',
      orionProductCode: detail.orionProductCode || '',
      orionBarcode: detail.orionBarcode || '',
      orionProductName: detail.productName || '',
      quantity: detail.quantity ?? '',
      amount: detail.amount ?? '',
      cost: detail.cost ?? '',
      retailPrice: detail.retailPrice ?? '',
      ...this.getSystemCalculatedMetrics(detail)
    }));

    const cleanedRows = cleanedDetails.map((detail, index) => {
      const product = this.getQaProductFields(detail, source, index);
      const edit = this.comparisonEdits.get(`${contextKey}:${index}`) || {};
      const unresolvedFields = new Set();
      if (exceptionRow && /待处理|无法|冲突|未匹配/.test(unresolvedText)) {
        if (/系统/.test(unresolvedText)) unresolvedFields.add('partnerErp');
        else if (/交易处|门店/.test(unresolvedText)) unresolvedFields.add('orionStoreCode');
        else unresolvedFields.add('orionProductCode');
      }
      return {
        transactionDate: detail.month || business.productDate || '',
        partnerErp: edit.partnerErp ?? business.partnerErp ?? '',
        dealer: business.dealer || '',
        customerStoreNo: business.customerStoreNo || '',
        rawTransactionCode: source.rawTransactionCode || '',
        customerStoreName: source.customerStoreName || source.storeName || '',
        team: source.salesTeam || '',
        region: source.region || '',
        salesOffice: source.salesOffice || '',
        acc: detail.acc || business.acc || '',
        orionStoreCode: edit.orionStoreCode ?? business.tradeCode ?? '',
        orionStoreName: business.tradeName || '',
        customerProductCode: product.customerProductCode || '',
        customerProductName: product.customerProductName || '',
        customerBarcode: product.customerBarcode || '',
        orionProductCode: edit.orionProductCode ?? product.orionProductCode ?? '',
        orionBarcode: product.orionBarcode || '',
        orionProductName: product.orionProductName || '',
        quantity: edit.quantity ?? detail.quantity ?? '',
        amount: edit.amount ?? detail.amount ?? '',
        cost: edit.cost ?? detail.cost ?? '',
        retailPrice: edit.retailPrice ?? detail.retailPrice ?? '',
        _unresolvedFields: unresolvedFields,
        _manualFields: new Set(Object.keys(edit))
      };
    });
    cleanedRows.forEach((cleaned, index) => {
      Object.assign(cleaned, this.getSystemCalculatedMetrics(cleaned));
      cleaned._original = originalRows[index];
    });
    return { originalRows, cleanedRows };
  },

  renderQaComparisonTable(rows, side = 'original', contextKey = '') {
    const columns = this.getQaComparisonColumns();
    const tableWidth = columns.reduce((sum, column) => sum + column.width, 0);
    return `
      <table class="qa-comparison-table text-xs text-left border-separate border-spacing-0 bg-white" style="width:${tableWidth}px;min-width:100%;">
        <colgroup>${columns.map((column) => `<col style="width:${column.width}px">`).join('')}</colgroup>
        <thead><tr>${columns.map((column) => `<th class="sticky top-0 z-20 px-3 py-2 border-b border-r border-gray-300 bg-[#f7f8fa] text-[#1d2129] font-semibold whitespace-nowrap first:border-l">${column.label}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows.map((item, rowIndex) => `<tr class="hover:bg-blue-50/30 transition-colors">
            ${columns.map((column) => {
              const value = item[column.key] ?? '';
              if (side === 'original') {
                return `<td class="px-3 py-2 border-b border-r border-gray-200 bg-white whitespace-nowrap first:border-l">${value === '' ? '<span class="text-red-500">空</span>' : this.escapeHtml(value)}</td>`;
              }
              const unresolved = item._unresolvedFields?.has(column.key) || value === '';
              const manual = item._manualFields?.has(column.key);
              const resolved = !unresolved && String(value) !== String(item._original?.[column.key] ?? '');
              const stateClass = unresolved ? 'qa-compare-unresolved' : manual ? 'qa-compare-manual' : resolved ? 'qa-compare-resolved' : '';
              const editableAttrs = column.editable
                ? ` data-compare-editable="true" data-compare-field="${column.key}" data-compare-row="${rowIndex}" data-compare-value="${this.escapeHtml(value)}" data-compare-context="${this.escapeHtml(contextKey)}"${column.numeric ? ' data-compare-numeric="true"' : ''}`
                : '';
              return `<td class="px-3 py-2 border-b border-r border-gray-200 whitespace-nowrap first:border-l ${stateClass}"${editableAttrs}>${value === '' ? '<span class="font-semibold">待处理</span>' : this.escapeHtml(value)}</td>`;
            }).join('')}
          </tr>`).join('')}
        </tbody>
      </table>
    `;
  },

  bindQaComparisonEditor(overlay, contextKey) {
    const editButton = overlay.querySelector('#qa-compare-edit');
    const cancelButton = overlay.querySelector('#qa-compare-edit-cancel');
    const cleanedContainer = overlay.querySelector('#qa-compare-standard-scroll');
    if (!editButton || !cleanedContainer) return;
    let editing = false;
    let originalHtml = '';

    const stopEditing = () => {
      editing = false;
      editButton.innerHTML = '<i class="fa-solid fa-pen-to-square mr-1"></i>编辑';
      cancelButton?.classList.add('hidden');
    };
    const startEditing = () => {
      editing = true;
      originalHtml = cleanedContainer.innerHTML;
      editButton.innerHTML = '<i class="fa-solid fa-check mr-1"></i>保存';
      cancelButton?.classList.remove('hidden');
      cleanedContainer.querySelectorAll('[data-compare-editable="true"]').forEach((cell) => {
        const value = cell.dataset.compareValue || '';
        cell.innerHTML = `<input type="text" ${cell.dataset.compareNumeric === 'true' ? 'inputmode="decimal"' : ''} class="qa-compare-edit-input ${cell.dataset.compareNumeric === 'true' ? 'text-right' : ''}" value="${this.escapeHtml(value)}" aria-label="编辑${cell.dataset.compareField}">`;
      });
      cleanedContainer.querySelector('.qa-compare-edit-input')?.focus();
    };
    const saveEditing = () => {
      const pending = new Map();
      let invalid = false;
      cleanedContainer.querySelectorAll('[data-compare-editable="true"]').forEach((cell) => {
        const input = cell.querySelector('input');
        let value = input?.value.trim() || '';
        if (!value) invalid = true;
        if (cell.dataset.compareNumeric === 'true') {
          if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) < 0) {
            invalid = true;
          } else {
            value = cell.dataset.compareField === 'quantity'
              ? String(Number(value))
              : Number(value).toFixed(2);
          }
        }
        const originalValue = cell.dataset.compareValue || '';
        const changed = cell.dataset.compareNumeric === 'true'
          ? Number(value) !== Number(originalValue)
          : value !== originalValue;
        if (!changed) return;
        const rowIndex = Number(cell.dataset.compareRow);
        if (!pending.has(rowIndex)) pending.set(rowIndex, {});
        pending.get(rowIndex)[cell.dataset.compareField] = value;
      });
      if (invalid) {
        Dialog.toast('编辑字段不能为空；数值需大于等于 0 且最多保留两位小数', 'warning');
        return;
      }
      pending.forEach((values, rowIndex) => {
        const key = `${contextKey}:${rowIndex}`;
        this.comparisonEdits.set(key, {
          ...(this.comparisonEdits.get(key) || {}),
          ...values
        });
      });
      cleanedContainer.querySelectorAll('[data-compare-editable="true"]').forEach((cell) => {
        let value = cell.querySelector('input')?.value.trim() || '';
        if (cell.dataset.compareNumeric === 'true' && value) {
          value = cell.dataset.compareField === 'quantity'
            ? String(Number(value))
            : Number(value).toFixed(2);
        }
        const originalValue = cell.dataset.compareValue || '';
        const changed = cell.dataset.compareNumeric === 'true'
          ? Number(value) !== Number(originalValue)
          : value !== originalValue;
        cell.dataset.compareValue = value;
        cell.textContent = value;
        if (changed) {
          cell.classList.remove('qa-compare-resolved', 'qa-compare-unresolved');
          cell.classList.add('qa-compare-manual');
        }
      });
      stopEditing();
      Dialog.toast('清洗后数据已保存', 'success');
    };

    editButton.addEventListener('click', () => editing ? saveEditing() : startEditing());
    cancelButton?.addEventListener('click', () => {
      cleanedContainer.innerHTML = originalHtml;
      stopEditing();
    });
  },

  renderPreviewTable(headers, rows, editable = false) {
    return `
      <table class="w-full min-w-[1180px] text-xs text-center border-separate border-spacing-0 bg-white">
        <thead>
          <tr>
            ${headers.map((header) => `<th class="sticky top-0 z-20 px-3 py-2 border-b border-r border-gray-300 bg-[#f7f8fa] text-[#1d2129] font-semibold whitespace-nowrap shadow-[0_1px_0_rgba(148,163,184,0.35)] first:border-l">${header}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rows.map((item) => `
            <tr class="hover:bg-blue-50/30 transition-colors">
              ${this.renderPreviewCell(item.month, editable)}
              ${this.renderPreviewCell(item.acc, editable)}
              ${this.renderPreviewCell(item.dealer, editable, 'min-w-36')}
              ${this.renderPreviewCell(item.storeCode, editable)}
              ${this.renderPreviewCell(item.storeName, editable, 'min-w-44 text-left')}
              ${this.renderPreviewCell(item.productCode, editable)}
              ${this.renderPreviewCell(item.productName, editable, `min-w-52 text-left ${editable ? 'text-[#0dd387] font-semibold' : ''}`)}
              ${this.renderPreviewCell(item.barcode, editable)}
              ${this.renderPreviewCell(item.quantity, editable)}
              ${this.renderPreviewCell(item.amount, editable)}
              ${this.renderPreviewCell(item.cost, editable)}
              ${this.renderPreviewCell(item.retailPrice, editable)}
              ${this.renderPreviewCell(item.remark, editable)}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  },

  renderPreviewCell(value, editable = false, extraClass = '') {
    const baseClass = `px-3 py-2 border border-gray-200 bg-white min-w-24 ${extraClass}`;
    const displayValue = value || '<span class="text-red-500">空</span>';
    if (!editable) return `<td class="${baseClass}">${displayValue}</td>`;
    return `<td data-preview-editable="true" class="${baseClass}">${value || ''}</td>`;
  },

  renderEditablePreviewCell(value, extraClass = '') {
    return `<td data-preview-editable="true" class="px-3 py-2 border border-gray-200 bg-white min-w-28 ${extraClass}">${value || ''}</td>`;
  },

  bindQaPreviewEditControls(overlay, options = {}) {
    const editBtn = overlay.querySelector('#qa-standard-preview-edit');
    const editableCells = Array.from(overlay.querySelectorAll('[data-preview-editable="true"]'));
    let isEditing = false;
    let savedSnapshot = JSON.stringify(editableCells.map(cell => (cell.textContent || '').trim()));

    const syncDirty = () => {
      const current = JSON.stringify(editableCells.map(cell => (cell.textContent || '').trim()));
      overlay.dataset.previewDirty = current === savedSnapshot ? 'false' : 'true';
    };

    const setEditing = (nextEditing) => {
      isEditing = nextEditing;
      if (editBtn) {
        editBtn.title = isEditing ? '保存' : '编辑';
        editBtn.classList.toggle('bg-blue-50', isEditing);
        const icon = editBtn.querySelector('i');
        if (icon) icon.className = isEditing ? 'fa-solid fa-check' : 'fa-solid fa-pen-to-square';
      }
      editableCells.forEach(cell => {
        cell.contentEditable = isEditing ? 'true' : 'false';
        cell.classList.toggle('qa-preview-cell-editing', isEditing);
      });
      if (isEditing) editableCells[0]?.focus();
    };

    const saveEdits = () => {
      setEditing(false);
      savedSnapshot = JSON.stringify(editableCells.map(cell => (cell.textContent || '').trim()));
      overlay.dataset.previewDirty = 'false';
      options.onSave?.();
      if (typeof Dialog !== 'undefined') Dialog.toast(options.successMessage || '预览数据已保存', 'success');
    };

    editBtn?.addEventListener('click', () => {
      if (!isEditing) {
        setEditing(true);
        return;
      }
      saveEdits();
    });

    editableCells.forEach(cell => {
      cell.addEventListener('input', syncDirty);
      cell.addEventListener('blur', syncDirty);
    });

    const showUnsavedConfirm = (onDiscard) => {
      const existing = document.querySelector('.qa-preview-unsaved-confirm');
      if (existing) existing.remove();
      const confirm = document.createElement('div');
      confirm.className = 'qa-preview-unsaved-confirm fixed inset-0 z-[10002] flex items-center justify-center bg-slate-900/35 backdrop-blur-sm px-6';
      confirm.innerHTML = `
        <div class="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div class="px-6 py-4 border-b border-gray-100"><h3 class="text-base font-bold text-[#1d2129]">存在未保存修改</h3></div>
          <div class="px-6 py-5 text-sm leading-6 text-[#4e5969]">当前预览数据已修改但尚未保存，是否放弃修改并关闭？</div>
          <div class="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
            <button type="button" class="qa-preview-keep px-4 py-2 rounded-lg text-sm text-[#4e5969] bg-white border border-gray-200 hover:bg-gray-50 transition-colors">继续编辑</button>
            <button type="button" class="qa-preview-discard px-4 py-2 rounded-lg text-sm text-white bg-red-500 hover:bg-red-600 transition-colors shadow-sm">放弃修改</button>
          </div>
        </div>
      `;
      document.body.appendChild(confirm);
      confirm.querySelector('.qa-preview-keep')?.addEventListener('click', () => confirm.remove());
      confirm.querySelector('.qa-preview-discard')?.addEventListener('click', () => {
        confirm.remove();
        overlay.dataset.previewDirty = 'false';
        onDiscard();
      });
    };

    return {
      save: saveEdits,
      requestClose: (closePreview) => {
        syncDirty();
        if (overlay.dataset.previewDirty === 'true') {
          showUnsavedConfirm(closePreview);
          return;
        }
        closePreview();
      }
    };
  },

  openStandardPreview(index, productKey = '') {
    const row = this.standardData[index];
    if (!row) return;
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;

    const contextKey = `standard:${row.storeCode}`;
    const { cleanedRows } = this.buildQaComparisonRows(row, null, contextKey);
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6 py-8">
        <div id="qa-standard-preview-modal" class="relative bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style="width: min(1500px, calc(100vw - 48px)); height: min(680px, calc(100vh - 64px)); min-width: 820px; min-height: 420px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);">
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
            <div>
              <h3 class="font-bold text-[#1d2129] text-base">门店数据预览（清洗后）</h3>
              <p class="text-xs text-[#86909c] mt-1">${row.storeName} · ${row.storeCode} · 自动回填字段高亮，人工编辑字段使用蓝色标识</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="qa-compare-edit-cancel" class="hidden px-3 py-1.5 rounded-lg text-xs text-[#4e5969] bg-white border border-gray-200 hover:bg-gray-50">取消</button>
              <button type="button" id="qa-compare-edit" class="px-3 py-1.5 rounded-lg text-xs text-brand bg-white border border-blue-200 hover:bg-blue-50"><i class="fa-solid fa-pen-to-square mr-1"></i>编辑</button>
              <button type="button" id="qa-standard-preview-fullscreen" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="全屏">
                <i class="fa-solid fa-expand"></i>
              </button>
              <button type="button" id="qa-standard-preview-close" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="关闭">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
          </div>
          <div class="p-6 bg-[#f7f9fc] flex-1 min-h-0">
            <div id="qa-compare-standard-scroll" class="qa-preview-table-scroll h-full">
              ${this.renderQaComparisonTable(cleanedRows, 'cleaned', contextKey)}
            </div>
          </div>
          <div class="px-6 py-4 border-t border-gray-100 bg-white flex items-center justify-between gap-3 shrink-0">
            <button type="button" id="qa-original-compare-open" class="px-4 py-2 rounded-lg text-sm text-brand bg-blue-50 hover:bg-blue-100 border border-blue-100 transition-colors">
              <i class="fa-solid fa-code-compare mr-1"></i>原始门店数据对比
            </button>
          </div>
          <div data-preview-resize="right" class="absolute right-0 top-0 h-full w-2 cursor-ew-resize hover:bg-brand/10"></div>
          <div data-preview-resize="bottom" class="absolute bottom-0 left-0 w-full h-2 cursor-ns-resize hover:bg-brand/10"></div>
          <div data-preview-resize="corner" class="absolute right-0 bottom-0 w-5 h-5 cursor-nwse-resize">
            <div class="absolute right-1 bottom-1 w-3 h-3 border-r-2 border-b-2 border-brand/50"></div>
          </div>
        </div>
      </div>
    `;

    const closePreview = () => {
      overlay.innerHTML = '';
    };
    overlay.querySelector('#qa-standard-preview-close')?.addEventListener('click', closePreview);
    overlay.querySelector('#qa-original-compare-open')?.addEventListener('click', () => {
      this.openOriginalComparison(index, productKey);
    });
    this.bindQaPreviewModification(overlay, {
      scope: 'standard', index, productKey,
      onSaved: () => this.openStandardPreview(index, productKey)
    });
    this.bindStandardPreviewWindowControls(overlay);
  },

  openOriginalComparison(index, productKey = '') {
    const row = this.standardData[index];
    if (!row) return;
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;

    const contextKey = `standard:${row.storeCode}`;
    const { originalRows, cleanedRows } = this.buildQaComparisonRows(row, null, contextKey);
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6 py-8">
        <div id="qa-standard-preview-modal" class="relative bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style="width: min(1700px, calc(100vw - 48px)); height: min(760px, calc(100vh - 64px)); min-width: 980px; min-height: 520px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);">
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
            <div>
              <h3 class="font-bold text-[#1d2129] text-base">原始门店数据对比</h3>
              <p class="text-xs text-[#86909c] mt-1">${row.storeName} · ${row.storeCode} · 左侧原始数据，右侧清洗后数据</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="qa-standard-preview-fullscreen" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="全屏">
                <i class="fa-solid fa-expand"></i>
              </button>
              <button type="button" id="qa-standard-preview-close" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="关闭">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4 p-5 overflow-hidden bg-[#f7f9fc] flex-1 min-h-0">
            <section class="min-w-0 rounded-xl border border-orange-100 bg-white overflow-hidden flex flex-col">
              <div class="px-4 py-3 border-b border-orange-100 bg-orange-50/70">
                <h4 class="text-sm font-bold text-[#1d2129]">原始门店数据</h4>
                <p class="text-xs text-[#86909c] mt-1">来自门店原始附件，保留缺失、字段异常等原始状态</p>
              </div>
              <div class="p-3 flex-1 min-h-0">
                <div id="qa-compare-original-scroll" class="qa-preview-table-scroll h-full">
                  ${this.renderQaComparisonTable(originalRows, 'original', contextKey)}
                </div>
              </div>
            </section>
            <section class="min-w-0 rounded-xl border border-blue-100 bg-white overflow-hidden flex flex-col">
              <div class="px-4 py-3 border-b border-blue-100 bg-blue-50/70 flex items-center justify-between gap-3">
                <div>
                  <h4 class="text-sm font-bold text-[#1d2129]">清洗后数据</h4>
                  <p class="text-xs text-[#86909c] mt-1">自动回填字段高亮；人工编辑字段使用蓝色标识</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" id="qa-compare-edit-cancel" class="hidden px-3 py-1.5 rounded-lg text-xs text-[#4e5969] bg-white border border-gray-200 hover:bg-gray-50">取消</button>
                  <button type="button" id="qa-compare-edit" class="px-3 py-1.5 rounded-lg text-xs text-brand bg-white border border-blue-200 hover:bg-blue-50"><i class="fa-solid fa-pen-to-square mr-1"></i>编辑</button>
                </div>
              </div>
              <div class="p-3 flex-1 min-h-0">
                <div id="qa-compare-standard-scroll" class="qa-preview-table-scroll h-full">
                  ${this.renderQaComparisonTable(cleanedRows, 'cleaned', contextKey)}
                </div>
              </div>
            </section>
          </div>
          <div data-preview-resize="right" class="absolute right-0 top-0 h-full w-2 cursor-ew-resize hover:bg-brand/10"></div>
          <div data-preview-resize="bottom" class="absolute bottom-0 left-0 w-full h-2 cursor-ns-resize hover:bg-brand/10"></div>
          <div data-preview-resize="corner" class="absolute right-0 bottom-0 w-5 h-5 cursor-nwse-resize">
            <div class="absolute right-1 bottom-1 w-3 h-3 border-r-2 border-b-2 border-brand/50"></div>
          </div>
        </div>
      </div>
    `;

    const closePreview = () => {
      overlay.innerHTML = '';
    };
    overlay.querySelector('#qa-standard-preview-close')?.addEventListener('click', closePreview);
    this.bindQaPreviewModification(overlay, {
      scope: 'standard', index, productKey,
      onSaved: () => this.openOriginalComparison(index, productKey)
    });
    this.bindStandardPreviewWindowControls(overlay);
    this.bindComparisonScrollSync(overlay);
  },

  openExceptionOriginalPreview(exceptionRow, onClose = null) {
    const matched = this.standardData.find((item) => item.storeCode === exceptionRow.storeCode) || {
      storeName: exceptionRow.storeName,
      storeCode: exceptionRow.storeCode,
      confidence: '98%',
      dealer: exceptionRow.dealer,
      salesTeam: this.getRejectTeam(exceptionRow),
      region: `${exceptionRow.acc || '华北'}区域`,
      salesOffice: '-'
    };
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;

    const contextKey = `exception:${exceptionRow.id || matched.storeCode}`;
    const { cleanedRows } = this.buildQaComparisonRows(matched, exceptionRow, contextKey);
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6 py-8">
        <div id="qa-standard-preview-modal" class="relative bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style="width: min(1500px, calc(100vw - 48px)); height: min(680px, calc(100vh - 64px)); min-width: 820px; min-height: 420px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);">
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
            <div>
              <h3 class="font-bold text-[#1d2129] text-base">门店数据预览（清洗后）</h3>
              <p class="text-xs text-[#86909c] mt-1">${matched.storeName || '-'} · ${matched.storeCode || '-'} · 自动回填字段高亮，未解决字段标记为红色</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="qa-compare-edit-cancel" class="hidden px-3 py-1.5 rounded-lg text-xs text-[#4e5969] bg-white border border-gray-200 hover:bg-gray-50">取消</button>
              <button type="button" id="qa-compare-edit" class="px-3 py-1.5 rounded-lg text-xs text-brand bg-white border border-blue-200 hover:bg-blue-50"><i class="fa-solid fa-pen-to-square mr-1"></i>编辑</button>
              <button type="button" id="qa-standard-preview-fullscreen" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="全屏">
                <i class="fa-solid fa-expand"></i>
              </button>
              <button type="button" id="qa-standard-preview-close" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="关闭">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
          </div>
          <div class="p-6 bg-[#f7f9fc] flex-1 min-h-0">
            <div id="qa-compare-standard-scroll" class="qa-preview-table-scroll h-full">
              ${this.renderQaComparisonTable(cleanedRows, 'cleaned', contextKey)}
            </div>
          </div>
          <div class="px-6 py-4 border-t border-gray-100 bg-white flex items-center justify-between gap-3 shrink-0">
            <button type="button" id="qa-exception-compare-open" class="px-4 py-2 rounded-lg text-sm text-brand bg-blue-50 hover:bg-blue-100 border border-blue-100 transition-colors">
              <i class="fa-solid fa-code-compare mr-1"></i>原始数据对比
            </button>
          </div>
          <div data-preview-resize="right" class="absolute right-0 top-0 h-full w-2 cursor-ew-resize hover:bg-brand/10"></div>
          <div data-preview-resize="bottom" class="absolute bottom-0 left-0 w-full h-2 cursor-ns-resize hover:bg-brand/10"></div>
          <div data-preview-resize="corner" class="absolute right-0 bottom-0 w-5 h-5 cursor-nwse-resize">
            <div class="absolute right-1 bottom-1 w-3 h-3 border-r-2 border-b-2 border-brand/50"></div>
          </div>
        </div>
      </div>
    `;

    const closePreview = () => {
      overlay.innerHTML = '';
      if (typeof onClose === 'function') onClose();
    };
    overlay.querySelector('#qa-standard-preview-close')?.addEventListener('click', closePreview);
    overlay.querySelector('#qa-exception-compare-open')?.addEventListener('click', () => {
      this.openExceptionComparison(exceptionRow, onClose);
    });
    this.bindQaPreviewModification(overlay, {
      scope: 'exception', id: exceptionRow.id,
      onSaved: () => this.openExceptionOriginalPreview(exceptionRow, onClose)
    });
    this.bindStandardPreviewWindowControls(overlay);
  },

  openExceptionComparison(exceptionRow, onClose = null) {
    const matched = this.standardData.find((item) => item.storeCode === exceptionRow.storeCode || item.storeName === exceptionRow.storeName) || {
      storeName: exceptionRow.storeName,
      storeCode: exceptionRow.storeCode,
      confidence: '98%',
      dealer: exceptionRow.dealer,
      salesTeam: this.getRejectTeam(exceptionRow),
      region: `${exceptionRow.acc || '华北'}区域`,
      salesOffice: '-'
    };
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;

    const contextKey = `exception:${exceptionRow.id || matched.storeCode}`;
    const { originalRows, cleanedRows } = this.buildQaComparisonRows(matched, exceptionRow, contextKey);
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6 py-8">
        <div id="qa-standard-preview-modal" class="relative bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style="width: min(1700px, calc(100vw - 48px)); height: min(760px, calc(100vh - 64px)); min-width: 980px; min-height: 520px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);">
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
            <div>
              <h3 class="font-bold text-[#1d2129] text-base">原始数据对比</h3>
              <p class="text-xs text-[#86909c] mt-1">${matched.storeName || '-'} · ${matched.storeCode || '-'} · 左侧原始数据，右侧清洗后数据</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" id="qa-standard-preview-fullscreen" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="全屏">
                <i class="fa-solid fa-expand"></i>
              </button>
              <button type="button" id="qa-standard-preview-close" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors" title="关闭">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4 p-5 overflow-hidden bg-[#f7f9fc] flex-1 min-h-0">
            <section class="min-w-0 rounded-xl border border-orange-100 bg-white overflow-hidden flex flex-col">
              <div class="px-4 py-3 border-b border-orange-100 bg-orange-50/70">
                <h4 class="text-sm font-bold text-[#1d2129]">原始门店数据</h4>
                <p class="text-xs text-[#86909c] mt-1">来自门店原始附件，保留缺失、字段异常等原始状态</p>
              </div>
              <div class="p-3 flex-1 min-h-0">
                <div id="qa-compare-original-scroll" class="qa-preview-table-scroll h-full">
                  ${this.renderQaComparisonTable(originalRows, 'original', contextKey)}
                </div>
              </div>
            </section>
            <section class="min-w-0 rounded-xl border border-blue-100 bg-white overflow-hidden flex flex-col">
              <div class="px-4 py-3 border-b border-blue-100 bg-blue-50/70 flex items-center justify-between gap-3">
                <div>
                  <h4 class="text-sm font-bold text-[#1d2129]">清洗后数据</h4>
                  <p class="text-xs text-[#86909c] mt-1">自动回填字段高亮；未解决字段标记为红色</p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" id="qa-compare-edit-cancel" class="hidden px-3 py-1.5 rounded-lg text-xs text-[#4e5969] bg-white border border-gray-200 hover:bg-gray-50">取消</button>
                  <button type="button" id="qa-compare-edit" class="px-3 py-1.5 rounded-lg text-xs text-brand bg-white border border-blue-200 hover:bg-blue-50"><i class="fa-solid fa-pen-to-square mr-1"></i>编辑</button>
                </div>
              </div>
              <div class="p-3 flex-1 min-h-0">
                <div id="qa-compare-standard-scroll" class="qa-preview-table-scroll h-full">
                  ${this.renderQaComparisonTable(cleanedRows, 'cleaned', contextKey)}
                </div>
              </div>
            </section>
          </div>
          <div data-preview-resize="right" class="absolute right-0 top-0 h-full w-2 cursor-ew-resize hover:bg-brand/10"></div>
          <div data-preview-resize="bottom" class="absolute bottom-0 left-0 w-full h-2 cursor-ns-resize hover:bg-brand/10"></div>
          <div data-preview-resize="corner" class="absolute right-0 bottom-0 w-5 h-5 cursor-nwse-resize">
            <div class="absolute right-1 bottom-1 w-3 h-3 border-r-2 border-b-2 border-brand/50"></div>
          </div>
        </div>
      </div>
    `;

    const closePreview = () => {
      overlay.innerHTML = '';
      if (typeof onClose === 'function') onClose();
    };
    overlay.querySelector('#qa-standard-preview-close')?.addEventListener('click', closePreview);
    this.bindQaPreviewModification(overlay, {
      scope: 'exception', id: exceptionRow.id,
      onSaved: () => this.openExceptionComparison(exceptionRow, onClose)
    });
    this.bindStandardPreviewWindowControls(overlay);
    this.bindComparisonScrollSync(overlay);
  },

  bindComparisonScrollSync(overlay) {
    const original = overlay.querySelector('#qa-compare-original-scroll');
    const standard = overlay.querySelector('#qa-compare-standard-scroll');
    if (!original || !standard) return;
    let syncing = false;
    const syncScroll = (source, target) => {
      if (syncing) return;
      syncing = true;
      target.scrollTop = source.scrollTop;
      target.scrollLeft = source.scrollLeft;
      requestAnimationFrame(() => {
        syncing = false;
      });
    };
    original.addEventListener('scroll', () => syncScroll(original, standard));
    standard.addEventListener('scroll', () => syncScroll(standard, original));
  },

  bindStandardPreviewWindowControls(overlay) {
    const modal = overlay.querySelector('#qa-standard-preview-modal');
    const fullscreenBtn = overlay.querySelector('#qa-standard-preview-fullscreen');
    if (!modal) return;

    const normalStyle = {
      width: modal.style.width,
      height: modal.style.height,
      borderRadius: modal.style.borderRadius
    };
    let isFullscreen = false;

    fullscreenBtn?.addEventListener('click', () => {
      isFullscreen = !isFullscreen;
      if (isFullscreen) {
        modal.style.width = 'calc(100vw - 32px)';
        modal.style.height = 'calc(100vh - 32px)';
        modal.style.maxWidth = 'none';
        modal.style.maxHeight = 'none';
        fullscreenBtn.innerHTML = '<i class="fa-solid fa-compress"></i>';
        fullscreenBtn.setAttribute('title', '还原');
      } else {
        modal.style.width = normalStyle.width;
        modal.style.height = normalStyle.height;
        modal.style.maxWidth = 'calc(100vw - 32px)';
        modal.style.maxHeight = 'calc(100vh - 32px)';
        fullscreenBtn.innerHTML = '<i class="fa-solid fa-expand"></i>';
        fullscreenBtn.setAttribute('title', '全屏');
      }
    });

    overlay.querySelectorAll('[data-preview-resize]').forEach((handle) => {
      handle.addEventListener('mousedown', (event) => {
        if (isFullscreen) return;
        event.preventDefault();
        const mode = handle.dataset.previewResize;
        const rect = modal.getBoundingClientRect();
        const startX = event.clientX;
        const startY = event.clientY;
        const startWidth = rect.width;
        const startHeight = rect.height;
        const maxWidth = window.innerWidth - 32;
        const maxHeight = window.innerHeight - 32;

        const onMove = (moveEvent) => {
          const nextWidth = Math.min(maxWidth, Math.max(820, startWidth + moveEvent.clientX - startX));
          const nextHeight = Math.min(maxHeight, Math.max(420, startHeight + moveEvent.clientY - startY));
          if (mode === 'right' || mode === 'corner') {
            modal.style.width = `${nextWidth}px`;
          }
          if (mode === 'bottom' || mode === 'corner') {
            modal.style.height = `${nextHeight}px`;
          }
        };

        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    });
  },

  bindBusinessVoidEvents() {
    document.querySelectorAll('.qa-business-void-trigger:not([data-void-bound])').forEach((trigger) => {
      trigger.dataset.voidBound = 'true';
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const scope = trigger.dataset.scope;
        const row = scope === 'standard' ? this.standardData[Number(trigger.dataset.index)] : this.data.find(item => item.id === trigger.dataset.id);
        if (!row) return;
        const moduleName = scope === 'standard' ? '标准POS表' : '异常数据';
        if (!this.hasQaPermission(moduleName, '作废')) return;
        const nodeName = scope === 'standard' ? '待通过' : this.getExceptionDisplayStatus(this.getExceptionStatus(row));
        const commit = () => {
          const actor = Store.getState();
          const patch = { voidedBy: actor.userName || '当前用户', voidedAt: new Date().toLocaleString(), lastAction: '作废' };
          if (scope === 'standard') this.updateStandardStatus(row, '作废', patch);
          else this.updateExceptionStoreStatus(row, '作废', patch);
          if (typeof IngestionView !== 'undefined' && IngestionView.recordBusinessVoidLog) IngestionView.recordBusinessVoidLog(moduleName, nodeName, row.storeName || row.storeCode);
          setTimeout(() => { scope === 'standard' ? this.renderStandardTable() : this.renderExceptionTable(); Dialog.toast('门店单据已作废', 'success'); }, 80);
        };
        if (typeof IngestionView !== 'undefined' && IngestionView.confirmVoidBusinessRecord) {
          IngestionView.confirmVoidBusinessRecord({ moduleName, nodeName, storeName: row.storeName || row.storeCode, onConfirm: commit });
        } else commit();
      });
    });
  },

  bindStandardPreviewEvents() {
    this.bindBusinessVoidEvents();
    document.querySelectorAll('.qa-standard-field-mapping-trigger').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const row = this.standardData[Number(trigger.dataset.index)];
        if (row) this.openQaFieldMappingDialog(row);
      });
    });
    document.querySelectorAll('.qa-standard-preview-trigger').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const productKey = trigger.closest('tr')?.dataset.productKey || '';
        this.openStandardPreview(Number(trigger.dataset.index), productKey);
      });
    });
    document.querySelectorAll('.qa-standard-detail-trigger').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const index = Number(trigger.dataset.index);
        const row = this.standardData[index];
        if (!row || typeof IngestionView === 'undefined' || typeof IngestionView.openDocumentDetail !== 'function') return;
        if (!this.hasQaPermission('标准POS表', '查看') || !this.hasQaPermission('标准POS表', '单据详情')) {
          Dialog.toast('当前账号无单据详情权限', 'warning');
          return;
        }
        const productIndex = Number(trigger.closest('tr')?.dataset.productIndex);
        const productDetail = this.standardDisplayMode === 'detail' && Number.isFinite(productIndex)
          ? this.getStandardPreviewRows(row)[productIndex]
          : null;
        const product = productDetail ? this.getQaProductFields(productDetail, row, productIndex) : null;
        IngestionView.openDocumentDetail({
          moduleName: '质量检查 - 标准POS表',
          currentNode: '标准POS表',
          title: row.storeName,
          nameLabel: '门店名称',
          statusText: this.getStandardDisplayStatus(this.getStandardStatus(row)),
          sourceFileName: this.getStandardSourceFileName(index, row),
          row: {
            ...row,
            ...this.getStandardWorkflow(row),
            sourceFileName: this.getStandardSourceFileName(index, row),
            updatedAt: row.updatedAt || this.getStandardSourceTime(index)
          },
          moduleFields: [
            { label: '门店编码', value: row.storeCode || '-' },
            { label: '当前责任人', value: this.getStandardResponsibility(row).currentOwnerName || '-' },
            { label: '最近操作人', value: this.getStandardResponsibility(row).lastOperatorName || '-' },
            { label: '驳回原因', value: this.getStandardWorkflow(row).rejectNote || '-' },
            { label: '营业处理说明', value: this.getStandardWorkflow(row).salesSubmitNote || '-' },
            { label: '置信度', value: row.confidence || '-' },
            { label: 'AI判断', value: row.aiNote || '-' },
            { label: 'ACC', value: this.getQaAccName(row, index) },
            { label: '本部', value: this.getHeadquarter(row) || '-' },
            { label: '营业所', value: row.salesOffice || '-' },
            { label: '经销商', value: row.dealer || '-' },
            ...(product ? [
              { label: '客户产品号', value: product.customerProductCode || '-' },
              { label: '客户产品名称', value: product.customerProductName || '-' },
              { label: '客户条形码', value: product.customerBarcode || '-' },
              { label: '好丽友产品编码', value: product.orionProductCode || '-' },
              { label: '好丽友条形码', value: product.orionBarcode || '-' },
              { label: '好丽友产品名称', value: product.orionProductName || '-' }
            ] : [])
          ]
        });
      });
    });
    document.querySelectorAll('.qa-standard-workflow-action').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const row = this.standardData[Number(trigger.dataset.index)];
        if (!row) return;
        const action = trigger.dataset.action;
        if (action === 'reject-standard') {
          this.openStandardRejectConfirm(row);
          return;
        }
        if (action === 'submit-standard-review') {
          this.openStandardSalesSubmitDialog(row);
          return;
        }
        if (action === 'approve-standard') {
          if (!this.isPosActor() || !this.hasQaPermission('标准POS表', '通过') || !['待通过', 'POS担当待处理'].includes(this.getStandardStatus(row))) {
            Dialog.toast('当前账号或状态不可通过', 'warning');
            return;
          }
          this.openStandardApproveConfirm(row);
        }
      });
    });
  },

  bindExceptionEvents() {
    this.bindBusinessVoidEvents();
    document.querySelectorAll('.qa-field-mapping-trigger').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const row = this.data.find((item) => item.id === trigger.dataset.id);
        if (row) this.openQaFieldMappingDialog(row);
      });
    });
    document.querySelectorAll('.qa-exception-document-detail-trigger').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const row = this.data.find((item) => item.id === trigger.dataset.id);
        if (!row || typeof IngestionView === 'undefined' || typeof IngestionView.openDocumentDetail !== 'function') return;
        if (!this.hasQaPermission('异常数据', '查看') || !this.hasQaPermission('异常数据', '单据详情')) {
          Dialog.toast('当前账号无单据详情权限', 'warning');
          return;
        }
        const standardIndex = this.standardData.findIndex((item) => item.storeCode === row.storeCode || item.storeName === row.storeName);
        const sourceIndex = standardIndex >= 0 ? standardIndex : 0;
        const sourceFileName = this.getStandardSourceFileName(sourceIndex, row);
        const responsibility = this.getExceptionResponsibility(row);
        const product = this.exceptionDisplayMode === 'detail' ? this.getQaProductFields(row, row) : null;
        IngestionView.openDocumentDetail({
          moduleName: '质量检查 - 异常数据',
          currentNode: '异常数据',
          title: row.storeName || row.storeCode || '异常单据',
          nameLabel: '门店名称',
          statusText: this.getExceptionDisplayStatus(this.getExceptionStatus(row)),
          sourceFileName,
          row: {
            ...row,
            sourceFileName,
            updatedAt: row.updatedAt || this.getStandardSourceTime(sourceIndex)
          },
          moduleFields: [
            { label: '门店编码', value: row.storeCode || '-' },
            { label: '当前责任人', value: responsibility.currentOwnerName || '-' },
            { label: '最近操作人', value: responsibility.lastOperatorName || '-' },
            { label: '驳回原因', value: row.rejectNote || '-' },
            { label: '营业处理说明', value: row.salesSubmitNote || '-' },
            { label: '异常类型', value: row.conflictType || '-' },
            { label: 'AI判断', value: row.aiJudgment || '-' },
            { label: 'ACC', value: this.getQaAccName(row) },
            { label: '本部', value: this.getHeadquarter(row) || '-' },
            { label: '营业所', value: row.salesOffice || '-' },
            { label: '经销商', value: row.dealer || '-' },
            ...(product ? [
              { label: '客户产品号', value: product.customerProductCode || '-' },
              { label: '客户产品名称', value: product.customerProductName || '-' },
              { label: '客户条形码', value: product.customerBarcode || '-' },
              { label: '好丽友产品编码', value: product.orionProductCode || '-' },
              { label: '好丽友条形码', value: product.orionBarcode || '-' },
              { label: '好丽友产品名称', value: product.orionProductName || '-' },
              { label: '销售数量（个）', value: row.quantity ?? '-' },
              { label: '销售金额（元）', value: row.amount ?? '-' },
              { label: '成本（元）', value: row.cost ?? '-' },
              { label: '零售单价（元）', value: row.retailPrice ?? '-' },
              { label: '系统计算数量（个）', value: this.getSystemCalculatedMetrics(row).systemCalculatedQuantity },
              { label: '系统计算金额（元）', value: this.getSystemCalculatedMetrics(row).systemCalculatedAmount === '-' ? '-' : `￥${this.getSystemCalculatedMetrics(row).systemCalculatedAmount}` }
            ] : [])
          ]
        });
      });
    });

    document.querySelectorAll('.qa-exception-preview-trigger').forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        const row = this.data.find((item) => item.id === trigger.dataset.id);
        if (row) this.openExceptionOriginalPreview(row);
      });
    });

    document.querySelectorAll('#qa-tbody .action-btn').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        if (button.disabled) return;
        const row = this.data.find((item) => item.id === button.dataset.id);
        if (!row) return;
        const action = button.dataset.action;
        if (action === 'force-pass') { QAForcePass.open([row], this.exceptionDisplayMode !== 'detail'); return; }
        if (action === 'reject') {
          if (!this.isPosActor() || !this.hasFullDataScope() || !['待处理', 'POS担当待处理'].includes(this.getExceptionStatus(row))) {
            Dialog.toast('当前账号或单据状态不可驳回', 'warning');
            return;
          }
          this.openExceptionRejectConfirm(row);
          return;
        }
        if (action === 'submit-sales-result') {
          if (!this.canSalesHandleException(row)) {
            Dialog.toast('当前异常数据尚未流转至当前账号处理', 'warning');
            return;
          }
          this.openExceptionSalesSubmitDialog(row);
          return;
        }
        if (action === 'stash') {
          if (typeof Dialog !== 'undefined') {
            Dialog.toast(`${row.storeName || row.storeCode} 已暂存`, 'success');
          }
          return;
        }
        if (action === 'approve' && typeof Dialog !== 'undefined') {
          if (!this.isPosActor()) return;
          this.confirmExceptionApproval([row]);
        }
      });
    });
  },

  openExceptionRejectConfirm(row) {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const team = this.getRejectTeam(row);
    const rejectAssignee = this.getRejectAssignee(team);
    const rejectAssigneeDisplay = rejectAssignee.user;
    const isAgain = this.getExceptionStatus(row) === 'POS担当待处理';
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6">
        <div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden animate-[fadeIn_0.18s_ease-out]">
          <div class="px-6 py-5 border-b border-gray-100 flex items-start justify-between gap-4">
            <div>
              <h3 class="text-lg font-bold text-[#1d2129]">驳回</h3>
              <p class="mt-1 text-sm text-[#86909c]">${row.storeName || '-'} · ${row.storeCode || '-'}</p>
            </div>
            <button type="button" id="qa-reject-confirm-close" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="px-6 py-5 space-y-4">
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">驳回影响范围</h4>
              <div class="rounded-xl bg-[#f7f8fa] px-4 py-3 text-sm leading-6 text-[#4e5969]">驳回按门店维度执行，该门店下所有存在产品异常的单据，将随门店一并同步驳回。</div>
            </section>
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">驳回信息</h4>
              <dl class="overflow-hidden rounded-xl bg-[#f7f8fa]">
                <div class="grid grid-cols-[96px_1fr] gap-3 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">AI 判断</dt>
                  <dd class="text-sm leading-6 text-[#1d2129]">${this.escapeHtml(row.aiJudgment || '-')}</dd>
                </div>
                <div class="grid grid-cols-[96px_1fr] gap-3 border-t border-gray-200/70 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">营业担当</dt>
                  <dd class="text-sm font-semibold text-[#1d2129]">${this.escapeHtml(rejectAssigneeDisplay)}</dd>
                </div>
              </dl>
            </section>
            <label class="block">
              <span class="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#86909c]">手动备注信息</span>
              <textarea id="qa-reject-manual-note" rows="3" maxlength="500"
                class="w-full resize-none rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm leading-6 text-[#1d2129] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                placeholder="请输入补充说明或处理建议">${this.escapeHtml(row.rejectNote || '')}</textarea>
              <span class="mt-1.5 block text-xs text-[#86909c]">选填，可补充本次驳回的具体原因或处理建议</span>
            </label>
          </div>
          <div class="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button type="button" id="qa-reject-confirm-cancel" class="rounded-lg bg-gray-100 px-4 py-2 text-sm text-[#4e5969] hover:bg-gray-200">取消</button>
            <button type="button" id="qa-reject-confirm-submit" class="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600">${isAgain ? '确认再次驳回' : '确认驳回'}</button>
          </div>
        </div>
      </div>
    `;
    const close = () => {
      overlay.innerHTML = '';
    };
    overlay.querySelector('#qa-reject-confirm-close')?.addEventListener('click', close);
    overlay.querySelector('#qa-reject-confirm-cancel')?.addEventListener('click', close);
    overlay.querySelector('#qa-reject-confirm-submit')?.addEventListener('click', () => {
      const rejectNote = overlay.querySelector('#qa-reject-manual-note')?.value?.trim() || '';
      this.rejectedStoreCodes.add(row.storeCode);
      this.updateExceptionStoreStatus(row, '营业担当处理中', {
        rejectNote,
        currentOwnerName: rejectAssignee.user,
        currentOwnerTeam: rejectAssignee.team,
        currentOwnerUserName: rejectAssignee.user,
        rejectedBy: Store.getState().userName || 'POS担当',
        rejectedAt: new Date().toLocaleString()
      });
      close();
      this.renderExceptionTable();
      if (typeof Dialog !== 'undefined') {
        Dialog.toast(`${row.storeName || row.storeCode} 已${isAgain ? '再次' : ''}驳回至 ${rejectAssigneeDisplay}`, 'success');
      }
    });
  },

  openStandardApproveConfirm(row) {
    if (!row || !this.isPosActor() || !this.hasQaPermission('标准POS表', '通过')) {
      Dialog.toast('当前账号无标准POS表通过权限', 'warning');
      return;
    }
    if (!['待通过', 'POS担当待处理'].includes(this.getStandardStatus(row))) {
      Dialog.toast('当前状态不可通过', 'warning');
      return;
    }
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-6 backdrop-blur-sm">
        <div class="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div class="flex items-start justify-between border-b border-gray-100 px-6 py-5">
            <div>
              <h3 class="text-lg font-bold text-[#1d2129]">确认通过标准POS表</h3>
              <p class="mt-1 text-sm text-[#86909c]">${this.escapeHtml(row.storeName || '-')} · ${this.escapeHtml(row.storeCode || '-')}</p>
            </div>
            <button id="qa-standard-approve-close" class="h-8 w-8 rounded-lg text-[#86909c] hover:bg-gray-100" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="space-y-4 px-6 py-5">
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">通过影响范围</h4>
              <div class="rounded-xl bg-[#f7f8fa] px-4 py-3 text-sm leading-6 text-[#4e5969]">通过按门店维度执行。确认后，该门店下本次待审核的标准 POS 数据将统一标记为已通过，并进入后续数据处理环节。</div>
            </section>
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">通过信息</h4>
              <dl class="overflow-hidden rounded-xl bg-[#f7f8fa]">
                <div class="grid grid-cols-[96px_1fr] gap-3 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">AI 判断</dt>
                  <dd class="text-sm leading-6 text-[#1d2129]">${this.escapeHtml(row.aiNote || '-')}</dd>
                </div>
                <div class="grid grid-cols-[96px_1fr] gap-3 border-t border-gray-200/70 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">审核结果</dt>
                  <dd class="text-sm font-semibold text-emerald-600">通过</dd>
                </div>
              </dl>
            </section>
            <label class="block">
              <span class="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#86909c]">手动备注信息</span>
              <textarea id="qa-standard-approve-note" rows="3" maxlength="500" class="w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm leading-6 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" placeholder="请输入补充说明或审核意见"></textarea>
              <span class="mt-1.5 block text-xs text-[#86909c]">选填，可补充本次通过的审核依据或说明</span>
            </label>
          </div>
          <div class="flex justify-end gap-3 border-t border-gray-100 px-6 py-4">
            <button id="qa-standard-approve-cancel" class="rounded-lg bg-gray-100 px-4 py-2 text-sm text-[#4e5969] hover:bg-gray-200">取消</button>
            <button id="qa-standard-approve-submit" class="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-blue-700">确认通过</button>
          </div>
        </div>
      </div>`;
    const close = () => { overlay.innerHTML = ''; };
    overlay.querySelector('#qa-standard-approve-close')?.addEventListener('click', close);
    overlay.querySelector('#qa-standard-approve-cancel')?.addEventListener('click', close);
    overlay.querySelector('#qa-standard-approve-submit')?.addEventListener('click', () => {
      const approveNote = overlay.querySelector('#qa-standard-approve-note')?.value.trim() || '';
      this.approvedStandardStoreCodes.add(row.storeCode);
      this.updateStandardStatus(row, '已通过', {
        approveNote,
        approvedBy: Store.getState().userName || 'POS担当',
        approvedAt: new Date().toLocaleString()
      });
      close();
      this.renderStandardTable();
      Dialog.toast(`${row.storeName} 已通过`, 'success');
    });
  },

  openStandardRejectConfirm(row) {
    if (!row || !this.isPosActor() || !this.hasQaPermission('标准POS表', '驳回')) {
      Dialog.toast('当前账号无标准POS表驳回权限', 'warning');
      return;
    }
    const status = this.getStandardStatus(row);
    if (!['待通过', 'POS担当待处理'].includes(status)) {
      Dialog.toast('当前状态不可驳回', 'warning');
      return;
    }
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const isAgain = status === 'POS担当待处理';
    const team = row.salesTeam || '营业 Team';
    const rejectAssignee = this.getRejectAssignee(team);
    const rejectAssigneeDisplay = rejectAssignee.user;
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-6 backdrop-blur-sm">
        <div class="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div class="flex items-start justify-between border-b border-gray-100 px-6 py-5">
            <div>
              <h3 class="text-lg font-bold">驳回</h3>
              <p class="mt-1 text-sm text-[#86909c]">${this.escapeHtml(row.storeName)} · ${this.escapeHtml(row.storeCode)}</p>
            </div>
            <button id="qa-standard-reject-close" class="h-8 w-8 rounded-lg text-[#86909c] hover:bg-gray-100" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="space-y-4 px-6 py-5">
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">驳回影响范围</h4>
              <div class="rounded-xl bg-[#f7f8fa] px-4 py-3 text-sm leading-6 text-[#4e5969]">驳回按门店维度执行，该门店下所有存在产品异常的单据，将随门店一并同步驳回。</div>
            </section>
            <section>
              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wide text-[#86909c]">驳回信息</h4>
              <dl class="overflow-hidden rounded-xl bg-[#f7f8fa]">
                <div class="grid grid-cols-[96px_1fr] gap-3 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">AI 判断</dt>
                  <dd class="text-sm leading-6 text-[#1d2129]">${this.escapeHtml(row.aiNote || '-')}</dd>
                </div>
                <div class="grid grid-cols-[96px_1fr] gap-3 border-t border-gray-200/70 px-4 py-3">
                  <dt class="text-sm font-medium text-[#4e5969]">营业担当</dt>
                  <dd class="text-sm font-semibold text-[#1d2129]">${this.escapeHtml(rejectAssigneeDisplay)}</dd>
                </div>
              </dl>
            </section>
            <label class="block">
              <span class="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#86909c]">手动备注信息</span>
              <textarea id="qa-standard-reject-note" rows="3" maxlength="500" class="w-full resize-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm leading-6 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" placeholder="请输入补充说明或处理建议"></textarea>
              <span class="mt-1.5 block text-xs text-[#86909c]">选填，可补充本次驳回的具体原因或处理建议</span>
            </label>
          </div>
          <div class="flex justify-end gap-3 border-t border-gray-100 px-6 py-4">
            <button id="qa-standard-reject-cancel" class="rounded-lg bg-gray-100 px-4 py-2 text-sm hover:bg-gray-200">取消</button>
            <button id="qa-standard-reject-submit" class="rounded-lg bg-red-500 px-4 py-2 text-sm text-white hover:bg-red-600">${isAgain ? '确认再次驳回' : '确认驳回'}</button>
          </div>
        </div>
      </div>`;
    const close = () => { overlay.innerHTML = ''; };
    overlay.querySelector('#qa-standard-reject-close')?.addEventListener('click', close);
    overlay.querySelector('#qa-standard-reject-cancel')?.addEventListener('click', close);
    overlay.querySelector('#qa-standard-reject-submit')?.addEventListener('click', () => {
      const rejectNote = overlay.querySelector('#qa-standard-reject-note')?.value.trim() || '';
      this.updateStandardStatus(row, '营业担当处理中', {
        rejectNote, currentOwnerName: rejectAssignee.label, currentOwnerTeam: rejectAssignee.team,
        currentOwnerUserName: rejectAssignee.user,
        rejectedBy: Store.getState().userName || 'POS担当', rejectedAt: new Date().toLocaleString()
      });
      this.moveStandardRowToException(row, {
        rejectNote,
        issue: rejectNote || row.aiNote || '标准POS表复核驳回',
        reason: rejectNote || row.aiNote || '标准POS表复核驳回',
        currentOwnerName: rejectAssignee.user,
        currentOwnerTeam: rejectAssignee.team,
        currentOwnerUserName: rejectAssignee.user,
        rejectedBy: Store.getState().userName || 'POS担当',
        rejectedAt: new Date().toLocaleString(),
        lastOperatorName: Store.getState().userName || 'POS担当',
        lastOperatedAt: new Date().toLocaleString()
      });
      close();
      this.renderStandardTable();
      this.syncQaStatusTabCounts();
      Dialog.toast(`${row.storeName} 已移入“异常数据－驳回待处理”，当前责任人：${rejectAssigneeDisplay}`, 'success');
    });
  },

  openStandardSalesSubmitDialog(row) {
    if (!row || !this.canSalesHandleStandard(row) || !this.hasQaPermission('标准POS表', '提交复核')) {
      Dialog.toast('当前标准POS表尚未流转至当前账号处理', 'warning');
      return;
    }
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const workflow = this.getStandardWorkflow(row);
    overlay.innerHTML = `<div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6"><div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden"><div class="px-6 py-5 border-b border-gray-100"><h3 class="text-lg font-bold">提交标准POS表复核</h3><p class="mt-1 text-sm text-[#86909c]">${this.escapeHtml(row.storeName)} · ${this.escapeHtml(row.storeCode)}</p></div><div class="px-6 py-5 space-y-4"><div class="rounded-xl border border-red-100 bg-red-50 px-4 py-3"><div class="text-xs font-semibold text-red-500">POS驳回原因</div><div class="mt-1 text-sm">${this.escapeHtml(workflow.rejectNote || '-')}</div></div><label class="block"><span class="mb-2 block text-xs font-semibold">处理说明 <em class="text-red-500">*</em></span><textarea id="qa-standard-sales-note" rows="4" class="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"></textarea></label></div><div class="px-6 py-4 border-t border-gray-100 flex justify-end gap-3"><button id="qa-standard-sales-cancel" class="px-4 py-2 rounded-lg bg-gray-100 text-sm">取消</button><button id="qa-standard-sales-submit" class="px-4 py-2 rounded-lg bg-brand text-white text-sm">提交POS复核</button></div></div></div>`;
    const close = () => { overlay.innerHTML = ''; };
    overlay.querySelector('#qa-standard-sales-cancel')?.addEventListener('click', close);
    overlay.querySelector('#qa-standard-sales-submit')?.addEventListener('click', () => {
      const salesSubmitNote = overlay.querySelector('#qa-standard-sales-note')?.value.trim() || '';
      if (!salesSubmitNote) { Dialog.toast('请填写处理说明', 'warning'); return; }
      this.updateStandardStatus(row, 'POS担当待处理', {
        salesSubmitNote, salesSubmittedBy: Store.getState().userName || '营业担当', salesSubmittedAt: new Date().toLocaleString()
      });
      close();
      this.renderStandardTable();
      Dialog.toast(`${row.storeName} 已提交POS担当复核`, 'success');
    });
  },

  openExceptionSalesSubmitDialog(row) {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    overlay.innerHTML = `
      <div class="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center px-6">
        <div class="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden animate-[fadeIn_0.18s_ease-out]">
          <div class="px-6 py-5 border-b border-gray-100 flex items-start justify-between gap-4">
            <div>
              <h3 class="text-lg font-bold text-[#1d2129]">通过异常数据</h3>
              <p class="mt-1 text-sm text-[#86909c]">${row.storeName || '-'} · ${row.storeCode || '-'}</p>
            </div>
            <button type="button" id="qa-sales-submit-close" class="w-8 h-8 rounded-lg text-[#86909c] hover:bg-gray-100 hover:text-[#1d2129] transition-colors">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="px-6 py-5 space-y-4">
            <div class="rounded-xl bg-blue-50 border border-blue-100 px-4 py-3">
              <div class="text-xs font-semibold text-brand mb-1">当前责任方</div>
              <div class="text-sm leading-6 text-[#1d2129]">${this.getRejectTeam(row)} 处理完成后提交 POS担当复核</div>
            </div>
            <div>
              <label for="qa-sales-submit-note" class="block mb-2 text-xs font-semibold text-[#4e5969]">处理说明</label>
              <textarea id="qa-sales-submit-note" rows="4"
                class="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm leading-6 text-[#1d2129] resize-none focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                placeholder="请输入补充、修正或回传说明">${row.salesSubmitNote || ''}</textarea>
            </div>
            <p class="text-xs text-[#86909c] leading-5"><span class="font-semibold text-[#4e5969]">说明：</span>提交后，该门店对应异常状态将变为「待复核」，当前责任人变更为 POS担当。</p>
          </div>
          <div class="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button type="button" id="qa-sales-submit-cancel" class="px-4 py-2 rounded-lg text-sm text-[#4e5969] bg-gray-100 hover:bg-gray-200 transition-colors">取消</button>
            <button type="button" id="qa-sales-submit-confirm" class="px-4 py-2 rounded-lg text-sm text-white bg-brand hover:bg-blue-700 transition-colors shadow-sm">通过</button>
          </div>
        </div>
      </div>
    `;
    const close = () => {
      overlay.innerHTML = '';
    };
    overlay.querySelector('#qa-sales-submit-close')?.addEventListener('click', close);
    overlay.querySelector('#qa-sales-submit-cancel')?.addEventListener('click', close);
    overlay.querySelector('#qa-sales-submit-confirm')?.addEventListener('click', () => {
      const salesSubmitNote = overlay.querySelector('#qa-sales-submit-note')?.value?.trim() || '';
      this.updateExceptionStoreStatus(row, 'POS担当待处理', {
        salesSubmitNote,
        salesSubmittedBy: Store.getState().userName || '营业担当',
        salesSubmittedAt: new Date().toLocaleString()
      });
      close();
      this.renderExceptionTable();
      if (typeof Dialog !== 'undefined') {
        Dialog.toast(`${row.storeName || row.storeCode} 已提交 POS担当复核`, 'success');
      }
    });
  },

  updateStandardBatchButtons() {
    const selected = document.querySelectorAll('.row-cb-qa-standard:checked').length;
    const approveBtn = document.getElementById('qa-btn-batch-approve');
    if (approveBtn) {
      approveBtn.disabled = selected === 0;
      approveBtn.className = selected > 0
        ? 'px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:bg-blue-700 hover:shadow-brand/30 hover:-translate-y-0.5'
        : 'px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
      const activeStatus = this.activeQaStatusTab[this.activeQaTab] || '';
      approveBtn.classList.toggle('hidden', activeStatus === '' || (this.activeQaTab === 'standard' && activeStatus === '已通过'));
    }
  },

  bindStandardSelectionEvents() {
    const selectAll = document.getElementById('qa-standard-select-all');
    const rowCheckboxes = Array.from(document.querySelectorAll('.row-cb-qa-standard'));
    const selectableCheckboxes = rowCheckboxes.filter((checkbox) => !checkbox.disabled);
    const approveBtn = document.getElementById('qa-btn-batch-approve');

    const syncSelection = () => {
      const checked = selectableCheckboxes.filter((checkbox) => checkbox.checked);
      if (selectAll) {
        selectAll.disabled = selectableCheckboxes.length === 0;
        selectAll.checked = checked.length > 0 && checked.length === selectableCheckboxes.length;
        selectAll.indeterminate = checked.length > 0 && checked.length < selectableCheckboxes.length;
      }
      if (this.activeQaTab === 'standard' && approveBtn) {
        approveBtn.disabled = checked.length === 0;
        approveBtn.className = checked.length > 0
          ? 'px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:bg-blue-700 hover:shadow-brand/30 hover:-translate-y-0.5'
          : 'px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
        approveBtn.classList.toggle('hidden', ['', '已通过', '作废'].includes(this.activeQaStatusTab.standard || ''));
        approveBtn.innerHTML = `<i class="fa-solid fa-check mr-1"></i>通过${checked.length ? `（${checked.length}）` : ''}`;
      }
    };

    selectAll?.addEventListener('change', (event) => {
      selectableCheckboxes.forEach((checkbox) => {
        checkbox.checked = event.target.checked;
      });
      syncSelection();
    });

    rowCheckboxes.forEach((checkbox) => {
      checkbox.addEventListener('change', syncSelection);
    });

    if (approveBtn) approveBtn.onclick = () => {
      const permitted = this.isPosActor()
        ? this.hasQaPermission('标准POS表', '通过')
        : this.hasQaPermission('标准POS表', '提交复核');
      if (!permitted) {
        Dialog.toast('当前账号无批量处理权限', 'warning');
        return;
      }
      const storeCodes = [...new Set(selectableCheckboxes.filter((checkbox) => checkbox.checked).map((checkbox) => checkbox.value).filter(Boolean))];
      const selectedRows = storeCodes.map((code) => this.standardData.find((row) => row.storeCode === code)).filter(Boolean);
      if (selectedRows.length === 0) return;
      if (this.isPosActor()) {
        selectedRows.forEach((row) => {
          this.approvedStandardStoreCodes.add(row.storeCode);
          this.updateStandardStatus(row, '已通过', { approvedBy: Store.getState().userName || 'POS担当', approvedAt: new Date().toLocaleString() });
        });
        Dialog.toast(`已通过 ${selectedRows.length} 个门店的标准POS表`, 'success');
        this.renderStandardTable();
        return;
      }
      if (!this.hasQaPermission('标准POS表', '提交复核')) {
        Dialog.toast('当前账号无提交复核权限', 'warning');
        return;
      }
      Dialog.show({
        title: '批量提交标准POS表复核',
        content: `<label class="block text-left"><span class="mb-2 block text-sm">处理说明 <em class="text-red-500">*</em></span><textarea id="qa-standard-batch-note" rows="4" class="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"></textarea></label>`,
        confirmText: '提交POS复核', cancelText: '取消',
        onConfirm: () => {
          const note = document.getElementById('qa-standard-batch-note')?.value.trim() || '';
          if (!note) { Dialog.toast('请填写处理说明', 'warning'); return false; }
          selectedRows.forEach((row) => this.updateStandardStatus(row, 'POS担当待处理', { salesSubmitNote: note, salesSubmittedBy: Store.getState().userName || '营业担当', salesSubmittedAt: new Date().toLocaleString() }));
          this.renderStandardTable();
          Dialog.toast(`已提交 ${selectedRows.length} 个门店至POS担当复核`, 'success');
        }
      });
    };

    syncSelection();
  },

  bindExceptionSelectionEvents() {
    const selectAll = document.getElementById('qa-exception-select-all');
    const rowCheckboxes = Array.from(document.querySelectorAll('.row-cb-qa'));
    const selectableCheckboxes = rowCheckboxes.filter((checkbox) => !checkbox.disabled);
    const approveBtn = document.getElementById('qa-btn-batch-approve');

    const syncSelection = () => {
      const checked = selectableCheckboxes.filter((checkbox) => checkbox.checked);
      if (selectAll) {
        selectAll.disabled = selectableCheckboxes.length === 0;
        selectAll.checked = checked.length > 0 && checked.length === selectableCheckboxes.length;
        selectAll.indeterminate = checked.length > 0 && checked.length < selectableCheckboxes.length;
        selectAll.title = selectableCheckboxes.length === 0 ? '当前页面没有可处理数据' : '选择当前页面可处理数据';
      }
      if (this.activeQaTab === 'exception' && approveBtn) {
        const activeStatus = this.activeQaStatusTab.exception || '';
        approveBtn.disabled = checked.length === 0;
        approveBtn.className = checked.length > 0
          ? 'px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium transition-all shadow-sm shadow-brand/20 hover:bg-blue-700 hover:shadow-brand/30 hover:-translate-y-0.5'
          : 'px-4 py-2 bg-[#86909c] text-white rounded-lg text-sm font-medium transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
        approveBtn.classList.toggle('hidden', ['', '待处理', '作废'].includes(activeStatus));
        const actionLabel = activeStatus === '驳回待处理'
          ? '提交'
          : (this.isPosActor() ? '复核通过' : '提交复核');
        approveBtn.innerHTML = `<i class="fa-solid fa-check mr-1"></i>${actionLabel}${checked.length ? `（${checked.length}）` : ''}`;
      }
    };

    selectAll?.addEventListener('change', (event) => {
      selectableCheckboxes.forEach((checkbox) => {
        checkbox.checked = event.target.checked;
      });
      syncSelection();
    });

    rowCheckboxes.forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        if (checkbox.disabled) checkbox.checked = false;
        syncSelection();
      });
    });

    if (approveBtn) approveBtn.onclick = () => {
      if (this.activeQaTab !== 'exception') return;
      const selectedIds = selectableCheckboxes
        .filter((checkbox) => checkbox.checked)
        .map((checkbox) => checkbox.value);
      if (selectedIds.length === 0) return;
      const selectedRows = selectedIds
        .map((id) => this.data.find((row) => row.id === id))
        .filter(Boolean);
      if (selectedRows.length === 0) return;

      if ((this.activeQaStatusTab.exception || '') === '驳回待处理') {
        if (!this.hasQaPermission('异常数据', '提交复核')) {
          Dialog.toast('当前账号无提交权限', 'warning');
          return;
        }
        this.confirmRejectedExceptionSubmit(selectedRows);
        return;
      }

      if (this.isPosActor()) {
        if (!this.hasQaPermission('异常数据', '通过')) {
          Dialog.toast('当前账号无通过权限', 'warning');
          return;
        }
        this.confirmExceptionApproval(selectedRows);
        return;
      } else {
        if (!this.hasQaPermission('异常数据', '提交复核')) {
          Dialog.toast('当前账号无提交复核权限', 'warning');
          return;
        }
        selectedRows.forEach((row) => this.updateExceptionStoreStatus(row, 'POS担当待处理', {
          salesSubmittedBy: Store.getState().userName || '营业担当',
          salesSubmittedAt: new Date().toLocaleString()
        }));
        if (typeof Dialog !== 'undefined') {
          Dialog.toast(`已通过 ${selectedRows.length} 条异常数据，提交至POS担当复核`, 'success');
        }
      }
      this.renderExceptionTable();
    };

    syncSelection();
  },

  toChineseText(text) {
    return String(text || '').split(' / ')[0];
  },

  getStatusFilterLabel(status) {
    return status;
  },

  updateStandardDisplayToggle() {
    const button = document.getElementById('qa-standard-display-toggle');
    const icon = document.getElementById('qa-standard-display-toggle-icon');
    if (!button || !icon) return;
    const isTableMode = this.standardDisplayMode === 'table';
    button.title = isTableMode ? '门店视图' : '产品视图';
    button.setAttribute('aria-label', isTableMode ? '当前为门店视图，点击切换为产品视图' : '当前为产品视图，点击切换为门店视图');
    icon.className = `fa-solid ${isTableMode ? 'fa-table-cells-large' : 'fa-list-ul'}`;
  },

  updateExceptionDisplayToggle() {
    const button = document.getElementById('qa-exception-display-toggle');
    const icon = document.getElementById('qa-exception-display-toggle-icon');
    if (!button || !icon) return;
    const isDetailMode = this.exceptionDisplayMode === 'detail';
    button.title = isDetailMode ? '产品视图' : '门店视图';
    button.setAttribute('aria-label', isDetailMode ? '当前为产品视图，点击切换为门店视图' : '当前为门店视图，点击切换为产品视图');
    icon.className = `fa-solid ${isDetailMode ? 'fa-list-ul' : 'fa-table-cells-large'}`;
  },

  syncQaGroupingUI() {
    const wrapper = document.getElementById('qa-grouping-wrapper');
    wrapper?.classList.remove('hidden');
    const field = this.getQaGroupingField();
    const options = document.getElementById('qa-grouping-options');
    if (options) {
      options.innerHTML = this.getQaGroupingOptions().map(option => `<label class="flex cursor-pointer items-center gap-2 rounded-lg px-0 py-2 hover:bg-blue-50"><input type="radio" name="qa-grouping" class="qa-grouping-option h-4 w-4 border-gray-300 text-brand focus:ring-brand" value="${option.value}"><span class="text-sm font-medium text-[#4e5969]">${option.label}</span></label>`).join('');
    }
    document.querySelectorAll('.qa-grouping-option').forEach(option => { option.checked = option.value === field; });
    const count = document.getElementById('qa-grouping-count');
    if (count) count.textContent = field === 'none' ? '' : '(1)';
  },

  getQaColumnStorageKey() {
    const mode = this.activeQaTab === 'standard' ? this.standardDisplayMode : this.exceptionDisplayMode;
    const version = mode === 'detail' ? 'v9' : 'v7';
    return `qa_visible_columns_${version}_${this.activeQaTab}_${mode}`;
  },

  getQaColumnOrderStorageKey() {
    const mode = this.activeQaTab === 'standard' ? this.standardDisplayMode : this.exceptionDisplayMode;
    const version = mode === 'detail' ? 'v7' : 'v5';
    return `platform_column_order_qa_${version}_${this.activeQaTab}_${mode}`;
  },

  getDefaultQaVisibleColumnIndexes(headers = []) {
    const hiddenByDefault = new Set([
      '客户系统',
      '客户门店号',
      '客户门店编码',
      '客户门店名称',
      '好丽友交易处编码',
      '本部Team',
      '区域',
      '营业所'
    ]);
    return headers.map((header, index) => hiddenByDefault.has(header.textContent.trim()) ? -1 : Number(header.dataset.platformColumnIndex ?? index)).filter(index => index >= 0);
  },

  getActiveQaTable() {
    const containerId = this.activeQaTab === 'standard' ? 'qa-standard-container' : 'qa-exception-container';
    return document.querySelector(`#${containerId} table`);
  },

  applyAllTabOperationVisibility() {
    const table = this.getActiveQaTable();
    if (!table) return;
    const isAllStatusView = (this.activeQaStatusTab[this.activeQaTab] || '') === '';
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr:first-child > th'));
    const operationIndex = headers.findIndex((header) => header.textContent.trim().startsWith('操作'));
    if (operationIndex < 0) return;
    headers[operationIndex].classList.remove('hidden');
    table.querySelectorAll(':scope > tbody > tr').forEach((row) => {
      if (row.children.length !== headers.length) return;
      row.children[operationIndex]?.classList.remove('hidden');
    });
    QAForcePass.sync(); QABatchActions.sync(); QABatchActions.bind();
    const hideBatchAction = isAllStatusView
      || (this.activeQaTab === 'standard' && ['已通过', '作废'].includes(this.activeQaStatusTab.standard || ''))
      || (this.activeQaTab === 'exception' && ['待处理', '作废'].includes(this.activeQaStatusTab.exception || ''));
    document.getElementById('qa-btn-batch-approve')?.classList.toggle('hidden', hideBatchAction);
  },

  syncQaTableLayout(table = this.getActiveQaTable()) {
    if (!table) return;
    if (typeof PlatformTableLayout !== 'undefined') {
      PlatformTableLayout.apply(table);
      return;
    }
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr:first-child > th'));
    const colgroup = table.querySelector(':scope > colgroup');
    if (!headers.length || !colgroup) return;
    const columns = headers.map((header, index) => {
      const label = header.textContent.trim();
      const width = index === 0 || !label ? 48 : this.getQaBusinessColumnWidth(label);
      const hidden = header.style.display === 'none';
      return { label, width, hidden };
    });
    const layoutSignature = columns.map(column => `${column.label}:${column.width}:${column.hidden ? 0 : 1}`).join('|');
    if (colgroup.dataset.qaLayoutSignature !== layoutSignature) {
      // Chromium ignores `display:none` on <col>, so hidden field definitions
      // must be removed from the active colgroup instead of merely hidden.
      colgroup.innerHTML = columns.filter(column => !column.hidden).map(column => `<col style="width:${column.width}px">`).join('');
      colgroup.dataset.qaLayoutSignature = layoutSignature;
    }
    const visibleColumnCount = columns.filter(column => !column.hidden).length;
    table.querySelectorAll(':scope > tbody > tr').forEach((row) => {
      // Empty-state and grouping rows use one spanning cell. Keeping the original
      // full-column colspan would recreate anonymous hidden columns on the right.
      if (row.children.length === 1) row.children[0].colSpan = visibleColumnCount;
    });
    const visibleWidth = headers.reduce((sum, header, index) => {
      if (header.style.display === 'none') return sum;
      const label = header.textContent.trim();
      return sum + (index === 0 || !label ? 48 : this.getQaBusinessColumnWidth(label));
    }, 0);
    const viewportWidth = table.parentElement?.clientWidth || 0;
    table.style.width = `${Math.max(visibleWidth, viewportWidth)}px`;
    table.style.minWidth = '100%';
  },

  applyQaColumnVisibility() {
    const table = this.getActiveQaTable();
    if (!table) return;
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr:first-child > th'));
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(this.getQaColumnStorageKey()) || 'null'); } catch (error) { saved = null; }
    const visible = new Set(Array.isArray(saved) ? saved.map(Number) : this.getDefaultQaVisibleColumnIndexes(headers));
    headers.forEach((header, index) => {
      const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
      const label = header.textContent.trim();
      const required = stableIndex === 0 || label === '状态' || label.startsWith('操作');
      const show = required || visible.has(stableIndex);
      header.style.display = show ? '' : 'none';
      table.querySelectorAll(':scope > tbody > tr').forEach(row => {
        if (row.children.length === headers.length) (row.querySelector(`[data-platform-column-index="${stableIndex}"]`) || row.children[index]).style.display = show ? '' : 'none';
      });
    });
    this.syncQaTableLayout(table);
  },

  syncQaColumnPanel() {
    const table = this.getActiveQaTable();
    const panel = document.getElementById('qa-column-options');
    if (!table || !panel) return;
    const headers = Array.from(table.querySelectorAll(':scope > thead > tr:first-child > th'));
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(this.getQaColumnStorageKey()) || 'null'); } catch (error) { saved = null; }
    const visible = new Set(Array.isArray(saved) ? saved.map(Number) : this.getDefaultQaVisibleColumnIndexes(headers));
    panel.innerHTML = headers.map((header, index) => {
      const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
      const label = header.textContent.trim() || '选择';
      const required = stableIndex === 0 || label === '状态' || label.startsWith('操作');
      return `<label class="${required ? 'hidden ' : ''}flex cursor-pointer items-center gap-2 rounded-lg px-1 py-2 hover:bg-gray-50"><input type="checkbox" class="qa-column-option rounded border-gray-300 text-brand" value="${stableIndex}" ${visible.has(stableIndex) ? 'checked' : ''}><span class="text-sm text-[#4e5969]">${this.escapeHtml(label)}</span></label>`;
    }).join('');
    panel.querySelectorAll('.qa-column-option').forEach(option => option.addEventListener('change', () => {
      const selected = Array.from(panel.querySelectorAll('.qa-column-option:checked')).map(item => Number(item.value));
      headers.forEach((header, index) => {
        const stableIndex = Number(header.dataset.platformColumnIndex ?? index);
        if (stableIndex === 0 || header.textContent.trim() === '状态' || header.textContent.trim().startsWith('操作')) selected.push(stableIndex);
      });
      localStorage.setItem(this.getQaColumnStorageKey(), JSON.stringify([...new Set(selected)]));
      this.applyQaColumnVisibility();
    }));
  },
  
  bindEvents() {
    document.getElementById("qa-exception-container")?.addEventListener("change", () => QAForcePass.sync());
    this.mountCompoundFilterPortal();
    this.bindCompoundFilterPanelEvents();
    document.getElementById('qa-compound-filter-btn')?.addEventListener('click', () => {
      if (!this.compoundFiltersExpanded) {
        this.compoundFilters = this.appliedCompoundFilters.map(item => ({ ...item }));
        this.compoundFilterMode = this.appliedCompoundFilterMode;
      }
      this.compoundFiltersExpanded = !this.compoundFiltersExpanded;
      this.renderCompoundFilterPanelIntoDom();
      this.updateCompoundFilterButton();
    });
    if (!this.compoundPositionBound) {
      window.addEventListener('resize', () => this.positionCompoundFilterPanel());
      window.addEventListener('scroll', () => this.positionCompoundFilterPanel(), true);
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && this.compoundFiltersExpanded) {
          this.handleCompoundFilterAction('close');
          document.getElementById('qa-compound-filter-btn')?.focus();
        }
      });
      this.compoundPositionBound = true;
    }

    const standardContainer = document.getElementById('qa-standard-container');
    const exceptionContainer = document.getElementById('qa-exception-container');

    const columnButton = document.getElementById('qa-column-button');
    const columnPanel = document.getElementById('qa-column-panel');
    columnButton?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.syncQaColumnPanel();
      document.getElementById('qa-grouping-panel')?.classList.add('hidden');
      columnPanel?.classList.toggle('hidden');
    });
    columnPanel?.addEventListener('click', event => event.stopPropagation());
    document.getElementById('qa-column-reset')?.addEventListener('click', () => {
      localStorage.removeItem(this.getQaColumnStorageKey());
      this.syncQaColumnPanel();
      this.applyQaColumnVisibility();
    });
    const groupingButton = document.getElementById('qa-grouping-button');
    const groupingPanel = document.getElementById('qa-grouping-panel');
    groupingButton?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.syncQaGroupingUI();
      columnPanel?.classList.add('hidden');
      groupingPanel?.classList.toggle('hidden');
    });
    groupingPanel?.addEventListener('click', event => event.stopPropagation());
    groupingPanel?.addEventListener('change', event => {
      const option = event.target.closest('.qa-grouping-option');
      if (!option) return;
      this.setQaGroupingField(option.value || 'none');
      this.syncQaGroupingUI();
      groupingPanel.classList.add('hidden');
      this.activeQaTab === 'standard' ? this.renderStandardTable() : this.renderExceptionTable();
    });
    document.getElementById('qa-btn-export')?.addEventListener('click', () => this.exportFilteredQaData());
    const columnObserver = new MutationObserver(() => {
      this.applyQaColumnVisibility();
      this.applyAllTabOperationVisibility();
    });
    if (standardContainer) columnObserver.observe(standardContainer, { childList: true, subtree: true });
    if (exceptionContainer) columnObserver.observe(exceptionContainer, { childList: true, subtree: true });

    const switchTab = (target) => {
      const showStandard = target === 'standard';
      const showException = target === 'exception';
      this.activeQaTab = target;
      document.getElementById('qa-compound-filter-wrap')?.classList.toggle('hidden', !showException);
      this.compoundFiltersExpanded = false;
      this.renderCompoundFilterPanelIntoDom();
      this.updateCompoundFilterButton();
      const searchCombo = document.getElementById('qa-search-combo-wrapper');
      const standardStatusLabel = document.getElementById('qa-standard-status-label-group');
      const standardStatusWrapper = document.getElementById('qa-standard-status-select-wrapper');
      const exceptionStatusLabel = document.getElementById('qa-status-label-group');
      const exceptionStatusWrapper = document.getElementById('qa-status-select-wrapper');
      if (searchCombo) {
        if (showStandard) searchCombo.after(standardStatusLabel, standardStatusWrapper);
        else searchCombo.after(exceptionStatusLabel, exceptionStatusWrapper);
      }
      const onAllStatusTab = (this.activeQaStatusTab[target] || '') === '';
      standardContainer?.classList.toggle('hidden', !showStandard);
      exceptionContainer?.classList.toggle('hidden', !showException);
      document.getElementById('qa-confidence-label-group')?.classList.toggle('hidden', showException);
      document.getElementById('qa-confidence-select-wrapper')?.classList.toggle('hidden', showException);
      standardStatusLabel?.classList.toggle('hidden', !showStandard || !onAllStatusTab);
      standardStatusWrapper?.classList.toggle('hidden', !showStandard || !onAllStatusTab);
      document.getElementById('qa-exception-type-label-group')?.classList.toggle('hidden', !showException);
      document.getElementById('qa-exception-type-select-wrapper')?.classList.toggle('hidden', !showException);
      exceptionStatusLabel?.classList.toggle('hidden', !showException || !onAllStatusTab);
      exceptionStatusWrapper?.classList.toggle('hidden', !showException || !onAllStatusTab);
      document.getElementById('qa-standard-display-toggle')?.classList.toggle('hidden', !showStandard);
      document.getElementById('qa-exception-display-toggle')?.classList.toggle('hidden', !showException);
      document.getElementById('qa-btn-export')?.classList.toggle('hidden', !this.hasQaPermission(showStandard ? '标准POS表' : '异常数据', '导出'));
      this.syncQaGroupingUI();
      const batchButton = document.getElementById('qa-btn-batch-approve');
      if (batchButton) {
        batchButton.innerHTML = showStandard
          ? '<i class="fa-solid fa-check mr-1"></i>通过'
          : ((this.activeQaStatusTab.exception || '') === '驳回待处理'
            ? '<i class="fa-solid fa-check mr-1"></i>提交'
            : (!this.isPosActor()
            ? '<i class="fa-solid fa-check mr-1"></i>提交复核'
            : '<i class="fa-solid fa-check mr-1"></i>复核通过'));
        const hideBatchAction = onAllStatusTab
          || (showStandard && ['已通过', '作废'].includes(this.activeQaStatusTab.standard || ''))
          || (showException && ['待处理', '作废'].includes(this.activeQaStatusTab.exception || ''));
        batchButton.classList.toggle('hidden', hideBatchAction);
      }
      this.searchField = 'all';
      this.syncQaSearchControlUI();
      this.syncQaPeriodButtons();
      this.updateStandardDisplayToggle();
      this.updateExceptionDisplayToggle();
      requestAnimationFrame(() => this.applyQaColumnVisibility());
      requestAnimationFrame(() => this.applyAllTabOperationVisibility());
      requestAnimationFrame(() => this.syncQaStatusTabCounts());
    };

    document.querySelectorAll('.qa-status-tab').forEach((button) => {
      button.addEventListener('click', () => {
        const status = button.dataset.status || '';
        this.activeQaStatusTab[this.activeQaTab] = status;
        if (this.activeQaTab === 'standard') {
          this.standardStatusFilter = status;
          const label = document.getElementById('qa-standard-status-select-label');
          if (label && status === '') label.textContent = '全部状态';
          this.renderStandardTable();
        } else {
          this.statusFilter = status;
          const label = document.getElementById('qa-status-select-label');
          if (label && status === '') label.textContent = '全部状态';
          this.renderExceptionTable();
        }
        const onAll = status === '';
        document.getElementById('qa-standard-status-label-group')?.classList.toggle('hidden', this.activeQaTab !== 'standard' || !onAll);
        document.getElementById('qa-standard-status-select-wrapper')?.classList.toggle('hidden', this.activeQaTab !== 'standard' || !onAll);
        document.getElementById('qa-status-label-group')?.classList.toggle('hidden', this.activeQaTab !== 'exception' || !onAll);
        document.getElementById('qa-status-select-wrapper')?.classList.toggle('hidden', this.activeQaTab !== 'exception' || !onAll);
        document.querySelectorAll('.qa-status-tab').forEach((tab) => {
          const active = tab === button;
          tab.className = `qa-status-tab px-4 py-2 text-sm rounded-lg transition-all border ${active ? 'font-medium text-brand bg-blue-50 border-blue-200' : 'text-[#86909c] hover:text-[#1d2129] hover:bg-gray-50 border-transparent'}`;
        });
        this.syncQaStatusTabCounts();
        requestAnimationFrame(() => this.applyAllTabOperationVisibility());
      });
    });
    switchTab(this.activeQaTab);
    this.bindToolbarEvents();
  },

  exportFilteredQaData() {
    const standard = this.activeQaTab === 'standard';
    if (!this.hasQaPermission(standard ? '标准POS表' : '异常数据', '导出')) {
      Dialog.toast('当前账号无导出权限', 'warning');
      return;
    }
    const rows = standard
      ? this.getFilteredStandardData().map(({ row, index }) => {
          const business = this.getQaBusinessFields(row, index);
          return [business.storeMonth || row.month || '-', business.partnerErp || '-', business.customerStoreNo || '-', business.tradeCode || row.storeCode || '-', business.tradeName || row.storeName || '-', row.salesTeam || '-', row.region || '-', row.salesOffice || '-', business.acc || '-', this.getStandardDisplayStatus(this.getStandardStatus(row)), row.aiNote || '-'];
        })
      : this.getFilteredExceptionData().map((row, index) => {
          const business = this.getQaBusinessFields(row, index);
          return [business.storeMonth || row.month || '-', business.partnerErp || '-', business.customerStoreNo || '-', business.tradeCode || row.storeCode || '-', business.tradeName || row.storeName || '-', row.salesTeam || '-', row.region || '-', row.salesOffice || '-', business.acc || '-', this.getExceptionDisplayStatus(this.getExceptionStatus(row)), row.issue || row.reason || row.conflictType || '-'];
        });
    const headers = ['所属时间', '客户系统', '客户门店号', '好丽友交易处编码', '好丽友交易处名称', '本部Team', '区域', '营业所', 'ACC', '状态', standard ? 'AI判断' : '异常说明'];
    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const content = [headers, ...rows].map((line) => line.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${standard ? '标准POS表' : '异常数据'}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    Dialog.toast(`已导出当前筛选结果 ${rows.length} 条`, 'success');
  },

  bindToolbarEvents() {
    const toggleDropdown = (buttonId, dropdownId) => {
      const button = document.getElementById(buttonId);
      const dropdown = document.getElementById(dropdownId);
      button?.addEventListener('click', (event) => {
        event.stopPropagation();
        document.querySelectorAll('#qa-team-dropdown, #qa-status-dropdown, #qa-confidence-dropdown, #qa-standard-status-dropdown, #qa-exception-type-dropdown, #qa-search-field-dropdown').forEach((el) => {
          if (el !== dropdown) el.classList.add('hidden');
        });
        dropdown?.classList.toggle('hidden');
      });
      dropdown?.addEventListener('click', (event) => event.stopPropagation());
    };

    toggleDropdown('qa-team-select-btn', 'qa-team-dropdown');
    toggleDropdown('qa-status-select-btn', 'qa-status-dropdown');
    toggleDropdown('qa-confidence-select-btn', 'qa-confidence-dropdown');
    toggleDropdown('qa-standard-status-select-btn', 'qa-standard-status-dropdown');
    toggleDropdown('qa-exception-type-select-btn', 'qa-exception-type-dropdown');
    toggleDropdown('qa-search-field-btn', 'qa-search-field-dropdown');
    this.syncQaSearchControlUI();
    this.syncQaPeriodButtons();

    ['submit', 'period'].forEach((kind) => {
      const button = document.getElementById(`qa-${kind}-range-button`);
      const picker = document.getElementById(`qa-${kind}-month-picker`);
      if (!button || !picker) return;
      let viewYear = new Date().getFullYear();
      let viewMonth = this.getQaCurrentMonth();
      let selectingEnd = false;
      const renderPicker = () => {
        picker.innerHTML = kind === 'submit'
          ? this.renderQaDatePicker(kind, viewMonth)
          : this.renderQaPeriodPicker(kind, viewYear);
      };
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const willOpen = picker.classList.contains('hidden');
        document.querySelectorAll('.qa-period-range .analytics-month-picker').forEach(el => { if (el !== picker) el.classList.add('hidden'); });
        if (willOpen) {
          const start = this.ensureQaPeriodFilters()[this.activeQaTab][`${kind}Start`];
          viewYear = Number((start || `${new Date().getFullYear()}-01`).slice(0, 4));
          viewMonth = this.normalizeQaYearMonth(start) || this.getQaCurrentMonth();
          selectingEnd = false;
          renderPicker();
        }
        picker.classList.toggle('hidden', !willOpen);
        button.setAttribute('aria-expanded', String(willOpen));
      });
      picker.addEventListener('click', (event) => {
        event.stopPropagation();
        const nav = event.target.closest('[data-qa-period-nav]');
        if (nav) {
          if (kind === 'submit') viewMonth = this.shiftQaYearMonth(viewMonth, Number(nav.dataset.qaPeriodNav || 0));
          else viewYear += Number(nav.dataset.qaPeriodNav || 0);
          renderPicker();
          return;
        }
        const option = kind === 'submit'
          ? event.target.closest('[data-qa-period-date]')
          : event.target.closest('[data-qa-period-month]');
        if (!option) return;
        const value = kind === 'submit' ? option.dataset.qaPeriodDate : option.dataset.qaPeriodMonth;
        const period = this.ensureQaPeriodFilters()[this.activeQaTab];
        if (!selectingEnd) {
          period[`${kind}Start`] = value;
          period[`${kind}End`] = value;
          selectingEnd = true;
          this.syncQaPeriodButtons();
          renderPicker();
          return;
        }
        if (value < period[`${kind}Start`]) {
          period[`${kind}Start`] = value;
          period[`${kind}End`] = value;
          this.syncQaPeriodButtons();
          renderPicker();
          return;
        }
        period[`${kind}End`] = value;
        selectingEnd = false;
        this.syncQaPeriodButtons();
        this.saveQaPeriodFilters();
        picker.classList.add('hidden');
        button.setAttribute('aria-expanded', 'false');
      });
    });

    document.getElementById('qa-search-field-dropdown')?.addEventListener('click', (event) => {
      const option = event.target.closest('[data-qa-search-field]');
      if (!option) return;
      this.searchField = option.dataset.qaSearchField || 'all';
      this.syncQaSearchControlUI();
      document.getElementById('qa-search-field-dropdown')?.classList.add('hidden');
      this.renderStandardTable();
      this.renderExceptionTable();
    });

    document.getElementById('qa-filter-filename')?.addEventListener('input', (event) => {
      this.searchKeyword = event.target.value || '';
      this.renderStandardTable();
      this.renderExceptionTable();
    });

    document.getElementById('qa-standard-display-toggle')?.addEventListener('click', () => {
      if (this.activeQaTab !== 'standard') return;
      this.standardDisplayMode = this.standardDisplayMode === 'table' ? 'detail' : 'table';
      this.updateStandardDisplayToggle();
      this.syncQaGroupingUI();
      this.renderStandardTable();
    });
    document.getElementById('qa-exception-display-toggle')?.addEventListener('click', () => {
      if (this.activeQaTab !== 'exception') return;
      this.exceptionDisplayMode = this.exceptionDisplayMode === 'detail' ? 'file' : 'detail';
      this.updateExceptionDisplayToggle();
      this.syncQaGroupingUI();
      this.renderExceptionTable();
    });
    this.updateStandardDisplayToggle();
    this.updateExceptionDisplayToggle();
    this.syncQaGroupingUI();

    const updateLabel = (selector, labelId, defaultText) => {
      const checked = Array.from(document.querySelectorAll(`${selector}:checked`)).map((item) => item.value);
      const label = document.getElementById(labelId);
      if (!label) return;
      if (checked.length === 0) {
        label.textContent = defaultText;
      } else if (checked.length === 1) {
        label.textContent = selector.includes('status') ? this.getStatusFilterLabel(checked[0]) : checked[0];
      } else {
        label.textContent = `已选 ${checked.length} 个`;
      }
    };

    const updateHierarchyLabel = () => {
      const label = document.getElementById('qa-team-select-label');
      if (!label) return;
      const selectedCount = this.hierarchyFilter.teams.length + this.hierarchyFilter.offices.length + this.hierarchyFilter.dealers.length;
      if (this.hierarchyFilter.dealers.length === 1) {
        label.textContent = this.hierarchyFilter.dealers[0];
      } else if (this.hierarchyFilter.offices.length === 1 && this.hierarchyFilter.dealers.length === 0) {
        label.textContent = this.hierarchyFilter.offices[0];
      } else if (this.hierarchyFilter.teams.length === 1 && this.hierarchyFilter.offices.length === 0 && this.hierarchyFilter.dealers.length === 0) {
        label.textContent = this.hierarchyFilter.teams[0];
      } else if (selectedCount > 0) {
        label.textContent = `已选 ${selectedCount} 项`;
      } else {
        label.textContent = '全部 Team';
      }
    };

    const bindHierarchyFilterEvents = () => {
      const refreshHierarchyDropdown = (shouldPrune = false) => {
        if (shouldPrune) this.pruneHierarchyFilter();
        const dropdown = document.getElementById('qa-team-dropdown');
        if (dropdown) dropdown.innerHTML = this.renderHierarchyDropdownContent();
        bindHierarchyFilterEvents();
        updateHierarchyLabel();
        this.renderStandardTable();
        this.renderStashTable();
      };

      document.querySelectorAll('.qa-team-checkbox').forEach((checkbox) => {
        const label = checkbox.closest('[data-cascade-value]');
        label?.addEventListener('mouseenter', () => {
          this.hierarchyHover.team = checkbox.value;
          this.hierarchyHover.office = '';
          refreshHierarchyDropdown();
        });
        checkbox.addEventListener('change', () => {
          this.hierarchyFilter.teams = Array.from(document.querySelectorAll('.qa-team-checkbox:checked')).map((item) => item.value);
          this.hierarchyHover.team = checkbox.value;
          this.hierarchyHover.office = '';
          refreshHierarchyDropdown(true);
        });
      });

      document.querySelectorAll('.qa-office-checkbox').forEach((checkbox) => {
        const label = checkbox.closest('[data-cascade-value]');
        label?.addEventListener('mouseenter', () => {
          this.hierarchyHover.office = checkbox.value;
          refreshHierarchyDropdown();
        });
        checkbox.addEventListener('change', () => {
          this.hierarchyFilter.offices = Array.from(document.querySelectorAll('.qa-office-checkbox:checked')).map((item) => item.value);
          this.hierarchyHover.office = checkbox.value;
          refreshHierarchyDropdown(true);
        });
      });

      document.querySelectorAll('.qa-dealer-checkbox').forEach((checkbox) => {
        checkbox.addEventListener('change', () => {
          this.hierarchyFilter.dealers = Array.from(document.querySelectorAll('.qa-dealer-checkbox:checked')).map((item) => item.value);
          refreshHierarchyDropdown(true);
        });
      });
    };

    bindHierarchyFilterEvents();
    updateHierarchyLabel();

    document.getElementById('qa-status-select-all')?.addEventListener('change', (event) => {
      document.querySelectorAll('.qa-status-checkbox').forEach((checkbox) => {
        checkbox.checked = event.target.checked;
      });
      updateLabel('.qa-status-checkbox', 'qa-status-select-label', '全部状态');
    });

    document.querySelectorAll('.qa-status-checkbox').forEach((checkbox) => {
      checkbox.addEventListener('change', () => updateLabel('.qa-status-checkbox', 'qa-status-select-label', '全部状态'));
    });

    const syncQaAllStatusSelection = (scope) => {
      const wrapperId = scope === 'standard' ? 'qa-standard-status-select-wrapper' : 'qa-status-select-wrapper';
      const labelId = scope === 'standard' ? 'qa-standard-status-select-label' : 'qa-status-select-label';
      const wrapper = document.getElementById(wrapperId);
      const checkboxes = Array.from(wrapper?.querySelectorAll(`.qa-all-status-checkbox[data-scope="${scope}"]`) || []);
      const selected = checkboxes.filter((item) => item.checked).map((item) => item.value);
      if (!selected.length) return false;
      this.allStatusSelections[scope] = selected;
      const normal = (scope === 'standard' ? this.standardStatusOptions : this.exceptionDisplayStatusOptions).filter((status) => status !== '作废');
      const allNormal = normal.every((status) => selected.includes(status));
      const allToggle = wrapper?.querySelector('.qa-all-status-toggle');
      if (allToggle) {
        allToggle.checked = allNormal;
        allToggle.indeterminate = selected.some((status) => normal.includes(status)) && !allNormal;
      }
      const label = document.getElementById(labelId);
      if (label) label.textContent = allNormal
        ? (selected.includes('作废') ? '全部状态 + 作废' : '全部状态')
        : selected.length === 1 ? selected[0] : `已选 ${selected.length} 项`;
      scope === 'standard' ? this.renderStandardTable() : this.renderExceptionTable();
      return true;
    };

    document.querySelectorAll('.qa-all-status-toggle').forEach((toggle) => {
      toggle.addEventListener('change', () => {
        const scope = toggle.dataset.scope;
        const wrapper = document.getElementById(scope === 'standard' ? 'qa-standard-status-select-wrapper' : 'qa-status-select-wrapper');
        const normal = (scope === 'standard' ? this.standardStatusOptions : this.exceptionDisplayStatusOptions).filter((status) => status !== '作废');
        if (!toggle.checked && !(this.allStatusSelections[scope] || []).includes('作废')) {
          toggle.checked = true;
          return;
        }
        wrapper?.querySelectorAll('.qa-all-status-checkbox').forEach((checkbox) => {
          if (normal.includes(checkbox.value)) checkbox.checked = toggle.checked;
        });
        syncQaAllStatusSelection(scope);
      });
    });
    document.querySelectorAll('.qa-all-status-checkbox').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        if (!syncQaAllStatusSelection(checkbox.dataset.scope)) checkbox.checked = true;
      });
    });

    document.querySelectorAll('.qa-confidence-option').forEach((option) => {
      option.addEventListener('click', () => {
        this.confidenceFilter.preset = option.dataset.value || '';
        const label = document.getElementById('qa-confidence-select-label');
        if (label) label.textContent = option.textContent.trim() || '高/中/低';
        document.getElementById('qa-confidence-dropdown')?.classList.add('hidden');
        this.renderStandardTable();
        this.renderStashTable();
      });
    });

    document.querySelectorAll('.qa-standard-status-option').forEach((option) => {
      option.addEventListener('click', () => {
        this.standardStatusFilter = option.dataset.value || '';
        const label = document.getElementById('qa-standard-status-select-label');
        if (label) label.textContent = option.textContent.trim() || '全部';
        document.getElementById('qa-standard-status-dropdown')?.classList.add('hidden');
        this.renderStandardTable();
        this.renderStashTable();
      });
    });

    document.querySelectorAll('.qa-status-option').forEach((option) => {
      option.addEventListener('click', () => {
        this.statusFilter = option.dataset.value || '';
        const label = document.getElementById('qa-status-select-label');
        if (label) label.textContent = option.textContent.trim() || '全部';
        document.getElementById('qa-status-dropdown')?.classList.add('hidden');
        this.renderExceptionTable();
      });
    });

    document.getElementById('qa-btn-search')?.addEventListener('click', () => {
      this.searchKeyword = document.getElementById('qa-filter-filename')?.value || '';
      this.renderStandardTable();
      this.renderStashTable();
      this.renderExceptionTable();
    });

    document.getElementById('qa-btn-reset-filter')?.addEventListener('click', () => {
      if (this.activeQaTab === 'exception') {
        this.compoundFilters = [];
        this.appliedCompoundFilters = [];
        this.compoundFilterMode = this.appliedCompoundFilterMode = 'AND';
        this.compoundFiltersExpanded = false;
        this.renderCompoundFilterPanelIntoDom();
        this.updateCompoundFilterButton();
      }
      this.searchField = 'all';
      this.searchKeyword = '';
      document.getElementById('qa-filter-filename').value = '';
      this.syncQaSearchControlUI();
      this.confidenceFilter = { preset: '' };
      this.allStatusSelections.standard = ['待通过', '已通过'];
      this.allStatusSelections.exception = ['待处理', '驳回待处理', '待复核'];
      if ((this.activeQaStatusTab.standard || '') === '') this.standardStatusFilter = '';
      this.hierarchyFilter = { teams: [], offices: [], dealers: [] };
      this.hierarchyHover = { team: '', office: '' };
      document.getElementById('qa-confidence-select-label').textContent = '高/中/低';
      document.getElementById('qa-standard-status-select-label').textContent = this.standardStatusFilter || '全部状态';
      this.exceptionTypeFilter = '';
      if ((this.activeQaStatusTab.exception || '') === '') this.statusFilter = '';
      document.getElementById('qa-exception-type-select-label').textContent = '全部';
      const currentMonth = this.getQaCurrentMonth();
      this.ensureQaPeriodFilters()[this.activeQaTab] = {
        submitStart: '2026-08-01',
        submitEnd: '2026-08-31',
        periodStart: '',
        periodEnd: ''
      };
      this.saveQaPeriodFilters();
      this.syncQaPeriodButtons();
      document.getElementById('qa-status-select-label').textContent = this.statusFilter || '全部状态';
      document.querySelectorAll('.qa-all-status-checkbox').forEach((checkbox) => {
        checkbox.checked = this.allStatusSelections[checkbox.dataset.scope]?.includes(checkbox.value) || false;
      });
      document.querySelectorAll('.qa-all-status-toggle').forEach((toggle) => { toggle.checked = true; toggle.indeterminate = false; });
      const teamDropdown = document.getElementById('qa-team-dropdown');
      if (teamDropdown) teamDropdown.innerHTML = this.renderHierarchyDropdownContent();
      bindHierarchyFilterEvents();
      updateHierarchyLabel();
      document.querySelectorAll('.qa-status-checkbox').forEach((checkbox) => {
        checkbox.checked = false;
      });
      const legacyStatusSelectAll = document.getElementById('qa-status-select-all');
      if (legacyStatusSelectAll) legacyStatusSelectAll.checked = false;
      this.renderStandardTable();
      this.renderStashTable();
      this.renderExceptionTable();
    });

    document.addEventListener('click', () => {
      document.querySelectorAll('#qa-team-dropdown, #qa-status-dropdown, #qa-confidence-dropdown, #qa-standard-status-dropdown, #qa-exception-type-dropdown, #qa-search-field-dropdown').forEach((el) => el.classList.add('hidden'));
      document.querySelectorAll('.qa-period-range .analytics-month-picker').forEach((el) => el.classList.add('hidden'));
      document.querySelectorAll('.qa-period-range .analytics-month-range-button').forEach((el) => el.setAttribute('aria-expanded', 'false'));
      document.getElementById('qa-column-panel')?.classList.add('hidden');
      document.getElementById('qa-grouping-panel')?.classList.add('hidden');
    });
  }
};
