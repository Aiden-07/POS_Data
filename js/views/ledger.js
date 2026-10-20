const LEDGER_DEFAULT_COLUMNS = [
  'orionStoreCode', 'orionStoreName', 'orionProductCode', 'orionBarcode',
  'orionProductName', 'quantity', 'amount', 'cost', 'retailPrice',
  'systemCalculatedQuantity', 'systemCalculatedAmount'
];

const LedgerView = {
  edits: new Map(),
  selectedRowKeys: new Set(),
  editingRowKey: '',
  compoundFiltersExpanded: false,
  compoundFilters: [],
  appliedCompoundFilters: [],
  compoundFilterMode: 'AND',
  appliedCompoundFilterMode: 'AND',
  compoundPositionBound: false,
  compoundEventsBound: false,
  filters: {
    year: '2026',
    month: '06',
    startMonth: '2026-01',
    endMonth: '2026-07',
    keyword: '',
    keywordField: 'all',
    org: {
      region: '',
      office: '',
      dealer: ''
    }
  },
  orgNavigator: {
    level: 'region',
    region: '',
    office: '',
    dealer: ''
  },
  visibleColumnKeys: [...LEDGER_DEFAULT_COLUMNS],
  columnDraftKeys: [],
  draggedColumnKey: '',
  columnPreferenceLoaded: false,
  groupBy: '',
  collapsedGroups: new Set(),
  closePanelsBound: false,
  searchDropdownCloseBound: false,
  portalActionsBound: false,
  advancedFiltersExpanded: false,
  selectedStartMonth: '2026-01',
  selectedEndMonth: '2026-07',
  monthPickerViewYear: 2026,
  monthRangeSelectingEnd: false,
  monthRangeError: '',
  keywordFieldOptions: [
    { value: 'all', label: '全部' },
    { value: 'acc', label: 'ACC' },
    { value: 'customerStoreName', label: '客户门店名称' },
    { value: 'customerStoreNo', label: '客户门店号' },
    { value: 'orionStoreName', label: '好丽友交易处名称' },
    { value: 'orionStoreCode', label: '好丽友交易处编码' },
    { value: 'dealer', label: '经销商' },
    { value: 'customerProductName', label: '客户产品名称' },
    { value: 'customerProductCode', label: '客户产品号' },
    { value: 'orionProductName', label: '好丽友产品名称' },
    { value: 'orionProductCode', label: '好丽友产品编码' },
    { value: 'orionBarcode', label: '好丽友条形码' }
  ],
  compoundFilterFieldOptions: [
    { value: 'partnerErp', label: '客户系统' },
    { value: 'dealer', label: '经销商' },
    { value: 'acc', label: 'ACC' },
    { value: 'orionStoreCode', label: '好丽友交易处编码' },
    { value: 'orionStoreName', label: '好丽友交易处名称' },
    { value: 'orionProductCode', label: '好丽友产品编码' },
    { value: 'orionBarcode', label: '好丽友条形码' },
    { value: 'orionProductName', label: '好丽友产品名称' }
  ],

  tableColumns: [
    { key: 'transactionDate', label: '时间', width: 'w-28', value: (item) => item.transactionDate },
    { key: 'partnerErp', label: '客户系统', width: 'w-32', value: (item) => String(item.partnerErp || '-').replace(/\s*ERP\s*$/i, '') || '-' },
    { key: 'dealerName', label: '经销商', width: 'w-36', truncate: true, value: (item) => item.dealer },
    { key: 'customerStoreNo', label: '客户门店号', width: 'w-32', mono: true, value: (item) => item.customerStoreNo },
    { key: 'rawTransactionCode', label: '客户门店编码', width: 'w-36', mono: true, value: (item) => item.rawTransactionCode },
    { key: 'customerStoreName', label: '客户门店名称', width: 'w-44', truncate: true, value: (item) => item.customerStoreName },
    { key: 'team', label: '本部TEAM', width: 'w-28', value: (item) => item.salesTeam },
    { key: 'region', label: '区域', width: 'w-28', value: (item) => item.fullRegion },
    { key: 'salesOffice', label: '营业所', width: 'w-32', value: (item) => item.salesOffice },
    { key: 'acc', label: 'ACC', width: 'w-24', value: (item) => item.acc },
    { key: 'orionStoreCode', label: '好丽友交易处编码', width: 'w-40', mono: true, value: (item) => item.storeCode },
    { key: 'orionStoreName', label: '好丽友交易处名称', width: 'w-48', truncate: true, value: (item) => String(item.storeName || '-').split(/\s+\/\s+/)[0] },
    { key: 'customerProductCode', label: '客户产品号', width: 'w-32', mono: true, value: (item) => item.customerProductCode },
    { key: 'customerProductName', label: '客户产品名称', width: 'w-52', truncate: true, value: (item) => item.customerProductName },
    { key: 'customerBarcode', label: '客户条形码', width: 'w-36', mono: true, value: (item) => item.customerBarcode },
    { key: 'orionProductCode', label: '好丽友产品编码', width: 'w-36', mono: true, value: (item) => item.productCode },
    { key: 'orionBarcode', label: '好丽友条形码', width: 'w-40', mono: true, value: (item) => item.barcode },
    { key: 'orionProductName', label: '好丽友产品名称', width: 'w-56', truncate: true, value: (item) => item.productName },
    { key: 'quantity', label: '销售数量（个）', width: 'w-24', align: 'right', value: (item) => item.quantity },
    { key: 'amount', label: '销售金额（元）', width: 'w-24', align: 'right', value: (item) => `￥${item.amount}` },
    { key: 'cost', label: '成本（元）', width: 'w-24', align: 'right', value: (item) => `￥${item.cost}` },
    { key: 'retailPrice', label: '零售单价（元）', width: 'w-24', align: 'right', value: (item) => `￥${item.retailPrice}` },
    { key: 'systemCalculatedQuantity', label: '系统计算数量（个）', width: 'w-32', align: 'right', value: (item) => LedgerView.getSystemCalculatedMetrics(item).systemCalculatedQuantity },
    { key: 'systemCalculatedAmount', label: '系统计算金额（元）', width: 'w-32', align: 'right', value: (item) => {
      const value = LedgerView.getSystemCalculatedMetrics(item).systemCalculatedAmount;
      return value === '-' ? '-' : `￥${value}`;
    } }
  ],

  parseSystemMetric(value) {
    if (value === '' || value === null || value === undefined || value === '-') return null;
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : null;
  },

  getSystemCalculatedMetrics(row = {}) {
    const quantity = this.parseSystemMetric(row.quantity);
    const amount = this.parseSystemMetric(row.amount);
    const retailPrice = this.parseSystemMetric(row.retailPrice);
    return {
      systemCalculatedQuantity: amount !== null && retailPrice !== null && retailPrice !== 0 ? (amount / retailPrice).toFixed(2) : '-',
      systemCalculatedAmount: quantity !== null && retailPrice !== null ? (quantity * retailPrice).toFixed(2) : '-'
    };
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

  renderAction() {
    return '';
  },
  
  render() {
    this.loadColumnPreference();
    return `
      <div class="ledger-page-stack animate-[fadeIn_0.4s_ease-out]">
        <section class="ledger-filter-card">
          ${this.renderFilters()}
        </section>
        ${this.renderTableCard()}
      </div>
    `;
  },

  renderTableCard() {
    return `
      <section class="ledger-table-card" id="ledger-table-card">
        <div class="ledger-table-head">
          <div class="ledger-table-tools ledger-table-tools-right">
            <div class="ledger-tool-popover-wrap">
              <button id="ledger-column-btn" class="ledger-table-tool-button" type="button" aria-expanded="false">
                <i class="fa-solid fa-table-columns"></i>
                <span>字段配置</span>
              </button>
              <div id="ledger-column-panel" class="ledger-tool-panel hidden">
                <div class="ledger-column-panel-header">
                  <div class="ledger-tool-panel-title">字段配置</div>
                  <button id="ledger-column-reset" type="button">恢复默认</button>
                </div>
                <div class="ledger-field-grid" id="ledger-column-options">
                  ${this.getOrderedColumnOptions().map((column) => `
                    <label class="ledger-field-option" draggable="true" data-ledger-column-option="${column.key}">
                      <i class="fa-solid fa-grip-vertical ledger-column-drag-handle" aria-hidden="true"></i>
                      <input type="checkbox" data-ledger-column="${column.key}" ${this.visibleColumnKeys.includes(column.key) ? 'checked' : ''}>
                      <span>${column.label}</span>
                    </label>
                  `).join('')}
                </div>
                <div class="ledger-column-panel-footer">
                  <button id="ledger-column-apply" type="button">应用</button>
                </div>
              </div>
            </div>
            <div class="ledger-tool-popover-wrap">
              <button id="ledger-group-btn" class="ledger-table-tool-button" type="button" aria-expanded="false">
                <i class="fa-solid fa-layer-group"></i>
                <span>分组</span>
              </button>
              <div id="ledger-group-panel" class="ledger-tool-panel ledger-group-panel hidden">
                <div class="ledger-tool-panel-title">选择分组方式</div>
                ${this.renderGroupOptions()}
              </div>
            </div>
            <button id="ledger-batch-edit-btn" class="ledger-table-tool-button ledger-batch-edit-button" type="button"
              disabled title="请先选择需要修改的单据">
              <i class="fa-solid fa-pen-to-square"></i>
              <span>批量修改</span>
            </button>
            <button id="ledger-export-btn" class="ledger-table-tool-button table-export-button" type="button">
              <i class="fa-solid fa-download"></i>
              <span>导出</span>
            </button>
          </div>
        </div>
        <div class="overflow-auto flex-1 relative px-2">
          <table class="w-full table-fixed text-left text-sm text-[#4e5969]" style="min-width:${Math.max(1360, this.getVisibleColumns().length * 132)}px" id="ledger-table">
            <thead class="bg-[#f7f8fa] text-[#1d2129] font-medium sticky top-0 z-10" id="ledger-thead">
              ${this.renderTableHeader()}
            </thead>
            <tbody id="ledger-tbody" class="divide-y divide-gray-100">
              ${this.getSkeletonRows()}
            </tbody>
          </table>
        </div>
        <div class="ledger-table-footer">
          <span class="ledger-record-count" id="ledger-record-count">当前 0 条单据</span>
        </div>
      </section>
    `;
  },

  renderGroupOptions() {
    const options = [
      { value: '', label: '不分组' },
      { value: 'team', label: '本部Team' },
      { value: 'region', label: '区域' },
      { value: 'salesOffice', label: '营业所' },
      { value: 'acc', label: 'ACC' }
    ];
    return options.map((option) => `
      <label class="ledger-group-option">
        <input type="radio" name="ledger-group-by" value="${option.value}" ${this.groupBy === option.value ? 'checked' : ''}>
        <span>${option.label}</span>
      </label>
    `).join('');
  },

  getVisibleColumns() {
    const columns = new Map(this.getTableColumns().map((column) => [column.key, column]));
    return this.visibleColumnKeys.map((key) => columns.get(key)).filter(Boolean);
  },

  getOrderedColumnOptions() {
    return this.getTableColumns();
  },

  getTableColumns() {
    return this.tableColumns;
  },

  getColumnPreferenceKey() {
    const account = typeof Store !== 'undefined' && Store.state?.account
      ? Store.state.account
      : 'default';
    return `pos_demo_ledger_columns_v2_${account}`;
  },

  loadColumnPreference() {
    if (this.columnPreferenceLoaded) return;
    this.columnPreferenceLoaded = true;
    try {
      const saved = JSON.parse(localStorage.getItem(this.getColumnPreferenceKey()) || 'null');
      const validKeys = new Set(this.tableColumns.map((column) => column.key));
      if (Array.isArray(saved)) {
        const validSaved = saved.filter((key) => validKeys.has(key));
        if (validSaved.length) {
          const selected = new Set([...validSaved, 'systemCalculatedQuantity', 'systemCalculatedAmount']);
          this.visibleColumnKeys = this.tableColumns.map((column) => column.key).filter((key) => selected.has(key));
        }
      }
    } catch (error) {
      this.visibleColumnKeys = [...LEDGER_DEFAULT_COLUMNS];
    }
  },

  saveColumnPreference() {
    localStorage.setItem(this.getColumnPreferenceKey(), JSON.stringify(this.visibleColumnKeys));
  },

  renderTableHeader() {
    const columns = this.getVisibleColumns();
    const filteredRows = this.getFilteredRows();
    const selectedCount = filteredRows.filter((row) => this.selectedRowKeys.has(this.getLedgerRowKey(row))).length;
    const allSelected = filteredRows.length > 0 && selectedCount === filteredRows.length;
    return `
      <tr>
        <th class="ledger-selection-cell rounded-tl-lg">
          <input id="ledger-select-all" class="ledger-row-checkbox" type="checkbox"
            aria-label="选择当前筛选结果" ${allSelected ? 'checked' : ''}
            data-indeterminate="${selectedCount > 0 && !allSelected}">
        </th>
        ${columns.map((column, index) => {
          const classes = ['px-4', 'py-3', column.width || 'w-28'];
          if (column.align === 'right') classes.push('text-right');
          return `<th class="${classes.join(' ')}">${column.label}</th>`;
        }).join('')}
        <th class="px-4 py-3 w-20 rounded-tr-lg">操作</th>
      </tr>
    `;
  },

  getCurrentMonthValue() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  },

  formatMonthChinese(value) {
    const [year, month] = value.split('-').map(Number);
    return `${year}年${month}月`;
  },

  getSelectedMonthCount() {
    const [startYear, startMonth] = this.selectedStartMonth.split('-').map(Number);
    const [endYear, endMonth] = this.selectedEndMonth.split('-').map(Number);
    return (endYear - startYear) * 12 + endMonth - startMonth + 1;
  },

  renderLedgerMonthPanel(year) {
    const names = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
    const currentMonth = this.getCurrentMonthValue();
    return `
      <section class="analytics-month-panel" aria-label="${year}年">
        <div class="analytics-month-grid">
          ${names.map((name, index) => {
            const value = `${year}-${String(index + 1).padStart(2, '0')}`;
            const selected = value === this.selectedStartMonth || value === this.selectedEndMonth;
            const inRange = value > this.selectedStartMonth && value < this.selectedEndMonth;
            return `<button type="button" class="analytics-month-option ${selected ? 'selected' : ''} ${inRange ? 'in-range' : ''}" data-ledger-month="${value}" ${value > currentMonth ? 'disabled' : ''} aria-label="${year}年${index + 1}月">${name}</button>`;
          }).join('')}
        </div>
      </section>
    `;
  },

  renderLedgerMonthPicker() {
    const currentYear = new Date().getFullYear();
    const leftYear = Math.min(Math.max(this.monthPickerViewYear, 2000), currentYear);
    this.monthPickerViewYear = leftYear;
    return `
      <div class="analytics-month-picker-header">
        <button type="button" class="analytics-month-nav" data-ledger-month-nav="-1" aria-label="上一年"><i class="fa-solid fa-angles-left"></i></button>
        <span>${leftYear}年</span>
        <span>${leftYear + 1}年</span>
        <button type="button" class="analytics-month-nav" data-ledger-month-nav="1" aria-label="下一年" ${leftYear >= currentYear ? 'disabled' : ''}><i class="fa-solid fa-angles-right"></i></button>
      </div>
      <div class="analytics-month-picker-panels">
        ${this.renderLedgerMonthPanel(leftYear)}
        ${this.renderLedgerMonthPanel(leftYear + 1)}
      </div>
    `;
  },

  renderFilters() {
    return `
      <div class="ledger-filter-panel" id="ledger-filter-panel">
        <div class="ledger-filter-line ledger-filter-main">
          <div class="ledger-filter-label">关键字</div>
          <div class="ledger-filter-content ledger-keyword-controls">
            <div id="ledger-search-combo-wrapper" class="ledger-search-combo">
              <button type="button" id="ledger-search-field-btn" class="ledger-search-field-button" title="${this.getKeywordFieldLabel()}">
                <span id="ledger-search-field-label">${this.getKeywordFieldLabel()}</span>
                <i class="fa-solid fa-chevron-down"></i>
              </button>
              <label class="ledger-search-input-wrap">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input id="ledger-filter-keyword" type="text" placeholder="${this.getKeywordPlaceholder()}">
              </label>
              <div id="ledger-search-field-dropdown" class="ledger-search-field-dropdown hidden"></div>
            </div>
            <div class="ledger-month-range-filter">
              <span class="ledger-main-filter-caption">所属时间</span>
              <div class="analytics-month-picker-wrap">
                <button id="ledger-month-range-button" class="analytics-month-range-button ledger-month-range-button ${this.monthRangeError ? 'invalid' : ''}" type="button" aria-expanded="false">
                  <i class="fa-regular fa-calendar"></i>
                  <span>${this.formatMonthChinese(this.selectedStartMonth)}</span>
                  <span class="analytics-range-to">至</span>
                  <span>${this.formatMonthChinese(this.selectedEndMonth)}</span>
                </button>
                <span id="ledger-month-range-error" class="analytics-month-range-error ${this.monthRangeError ? '' : 'hidden'}">${this.monthRangeError}</span>
                <div id="ledger-month-picker" class="analytics-month-picker hidden">${this.renderLedgerMonthPicker()}</div>
              </div>
            </div>
            <div class="ledger-compound-filter-wrap">
              <button id="ledger-compound-filter-btn" class="ledger-filter-secondary ledger-compound-filter-btn" type="button" aria-expanded="${this.compoundFiltersExpanded}">
                <i class="fa-solid fa-filter"></i>
                <span id="ledger-compound-filter-label">筛选（${this.appliedCompoundFilters.length}）</span>
              </button>
              ${this.renderCompoundFilterPanel()}
            </div>
            <button id="ledger-filter-submit" class="ledger-filter-primary" type="button">
              <i class="fa-solid fa-magnifying-glass"></i>
              <span>查询</span>
            </button>
            <button id="ledger-filter-expand" class="ledger-filter-expand" type="button" aria-expanded="${this.advancedFiltersExpanded}">
              <span>${this.advancedFiltersExpanded ? '收起筛选' : '展开筛选'}</span>
              <span id="ledger-filter-active-count" class="ledger-filter-count ${this.getAdvancedFilterCount() ? '' : 'hidden'}">${this.getAdvancedFilterCount()}</span>
              <i class="fa-solid fa-chevron-${this.advancedFiltersExpanded ? 'up' : 'down'}"></i>
            </button>
          </div>
        </div>
        <div id="ledger-advanced-filters" class="ledger-advanced-filters ${this.advancedFiltersExpanded ? '' : 'hidden'}">
          ${this.renderOrgSelector()}
          <div class="ledger-filter-actions">
            <button id="ledger-filter-reset" class="ledger-filter-secondary" type="button">
              <i class="fa-solid fa-rotate-right"></i>
              <span>重置筛选</span>
            </button>
          </div>
        </div>
      </div>
    `;
  },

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
      <div id="ledger-compound-filter-panel" class="ledger-compound-filter-panel ${this.compoundFiltersExpanded ? '' : 'hidden'}">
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
    const current = document.getElementById('ledger-compound-filter-panel');
    if (current) {
      current.outerHTML = this.renderCompoundFilterPanel();
      this.mountCompoundFilterPortal();
      this.positionCompoundFilterPanel();
    }
  },

  mountCompoundFilterPortal() {
    const inlinePanel = document.querySelector('#ledger-filter-panel #ledger-compound-filter-panel');
    const portalPanel = document.querySelector('body > #ledger-compound-filter-panel');
    if (!inlinePanel) return;
    if (portalPanel && portalPanel !== inlinePanel) portalPanel.remove();
    document.body.appendChild(inlinePanel);
  },

  bindCompoundFilterPanelEvents() {
    if (this.compoundEventsBound) return;
    document.addEventListener('click', (event) => {
      const panel = event.target.closest('#ledger-compound-filter-panel');
      if (!panel) {
        if (this.compoundFiltersExpanded && !event.target.closest('#ledger-compound-filter-btn')) {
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
      if (!event.target.closest('#ledger-compound-filter-panel')) return;
      if (event.target.matches('[data-condition-property]')) this.syncCompoundCondition(event.target);
    });
    document.addEventListener('change', (event) => {
      if (!event.target.closest('#ledger-compound-filter-panel')) return;
      if (event.target.matches('[data-compound-mode-select]')) {
        this.compoundFilterMode = event.target.value === 'OR' ? 'OR' : 'AND';
        return;
      }
      if (event.target.matches('[data-condition-property]')) this.syncCompoundCondition(event.target);
    });
    window.addEventListener('hashchange', () => {
      if (window.location.hash !== '#ledger') {
        document.querySelector('body > #ledger-compound-filter-panel')?.remove();
        this.compoundFiltersExpanded = false;
      }
    });
    this.compoundEventsBound = true;
  },

  positionCompoundFilterPanel() {
    if (!this.compoundFiltersExpanded) return;
    const button = document.getElementById('ledger-compound-filter-btn');
    const panel = document.getElementById('ledger-compound-filter-panel');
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
      this.selectedRowKeys.clear();
      this.refreshTable();
    } else if (action === 'apply') {
      this.appliedCompoundFilters = this.compoundFilters
        .map((item) => ({ ...item, value: item.value.trim() }))
        .filter((item) => ['isEmpty', 'isNotEmpty'].includes(item.operator) || item.value);
      this.appliedCompoundFilterMode = this.compoundFilterMode;
      this.compoundFiltersExpanded = false;
      this.selectedRowKeys.clear();
      this.refreshTable();
      Dialog.toast(this.appliedCompoundFilters.length ? '组合筛选已应用' : '组合筛选已清空', 'success');
    }
    this.renderCompoundFilterPanelIntoDom();
    this.updateCompoundFilterButton();
  },

  updateCompoundFilterButton() {
    const button = document.getElementById('ledger-compound-filter-btn');
    const label = document.getElementById('ledger-compound-filter-label');
    if (button) button.setAttribute('aria-expanded', String(this.compoundFiltersExpanded));
    if (label) {
      label.textContent = this.appliedCompoundFilters.length
        ? `筛选（${this.appliedCompoundFilters.length} · ${this.appliedCompoundFilterMode}）`
        : '筛选（0）';
    }
  },

  getKeywordFieldLabel(value = this.filters.keywordField) {
    return this.keywordFieldOptions.find((option) => option.value === value)?.label || '全部';
  },

  getKeywordPlaceholder(value = this.filters.keywordField) {
    return '请输入关键字';
  },

  renderKeywordFieldDropdown() {
    const dropdown = document.getElementById('ledger-search-field-dropdown');
    if (!dropdown) return;
    dropdown.innerHTML = this.keywordFieldOptions.map((option) => `
      <button type="button" data-ledger-search-field="${option.value}" class="ledger-search-field-option ${this.filters.keywordField === option.value ? 'active' : ''}" title="${option.label}">
        ${option.label}
      </button>
    `).join('');
  },

  syncKeywordSearchControl() {
    const label = document.getElementById('ledger-search-field-label');
    const button = document.getElementById('ledger-search-field-btn');
    const input = document.getElementById('ledger-filter-keyword');
    const fieldLabel = this.getKeywordFieldLabel();
    if (label) label.textContent = fieldLabel;
    if (button) button.title = fieldLabel;
    if (input) {
      input.value = this.filters.keyword || '';
      input.placeholder = this.getKeywordPlaceholder();
    }
    this.renderKeywordFieldDropdown();
  },

  getAdvancedFilterCount() {
    let count = 0;
    if (this.orgNavigator.region) count += 1;
    if (this.orgNavigator.office) count += 1;
    if (this.orgNavigator.dealer) count += 1;
    return count;
  },

  updateAdvancedFilterCount() {
    const count = this.getAdvancedFilterCount();
    const badge = document.getElementById('ledger-filter-active-count');
    if (!badge) return;
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count === 0);
  },

  toggleAdvancedFilters() {
    this.advancedFiltersExpanded = !this.advancedFiltersExpanded;
    const panel = document.getElementById('ledger-advanced-filters');
    const button = document.getElementById('ledger-filter-expand');
    if (!panel || !button) return;

    panel.classList.toggle('hidden', !this.advancedFiltersExpanded);
    button.setAttribute('aria-expanded', String(this.advancedFiltersExpanded));
    button.querySelector('span')?.replaceChildren(
      document.createTextNode(this.advancedFiltersExpanded ? '收起筛选' : '展开筛选')
    );
    const icon = button.querySelector('i');
    if (icon) icon.className = `fa-solid fa-chevron-${this.advancedFiltersExpanded ? 'up' : 'down'}`;
  },

  renderOrgSelector() {
    const { region, office, dealer } = this.orgNavigator;
    const regions = this.getOrgItems('region');
    const offices = region ? this.getOrgItems('office') : [];
    const dealers = office ? this.getOrgItems('dealer') : [];

    return `
      <div class="ledger-filter-line ledger-org-filter">
        <div class="ledger-filter-label">所属组织</div>
        <div class="ledger-filter-content">
          ${this.renderOrgOptionRow('营业Team', 'region', regions, region)}
          ${region ? this.renderOrgOptionRow('区域', 'office', offices, office) : ''}
          ${office ? this.renderOrgOptionRow('经销商', 'dealer', dealers, dealer) : ''}
        </div>
      </div>
    `;
  },

  renderOrgOptionRow(label, level, items, activeValue) {
    return `
      <div class="ledger-org-row">
        <span class="ledger-org-row-label">${label}</span>
        <div class="ledger-org-options">
          <button type="button" class="ledger-org-chip ${!activeValue ? 'active' : ''}" data-org-level="${level}" data-org-action="all">全部</button>
          ${items.map((item) => `
            <button type="button" class="ledger-org-chip ${activeValue === item ? 'active' : ''}" data-org-level="${level}" data-org-value="${this.escapeHtml(item)}">
              ${this.escapeHtml(item)}
            </button>
          `).join('')}
        </div>
      </div>
    `;
  },

  getOrgItems(level) {
    const { region, office } = this.orgNavigator;
    if (level === 'region') {
      return [...new Set(this.standardData.map((row) => row.region))];
    }
    if (level === 'office') {
      return [...new Set(this.standardData
        .filter((row) => !region || row.region === region)
        .map((row) => row.salesOffice))];
    }
    return [...new Set(this.standardData
      .filter((row) => (!region || row.region === region) && (!office || row.salesOffice === office))
      .map((row) => row.dealer))];
  },
  
  getSkeletonRows() {
    const columnCount = this.getVisibleColumns().length + 2;
    return Array(5).fill(0).map(() => `
      <tr>
        ${Array.from({ length: columnCount }).map(() => '<td class="px-4 py-3"><div class="h-4 w-24 skeleton rounded"></div></td>').join('')}
      </tr>
    `).join('');
  },

  getStandardPreviewRows(row) {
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
    const accNames = ['其它', '北京物美', '怀化佳惠', '南阳万德隆', '新玛特'];
    return Array.from({ length: 24 }, (_, index) => {
      const productName = productNames[index % productNames.length];
      const quantity = [3, 6, 4, 8, 5, 9, 7, 12][index % 8];
      const price = [1.8, 4.5, 3.9, 5.2, 6.8, 7.5, 6.2, 8.9][index % 8];
      const numericStoreCode = String(row.storeCode).replace(/\D/g, '').slice(-6).padStart(6, '0');
      const customerProductCode = `SKU-${String(380011 + index * 29).padStart(6, '0')}`;
      const orionBarcode = `69209${String(7871409 + index * 137).padStart(8, '0')}`;
      return {
        month: '2026年06月',
        transactionDate: `2026-06-${String((index % 28) + 1).padStart(2, '0')}`,
        partnerErp: row.dealer.replace(/商贸|商业|集团|有限公司/g, ''),
        acc: accNames[index % accNames.length],
        dealer: row.dealer,
        salesTeam: row.salesTeam,
        region: row.region.replace('区域', ''),
        fullRegion: row.region,
        salesOffice: row.salesOffice,
        customerStoreNo: `C${numericStoreCode}`,
        rawTransactionCode: `RAW-${row.storeCode}`,
        customerStoreName: row.storeName,
        storeCode: row.storeCode,
        storeName: row.storeName,
        customerProductCode,
        customerProductName: productName.replace(/^好丽友/, ''),
        customerBarcode: `69012${String(5300000 + index * 113).padStart(8, '0')}`,
        productCode: `A${String(6678011 + index * 137).padStart(7, '0')}`,
        productName,
        barcode: orionBarcode,
        quantity,
        amount: (quantity * price).toFixed(1),
        cost: (quantity * (price * 0.72)).toFixed(1),
        retailPrice: price.toFixed(1),
        aiNote: row.aiNote
      };
    });
  },

  getAllRows() {
    return [...this.standardData.flatMap((row) => this.getStandardPreviewRows(row)), ...MatchingRules.read().postings.flatMap(p=>p.rows)].map((item) => {
      const ledgerKey = this.getLedgerRowKey(item);
      return {
        ...item,
        ...(this.edits.get(ledgerKey) || {}),
        _ledgerKey: ledgerKey
      };
    });
  },

  hasLedgerPermission(action) {
    return typeof SettingsView !== 'undefined'
      && SettingsView.hasCurrentPermission('台账与汇总', '标准POS明细', action);
  },

  getFilteredRows() {
    const filters = this.filters;
    const normalize = (value) => String(value || '').trim().toLowerCase();
    const contains = (value, keyword) => !normalize(keyword) || normalize(value).includes(normalize(keyword));
    const searchableValues = (item) => ({
      acc: item.acc,
      customerStoreName: item.customerStoreName,
      customerStoreNo: item.customerStoreNo,
      orionStoreName: item.storeName,
      orionStoreCode: item.storeCode,
      dealer: item.dealer,
      customerProductName: item.customerProductName,
      customerProductCode: item.customerProductCode,
      orionProductName: item.productName,
      orionProductCode: item.productCode,
      orionBarcode: item.barcode
    });
    const matchesKeyword = (item) => {
      const keyword = filters.keyword;
      if (!normalize(keyword)) return true;
      const values = searchableValues(item);
      if (filters.keywordField && filters.keywordField !== 'all') {
        return contains(values[filters.keywordField], keyword);
      }
      return Object.values(values).some((value) => contains(value, keyword));
    };
    const matchesCompoundFilters = (item) => {
      if (!this.appliedCompoundFilters.length) return true;
      const values = {
        partnerErp: String(item.partnerErp || '').replace(/\s*ERP\s*$/i, ''),
        dealer: item.dealer,
        acc: item.acc,
        orionStoreCode: item.storeCode,
        orionStoreName: item.storeName,
        orionProductCode: item.productCode,
        orionBarcode: item.barcode,
        orionProductName: item.productName
      };
      const matches = (condition) => {
        const actual = normalize(values[condition.field]);
        const expected = normalize(condition.value);
        switch (condition.operator || 'contains') {
          case 'notContains':
            return !actual.includes(expected);
          case 'equals':
            return actual === expected;
          case 'notEquals':
            return actual !== expected;
          case 'isEmpty':
            return actual === '';
          case 'isNotEmpty':
            return actual !== '';
          default:
            return actual.includes(expected);
        }
      };
      return this.appliedCompoundFilterMode === 'OR'
        ? this.appliedCompoundFilters.some(matches)
        : this.appliedCompoundFilters.every(matches);
    };

    return this.getAllRows().filter((item) => {
      const itemMonth = String(item.transactionDate || '').slice(0, 7);
      const monthMatch = itemMonth >= filters.startMonth && itemMonth <= filters.endMonth;
      const regionMatch = !filters.org.region || item.fullRegion === filters.org.region;
      const officeMatch = !filters.org.office || item.salesOffice === filters.org.office;
      const orgDealerMatch = !filters.org.dealer || item.dealer === filters.org.dealer;
      const keywordMatch = matchesKeyword(item);
      const compoundMatch = matchesCompoundFilters(item);
      return monthMatch && regionMatch && officeMatch && orgDealerMatch && keywordMatch && compoundMatch;
    });
  },

  escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  },

  renderRows(rows) {
    if (!rows.length) {
      return `
        <tr>
          <td colspan="${this.getVisibleColumns().length + 2}" class="px-4 py-16 text-center">
            <div class="inline-flex flex-col items-center gap-3 text-[#86909c]">
              <span class="w-12 h-12 rounded-2xl bg-blue-50 text-brand flex items-center justify-center text-lg">
                <i class="fa-solid fa-filter-circle-xmark"></i>
              </span>
              <span class="font-semibold">暂无符合条件的明细数据</span>
            </div>
          </td>
        </tr>
      `;
    }

    if (this.groupBy) {
      return this.renderGroupedRows(rows);
    }

    return rows.map((item) => `
      <tr class="hover:bg-slate-50 transition-colors ${this.selectedRowKeys.has(this.getLedgerRowKey(item)) ? 'ledger-row-selected' : ''} ${this.editingRowKey === this.getLedgerRowKey(item) ? 'ledger-row-editing' : ''}" data-ledger-editing="${this.editingRowKey === this.getLedgerRowKey(item)}">
        ${this.renderSelectionCell(item)}
        ${this.renderDataCells(item)}
      </tr>
    `).join('');
  },

  getLedgerRowKey(item) {
    if (item?._ledgerKey) return item._ledgerKey;
    return [
      item.month,
      item.storeCode,
      item.productCode || item.barcode,
      item.productName
    ].join('|');
  },

  renderSelectionCell(item) {
    const rowKey = this.getLedgerRowKey(item);
    return `
      <td class="ledger-selection-cell">
        <input class="ledger-row-checkbox" type="checkbox" data-ledger-select-row="${this.escapeHtml(rowKey)}"
          aria-label="选择该单据" ${this.selectedRowKeys.has(rowKey) ? 'checked' : ''}>
      </td>`;
  },

  clearRowSelection() {
    this.selectedRowKeys.clear();
    this.updateSelectionControls();
  },

  updateSelectionControls() {
    const rows = this.getFilteredRows();
    const visibleKeys = new Set(rows.map((row) => this.getLedgerRowKey(row)));
    const selectedCount = [...this.selectedRowKeys].filter((key) => visibleKeys.has(key)).length;
    const selectAll = document.getElementById('ledger-select-all');
    if (selectAll) {
      selectAll.checked = rows.length > 0 && selectedCount === rows.length;
      selectAll.indeterminate = selectedCount > 0 && selectedCount < rows.length;
    }
    const button = document.getElementById('ledger-batch-edit-btn');
    if (button) {
      button.disabled = selectedCount === 0;
      button.title = selectedCount ? `批量修改已选择的 ${selectedCount} 条单据` : '请先选择需要修改的单据';
      const label = button.querySelector('span');
      if (label) label.textContent = selectedCount ? `批量修改（${selectedCount}）` : '批量修改';
    }
  },

  renderDataCells(item) {
    const rowKey = this.getLedgerRowKey(item);
    const isEditing = this.editingRowKey === rowKey;
    const editableColumns = {
      partnerErp: { field: 'partnerErp', mono: false },
      orionStoreCode: { field: 'storeCode', mono: true },
      orionProductCode: { field: 'productCode', mono: true },
      quantity: { field: 'quantity', numeric: true },
      amount: { field: 'amount', numeric: true, money: true },
      cost: { field: 'cost', numeric: true, money: true },
      retailPrice: { field: 'retailPrice', numeric: true, money: true }
    };
    const cells = this.getVisibleColumns().map((column) => {
      const value = column.value(item);
      const classes = ['px-4', 'py-3'];
      if (column.align === 'right') classes.push('text-right');
      if (column.mono) classes.push('font-mono', 'text-xs', 'text-[#1d2129]');
      if (column.truncate) classes.push('truncate');
      if (['dealerName', 'customerStoreName', 'orionStoreName', 'customerProductName', 'orionProductName'].includes(column.key)) classes.push('max-w-[220px]');
      const editable = editableColumns[column.key];
      if (isEditing && editable) {
        const inputValue = editable.field === 'partnerErp'
          ? String(item[editable.field] || '').replace(/\s*ERP\s*$/i, '')
          : item[editable.field] || '';
        return `<td class="${classes.join(' ')}">
          <input
            type="text"
            ${editable.numeric ? 'inputmode="decimal"' : ''}
            class="ledger-inline-edit-input${editable.mono ? ' font-mono' : ''}"
            data-ledger-edit-field="${editable.field}"
            ${editable.numeric ? 'data-ledger-numeric="true"' : ''}
            ${editable.money ? 'data-ledger-money="true"' : ''}
            value="${this.escapeHtml(inputValue)}"
            aria-label="编辑${this.escapeHtml(column.label)}"
          >
        </td>`;
      }
      const title = column.truncate ? ` title="${this.escapeHtml(value)}"` : '';
      return `<td class="${classes.join(' ')}"${title}>${this.escapeHtml(value)}</td>`;
    }).join('');
    return `${cells}
      <td class="px-4 py-3">
        <div class="flex items-center gap-1">
        ${isEditing ? `
          <button type="button" class="ledger-save-btn ledger-inline-action is-save" data-ledger-key="${this.escapeHtml(rowKey)}" title="保存修改" aria-label="保存修改">
            <i class="fa-solid fa-check"></i>
          </button>
          <button type="button" class="ledger-cancel-btn ledger-inline-action is-cancel" data-ledger-key="${this.escapeHtml(rowKey)}" title="取消修改" aria-label="取消修改">
            <i class="fa-solid fa-xmark"></i>
          </button>
        ` : `
        ${this.hasLedgerPermission('单据详情') ? `<button type="button" class="ledger-detail-btn px-2 py-1 text-xs rounded text-brand hover:bg-blue-50 transition-colors" data-ledger-key="${this.escapeHtml(this.getLedgerRowKey(item))}" title="单据详情">
          <i class="fa-solid fa-list-check"></i>
        </button>` : '<span class="text-xs text-[#86909c]">—</span>'}
        ${this.hasLedgerPermission('编辑') ? `<button type="button" class="ledger-edit-btn px-2 py-1 text-xs rounded text-amber-500 hover:bg-amber-50 transition-colors" data-ledger-key="${this.escapeHtml(this.getLedgerRowKey(item))}" data-menu-label="修改数据" title="修改数据">
          <i class="fa-solid fa-pen-to-square"></i>
        </button>` : ''}
        `}
        </div>
      </td>
    `;
  },

  startInlineEdit(row) {
    if (!row || !this.hasLedgerPermission('编辑')) {
      Dialog.toast('当前账号无编辑权限', 'warning');
      return;
    }
    this.openModificationDialog(row);
  },

  openModificationDialog(row) {
    document.getElementById('ledger-modification-overlay')?.remove();
    const tradeRecords = [...new Map(this.standardData.map(item => [item.storeCode, { code: item.storeCode, name: item.storeName }])).values()];
    const productRecords = [...new Map(this.getAllRows().map(item => [item.productCode, { code: item.productCode, name: item.productName, barcode: item.barcode }])).values()];
    const systemName = String(row.partnerErp || '').replace(/\s*ERP\s*$/i, '');
    const overlay = document.createElement('div');
    overlay.id = 'ledger-modification-overlay';
    overlay.className = 'data-modification-overlay';
    overlay.innerHTML = `<div class="data-modification-dialog qa-data-modification-dialog" role="dialog" aria-modal="true" aria-labelledby="ledger-modification-title">
      <header class="data-modification-header"><div><h3 id="ledger-modification-title">编辑数据</h3><p>${this.escapeHtml(String(row.storeName || '-').split(/\s+\/\s+/)[0])} · ${this.escapeHtml(row.storeCode || '-')} · ${this.escapeHtml(row.transactionDate || '-')}</p></div><button type="button" data-mod-close aria-label="关闭"><i class="fa-solid fa-xmark"></i></button></header>
      <div class="data-modification-body">
        <div class="data-modification-grid qa-data-modification-grid">
          <section class="qa-modification-section" aria-labelledby="ledger-store-section-title">
            <div class="qa-modification-section-head"><div><span class="qa-modification-section-icon"><i class="fa-solid fa-store"></i></span><h4 id="ledger-store-section-title">门店与组织信息</h4></div><p>提取信息与匹配结果</p></div>
            <div class="data-modification-group">
              <div class="qa-modification-common-field">${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('所属时间', row.transactionDate)])}</div>
              <div class="qa-modification-compare-grid qa-modification-store-compare">
                <div class="qa-modification-column is-source"><div class="qa-modification-column-head"><span><i class="fa-regular fa-file-lines"></i>提取结果</span></div><div class="qa-modification-column-body">
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店名称', row.customerStoreName)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店编码', row.rawTransactionCode)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户门店号', row.customerStoreNo)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderText({ id: 'ledger-mod-system', label: '系统名称', value: systemName })])}
                </div></div>
                <div class="qa-modification-column is-match"><div class="qa-modification-column-head"><span><i class="fa-solid fa-link"></i>匹配结果</span></div><div class="qa-modification-column-body">
                  ${DataModificationSelect.renderRow([DataModificationSelect.render({ id: 'ledger-mod-trade', label: '好丽友交易处编码', value: row.storeCode, options: tradeRecords })])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('好丽友交易处名称', row.storeName)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('本部Team', row.salesTeam)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('区域', row.fullRegion)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('营业所', row.salesOffice)])}
                  ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('ACC', row.acc)])}
                </div></div>
              </div>
            </div>
          </section>
          <section class="qa-modification-section" aria-labelledby="ledger-product-section-title">
            <div class="qa-modification-section-head"><div><span class="qa-modification-section-icon is-product"><i class="fa-solid fa-box"></i></span><h4 id="ledger-product-section-title">产品及销售信息</h4></div><p>当前产品明细</p></div>
            <div class="data-modification-group"><div class="qa-modification-compare-grid">
              <div class="qa-modification-column is-source"><div class="qa-modification-column-head"><span><i class="fa-regular fa-file-lines"></i>提取结果</span></div><div class="qa-modification-column-body">
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户产品编码', row.customerProductCode)])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户条形码', row.customerBarcode)])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('客户产品名称', row.customerProductName)])}
                <div class="qa-modification-subtitle">销售数据</div>
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('销售数量（个）', row.quantity)])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('销售金额（元）', `￥${row.amount}`)])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('成本（元）', `￥${row.cost}`)])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('零售单价（元）', `￥${row.retailPrice}`)])}
              </div></div>
              <div class="qa-modification-column is-match"><div class="qa-modification-column-head"><span><i class="fa-solid fa-link"></i>匹配结果</span></div><div class="qa-modification-column-body">
                ${DataModificationSelect.renderRow([DataModificationSelect.render({ id: 'ledger-mod-product', label: '好丽友产品编码', value: row.productCode, options: productRecords })])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('好丽友条形码', row.barcode)])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('好丽友产品名称', row.productName)])}
                <div class="qa-modification-subtitle">系统计算数据</div>
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('系统计算数量（个）', this.getSystemCalculatedMetrics(row).systemCalculatedQuantity)])}
                ${DataModificationSelect.renderRow([DataModificationSelect.renderReadonly('系统计算金额（元）', this.getSystemCalculatedMetrics(row).systemCalculatedAmount === '-' ? '-' : `￥${this.getSystemCalculatedMetrics(row).systemCalculatedAmount}`)])}
              </div></div>
            </div></div>
          </section>
        </div>
      </div>
      <footer class="data-modification-footer"><button type="button" data-mod-cancel>取消</button><button type="button" class="is-primary" data-mod-save>保存</button></footer>
    </div>`;
    document.body.appendChild(overlay);
    DataModificationSelect.bind(overlay, 'ledger-mod-trade');
    DataModificationSelect.bind(overlay, 'ledger-mod-product');
    const initialValues = { systemName, tradeCode: String(row.storeCode || ''), productCode: String(row.productCode || '') };
    const syncModifiedState = () => {
      [['ledger-mod-system', initialValues.systemName], ['ledger-mod-trade', initialValues.tradeCode], ['ledger-mod-product', initialValues.productCode]].forEach(([id, initialValue]) => {
        const input = overlay.querySelector(`#${id}`);
        input?.closest('.data-modification-control')?.classList.toggle('is-modified', input.value.trim() !== initialValue);
      });
    };
    overlay.querySelectorAll('#ledger-mod-system,#ledger-mod-trade,#ledger-mod-product').forEach(input => {
      input.addEventListener('input', syncModifiedState);
      input.addEventListener('change', syncModifiedState);
    });
    const close = () => overlay.remove();
    overlay.querySelectorAll('[data-mod-close],[data-mod-cancel]').forEach(button => button.addEventListener('click', close));
    overlay.querySelector('[data-mod-save]')?.addEventListener('click', () => {
      const nextSystem = overlay.querySelector('#ledger-mod-system').value.trim();
      const tradeCode = overlay.querySelector('#ledger-mod-trade').value.trim();
      const productCode = overlay.querySelector('#ledger-mod-product').value.trim();
      if (nextSystem === initialValues.systemName && tradeCode === initialValues.tradeCode && productCode === initialValues.productCode) {
        return Dialog.toast('暂无修改内容', 'warning');
      }
      const trade = tradeRecords.find(item => item.code === tradeCode);
      const product = productRecords.find(item => item.code === productCode);
      if (!nextSystem) return Dialog.toast('系统名称不能为空', 'warning');
      if (!trade) return Dialog.toast('请选择有效的好丽友交易处编码', 'warning');
      if (!product) return Dialog.toast('请选择有效的好丽友产品编码', 'warning');
      MatchingRules.capture(row,trade,product);
      const key = this.getLedgerRowKey(row);
      this.edits.set(key, { ...(this.edits.get(key) || {}), partnerErp: `${nextSystem} ERP`, storeCode: trade.code, storeName: trade.name, productCode: product.code, productName: product.name, barcode: product.barcode });
      close(); this.refreshTable(); Dialog.toast('数据已保存', 'success');
    });
  },

  saveInlineEdit(button) {
    const key = button?.getAttribute('data-ledger-key') || this.editingRowKey;
    const tableRow = button?.closest('tr');
    const inputs = Array.from(tableRow?.querySelectorAll('[data-ledger-edit-field]') || []);
    const values = {};
    for (const input of inputs) {
      const field = input.dataset.ledgerEditField;
      let value = input.value.trim();
      if (!value) {
        Dialog.toast('编辑字段不能为空', 'warning');
        return;
      }
      if (input.dataset.ledgerNumeric === 'true') {
        if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) < 0) {
          Dialog.toast('数值字段必须大于等于 0，且最多保留两位小数', 'warning');
          return;
        }
        value = input.dataset.ledgerMoney === 'true'
          ? Number(value).toFixed(2)
          : String(Number(value));
      } else if (['storeCode', 'productCode'].includes(field)) {
        value = value.toUpperCase();
      }
      values[field] = value;
    }
    if (!Object.keys(values).length) {
      Dialog.toast('当前没有可编辑字段', 'warning');
      return;
    }
    const consistencyWarnings = [];
    if (['quantity', 'amount', 'retailPrice'].every((field) => values[field] !== undefined)
      && Math.abs(Number(values.amount) - Number(values.quantity) * Number(values.retailPrice)) > 0.01) {
      consistencyWarnings.push('销售金额与销售数量×零售单价不一致');
    }
    if (values.cost !== undefined && values.amount !== undefined && Number(values.cost) > Number(values.amount)) {
      consistencyWarnings.push('成本高于销售金额');
    }
    this.edits.set(key, {
      ...(this.edits.get(key) || {}),
      ...values
    });
    this.editingRowKey = '';
    this.refreshTable();
    Dialog.toast(
      consistencyWarnings.length ? `台账明细已更新；${consistencyWarnings.join('；')}` : '台账明细已更新',
      consistencyWarnings.length ? 'warning' : 'success'
    );
  },

  cancelInlineEdit() {
    this.editingRowKey = '';
    this.refreshTable();
  },

  getGroupLabel(item) {
    if (this.groupBy === 'team') return item.salesTeam;
    if (this.groupBy === 'region') return item.fullRegion;
    if (this.groupBy === 'salesOffice') return item.salesOffice;
    if (this.groupBy === 'acc') return item.acc;
    return '';
  },

  renderGroupedRows(rows) {
    const groups = rows.reduce((result, item) => {
      const label = this.getGroupLabel(item) || '未分组';
      if (!result.has(label)) result.set(label, []);
      result.get(label).push(item);
      return result;
    }, new Map());
    const columnCount = this.getVisibleColumns().length + 2;

    return [...groups.entries()].map(([label, items]) => {
      const collapsed = this.collapsedGroups.has(label);
      return `
        <tr class="ledger-group-row">
          <td colspan="${columnCount}" class="px-4 py-2">
            <button type="button" class="ledger-group-toggle" data-ledger-group="${this.escapeHtml(label)}">
              <i class="fa-solid fa-chevron-${collapsed ? 'right' : 'down'}"></i>
              <span>${this.escapeHtml(label)}</span>
              <em>${items.length} 条单据</em>
            </button>
          </td>
        </tr>
        ${collapsed ? '' : items.map((item) => `
          <tr class="hover:bg-slate-50 transition-colors ${this.selectedRowKeys.has(this.getLedgerRowKey(item)) ? 'ledger-row-selected' : ''} ${this.editingRowKey === this.getLedgerRowKey(item) ? 'ledger-row-editing' : ''}" data-ledger-editing="${this.editingRowKey === this.getLedgerRowKey(item)}">
            ${this.renderSelectionCell(item)}
            ${this.renderDataCells(item)}
          </tr>
        `).join('')}
      `;
    }).join('');
  },
  
  loadDataMock() {
    const tbody = document.getElementById('ledger-tbody');
    if (!tbody) return;
    
    tbody.innerHTML = this.getSkeletonRows();
    this.updateRecordCount(null);
    
    setTimeout(() => {
      const tb = document.getElementById('ledger-tbody');
      const rows = this.getFilteredRows();
      if (tb) tb.innerHTML = this.renderRows(rows);
      this.updateRecordCount(rows.length);
      this.updateSelectionControls();
    }, 500);
  },

  updateRecordCount(count) {
    const countEl = document.getElementById('ledger-record-count');
    if (!countEl) return;
    countEl.textContent = count === null ? '单据统计中' : `当前 ${count} 条单据`;
  },

  refreshTable() {
    const table = document.getElementById('ledger-table');
    const thead = document.getElementById('ledger-thead');
    const tbody = document.getElementById('ledger-tbody');
    const rows = this.getFilteredRows();
    if (table) table.style.minWidth = `${Math.max(1360, this.getVisibleColumns().length * 132)}px`;
    if (thead) thead.innerHTML = this.renderTableHeader();
    if (tbody) tbody.innerHTML = this.renderRows(rows);
    this.updateRecordCount(rows.length);
    this.updateSelectionControls();
    const selectAll = document.getElementById('ledger-select-all');
    if (selectAll) selectAll.indeterminate = selectAll.dataset.indeterminate === 'true';
  },

  syncFilterControls() {
    const setValue = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.value = value;
    };

    setValue('ledger-filter-keyword', this.filters.keyword);
    this.syncKeywordSearchControl();
  },

  readFilters() {
    const getValue = (id) => document.getElementById(id)?.value.trim() || '';
    this.filters = {
      year: getValue('ledger-filter-year') || '2026',
      month: getValue('ledger-filter-month') || '06',
      startMonth: this.selectedStartMonth,
      endMonth: this.selectedEndMonth,
      keyword: getValue('ledger-filter-keyword'),
      keywordField: this.filters.keywordField || 'all',
      org: {
        region: this.orgNavigator.region,
        office: this.orgNavigator.office,
        dealer: this.orgNavigator.dealer
      }
    };
    this.updateAdvancedFilterCount();
  },

  resetFilters() {
    this.filters = {
      year: '2026',
      month: '06',
      startMonth: `${this.getCurrentMonthValue().slice(0, 4)}-01`,
      endMonth: this.getCurrentMonthValue(),
      keyword: '',
      keywordField: 'all',
      org: {
        region: '',
        office: '',
        dealer: ''
      }
    };
    this.selectedStartMonth = this.filters.startMonth;
    this.selectedEndMonth = this.filters.endMonth;
    this.monthRangeError = '';
    this.orgNavigator = {
      region: '',
      office: '',
      dealer: ''
    };
    this.compoundFilters = [this.createCompoundFilter()];
    this.appliedCompoundFilters = [];
    this.compoundFilterMode = 'AND';
    this.appliedCompoundFilterMode = 'AND';
    this.compoundFiltersExpanded = false;
    this.selectedRowKeys.clear();
    this.syncFilterControls();
    this.renderCompoundFilterPanelIntoDom();
    this.updateCompoundFilterButton();
    this.renderOrgSelectorIntoDom();
    this.updateAdvancedFilterCount();
    this.loadDataMock();
  },

  renderOrgSelectorIntoDom() {
    const current = document.querySelector('.ledger-org-filter');
    if (current) current.outerHTML = this.renderOrgSelector();
  },

  handleOrgAction(target) {
    const action = target.dataset.orgAction;
    const level = target.dataset.orgLevel;
    const value = target.dataset.orgValue;

    if (action === 'all') {
      if (level === 'region') {
        this.orgNavigator = { region: '', office: '', dealer: '' };
      } else if (level === 'office') {
        this.orgNavigator.office = '';
        this.orgNavigator.dealer = '';
      } else if (level === 'dealer') {
        this.orgNavigator.dealer = '';
      }
      this.renderOrgSelectorIntoDom();
      this.updateAdvancedFilterCount();
      return;
    }

    if (!value) return;
    if (level === 'region') {
      this.orgNavigator.region = value;
      this.orgNavigator.office = '';
      this.orgNavigator.dealer = '';
    } else if (level === 'office') {
      this.orgNavigator.office = value;
      this.orgNavigator.dealer = '';
    } else if (level === 'dealer') {
      this.orgNavigator.dealer = value;
    }
    this.renderOrgSelectorIntoDom();
    this.updateAdvancedFilterCount();
  },

  toggleToolPanel(panelId, buttonId) {
    const panel = document.getElementById(panelId);
    const button = document.getElementById(buttonId);
    if (!panel || !button) return;

    const willOpen = panel.classList.contains('hidden');
    document.querySelectorAll('.ledger-tool-panel').forEach((item) => item.classList.add('hidden'));
    document.querySelectorAll('.ledger-table-tool-button').forEach((item) => item.setAttribute('aria-expanded', 'false'));
    panel.classList.toggle('hidden', !willOpen);
    button.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  },

  prepareColumnDraft() {
    this.columnDraftKeys = this.getOrderedColumnOptions().map((column) => column.key);
    const options = document.getElementById('ledger-column-options');
    if (!options) return;
    const nodes = new Map(Array.from(options.children).map((node) => [node.dataset.ledgerColumnOption, node]));
    this.columnDraftKeys.forEach((key) => {
      const node = nodes.get(key);
      if (!node) return;
      const input = node.querySelector('[data-ledger-column]');
      if (input) input.checked = this.visibleColumnKeys.includes(key);
      options.appendChild(node);
    });
  },

  applyColumnDraft() {
    const panel = document.getElementById('ledger-column-panel');
    const selected = Array.from(panel?.querySelectorAll('[data-ledger-column]:checked') || []).map((input) => input.dataset.ledgerColumn);
    if (!selected.length) {
      Dialog.toast('请至少保留一个表头字段', 'warning');
      return;
    }
    const order = Array.from(panel.querySelectorAll('[data-ledger-column-option]')).map((item) => item.dataset.ledgerColumnOption);
    this.visibleColumnKeys = order.filter((key) => selected.includes(key));
    this.saveColumnPreference();
    this.refreshTable();
    panel.classList.add('hidden');
    document.getElementById('ledger-column-btn')?.setAttribute('aria-expanded', 'false');
  },

  resetColumnsToDefault() {
    this.columnDraftKeys = this.getTableColumns().map((column) => column.key);
    const options = document.getElementById('ledger-column-options');
    const nodes = new Map(Array.from(options?.children || []).map((node) => [node.dataset.ledgerColumnOption, node]));
    this.columnDraftKeys.forEach((key) => nodes.get(key) && options.appendChild(nodes.get(key)));
    document.querySelectorAll('[data-ledger-column]').forEach((input) => {
      input.checked = LEDGER_DEFAULT_COLUMNS.includes(input.dataset.ledgerColumn);
    });
  },

  handleGroupChange(input) {
    this.groupBy = input.value;
    this.collapsedGroups = new Set();
    this.refreshTable();
  },

  handleGroupToggle(button) {
    const label = button.dataset.ledgerGroup;
    if (!label) return;
    if (this.collapsedGroups.has(label)) {
      this.collapsedGroups.delete(label);
    } else {
      this.collapsedGroups.add(label);
    }
    this.refreshTable();
  },

  getBatchFieldConfig(field) {
    return {
      storeCode: { label: '好丽友交易处编码', nameField: 'storeName' },
      productCode: { label: '好丽友产品编码', nameField: 'productName' },
      partnerErp: { label: '客户系统', nameField: '' }
    }[field] || { label: field, nameField: '' };
  },

  normalizeBatchCustomerSystem(value) {
    return String(value || '').replace(/\s*ERP\s*$/i, '').trim().slice(0, 50);
  },

  getBatchOptions(field, rows) {
    const options = new Map();
    rows.forEach((row) => {
      const value = String(row[field] || '').replace(field === 'partnerErp' ? /\s*ERP\s*$/i : /$^/, '').trim();
      if (!value) return;
      const current = options.get(value) || { value, label: value, count: 0 };
      current.count += 1;
      options.set(value, current);
    });
    return [...options.values()].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'zh-CN'));
  },

  getBatchScopeItems(rows) {
    const items = [
      `时间范围：${this.formatMonthChinese(this.filters.startMonth)}—${this.formatMonthChinese(this.filters.endMonth)}`
    ];
    if (this.filters.keyword) {
      const label = this.keywordFieldOptions.find((item) => item.value === this.filters.keywordField)?.label || '全部字段';
      items.push(`关键字：${label}包含“${this.filters.keyword}”`);
    }
    if (this.filters.org.region) items.push(`区域：${this.filters.org.region}`);
    if (this.filters.org.office) items.push(`营业所：${this.filters.org.office}`);
    if (this.filters.org.dealer) items.push(`经销商：${this.filters.org.dealer}`);
    this.appliedCompoundFilters.forEach((condition) => {
      const label = this.compoundFilterFieldOptions.find((item) => item.value === condition.field)?.label || condition.field;
      const operatorLabel = {
        contains: '包含',
        notContains: '不包含',
        equals: '等于',
        notEquals: '不等于',
        isEmpty: '为空',
        isNotEmpty: '不为空'
      }[condition.operator || 'contains'];
      const valueText = ['isEmpty', 'isNotEmpty'].includes(condition.operator)
        ? ''
        : `“${condition.value}”`;
      items.push(`${this.appliedCompoundFilterMode === 'AND' ? '且' : '或'} · ${label}${operatorLabel}${valueText}`);
    });
    if (items.length === 1) items.push('其他条件：无');
    return { items, total: rows.length };
  },

  openBatchEditor(initialState = null) {
    const scopeRows = this.getFilteredRows()
      .filter((row) => this.selectedRowKeys.has(this.getLedgerRowKey(row)));
    if (!scopeRows.length) {
      Dialog.toast('请先选择需要修改的单据', 'warning');
      return;
    }
    const overlay = document.getElementById('overlay-container');
    const state = {
      field: initialState?.field || 'productCode',
      newValue: initialState?.newValue || ''
    };
    const close = () => { overlay.innerHTML = ''; };
    const scope = this.getBatchScopeItems(scopeRows);
    overlay.innerHTML = `
        <div class="ledger-batch-backdrop">
          <section class="ledger-batch-drawer" role="dialog" aria-modal="true" aria-labelledby="ledger-batch-title">
            <header class="ledger-batch-head">
              <div>
                <h2 id="ledger-batch-title">批量修改</h2>
                <p>仅修改当前已选择的 ${scopeRows.length} 条单据。</p>
              </div>
              <button type="button" class="ledger-batch-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
            </header>
            <div class="ledger-batch-body">
              <section class="ledger-batch-form-card">
                <label class="ledger-batch-field">
                  <span>修改字段</span>
                  <select id="ledger-batch-field">
                    <option value="productCode" ${state.field === 'productCode' ? 'selected' : ''}>好丽友产品编码</option>
                    <option value="storeCode" ${state.field === 'storeCode' ? 'selected' : ''}>好丽友交易处编码</option>
                    <option value="partnerErp" ${state.field === 'partnerErp' ? 'selected' : ''}>客户系统</option>
                  </select>
                </label>
                <div class="ledger-batch-target-control">
                  <div class="ledger-batch-new-control">
                    ${this.renderBatchSearchSelect('new', '目标值', null, [], false)}
                    <label class="ledger-batch-text-value hidden" for="ledger-batch-new-text">
                      <span>目标值</span>
                      <input id="ledger-batch-new-text" type="text" maxlength="50"
                        placeholder="请输入新的客户系统名称" autocomplete="off"
                        value="${this.escapeHtml(state.field === 'partnerErp' ? this.normalizeBatchCustomerSystem(state.newValue) : '')}">
                    </label>
                  </div>
                </div>
              </section>
              <section class="ledger-batch-scope ledger-batch-scope-compact">
                <div class="ledger-batch-section-title">
                  <span><i class="fa-solid fa-check-square"></i> 已选择单据</span>
                  <strong>${scope.total} 条</strong>
                </div>
                <p id="ledger-batch-impact">选择目标值后显示实际影响条数。</p>
              </section>
            </div>
            <footer class="ledger-batch-actions">
              <button type="button" class="ledger-batch-cancel">取消</button>
              <button type="button" id="ledger-batch-next" disabled>确认</button>
            </footer>
          </section>
        </div>`;

    const getContext = () => {
      const usesTextNewValue = state.field === 'partnerErp';
      const allNewOptions = usesTextNewValue ? [] : this.getBatchOptions(state.field, this.getAllRows());
      const newOptions = allNewOptions;
      if (usesTextNewValue) {
        state.newValue = this.normalizeBatchCustomerSystem(state.newValue);
      } else if (!newOptions.some((item) => item.value === state.newValue)) {
        state.newValue = '';
      }
      const getCurrentValue = (row) => String(row[state.field] || '')
        .replace(state.field === 'partnerErp' ? /\s*ERP\s*$/i : /$^/, '')
        .trim();
      const affectedRows = state.newValue
        ? scopeRows.filter((row) => getCurrentValue(row) !== state.newValue)
        : [];
      const unchangedRows = state.newValue
        ? scopeRows.filter((row) => getCurrentValue(row) === state.newValue)
        : [];
      const sourceValues = [...new Set(affectedRows.map((row) => getCurrentValue(row) || '空值'))];
      const sourceSummary = sourceValues.length === 1
        ? sourceValues[0]
        : `多个原值（${sourceValues.length}种）`;
      return {
        newOptions,
        affectedRows,
        unchangedRows,
        sourceValues,
        sourceSummary,
        newOption: usesTextNewValue
          ? (state.newValue ? { value: state.newValue, label: state.newValue } : null)
          : newOptions.find((item) => item.value === state.newValue)
      };
    };

    const syncSearch = (kind, selected, options, showCount) => {
      const root = overlay.querySelector(`[data-batch-search="${kind}"]`);
      if (!root) return;
      const trigger = root.querySelector('.ledger-batch-search-trigger span');
      const optionList = root.querySelector('.ledger-batch-search-options');
      const input = root.querySelector('input');
      if (trigger) trigger.textContent = selected?.label || (kind === 'old' ? '请选择原值' : '请选择目标值');
      if (input) input.value = '';
      if (optionList) {
        optionList.innerHTML = options.map((item) => `
          <button type="button" data-batch-value="${this.escapeHtml(item.value)}">
            <span>${this.escapeHtml(item.label)}</span>${showCount ? `<em>${item.count}条</em>` : ''}
          </button>`).join('');
        optionList.querySelectorAll('[data-batch-value]').forEach((button) => {
          button.addEventListener('click', () => {
            state.newValue = button.dataset.batchValue;
            root.querySelector('.ledger-batch-search-menu')?.classList.add('hidden');
            syncEditor();
          });
        });
      }
    };

    const syncEditor = () => {
      const context = getContext();
      const usesTextNewValue = state.field === 'partnerErp';
      const newSearch = overlay.querySelector('[data-batch-search="new"]');
      const newTextField = overlay.querySelector('.ledger-batch-text-value');
      const newTextInput = overlay.querySelector('#ledger-batch-new-text');
      newSearch?.classList.toggle('hidden', usesTextNewValue);
      newTextField?.classList.toggle('hidden', !usesTextNewValue);
      if (usesTextNewValue && newTextInput && document.activeElement !== newTextInput) {
        newTextInput.value = state.newValue;
      }
      syncSearch('new', context.newOption, context.newOptions, false);
      const impact = overlay.querySelector('#ledger-batch-impact');
      if (impact) {
        impact.textContent = state.newValue
          ? `已与目标值一致 ${context.unchangedRows.length} 条，将自动跳过；实际修改 ${context.affectedRows.length} 条。`
          : '选择目标值后显示实际影响条数。';
      }
      const nextButton = overlay.querySelector('#ledger-batch-next');
      if (nextButton) {
        nextButton.disabled = !state.newValue || !context.affectedRows.length;
      }
    };

    overlay.querySelector('.ledger-batch-close')?.addEventListener('click', close);
    overlay.querySelector('.ledger-batch-cancel')?.addEventListener('click', close);
    overlay.querySelector('#ledger-batch-field')?.addEventListener('change', (event) => {
      state.field = event.target.value;
      state.newValue = '';
      syncEditor();
    });
    ['new'].forEach((kind) => {
      const root = overlay.querySelector(`[data-batch-search="${kind}"]`);
      const menu = root?.querySelector('.ledger-batch-search-menu');
      root?.querySelector('.ledger-batch-search-trigger')?.addEventListener('click', () => menu?.classList.toggle('hidden'));
      root?.querySelector('input')?.addEventListener('input', (event) => {
        const keyword = event.target.value.trim().toLowerCase();
        root.querySelectorAll('[data-batch-value]').forEach((button) => {
          button.classList.toggle('hidden', !button.textContent.toLowerCase().includes(keyword));
        });
      });
    });
    const newTextInput = overlay.querySelector('#ledger-batch-new-text');
    newTextInput?.addEventListener('input', (event) => {
      state.newValue = this.normalizeBatchCustomerSystem(event.target.value);
      const context = getContext();
      const nextButton = overlay.querySelector('#ledger-batch-next');
      if (nextButton) {
        nextButton.disabled = !state.newValue || !context.affectedRows.length;
      }
    });
    newTextInput?.addEventListener('blur', (event) => {
      event.target.value = this.normalizeBatchCustomerSystem(event.target.value);
    });
    overlay.querySelector('#ledger-batch-next')?.addEventListener('click', () => {
      const context = getContext();
      this.openBatchConfirmation({ ...state, scopeRows, ...context, scope });
    });
    syncEditor();
  },

  renderBatchSearchSelect(kind, label, selected, options, showCount) {
    return `
      <div class="ledger-batch-search" data-batch-search="${kind}">
        <label>${label}</label>
        <button type="button" class="ledger-batch-search-trigger" aria-expanded="false">
          <span>${this.escapeHtml(selected?.label || (kind === 'old' ? '请选择原值' : '请选择目标值'))}</span><i class="fa-solid fa-chevron-down"></i>
        </button>
        <div class="ledger-batch-search-menu hidden">
          <div class="ledger-batch-search-input"><i class="fa-solid fa-magnifying-glass"></i><input type="search" placeholder="搜索编码或客户系统"></div>
          <div class="ledger-batch-search-options">
            ${options.map((item) => `<button type="button" data-batch-value="${this.escapeHtml(item.value)}"><span>${this.escapeHtml(item.label)}</span>${showCount ? `<em>${item.count}条</em>` : ''}</button>`).join('')}
          </div>
        </div>
      </div>`;
  },

  bindBatchSearchSelect(overlay, kind, options, onSelect) {
    const root = overlay.querySelector(`[data-batch-search="${kind}"]`);
    const menu = root?.querySelector('.ledger-batch-search-menu');
    root?.querySelector('.ledger-batch-search-trigger')?.addEventListener('click', () => menu?.classList.toggle('hidden'));
    root?.querySelector('input')?.addEventListener('input', (event) => {
      const keyword = event.target.value.trim().toLowerCase();
      root.querySelectorAll('[data-batch-value]').forEach((button) => {
        button.classList.toggle('hidden', !button.textContent.toLowerCase().includes(keyword));
      });
    });
    root?.querySelectorAll('[data-batch-value]').forEach((button) => {
      button.addEventListener('click', () => onSelect(button.dataset.batchValue));
    });
  },

  openBatchConfirmation(context) {
    const { field, newValue, affectedRows, unchangedRows } = context;
    const overlay = document.getElementById('overlay-container');
    overlay.innerHTML = `
      <div class="ledger-batch-backdrop ledger-batch-confirm-backdrop">
        <section class="ledger-batch-confirm" role="alertdialog" aria-modal="true">
          <h2>确认批量修改？</h2>
          <p class="ledger-batch-confirm-lead">已选择 ${affectedRows.length + unchangedRows.length} 条单据，其中 ${unchangedRows.length} 条与目标值一致并自动跳过；实际修改 <strong>${affectedRows.length}</strong> 条，修改后不可恢复。</p>
          <footer>
            <button type="button" id="ledger-batch-back">取消</button>
            <button type="button" id="ledger-batch-confirm-action">确认修改</button>
          </footer>
        </section>
      </div>`;
    const confirm = overlay.querySelector('#ledger-batch-confirm-action');
    overlay.querySelector('#ledger-batch-back')?.addEventListener('click', () => this.openBatchEditor({ field, newValue }));
    confirm?.addEventListener('click', () => this.executeBatchEdit(context));
  },

  executeBatchEdit(context) {
    const { field, newValue, affectedRows, unchangedRows, sourceSummary, scope } = context;
    affectedRows.forEach((row) => {
      const key = this.getLedgerRowKey(row);
      this.edits.set(key, { ...(this.edits.get(key) || {}), [field]: field === 'partnerErp' ? `${newValue} ERP` : newValue });
    });
    if (typeof SettingsView !== 'undefined' && Array.isArray(SettingsView.logs)) {
      const now = new Date();
      const pad = (value) => String(value).padStart(2, '0');
      SettingsView.logs.unshift({
        id: `log-batch-${Date.now()}`,
        time: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
        user: 'Aiden',
        account: 'aiden.pos',
        module: '台账与汇总',
        action: '批量修改',
        target: `${this.getBatchFieldConfig(field).label}（${affectedRows.length}条）`,
        detail: `${scope.items.join('；')}；${sourceSummary} → ${newValue}；范围${scope.total}条；跳过${unchangedRows.length}条；影响${affectedRows.length}条；不可回退`,
        before: sourceSummary,
        after: newValue,
        ip: '127.0.0.1',
        device: 'Mac / Chrome',
        result: '成功'
      });
    }
    document.getElementById('overlay-container').innerHTML = '';
    this.selectedRowKeys.clear();
    this.refreshTable();
    Dialog.toast(`批量修改完成，已更新 ${affectedRows.length} 条数据，操作记录已写入系统日志`);
  },

  exportCurrentRows() {
    const rows = this.getFilteredRows();
    const columns = this.getVisibleColumns();
    const csvRows = [
      columns.map((column) => this.escapeCsv(column.label)),
      ...rows.map((item) => columns.map((column) => this.escapeCsv(column.value(item))))
    ];
    const csv = `\uFEFF${csvRows.map((row) => row.join(',')).join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `POS明细单据_${this.filters.startMonth}_${this.filters.endMonth}_${rows.length}条.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  escapeCsv(value) {
    const text = String(value ?? '');
    return `"${text.replaceAll('"', '""')}"`;
  },
  
  bindEvents() {
    this.syncFilterControls();
    this.loadDataMock();
    this.mountCompoundFilterPortal();

    if (!this.portalActionsBound) {
      document.addEventListener('click', (event) => {
        const action = event.target.closest('.ledger-edit-btn, .ledger-detail-btn');
        if (!action || action.closest('#ledger-table-card')) return;
        const card = document.getElementById('ledger-table-card');
        if (!card) return;
        const proxy = action.cloneNode(true);
        proxy.hidden = true;
        card.appendChild(proxy);
        proxy.click();
        proxy.remove();
      }, true);
      this.portalActionsBound = true;
    }

    document.getElementById('ledger-filter-panel')?.addEventListener('click', (event) => {
      const orgButton = event.target.closest('.ledger-org-chip');
      if (orgButton) this.handleOrgAction(orgButton);
    });
    this.bindCompoundFilterPanelEvents();

    document.getElementById('ledger-compound-filter-btn')?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.compoundFiltersExpanded = !this.compoundFiltersExpanded;
      this.renderCompoundFilterPanelIntoDom();
      this.updateCompoundFilterButton();
    });

    const monthButton = document.getElementById('ledger-month-range-button');
    const monthPicker = document.getElementById('ledger-month-picker');
    if (monthPicker) monthPicker.onclick = (event) => {
      event.stopPropagation();
      const navButton = event.target.closest('[data-ledger-month-nav]');
      if (navButton && !navButton.disabled) {
        this.monthPickerViewYear += Number(navButton.dataset.ledgerMonthNav);
        monthPicker.innerHTML = this.renderLedgerMonthPicker();
        return;
      }
      const monthOption = event.target.closest('[data-ledger-month]');
      if (!monthOption || monthOption.disabled) return;
      const value = monthOption.dataset.ledgerMonth;
      if (!this.monthRangeSelectingEnd) {
        this.selectedStartMonth = value;
        this.selectedEndMonth = value;
        this.monthRangeError = '';
        this.monthRangeSelectingEnd = true;
        monthPicker.innerHTML = this.renderLedgerMonthPicker();
        return;
      }
      if (value < this.selectedStartMonth) {
        this.selectedStartMonth = value;
        this.selectedEndMonth = value;
        this.monthRangeError = '';
        monthPicker.innerHTML = this.renderLedgerMonthPicker();
        return;
      }
      this.selectedEndMonth = value;
      this.monthRangeSelectingEnd = false;
      this.monthRangeError = this.getSelectedMonthCount() > 24 ? '时间范围最多选择24个月' : '';
      const buttonLabel = monthButton?.querySelectorAll('span');
      if (buttonLabel?.[0]) buttonLabel[0].textContent = this.formatMonthChinese(this.selectedStartMonth);
      if (buttonLabel?.[2]) buttonLabel[2].textContent = this.formatMonthChinese(this.selectedEndMonth);
      monthButton?.classList.toggle('invalid', Boolean(this.monthRangeError));
      const errorEl = document.getElementById('ledger-month-range-error');
      if (errorEl) {
        errorEl.textContent = this.monthRangeError;
        errorEl.classList.toggle('hidden', !this.monthRangeError);
      }
      monthPicker.classList.add('hidden');
      monthButton?.setAttribute('aria-expanded', 'false');
    };

    if (monthButton) monthButton.onclick = (event) => {
      event.stopPropagation();
      const willOpen = monthPicker?.classList.contains('hidden');
      if (willOpen) {
        this.monthPickerViewYear = Number(this.selectedStartMonth.slice(0, 4));
        this.monthRangeSelectingEnd = false;
        monthPicker.innerHTML = this.renderLedgerMonthPicker();
      }
      monthPicker?.classList.toggle('hidden', !willOpen);
      monthButton.setAttribute('aria-expanded', String(willOpen));
    };
    if (this.monthPickerOutsideHandler) document.removeEventListener('click', this.monthPickerOutsideHandler);
    this.monthPickerOutsideHandler = (event) => {
      if (event.target.closest('.ledger-month-range-filter')) return;
      monthPicker?.classList.add('hidden');
      monthButton?.setAttribute('aria-expanded', 'false');
    };
    document.addEventListener('click', this.monthPickerOutsideHandler);

    if (!this.compoundPositionBound) {
      const repositionCompoundPanel = () => this.positionCompoundFilterPanel();
      window.addEventListener('resize', repositionCompoundPanel);
      window.addEventListener('scroll', repositionCompoundPanel, true);
      this.compoundPositionBound = true;
    }

    document.getElementById('ledger-search-field-btn')?.addEventListener('click', (event) => {
      event.stopPropagation();
      document.getElementById('ledger-search-field-dropdown')?.classList.toggle('hidden');
    });

    document.getElementById('ledger-search-field-dropdown')?.addEventListener('click', (event) => {
      const option = event.target.closest('[data-ledger-search-field]');
      if (!option) return;
      this.filters.keywordField = option.dataset.ledgerSearchField || 'all';
      this.syncKeywordSearchControl();
      document.getElementById('ledger-search-field-dropdown')?.classList.add('hidden');
    });

    const runLedgerSearch = () => {
      if (this.getSelectedMonthCount() > 24) {
        this.monthRangeError = '时间范围最多选择24个月，请重新选择';
        const errorEl = document.getElementById('ledger-month-range-error');
        if (errorEl) {
          errorEl.textContent = this.monthRangeError;
          errorEl.classList.remove('hidden');
        }
        monthButton?.classList.add('invalid');
        return;
      }
      this.readFilters();
      this.selectedRowKeys.clear();
      this.loadDataMock();
    };

    document.getElementById('ledger-filter-submit')?.addEventListener('click', runLedgerSearch);

    document.getElementById('ledger-filter-keyword')?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      runLedgerSearch();
    });

    if (!this.searchDropdownCloseBound) {
      document.addEventListener('click', (event) => {
        const wrapper = document.getElementById('ledger-search-combo-wrapper');
        if (wrapper && !wrapper.contains(event.target)) {
          document.getElementById('ledger-search-field-dropdown')?.classList.add('hidden');
        }
      });
      this.searchDropdownCloseBound = true;
    }

    document.getElementById('ledger-filter-expand')?.addEventListener('click', () => {
      this.toggleAdvancedFilters();
    });

    document.getElementById('ledger-filter-reset')?.addEventListener('click', () => {
      this.resetFilters();
    });

    document.getElementById('ledger-table-card')?.addEventListener('click', (event) => {
      const columnButton = event.target.closest('#ledger-column-btn');
      const groupButton = event.target.closest('#ledger-group-btn');
      const groupToggle = event.target.closest('.ledger-group-toggle');
      const detailButton = event.target.closest('.ledger-detail-btn');
      const editButton = event.target.closest('.ledger-edit-btn');
      const saveButton = event.target.closest('.ledger-save-btn');
      const cancelButton = event.target.closest('.ledger-cancel-btn');
      if (event.target.closest('#ledger-column-reset')) {
        this.resetColumnsToDefault();
        return;
      }
      if (event.target.closest('#ledger-column-apply')) {
        this.applyColumnDraft();
        return;
      }
      if (editButton) {
        const rowKey = editButton.getAttribute('data-ledger-key');
        const row = this.getFilteredRows().find(item => this.getLedgerRowKey(item) === rowKey);
        this.startInlineEdit(row);
        return;
      }
      if (saveButton) {
        this.saveInlineEdit(saveButton);
        return;
      }
      if (cancelButton) {
        this.cancelInlineEdit();
        return;
      }
      if (detailButton) {
        if (!this.hasLedgerPermission('查看') || !this.hasLedgerPermission('单据详情')) {
          Dialog.toast('当前账号无单据详情权限', 'warning');
          return;
        }
        const rowKey = detailButton.getAttribute('data-ledger-key');
        const row = this.getFilteredRows().find(item => this.getLedgerRowKey(item) === rowKey);
        if (row && typeof IngestionView !== 'undefined' && typeof IngestionView.openDocumentDetail === 'function') {
          IngestionView.openDocumentDetail({
            moduleName: '台账与汇总 - 标准POS门店列表',
            currentNode: '台账与汇总',
            title: row.storeName,
            nameLabel: '门店名称',
            statusText: '已入账',
            row,
            moduleFields: [
              { label: '时间', value: row.transactionDate || '-' },
              { label: '客户系统', value: String(row.partnerErp || '-').replace(/\s*ERP\s*$/i, '') || '-' },
              { label: '经销商', value: row.dealer || '-' },
              { label: '客户门店号', value: row.customerStoreNo || '-' },
              { label: '客户门店编码', value: row.rawTransactionCode || '-' },
              { label: '客户门店名称', value: row.customerStoreName || '-' },
              { label: '本部TEAM', value: row.salesTeam || '-' },
              { label: '区域', value: row.fullRegion || '-' },
              { label: '营业所', value: row.salesOffice || '-' },
              { label: 'ACC', value: row.acc || '-' },
              { label: '好丽友交易处编码', value: row.storeCode || '-' },
              { label: '好丽友交易处名称', value: row.storeName || '-' },
              { label: '客户产品号', value: row.customerProductCode || '-' },
              { label: '客户产品名称', value: row.customerProductName || '-' },
              { label: '客户条形码', value: row.customerBarcode || '-' },
              { label: '好丽友产品编码', value: row.productCode || '-' },
              { label: '好丽友条形码', value: row.barcode || '-' },
              { label: '好丽友产品名称', value: row.productName || '-' },
              { label: '销售数量（个）', value: String(row.quantity || '-') },
              { label: '销售金额（元）', value: `￥${row.amount || '-'}` },
              { label: '成本（元）', value: `￥${row.cost || '-'}` },
              { label: '零售单价（元）', value: `￥${row.retailPrice || '-'}` },
              { label: '系统计算数量（个）', value: this.getSystemCalculatedMetrics(row).systemCalculatedQuantity },
              { label: '系统计算金额（元）', value: this.getSystemCalculatedMetrics(row).systemCalculatedAmount === '-' ? '-' : `￥${this.getSystemCalculatedMetrics(row).systemCalculatedAmount}` }
            ]
          });
        }
        return;
      }
      if (columnButton) {
        this.toggleToolPanel('ledger-column-panel', 'ledger-column-btn');
        if (!document.getElementById('ledger-column-panel')?.classList.contains('hidden')) this.prepareColumnDraft();
        return;
      }
      if (groupButton) {
        this.toggleToolPanel('ledger-group-panel', 'ledger-group-btn');
        return;
      }
      if (event.target.closest('#ledger-export-btn')) {
        if (!this.hasLedgerPermission('导出')) {
          Dialog.toast('当前账号无导出权限', 'warning');
          return;
        }
        this.exportCurrentRows();
        return;
      }
      if (event.target.closest('#ledger-batch-edit-btn')) {
        if (!this.selectedRowKeys.size) {
          Dialog.toast('请先选择需要修改的单据', 'warning');
          return;
        }
        this.openBatchEditor();
        return;
      }
      if (groupToggle) {
        this.handleGroupToggle(groupToggle);
      }
    });

    document.getElementById('ledger-table-card')?.addEventListener('change', (event) => {
      const columnInput = event.target.closest('[data-ledger-column]');
      const groupInput = event.target.closest('input[name="ledger-group-by"]');
      const rowInput = event.target.closest('[data-ledger-select-row]');
      const selectAll = event.target.closest('#ledger-select-all');
      if (rowInput) {
        const rowKey = rowInput.dataset.ledgerSelectRow;
        if (rowInput.checked) this.selectedRowKeys.add(rowKey);
        else this.selectedRowKeys.delete(rowKey);
        rowInput.closest('tr')?.classList.toggle('ledger-row-selected', rowInput.checked);
        this.updateSelectionControls();
      } else if (selectAll) {
        this.getFilteredRows().forEach((row) => {
          const rowKey = this.getLedgerRowKey(row);
          if (selectAll.checked) this.selectedRowKeys.add(rowKey);
          else this.selectedRowKeys.delete(rowKey);
        });
        this.refreshTable();
      } else if (columnInput) {
        return;
      } else if (groupInput) {
        this.handleGroupChange(groupInput);
      }
    });

    const ledgerCard = document.getElementById('ledger-table-card');
    ledgerCard?.addEventListener('dragstart', (event) => {
      const option = event.target.closest('[data-ledger-column-option]');
      if (!option) return;
      this.draggedColumnKey = option.dataset.ledgerColumnOption;
      option.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
    });
    ledgerCard?.addEventListener('dragover', (event) => {
      const option = event.target.closest('[data-ledger-column-option]');
      if (!option || !this.draggedColumnKey) return;
      event.preventDefault();
      const dragged = document.querySelector(`[data-ledger-column-option="${this.draggedColumnKey}"]`);
      if (!dragged || dragged === option) return;
      const bounds = option.getBoundingClientRect();
      option.parentElement.insertBefore(dragged, event.clientY < bounds.top + bounds.height / 2 ? option : option.nextSibling);
    });
    ledgerCard?.addEventListener('dragend', (event) => {
      event.target.closest('[data-ledger-column-option]')?.classList.remove('is-dragging');
      this.draggedColumnKey = '';
    });

    if (!this.closePanelsBound) {
      document.addEventListener('click', (event) => {
        if (event.target.closest('.ledger-tool-popover-wrap')) return;
        document.querySelectorAll('.ledger-tool-panel').forEach((item) => item.classList.add('hidden'));
        document.querySelectorAll('.ledger-table-tool-button').forEach((item) => item.setAttribute('aria-expanded', 'false'));
      });
      this.closePanelsBound = true;
    }
  }
};
