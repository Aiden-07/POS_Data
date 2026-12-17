const DataModificationSelect = {
  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  render({ id, label, value = '', options = [], placeholder = '请选择编码', searchPlaceholder = '搜索编码' }) {
    const normalizedOptions = [...new Set(options.map(option => String(option?.code ?? option?.value ?? option).trim()).filter(Boolean))];
    const selectedValue = String(value || '').trim();
    return `<div class="data-modification-control data-modification-field is-editable" data-mod-select="${this.escapeHtml(id)}">
      <span>${this.escapeHtml(label)}</span>
      <input type="hidden" id="${this.escapeHtml(id)}" value="${this.escapeHtml(selectedValue)}">
      <button type="button" class="data-modification-select-trigger" aria-haspopup="listbox" aria-expanded="false">
        <span>${this.escapeHtml(selectedValue || placeholder)}</span><i class="fa-solid fa-chevron-down"></i>
      </button>
      <div class="data-modification-select-menu hidden">
        <div class="data-modification-select-search"><i class="fa-solid fa-magnifying-glass"></i><input type="search" placeholder="${this.escapeHtml(searchPlaceholder)}" autocomplete="off"></div>
        <div class="data-modification-select-options" role="listbox">
          ${normalizedOptions.map(code => `<button type="button" role="option" data-mod-code="${this.escapeHtml(code)}" aria-selected="${code === selectedValue ? 'true' : 'false'}">${this.escapeHtml(code)}</button>`).join('')}
          <div class="data-modification-select-empty hidden">未找到匹配编码</div>
        </div>
      </div>
    </div>`;
  },

  bindRecommendations(overlay, id, records, resolveRecord = record => record) {
    const root = overlay.querySelector(`[data-mod-select="${id}"]`);
    if (!root) return;
    const product = id.endsWith('product');
    const section = root.closest('.qa-modification-section') || root.closest('.data-modification-dialog') || overlay;
    const sourceLabels = product ? ['客户产品名称', '客户条形码', '客户产品编码'] : ['客户门店名称', '客户门店编码'];
    const fields = Array.from(section.querySelectorAll('.data-modification-control'));
    const source = sourceLabels.map(label => fields.find(field => field.querySelector('span')?.textContent.trim() === label)?.querySelector('input')?.value || '').filter(value => value && value !== '-');
    const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
    const score = record => source.reduce((sum, value) => {
      const text = normalize(value), name = normalize(record.name);
      if (text === normalize(record.barcode) || text === normalize(record.code)) return sum + 100;
      if (text === name) return sum + 80;
      const pairs = Array.from({length: Math.max(0, text.length - 1)}, (_, i) => text.slice(i, i + 2));
      return sum + pairs.filter(pair => name.includes(pair)).length;
    }, 0);
    const candidates = [...new Map(records.filter(r => r.code && r.name).map(r => [r.code, r])).values()].sort((a,b) => score(b) - score(a)).slice(0,20);
    const panel = document.createElement('div'); panel.className = 'matching-recommendations';
    panel.innerHTML = `<div class="matching-rec-heading"><strong>推荐匹配 · ${candidates.length} 条</strong><button type="button" class="matching-rec-toggle" aria-expanded="false">查看全部</button></div><input class="matching-rec-search" type="search" aria-label="搜索推荐编码或名称" placeholder="搜索推荐编码或名称" hidden><div class="matching-rec-list"></div><p class="matching-rec-hint" aria-live="polite">点击回填，保存修改后生效</p>`;
    root.closest('.data-modification-row').after(panel);
    let expanded = false;
    const input = root.querySelector('input[type="hidden"]');
    const list = panel.querySelector('.matching-rec-list');
    const search = panel.querySelector('.matching-rec-search');
    const toggle = panel.querySelector('.matching-rec-toggle');
    toggle.hidden = candidates.length <= 3;
    const draw = () => {
      const query = search.value.trim().toLowerCase();
      const rows = candidates.filter(r => `${r.code} ${r.name}`.toLowerCase().includes(query));
      list.innerHTML = (expanded ? rows : rows.slice(0,3)).map(r => `<button type="button" class="matching-rec-item ${input.value === r.code ? 'selected' : ''}" data-rec-code="${this.escapeHtml(r.code)}" aria-pressed="${input.value === r.code}" title="${this.escapeHtml(r.name)}"><code>${this.escapeHtml(r.code)}</code><span>${this.escapeHtml(r.name)}</span><b>${input.value === r.code ? '✓' : ''}</b></button>`).join('') || '<p class="matching-rec-hint">暂无匹配推荐，请使用上方编码选择器查找。</p>';
      list.querySelectorAll('[data-rec-code]').forEach(button => button.addEventListener('click', () => {
        const option = Array.from(root.querySelectorAll('[data-mod-code]')).find(item => item.dataset.modCode === button.dataset.recCode);
        option?.click();
      }));
    };
    input.addEventListener('change', () => {
      const candidate = records.find(r => r.code === input.value);
      if (!candidate) return;
      const record = resolveRecord(candidate) || candidate;
      const values = product ? {'好丽友产品名称':record.name, '好丽友条形码':record.barcode} : {'好丽友交易处名称':record.name,'本部Team':record.salesTeam,'区域':record.region,'营业所':record.salesOffice,'ACC':record.acc};
      const pane = root.closest('.qa-modification-pane') || root.parentElement.parentElement;
      pane.querySelectorAll('.data-modification-control.is-readonly').forEach(field => {
        const label = field.querySelector('span')?.textContent.trim();
        if (!(label in values)) return;
        const target = field.querySelector('input'); target.value = values[label] || '-'; target.title = target.value;
      });
      panel.querySelector('.matching-rec-hint').textContent = '已回填，待保存修改'; draw();
    });
    toggle.addEventListener('click', () => { expanded = !expanded; search.hidden = !expanded; search.value = ''; toggle.textContent = expanded ? '收起' : '查看全部'; toggle.setAttribute('aria-expanded', String(expanded)); draw(); });
    search.addEventListener('input', draw); draw();
  },

  renderText({ id, label, value = '', placeholder = '' }) {
    return `<label class="data-modification-control is-editable"><span>${this.escapeHtml(label)}</span><input id="${this.escapeHtml(id)}" type="text" maxlength="100" value="${this.escapeHtml(value)}" placeholder="${this.escapeHtml(placeholder)}"></label>`;
  },

  renderReadonly(label, value = '-') {
    const displayValue = value === undefined || value === null || value === '' ? '-' : value;
    return `<label class="data-modification-control is-readonly"><span>${this.escapeHtml(label)}</span><input type="text" value="${this.escapeHtml(displayValue)}" readonly tabindex="-1" title="${this.escapeHtml(displayValue)}"></label>`;
  },

  renderRow(fields = [], columns = 3) {
    return `<div class="data-modification-row data-modification-row-${columns}">${fields.filter(Boolean).join('')}</div>`;
  },

  bind(overlay, id) {
    const root = overlay.querySelector(`[data-mod-select="${id}"]`);
    if (!root) return;
    const hiddenInput = root.querySelector(`#${id}`);
    const trigger = root.querySelector('.data-modification-select-trigger');
    const triggerText = trigger?.querySelector('span');
    const menu = root.querySelector('.data-modification-select-menu');
    const search = root.querySelector('.data-modification-select-search input');
    const empty = root.querySelector('.data-modification-select-empty');
    const optionButtons = Array.from(root.querySelectorAll('[data-mod-code]'));
    let activeIndex = -1;

    const visibleOptions = () => optionButtons.filter(button => !button.classList.contains('hidden'));
    const setActive = (index) => {
      const visible = visibleOptions();
      optionButtons.forEach(button => button.classList.remove('is-active'));
      if (!visible.length) { activeIndex = -1; return; }
      activeIndex = (index + visible.length) % visible.length;
      visible[activeIndex].classList.add('is-active');
      visible[activeIndex].scrollIntoView({ block: 'nearest' });
    };
    const close = () => {
      menu?.classList.add('hidden');
      trigger?.setAttribute('aria-expanded', 'false');
      optionButtons.forEach(button => button.classList.remove('is-active'));
      activeIndex = -1;
    };
    const select = (button) => {
      const code = button.dataset.modCode || '';
      hiddenInput.value = code;
      if (triggerText) triggerText.textContent = code || '请选择编码';
      optionButtons.forEach(item => item.setAttribute('aria-selected', item === button ? 'true' : 'false'));
      hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
      close();
    };
    const filter = () => {
      const keyword = String(search?.value || '').trim().toLowerCase();
      let count = 0;
      optionButtons.forEach(button => {
        const matched = !keyword || String(button.dataset.modCode || '').toLowerCase().includes(keyword);
        button.classList.toggle('hidden', !matched);
        if (matched) count += 1;
      });
      empty?.classList.toggle('hidden', count > 0);
      setActive(count ? 0 : -1);
    };

    trigger?.addEventListener('click', event => {
      event.stopPropagation();
      const willOpen = menu?.classList.contains('hidden');
      overlay.querySelectorAll('.data-modification-select-menu').forEach(item => item.classList.add('hidden'));
      overlay.querySelectorAll('.data-modification-select-trigger').forEach(item => item.setAttribute('aria-expanded', 'false'));
      if (!willOpen) return;
      menu?.classList.remove('hidden');
      trigger.setAttribute('aria-expanded', 'true');
      if (search) { search.value = ''; filter(); search.focus(); }
    });
    search?.addEventListener('input', filter);
    search?.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') { event.preventDefault(); setActive(activeIndex + 1); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(activeIndex - 1); }
      else if (event.key === 'Enter') {
        event.preventDefault();
        const visible = visibleOptions();
        if (visible.length) select(visible[Math.max(0, activeIndex)]);
      } else if (event.key === 'Escape') close();
    });
    optionButtons.forEach(button => button.addEventListener('click', () => select(button)));
    overlay.addEventListener('click', event => { if (!root.contains(event.target)) close(); });
  }
};

const PlatformTableLayout = {
  excludedSelectors: ['.preview-data-table', '.qa-comparison-table', '.data-modification-dialog table', '.platform-row-actions-menu table'],

  getRule(label = '', header = null) {
    const text = String(label).trim();
    if (header?.querySelector('input[type="checkbox"]') || !text) return { min: 48, max: 48, fixed: true };
    if (/^操作/.test(text)) return { min: 72, max: 88, fixed: true };
    if (/状态|置信度|是否|类型/.test(text)) return { min: 84, max: 112 };
    if (/日期|时间|月份|所属时间/.test(text)) return { min: 112, max: 168 };
    if (/异常说明|原因|备注|描述|判断|意见|内容/.test(text)) return { min: 200, max: 360 };
    if (/产品名称|交易处名称|门店名称|文件名称|原始文件名|当前文件名/.test(text)) return { min: 176, max: 300 };
    if (/名称|经销商|客户系统|系统名称|上传用户|操作人|担当/.test(text)) return { min: 136, max: 240 };
    if (/条形码|批次号|单据号|编码|代码/.test(text)) return { min: 136, max: 220 };
    if (/金额|数量|单价|成本|占比|比例|率$/.test(text)) return { min: 104, max: 152 };
    return { min: 112, max: 200 };
  },

  measure(text = '') {
    const normalized = String(text).replace(/\s+/g, ' ').trim();
    if (!normalized) return 0;
    let width = 0;
    for (const char of normalized.slice(0, 80)) width += /[\u2e80-\u9fff\uff00-\uffef]/.test(char) ? 14 : 7.5;
    return Math.ceil(width + 34);
  },

  isEligible(table) {
    if (!(table instanceof HTMLTableElement) || !table.closest('#main-content')) return false;
    if (this.excludedSelectors.some(selector => table.matches(selector) || table.closest(selector))) return false;
    return table.querySelectorAll(table.matches('.header-rule-table') ? ':scope > thead > tr:last-child > th' : ':scope > thead > tr:first-child > th').length >= 3;
  },

  getCellText(cell) {
    if (!cell) return '';
    const clone = cell.cloneNode(true);
    clone.querySelectorAll('button, input, select, textarea, .platform-row-actions-menu').forEach(node => node.remove());
    return clone.textContent.replace(/\s+/g, ' ').trim();
  },

  enhanceOverflow(table, headers) {
    table.classList.add('platform-document-table');
    table.querySelectorAll(':scope > tbody > tr').forEach(row => {
      if (row.children.length !== headers.length) return;
      Array.from(row.children).forEach((cell, index) => {
        if (cell.colSpan > 1) return;
        const label = headers[index]?.textContent.trim() || '';
        const compact = /^(操作|状态|置信度)/.test(label) || cell.querySelector('input, select, textarea');
        const text = this.getCellText(cell);
        cell.toggleAttribute('data-platform-overflow', !compact && Boolean(text));
        if (!compact && text) cell.title = text;
      });
    });
  },

  apply(table) {
    if (!this.isEligible(table)) return;
    const headers = Array.from(table.querySelectorAll(table.matches('.header-rule-table') ? ':scope > thead > tr:last-child > th' : ':scope > thead > tr:first-child > th'));
    const rows = Array.from(table.querySelectorAll(':scope > tbody > tr')).filter(row => row.children.length === headers.length).slice(0, 60);
    const columns = headers.map((header, index) => {
      const label = header.textContent.replace(/\s+/g, ' ').trim();
      const rule = this.getRule(label, header);
      const contentWidth = rows.reduce((max, row) => Math.max(max, this.measure(this.getCellText(row.children[index]))), 0);
      const preferred = rule.fixed ? rule.min : Math.max(this.measure(label), contentWidth, rule.min);
      return { label, width: Math.min(rule.max, preferred), max: rule.max, fixed: Boolean(rule.fixed), hidden: getComputedStyle(header).display === 'none' };
    });
    const viewportWidth = table.parentElement?.clientWidth || 0;
    let remaining = Math.max(0, viewportWidth - columns.filter(column => !column.hidden).reduce((sum, column) => sum + column.width, 0));
    let expandable = columns.filter(column => !column.hidden && !column.fixed && column.width < column.max);
    while (remaining > 0.5 && expandable.length) {
      const share = remaining / expandable.length;
      let consumed = 0;
      expandable.forEach(column => {
        const growth = Math.min(share, column.max - column.width);
        column.width += growth;
        consumed += growth;
      });
      remaining -= consumed;
      expandable = expandable.filter(column => column.width < column.max - 0.5);
      if (consumed < 0.5) break;
    }
    // The content caps guide preferred widths, but must not leave unused space
    // beside the table on wide screens or after fields are hidden.
    const fluidColumns = columns.filter(column => !column.hidden && !column.fixed);
    const fluidWidth = fluidColumns.reduce((sum, column) => sum + column.width, 0);
    if (remaining > 0 && fluidWidth > 0) {
      fluidColumns.forEach(column => { column.width += remaining * column.width / fluidWidth; });
    }
    columns.forEach(column => { column.width = Math.round(column.width); });
    const visibleColumns = columns.filter(column => !column.hidden);
    const roundedWidth = visibleColumns.reduce((sum, column) => sum + column.width, 0);
    if (fluidColumns.length && roundedWidth < viewportWidth) {
      fluidColumns[fluidColumns.length - 1].width += viewportWidth - roundedWidth;
    }
    const signature = columns.map(column => `${column.label}:${column.width}:${column.hidden ? 0 : 1}`).join('|');
    let colgroup = table.querySelector(':scope > colgroup');
    if (!colgroup) {
      colgroup = document.createElement('colgroup');
      table.insertBefore(colgroup, table.querySelector(':scope > thead'));
    }
    if (colgroup.dataset.platformLayoutSignature !== signature) {
      colgroup.innerHTML = columns.filter(column => !column.hidden).map(column => `<col style="width:${column.width}px">`).join('');
      colgroup.dataset.platformLayoutSignature = signature;
    }
    const visibleCount = columns.filter(column => !column.hidden).length;
    table.querySelectorAll(':scope > tbody > tr').forEach(row => {
      if (row.children.length === 1 && row.children[0].colSpan > 1) row.children[0].colSpan = visibleCount;
    });
    const totalWidth = columns.filter(column => !column.hidden).reduce((sum, column) => sum + column.width, 0);
    table.style.width = `${Math.max(totalWidth, viewportWidth)}px`;
    table.style.minWidth = '100%';
    table.style.tableLayout = 'fixed';
    this.enhanceOverflow(table, headers);
  },

  enhance(root = document) {
    const tables = root instanceof HTMLTableElement ? [root] : Array.from(root.querySelectorAll?.('table') || []);
    tables.forEach(table => this.apply(table));
  }
};

const App = {
  views: {
    'login': typeof LoginView !== 'undefined' ? LoginView : null,
    'dashboard': typeof DashboardView !== 'undefined' ? DashboardView : null,
    'ingestion': typeof IngestionView !== 'undefined' ? IngestionView : null,
    'qa': typeof QAView !== 'undefined' ? QAView : null,
    'ledger': typeof LedgerView !== 'undefined' ? LedgerView : null,
    'matching-stores': MatchingRulesView,
    'matching-products': MatchingRulesView,
    'matching-headers': HeaderMatchingView,
    'analytics': typeof AnalyticsView !== 'undefined' ? AnalyticsView : null,
    'settings-users': typeof SettingsView !== 'undefined' ? SettingsView : null,
    'settings-roles': typeof SettingsView !== 'undefined' ? SettingsView : null,
    'settings-competitor-products': typeof SettingsView !== 'undefined' ? SettingsView : null,
    'settings-system-names': typeof SettingsView !== 'undefined' ? SettingsView : null,
    'settings-logs': typeof SettingsView !== 'undefined' ? SettingsView : null
  },
  placeholderRoutes: {},
  
  async init() {
    Store.restoreAccount();
    await I18n.init();
    
    // Setup listeners
    document.getElementById('lang-toggle').addEventListener('click', () => I18n.toggle());
    this.bindUserMenu();
    document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
      document.getElementById('app-layout')?.classList.toggle('sidebar-open');
    });
    this.bindSidebarControls();
    this.initPlatformActionMenus();
    this.initPlatformColumnConfigurators();
    this.initPlatformTableLayouts();
    if (typeof AIAssistant !== 'undefined') {
      AIAssistant.init();
    }
    if (typeof GlobalPeriod !== 'undefined') {
      GlobalPeriod.mount();
    }
    
    // Handle routing
    window.addEventListener('hashchange', () => this.handleRoute());
    
    // Initial route
    if (!window.location.hash) {
      window.location.hash = '#login';
    } else {
      this.handleRoute();
    }
    
    // Set initial status bar time
    Store.setState({ lastUpdated: this.getCurrentTime() });
  },

  initPlatformTableLayouts() {
    const root = document.getElementById('main-content') || document.body;
    let frame = null;
    const enhance = () => {
      frame = null;
      PlatformTableLayout.enhance(root);
    };
    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(enhance);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });
    window.addEventListener('resize', schedule, { passive: true });
    schedule();
  },

  initPlatformActionMenus() {
    const closeAll = () => {
      document.querySelectorAll('.platform-row-actions-menu').forEach(menu => {
        menu.classList.add('hidden');
        const owner = menu.__platformOwnerButton;
        if (owner?.isConnected && owner.parentElement) owner.parentElement.appendChild(menu);
        else if (!menu.closest('#main-content')) menu.remove();
      });
      document.querySelectorAll('.platform-row-actions-trigger').forEach(button => button.setAttribute('aria-expanded', 'false'));
    };
    const enhance = (root = document) => {
      root.querySelectorAll('table').forEach(table => {
        if (table.dataset.platformActions === 'inline') return;
        const headers = Array.from(table.querySelectorAll(table.matches('.header-rule-table') ? ':scope > thead > tr:last-child > th' : ':scope > thead > tr > th'));
        const actionIndex = headers.findIndex(header => header.textContent.trim().startsWith('操作'));
        if (actionIndex < 0) return;
        table.querySelectorAll(':scope > tbody > tr').forEach(row => {
          const cell = row.children[actionIndex];
          if (!cell || cell.colSpan > 1 || cell.dataset.platformActionsReady === 'true') return;
          if (cell.querySelector('.inbox-row-actions-btn')) {
            cell.dataset.platformActionsReady = 'true';
            return;
          }
          const actionable = cell.querySelectorAll('button:not([disabled]), a[href]');
          if (!actionable.length) return;
          cell.dataset.platformActionsReady = 'true';
          const wrapper = document.createElement('div');
          wrapper.className = 'relative inline-flex';
          const trigger = document.createElement('button');
          trigger.type = 'button';
          trigger.className = 'platform-row-actions-trigger flex h-8 w-8 items-center justify-center rounded-md text-[#4e5969] hover:bg-blue-50 hover:text-brand';
          trigger.setAttribute('aria-label', '打开操作菜单');
          trigger.setAttribute('aria-expanded', 'false');
          trigger.innerHTML = '<i class="fa-solid fa-ellipsis"></i>';
          const menu = document.createElement('div');
          menu.className = 'platform-row-actions-menu fixed z-[200] hidden min-w-40 flex-col gap-1 rounded-lg border border-gray-200 bg-white p-1.5 text-left shadow-xl';
          const originalNodes = Array.from(cell.childNodes);
          originalNodes.forEach(node => menu.appendChild(node));
          menu.querySelectorAll(':scope > div').forEach(container => {
            if (!container.querySelector('button, a')) return;
            container.classList.remove('items-center', 'justify-center', 'gap-1', 'gap-1.5', 'whitespace-nowrap');
            container.classList.add('flex', 'flex-col', 'items-stretch', 'gap-1', 'w-full');
          });
          menu.querySelectorAll('button, a').forEach(action => {
            action.classList.add('w-full', 'flex', 'items-center', 'justify-start', 'gap-2', 'whitespace-nowrap', 'rounded-md', 'px-3', 'py-2', 'text-left');
            const actionName = action.dataset.action || '';
            const actionLabels = {
              detail: '单据详情',
              preview: '单据预览',
              approve: '通过',
              edit: '修改数据',
              'submit-sales-result': '提交处理结果',
              'move-inbox': '移动到收件箱',
              reject: '驳回',
              'reject-disabled': '驳回',
              'reject-batch': '驳回',
              'approve-batch': '通过'
            };
            const iconLabels = [
              ['fa-list-check', '单据详情'],
              ['fa-pen-to-square', '修改数据'],
              ['fa-check-double', '通过'],
              ['fa-reply', '驳回'],
              ['fa-inbox', '移动到收件箱'],
              ['fa-check', '通过']
            ];
            const iconLabel = iconLabels.find(([className]) => action.querySelector(`.${className}`))?.[1] || '';
            const stableLabel = action.dataset.menuLabel || actionLabels[actionName] || iconLabel || action.getAttribute('aria-label') || '';
            if (action.textContent.trim() === '预览') {
              const textNode = Array.from(action.childNodes).find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim() === '预览');
              if (textNode) textNode.textContent = '单据预览';
              else action.setAttribute('aria-label', '单据预览');
            }
            if (!action.textContent.trim() && stableLabel) {
              const label = document.createElement('span');
              label.className = 'whitespace-nowrap text-sm';
              label.textContent = stableLabel;
              action.appendChild(label);
            }
            const resolvedLabel = String(
              action.dataset.menuLabel
              || actionLabels[actionName]
              || stableLabel
              || action.textContent.trim()
              || action.getAttribute('title')
              || action.getAttribute('aria-label')
              || ''
            ).trim();
            const iconRules = [
              [/单据详情|详情/, 'fa-file-lines'],
              [/单据预览|预览|查看/, 'fa-eye'],
              [/修改数据|编辑/, 'fa-pen-to-square'],
              [/提交复核|提交处理结果|提交/, 'fa-paper-plane'],
              [/质检|校验|检查/, 'fa-list-check'],
              [/通过|批准|审核通过/, 'fa-check'],
              [/驳回|退回/, 'fa-reply'],
              [/覆盖/, 'fa-layer-group'],
              [/追加|新增/, 'fa-plus'],
              [/忽略/, 'fa-ban'],
              [/移动到收件箱|收件箱/, 'fa-inbox'],
              [/重置密码/, 'fa-key'],
              [/启用/, 'fa-toggle-on'],
              [/停用/, 'fa-pause'],
              [/删除/, 'fa-trash-can'],
              [/作废/, 'fa-circle-xmark'],
              [/导出/, 'fa-download']
            ];
            const iconClass = iconRules.find(([pattern]) => pattern.test(resolvedLabel))?.[1] || 'fa-ellipsis';
            action.querySelectorAll('i').forEach(icon => icon.remove());
            const menuIcon = document.createElement('i');
            menuIcon.className = `platform-action-icon fa-solid ${iconClass}`;
            menuIcon.setAttribute('aria-hidden', 'true');
            action.prepend(menuIcon);
            action.dataset.platformActionTone = resolvedLabel === '作废' ? 'danger' : 'default';
            action.dataset.platformMenuLabel = resolvedLabel;
            if (action.disabled || action.getAttribute('aria-disabled') === 'true') {
              action.classList.add('text-gray-300', 'cursor-not-allowed', 'bg-transparent');
            }
          });
          wrapper.append(trigger, menu);
          trigger.__platformActionsMenu = menu;
          menu.__platformOwnerButton = trigger;
          cell.appendChild(wrapper);
          cell.classList.add('text-center');
          trigger.addEventListener('click', event => {
            event.stopPropagation();
            const willOpen = menu.classList.contains('hidden');
            closeAll();
            if (!willOpen) return;
            // Render above the table's scroll container so the menu is not
            // clipped when it is opened from the rightmost operation column.
            // Ingestion action handlers resolve their owner row by document id,
            // so they remain independent of this portal placement.
            document.body.appendChild(menu);
            menu.classList.remove('hidden');
            trigger.setAttribute('aria-expanded', 'true');
            const rect = trigger.getBoundingClientRect();
            const menuRect = menu.getBoundingClientRect();
            menu.style.left = `${Math.max(8, Math.min(window.innerWidth - menuRect.width - 8, rect.right - menuRect.width))}px`;
            menu.style.top = `${rect.bottom + menuRect.height + 8 <= window.innerHeight ? rect.bottom + 6 : Math.max(8, rect.top - menuRect.height - 6)}px`;
          });
          menu.addEventListener('click', event => event.stopPropagation());
          menu.querySelectorAll('button, a').forEach(action => action.addEventListener('click', closeAll));
        });
      });
    };
    let frame = null;
    const observer = new MutationObserver(() => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => enhance(document.getElementById('main-content') || document));
    });
    observer.observe(document.getElementById('main-content') || document.body, { childList: true, subtree: true });
    document.addEventListener('click', closeAll);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeAll(); });
    enhance(document);
  },

  initPlatformColumnConfigurators() {
    const panelSelectors = ['#inbox-column-panel', '#matched-column-panel', '#stash-column-panel', '#qa-column-panel'];
    const getTable = (panel) => {
      if (panel.id === 'inbox-column-panel') return document.getElementById('inbox-table');
      if (panel.id === 'matched-column-panel') return document.getElementById('ingestion-table');
      if (panel.id === 'stash-column-panel') return document.querySelector('#ingestion-stash-container table');
      if (panel.id === 'qa-column-panel') return typeof QAView !== 'undefined' ? QAView.getActiveQaTable?.() : null;
      return null;
    };
    const getOrderStorageKey = (panel) => {
      const baseKey = panel.id === 'qa-column-panel' && typeof QAView !== 'undefined'
        ? QAView.getQaColumnOrderStorageKey?.() || `platform_column_order_${panel.id}`
        : `platform_column_order_${panel.id}`;
      return `${baseKey}_stable_v1`;
    };
    const applyOrder = (panel, order = null) => {
      const table = getTable(panel);
      const headerRow = table?.querySelector(':scope > thead > tr:first-child');
      if (!table || !headerRow) return;
      const count = headerRow.children.length;
      const originalHeaders = Array.from(headerRow.children);
      const usedColumnKeys = new Set(originalHeaders.map(header => header.dataset.platformColumnKey).filter(Boolean));
      originalHeaders.forEach((header, index) => {
        if (!header.dataset.platformColumnIndex) header.dataset.platformColumnIndex = String(index);
        if (!header.dataset.platformColumnKey) {
          const label = header.textContent.trim().replace(/\s+/g, '-').toLowerCase();
          const baseKey = header.querySelector('input[type="checkbox"]') ? 'selection' : (label || `column-${index}`);
          header.dataset.platformColumnKey = usedColumnKeys.has(baseKey) ? `${baseKey}-${index}` : baseKey;
          usedColumnKeys.add(header.dataset.platformColumnKey);
        }
      });
      const originalByIndex = new Map(originalHeaders.map(header => [Number(header.dataset.platformColumnIndex), header]));
      const defaultKeys = [...originalByIndex.entries()].sort((a, b) => a[0] - b[0]).map(([, header]) => header.dataset.platformColumnKey);
      [headerRow, ...table.querySelectorAll(':scope > tbody > tr')].forEach(row => {
        if (row.children.length !== count) return;
        Array.from(row.children).forEach((cell, index) => {
          if (!cell.dataset.platformColumnIndex) cell.dataset.platformColumnIndex = String(index);
          const header = originalByIndex.get(Number(cell.dataset.platformColumnIndex));
          if (header) cell.dataset.platformColumnKey = header.dataset.platformColumnKey;
        });
      });
      if (!order) {
        try { order = JSON.parse(localStorage.getItem(getOrderStorageKey(panel)) || 'null'); } catch (error) { order = null; }
      }
      const requestedKeys = Array.isArray(order) && order.every(key => typeof key === 'string') ? order : [];
      const completeOrder = [...new Set([...requestedKeys.filter(key => defaultKeys.includes(key)), ...defaultKeys])];
      const headerByKey = new Map(originalHeaders.map(header => [header.dataset.platformColumnKey, header]));
      const selectionKeys = defaultKeys.length ? [defaultKeys[0]] : [];
      const operationKeys = defaultKeys.filter(key => /^(操作|조작)/.test(headerByKey.get(key)?.textContent.trim() || ''));
      const statusKeys = defaultKeys.filter(key => /^(状态|상태)$|(?:质检|处理)状态$|(?:검사|처리)상태$/.test(headerByKey.get(key)?.textContent.trim() || ''));
      const lockedKeys = new Set([...selectionKeys, ...statusKeys, ...operationKeys]);
      const normalizedOrder = [...selectionKeys, ...completeOrder.filter(key => !lockedKeys.has(key)), ...statusKeys, ...operationKeys];
      if (!requestedKeys.length || requestedKeys.join(',') !== normalizedOrder.join(',')) {
        localStorage.setItem(getOrderStorageKey(panel), JSON.stringify(normalizedOrder));
      }
      const signature = normalizedOrder.join(',');
      const currentSignature = Array.from(headerRow.children).map(header => header.dataset.platformColumnKey).join(',');
      if (table.dataset.platformColumnOrder === signature && currentSignature === signature) return;
      [headerRow, ...table.querySelectorAll(':scope > tbody > tr')].forEach(row => {
        if (row.children.length !== count) return;
        const cells = new Map(Array.from(row.children).map(cell => [cell.dataset.platformColumnKey, cell]));
        normalizedOrder.forEach(key => { if (cells.has(key)) row.appendChild(cells.get(key)); });
      });
      table.dataset.platformColumnOrder = signature;
      if (panel.id === 'qa-column-panel' && typeof QAView !== 'undefined') QAView.syncQaTableLayout?.(table);
    };
    const enhance = () => {
      panelSelectors.forEach(selector => {
        const panel = document.querySelector(selector);
        if (!panel) return;
        if (panel.dataset.columnApplyGate !== 'true') {
          panel.dataset.columnApplyGate = 'true';
          panel.addEventListener('change', event => {
            if (!panel.__applyingColumnConfig && event.target.matches('input[type="checkbox"]')) event.stopImmediatePropagation();
          }, true);
        }
        const labels = Array.from(panel.querySelectorAll('label')).filter(label => label.querySelector('input[type="checkbox"]'));
        labels.forEach(label => {
          if (label.dataset.columnDragReady === 'true') return;
          label.dataset.columnDragReady = 'true';
          const required = label.classList.contains('hidden');
          label.draggable = !required;
          if (!required && !label.querySelector('.platform-column-grip')) {
            const grip = document.createElement('i');
            grip.className = 'platform-column-grip fa-solid fa-grip-vertical text-xs text-[#c9cdd4]';
            label.prepend(grip);
          }
          label.addEventListener('dragstart', () => { panel.__draggedColumnLabel = label; label.classList.add('opacity-50'); });
          label.addEventListener('dragend', () => { label.classList.remove('opacity-50'); panel.__draggedColumnLabel = null; });
          label.addEventListener('dragover', event => {
            const dragged = panel.__draggedColumnLabel;
            if (!dragged || dragged === label || required) return;
            event.preventDefault();
            label.parentElement?.insertBefore(dragged, label);
          });
        });
        if (!panel.querySelector('.platform-column-apply')) {
          const footer = document.createElement('div');
          footer.className = 'mt-3 flex justify-end border-t border-gray-100 pt-3';
          footer.innerHTML = '<button type="button" class="platform-column-apply rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">应用</button>';
          panel.appendChild(footer);
          footer.querySelector('button').addEventListener('click', () => {
            const table = getTable(panel);
            const headers = Array.from(table?.querySelectorAll(':scope > thead > tr:first-child > th') || []);
            const keysByIndex = new Map(headers.map(header => [Number(header.dataset.platformColumnIndex), header.dataset.platformColumnKey]));
            const ordered = Array.from(panel.querySelectorAll('label input[type="checkbox"]')).map(input => keysByIndex.get(Number(input.value))).filter(Boolean);
            const order = [...ordered, ...headers.map(header => header.dataset.platformColumnKey).filter(key => !ordered.includes(key))];
            localStorage.setItem(getOrderStorageKey(panel), JSON.stringify(order));
            panel.__applyingColumnConfig = true;
            panel.querySelectorAll('label input[type="checkbox"]').forEach(input => input.dispatchEvent(new Event('change', { bubbles: true })));
            panel.__applyingColumnConfig = false;
            applyOrder(panel, order);
            panel.classList.add('hidden');
          });
        }
        const resetButton = panel.querySelector('[id$="column-reset"]');
        if (resetButton && resetButton.dataset.platformOrderResetReady !== 'true') {
          resetButton.dataset.platformOrderResetReady = 'true';
          resetButton.addEventListener('click', () => {
            localStorage.removeItem(getOrderStorageKey(panel));
            applyOrder(panel, []);
          });
        }
        applyOrder(panel);
      });
    };
    const observer = new MutationObserver(() => requestAnimationFrame(enhance));
    observer.observe(document.getElementById('main-content') || document.body, { childList: true, subtree: true });
    enhance();
  },

  bindUserMenu() {
    const menuWrap = document.querySelector('.user-menu-wrap');
    const menuBtn = document.getElementById('user-menu-btn');
    const menuPanel = document.getElementById('user-menu-panel');
    const logoutBtn = document.getElementById('logout-btn');
    const settingsCenterBtn = document.getElementById('settings-center-btn');
    const adminLink = document.getElementById('user-menu-admin');
    this.syncSidebarUser();

    const closeMenu = () => {
      menuPanel?.classList.add('hidden');
      menuBtn?.setAttribute('aria-expanded', 'false');
    };

    menuBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      const willOpen = menuPanel?.classList.contains('hidden');
      menuPanel?.classList.toggle('hidden', !willOpen);
      menuBtn.setAttribute('aria-expanded', String(willOpen));
    });

    settingsCenterBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      closeMenu();
      this.openSettingsCenter();
    });

    logoutBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      closeMenu();
      this.logout();
    });

    adminLink?.addEventListener('click', () => {
      closeMenu();
      menuBtn?.focus();
      document.getElementById('app-layout')?.classList.remove('sidebar-open');
    });

    menuWrap?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menuPanel?.classList.contains('hidden')) {
        event.preventDefault();
        closeMenu();
        menuBtn?.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (menuWrap && !menuWrap.contains(event.target)) {
        closeMenu();
      }
    });
  },

  syncSidebarUser() {
    const { userName, userRole } = Store.getState();
    const name = userName || 'Aiden';
    document.querySelectorAll('[data-user-name]').forEach((element) => {
      element.textContent = name;
    });
    document.querySelectorAll('[data-user-initial]').forEach((element) => {
      element.textContent = Array.from(name)[0];
    });
    const role = document.getElementById('user-menu-role');
    if (role) role.textContent = userRole || 'POS担当';
  },

  applyRoleVisibility() {
    const routePermissions = {
      'settings-users': '用户管理',
      'settings-roles': '角色权限',
      'settings-competitor-products': '竞品产品',
      'settings-system-names': '系统名称维护',
      'settings-logs': '系统日志'
    };
    let firstAllowedRoute;
    Object.entries(routePermissions).forEach(([route, child]) => {
      const link = document.querySelector(`.subnav-item[href="#${route}"]`);
      const allowed = Store.isPosActor() || Boolean(typeof SettingsView !== 'undefined' && SettingsView.hasCurrentPermission('系统设置', child, '查看'));
      link?.classList.toggle('hidden', !allowed);
      if (allowed) firstAllowedRoute ??= route;
    });
    document.getElementById('settings-nav-group')?.classList.toggle('hidden', !firstAllowedRoute);
    const adminLink = document.getElementById('user-menu-admin');
    if (adminLink) {
      adminLink.classList.toggle('hidden', !firstAllowedRoute);
      if (firstAllowedRoute) adminLink.href = `#${firstAllowedRoute}`;
    }
  },

  bindSidebarControls() {
    const layout = document.getElementById('app-layout');
    const collapseBtn = document.getElementById('sidebar-collapse-toggle');
    const ingestionToggle = document.getElementById('ingestion-nav-toggle');
    const ingestionSubnav = document.getElementById('ingestion-subnav');
    const qaToggle = document.getElementById('qa-nav-toggle');
    const qaSubnav = document.getElementById('qa-subnav');
    const settingsToggle = document.getElementById('settings-nav-toggle');
    const settingsSubnav = document.getElementById('settings-subnav');

    const closeSettings = () => {
      settingsSubnav?.classList.add('hidden');
      settingsToggle?.setAttribute('aria-expanded', 'false');
    };

    collapseBtn?.addEventListener('click', () => {
      const collapsed = !layout?.classList.contains('sidebar-collapsed');
      layout?.classList.toggle('sidebar-collapsed', collapsed);
      collapseBtn.setAttribute('aria-expanded', String(!collapsed));
      collapseBtn.setAttribute('aria-label', collapsed ? '展开左侧目录' : '折叠左侧目录');
      collapseBtn.querySelector('i').className = collapsed
        ? 'fa-solid fa-indent'
        : 'fa-solid fa-outdent';
      if (collapsed) closeSettings();
    });

    ingestionToggle?.addEventListener('click', () => {
      if (layout?.classList.contains('sidebar-collapsed')) return;
      const willOpen = ingestionSubnav?.classList.contains('hidden');
      ingestionSubnav?.classList.toggle('hidden', !willOpen);
      ingestionToggle.setAttribute('aria-expanded', String(willOpen));
    });

    // Directory links are part of the persistent sidebar, so capture the
    // requested ingestion tab before the ingestion view is mounted. This
    // keeps cross-module navigation from falling back to the default inbox.
    ingestionSubnav?.addEventListener('click', event => {
      const link = event.target.closest('[data-ingestion-directory]');
      if (!link || typeof IngestionView === 'undefined') return;
      IngestionView.activeIngestionTab = link.dataset.ingestionDirectory || 'original';
      IngestionView.activeStatusTab[IngestionView.activeIngestionTab] = 'all';
      if (IngestionView.activeIngestionTab === 'files') IngestionView.filters.approvalStatus = 'all';
      if (IngestionView.activeIngestionTab === 'stash') IngestionView.filters.stashStatus = 'all';
    });

    qaToggle?.addEventListener('click', () => {
      if (layout?.classList.contains('sidebar-collapsed')) return;
      const willOpen = qaSubnav?.classList.contains('hidden');
      qaSubnav?.classList.toggle('hidden', !willOpen);
      qaToggle.setAttribute('aria-expanded', String(willOpen));
    });

    qaSubnav?.addEventListener('click', event => {
      const link = event.target.closest('[data-qa-directory]');
      if (!link || typeof QAView === 'undefined') return;
      QAView.activeQaTab = link.dataset.qaDirectory || 'standard';
      QAView.activeQaStatusTab[QAView.activeQaTab] = '';
      if (QAView.activeQaTab === 'standard') QAView.standardStatusFilter = '';
      if (QAView.activeQaTab === 'exception') QAView.statusFilter = '';
      try { localStorage.setItem('pos_demo_qa_directory', QAView.activeQaTab); } catch (error) {}
      if (window.location.hash === '#qa') this.handleRoute();
    });

    settingsToggle?.addEventListener('click', () => {
      if (layout?.classList.contains('sidebar-collapsed')) return;
      const willOpen = settingsSubnav?.classList.contains('hidden');
      settingsSubnav?.classList.toggle('hidden', !willOpen);
      settingsToggle.setAttribute('aria-expanded', String(willOpen));
    });
  },

  getQualityCheckConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem('pos_quality_check_config') || '{}');
      return {
        manual: saved.manual !== false,
        updatedBy: saved.updatedBy || 'Aiden',
        updatedAt: saved.updatedAt || '尚未修改'
      };
    } catch (error) {
      return { manual: true, updatedBy: 'Aiden', updatedAt: '尚未修改' };
    }
  },

  renderSettingsCenterSection(section = 'profile') {
    const state = Store.getState();
    const binding = this.getAccountBindingState();
    const quality = this.getQualityCheckConfig();
    const qrExpiresAt = Number(binding.qrExpiresAt) || Date.now() + 5 * 60 * 1000;
    const qrExpired = !binding.bound && Date.now() >= qrExpiresAt;
    const qrCells = Array.from({ length: 81 }).map((_, index) => {
      const row = Math.floor(index / 9);
      const col = index % 9;
      const finder = ((row < 3 || row > 5) && (col < 3 || col > 5));
      const active = finder || ((index * 7 + row * 3 + col) % 5 < 2);
      return `<span class="${active ? 'bg-[#172b4d]' : 'bg-white'} rounded-[1px]"></span>`;
    }).join('');
    if (section === 'password') return `
      <div class="max-w-xl">
        <h3 class="text-lg font-black text-[#1d2129]">修改密码</h3>
        <p class="mt-1 text-sm text-[#86909c]">更新当前登录账号的访问密码</p>
        <form id="settings-password-form" class="mt-6 space-y-4">
          ${['原密码','新密码','确认新密码'].map((label, index) => `<label class="block"><span class="mb-2 block text-sm font-semibold text-[#4e5969]">${label}</span><input type="password" data-password-index="${index}" class="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-blue-100"></label>`).join('')}
          <p id="settings-password-error" class="hidden text-sm text-red-600"></p>
          <button type="submit" class="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm">确认修改</button>
        </form>
      </div>`;
    if (section === 'binding') return `
      <div>
        <h3 class="text-lg font-black text-[#1d2129]">账号绑定</h3>
        <p class="mt-1 text-sm text-[#86909c]">绑定企业微信后，可用于消息通知和身份确认</p>
        <div class="mt-6 rounded-2xl border ${binding.bound ? 'border-green-100 bg-green-50/40' : 'border-blue-100 bg-blue-50/40'} p-5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-3"><span class="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xl text-green-600 shadow-sm"><i class="fa-brands fa-weixin"></i></span><div><div class="font-bold text-[#1d2129]">企业微信</div><div class="mt-1 text-xs text-[#86909c]">${binding.bound ? `${binding.nickname || state.userName} · ${binding.company || 'Orion POS'}` : '当前账号尚未绑定'}</div></div></div>
            <span class="rounded-full px-2.5 py-1 text-xs font-bold ${binding.bound ? 'bg-green-100 text-green-700' : binding.scanStatus === 'pending' ? 'bg-blue-100 text-brand' : 'bg-amber-100 text-amber-700'}">${binding.bound ? '已绑定' : binding.scanStatus === 'pending' ? '待确认' : '未绑定'}</span>
          </div>
          ${binding.bound ? `
            <div class="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div class="rounded-xl bg-white px-4 py-3"><div class="text-xs text-[#86909c]">企业微信昵称</div><div class="mt-1 font-bold text-[#1d2129]">${binding.nickname || state.userName}</div></div>
              <div class="rounded-xl bg-white px-4 py-3"><div class="text-xs text-[#86909c]">所属企业</div><div class="mt-1 font-bold text-[#1d2129]">${binding.company || 'Orion POS'}</div></div>
              <div class="rounded-xl bg-white px-4 py-3"><div class="text-xs text-[#86909c]">绑定账号</div><div class="mt-1 font-bold text-[#1d2129]">${state.account || '-'}</div></div>
              <div class="rounded-xl bg-white px-4 py-3"><div class="text-xs text-[#86909c]">绑定时间</div><div class="mt-1 font-bold text-[#1d2129]">${binding.boundAt || '-'}</div></div>
            </div>
            <div class="mt-5 flex justify-end gap-3"><button type="button" id="settings-binding-unbind" class="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-600">解除绑定</button><button type="button" id="settings-binding-rebind" class="rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-brand">重新绑定</button></div>
          ` : `
            <div class="mt-5 flex gap-6 rounded-2xl bg-white p-5">
              <div class="relative shrink-0 rounded-xl border border-blue-100 bg-white p-3 shadow-sm">
                <div class="grid h-40 w-40 grid-cols-9 gap-1 ${qrExpired ? 'opacity-20' : ''}">${qrCells}</div>
                ${qrExpired ? '<div class="absolute inset-0 flex items-center justify-center"><span class="rounded-lg bg-white px-3 py-2 text-xs font-bold text-[#4e5969] shadow">二维码已失效</span></div>' : ''}
                ${binding.scanStatus === 'pending' && !qrExpired ? '<div class="absolute inset-0 flex items-center justify-center bg-white/90"><div class="text-center"><i class="fa-solid fa-circle-check text-2xl text-green-600"></i><div class="mt-2 text-xs font-bold text-[#1d2129]">已扫码</div></div></div>' : ''}
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-base font-bold text-[#1d2129]">${binding.scanStatus === 'pending' ? '请在企业微信中确认授权' : '使用企业微信扫码绑定'}</div>
                <ol class="mt-3 space-y-2 text-sm text-[#4e5969]"><li>1. 打开企业微信“扫一扫”</li><li>2. 扫描左侧二维码</li><li>3. 在企业微信中确认账号授权</li></ol>
                <div class="mt-4 text-xs text-[#86909c]">二维码有效期：<span id="settings-binding-countdown" class="font-bold text-[#4e5969]" data-expires-at="${qrExpiresAt}">${qrExpired ? '已失效' : '05:00'}</span></div>
                <div class="mt-5 flex flex-wrap gap-2">
                  <button type="button" id="settings-binding-refresh" class="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#4e5969]">刷新二维码</button>
                  ${binding.scanStatus === 'pending' && !qrExpired
                    ? '<button type="button" id="settings-binding-confirm" class="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-brand">模拟确认绑定</button>'
                    : `<button type="button" id="settings-binding-scan" class="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-brand" ${qrExpired ? 'disabled' : ''}>模拟扫码</button>`}
                </div>
              </div>
            </div>
          `}
        </div>
      </div>`;
    if (section === 'accounts') return `
      <div>
        <h3 class="text-lg font-black text-[#1d2129]">切换演示账号</h3>
        <p class="mt-1 text-sm text-[#86909c]">切换账号以验证不同角色的页面和操作权限</p>
        <div class="mt-6 grid gap-3">
          ${Object.values(Store.accounts).map(account => `<button type="button" class="settings-account-option flex items-center justify-between rounded-2xl border p-4 text-left transition-colors ${state.account === account.account ? 'border-blue-200 bg-blue-50' : 'border-gray-100 hover:border-blue-100 hover:bg-slate-50'}" data-account="${account.account}"><span class="flex items-center gap-3"><span class="flex h-10 w-10 items-center justify-center rounded-full bg-white font-bold text-brand shadow-sm">${account.userName.slice(0, 1)}</span><span><span class="block font-bold text-[#1d2129]">${account.userName}</span><span class="mt-1 block text-xs text-[#86909c]">${account.userRole}${account.team ? ` · ${account.team}` : ''}</span></span></span>${state.account === account.account ? '<span class="text-xs font-bold text-brand"><i class="fa-solid fa-check mr-1"></i>当前账号</span>' : '<span class="text-xs font-semibold text-[#86909c]">切换</span>'}</button>`).join('')}
        </div>
      </div>`;
    if (section === 'quality') return `
      <div>
        <h3 class="text-lg font-black text-[#1d2129]">质检配置</h3>
        <p class="mt-1 text-sm text-[#86909c]">配置单门店已匹配数据进入质量检查的方式</p>
        <div class="mt-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div class="flex items-start justify-between gap-6">
            <div><div class="font-bold text-[#1d2129]">人工触发质检</div><p class="mt-2 max-w-xl text-sm leading-6 text-[#4e5969]">开启后，需要人工在“单门店已匹配数据”中选择单据并点击“质检”；关闭后，新进入的已匹配数据由系统自动提交质量检查。</p></div>
            <label class="relative mt-1 inline-flex cursor-pointer items-center"><input id="settings-quality-manual" type="checkbox" class="peer sr-only" ${quality.manual ? 'checked' : ''}><span class="h-6 w-11 rounded-full bg-gray-200 transition-colors peer-checked:bg-brand"></span><span class="absolute left-1 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5"></span></label>
          </div>
          <div class="mt-5 grid grid-cols-2 gap-3 text-xs"><div class="rounded-xl bg-slate-50 px-4 py-3"><span class="text-[#86909c]">当前模式</span><strong class="ml-2 text-[#1d2129]">${quality.manual ? '人工质检' : '自动质检'}</strong></div><div class="rounded-xl bg-slate-50 px-4 py-3"><span class="text-[#86909c]">最后修改</span><strong class="ml-2 text-[#1d2129]">${quality.updatedBy} · ${quality.updatedAt}</strong></div></div>
          <div class="mt-5 flex justify-end"><button id="settings-quality-save" type="button" class="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm">保存配置</button></div>
        </div>
      </div>`;
    return `
      <div>
        <h3 class="text-lg font-black text-[#1d2129]">账号信息</h3>
        <p class="mt-1 text-sm text-[#86909c]">查看当前登录用户及组织归属</p>
        <div class="mt-6 overflow-hidden rounded-2xl border border-gray-100 bg-white">
          ${[
            ['姓名', state.userName || '-'], ['登录账号', state.account || '-'], ['当前角色', state.userRole || '-'],
            ['所属Team', state.team || '-'], ['所属营业所', state.salesOffice || '-']
          ].map(([label, value]) => `<div class="grid grid-cols-[140px_1fr] border-b border-gray-100 px-5 py-4 last:border-b-0"><span class="text-sm font-semibold text-[#86909c]">${label}</span><span class="text-sm font-bold text-[#1d2129]">${value}</span></div>`).join('')}
        </div>
      </div>`;
  },

  openSettingsCenter(initialSection = 'profile') {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const canManageQuality = Store.getState().isAdmin || Store.isPosActor();
    const navItems = [
      ['profile', 'fa-user', '账号信息'],
      ['password', 'fa-key', '修改密码'],
      ['binding', 'fa-link', '账号绑定'],
      ['accounts', 'fa-people-arrows', '账号切换'],
      ...(canManageQuality ? [['quality', 'fa-list-check', '质检配置']] : [])
    ];
    overlay.innerHTML = `<div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-6 backdrop-blur-sm"><div class="flex h-[min(680px,86vh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"><div class="flex items-center justify-between border-b border-gray-100 px-6 py-4"><div><h2 class="text-lg font-black text-[#1d2129]">设置中心</h2><p class="mt-1 text-xs text-[#86909c]">个人账号与业务流程配置</p></div><button id="settings-center-close" type="button" class="flex h-9 w-9 items-center justify-center rounded-lg text-[#86909c] hover:bg-gray-100"><i class="fa-solid fa-xmark"></i></button></div><div class="flex min-h-0 flex-1"><aside class="w-52 shrink-0 border-r border-gray-100 bg-slate-50/60 p-3"><nav class="space-y-1">${navItems.map(([key, icon, label]) => `<button type="button" class="settings-center-nav flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold" data-section="${key}"><i class="fa-solid ${icon} w-4"></i><span>${label}</span></button>`).join('')}</nav></aside><main id="settings-center-content" class="min-w-0 flex-1 overflow-auto p-7"></main></div></div></div>`;
    let activeSection = initialSection;
    const render = () => {
      overlay.querySelectorAll('.settings-center-nav').forEach(button => {
        const active = button.dataset.section === activeSection;
        button.classList.toggle('bg-blue-50', active);
        button.classList.toggle('text-brand', active);
        button.classList.toggle('text-[#4e5969]', !active);
      });
      const content = overlay.querySelector('#settings-center-content');
      if (!content) return;
      content.innerHTML = this.renderSettingsCenterSection(activeSection);
      this.bindSettingsCenterSection(activeSection, render);
    };
    overlay.querySelector('#settings-center-close')?.addEventListener('click', () => {
      if (this.settingsBindingTimer) clearInterval(this.settingsBindingTimer);
      this.settingsBindingTimer = null;
      overlay.innerHTML = '';
    });
    overlay.querySelectorAll('.settings-center-nav').forEach(button => button.addEventListener('click', () => {
      activeSection = button.dataset.section;
      render();
    }));
    render();
  },

  bindSettingsCenterSection(section, rerender) {
    const overlay = document.getElementById('overlay-container');
    if (this.settingsBindingTimer) {
      clearInterval(this.settingsBindingTimer);
      this.settingsBindingTimer = null;
    }
    if (section === 'password') {
      overlay.querySelector('#settings-password-form')?.addEventListener('submit', event => {
        event.preventDefault();
        const values = [...event.currentTarget.querySelectorAll('input')].map(input => input.value.trim());
        const error = overlay.querySelector('#settings-password-error');
        const showError = message => { error.textContent = message; error.classList.remove('hidden'); };
        if (values.some(value => !value)) return showError('请完整填写原密码、新密码和确认新密码');
        if (values[1].length < 6) return showError('新密码至少需要6位');
        if (values[1] !== values[2]) return showError('两次输入的新密码不一致');
        event.currentTarget.reset();
        error.classList.add('hidden');
        Dialog.toast('密码修改成功');
      });
    }
    if (section === 'binding') {
      let current = this.getAccountBindingState();
      if (!current.bound && !current.qrExpiresAt) {
        current = { ...current, scanStatus: 'idle', qrExpiresAt: Date.now() + 5 * 60 * 1000 };
        this.saveAccountBindingState(current);
      }
      const countdown = overlay.querySelector('#settings-binding-countdown');
      const updateCountdown = () => {
        if (!countdown) return;
        const remaining = Math.max(0, Number(countdown.dataset.expiresAt) - Date.now());
        if (!remaining) {
          const shouldRefreshState = countdown.textContent !== '已失效';
          countdown.textContent = '已失效';
          clearInterval(this.settingsBindingTimer);
          this.settingsBindingTimer = null;
          if (shouldRefreshState) rerender();
          return;
        }
        const totalSeconds = Math.ceil(remaining / 1000);
        countdown.textContent = `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
      };
      updateCountdown();
      if (countdown) this.settingsBindingTimer = setInterval(updateCountdown, 1000);
      overlay.querySelector('#settings-binding-refresh')?.addEventListener('click', () => {
        this.saveAccountBindingState({ ...this.getAccountBindingState(), bound: false, scanStatus: 'idle', qrExpiresAt: Date.now() + 5 * 60 * 1000 });
        rerender();
        Dialog.toast('二维码已刷新');
      });
      overlay.querySelector('#settings-binding-scan')?.addEventListener('click', () => {
        this.saveAccountBindingState({ ...this.getAccountBindingState(), scanStatus: 'pending' });
        rerender();
        Dialog.toast('已扫码，请在企业微信中确认');
      });
      overlay.querySelector('#settings-binding-confirm')?.addEventListener('click', () => {
        this.saveAccountBindingState({
          bound: true,
          scanStatus: 'confirmed',
          qrExpiresAt: 0,
          nickname: Store.getState().userName,
          company: 'Orion POS',
          boundAt: this.getCurrentTime()
        });
        rerender();
        Dialog.toast('企业微信绑定成功');
      });
      overlay.querySelector('#settings-binding-unbind')?.addEventListener('click', () => {
        this.saveAccountBindingState({ bound: false, scanStatus: 'idle', qrExpiresAt: Date.now() + 5 * 60 * 1000, nickname: '', company: '', boundAt: '' });
        rerender();
        Dialog.toast('已解除企业微信绑定');
      });
      overlay.querySelector('#settings-binding-rebind')?.addEventListener('click', () => {
        this.saveAccountBindingState({ ...this.getAccountBindingState(), bound: false, scanStatus: 'idle', qrExpiresAt: Date.now() + 5 * 60 * 1000 });
        rerender();
      });
    }
    if (section === 'accounts') {
      overlay.querySelectorAll('.settings-account-option').forEach(button => button.addEventListener('click', () => {
        if (!Store.switchAccount(button.dataset.account)) return;
        this.applyRoleVisibility();
        this.syncSidebarUser();
        this.mountView(Store.getState().currentView || 'dashboard');
        rerender();
        Dialog.toast(`已切换为 ${Store.getState().userName}（${Store.getState().userRole}）`, 'success');
      }));
    }
    if (section === 'quality') {
      overlay.querySelector('#settings-quality-save')?.addEventListener('click', () => {
        const manual = Boolean(overlay.querySelector('#settings-quality-manual')?.checked);
        localStorage.setItem('pos_quality_check_config', JSON.stringify({
          manual,
          updatedBy: Store.getState().userName,
          updatedAt: this.getCurrentTime(),
          effectiveAt: manual ? null : Date.now()
        }));
        this.mountView(Store.getState().currentView || 'dashboard');
        rerender();
        Dialog.toast(`已切换为${manual ? '人工' : '自动'}质检模式`, 'success');
      });
    }
  },

  openChangePasswordDialog() {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;

    overlay.innerHTML = `
      <div class="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center backdrop-blur-sm toast-enter toast-enter-active">
        <div class="bg-white rounded-lg shadow-xl w-full max-w-md overflow-hidden flex flex-col">
          <div class="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
            <div>
              <h3 class="font-bold text-slate-800">修改密码</h3>
              <p class="text-xs text-slate-500 mt-1">更新当前登录用户的访问密码</p>
            </div>
            <button class="text-slate-400 hover:text-slate-600 change-password-close" type="button" aria-label="关闭">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <form id="change-password-form" class="p-6 space-y-4">
            <label class="block">
              <span class="block text-sm font-semibold text-slate-700 mb-1.5">原密码</span>
              <input id="current-password" type="password" class="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" autocomplete="current-password">
            </label>
            <label class="block">
              <span class="block text-sm font-semibold text-slate-700 mb-1.5">新密码</span>
              <input id="new-password" type="password" class="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" autocomplete="new-password">
            </label>
            <label class="block">
              <span class="block text-sm font-semibold text-slate-700 mb-1.5">确认新密码</span>
              <input id="confirm-password" type="password" class="w-full px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" autocomplete="new-password">
            </label>
            <p id="change-password-error" class="hidden text-sm text-red-600"></p>
            <div class="pt-2 flex justify-end gap-3">
              <button type="button" class="px-4 py-2 text-slate-600 text-sm hover:bg-gray-100 rounded transition-colors change-password-cancel">取消</button>
              <button type="submit" class="px-4 py-2 bg-brand text-white text-sm rounded hover:bg-blue-700 transition-colors shadow-sm">确认修改</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const closeDialog = () => {
      overlay.innerHTML = '';
    };
    const showError = (message) => {
      const error = document.getElementById('change-password-error');
      if (!error) return;
      error.textContent = message;
      error.classList.remove('hidden');
    };

    overlay.querySelector('.change-password-close')?.addEventListener('click', closeDialog);
    overlay.querySelector('.change-password-cancel')?.addEventListener('click', closeDialog);
    overlay.querySelector('#change-password-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const currentPassword = document.getElementById('current-password')?.value.trim() || '';
      const newPassword = document.getElementById('new-password')?.value.trim() || '';
      const confirmPassword = document.getElementById('confirm-password')?.value.trim() || '';

      if (!currentPassword || !newPassword || !confirmPassword) {
        showError('请完整填写原密码、新密码和确认新密码');
        return;
      }
      if (newPassword.length < 6) {
        showError('新密码至少需要 6 位');
        return;
      }
      if (newPassword !== confirmPassword) {
        showError('两次输入的新密码不一致');
        return;
      }

      closeDialog();
      Dialog.toast('密码修改成功');
    });
  },

  getAccountBindingState() {
    try {
      const saved = JSON.parse(localStorage.getItem('pos_account_binding') || '{}');
      return saved && typeof saved === 'object'
        ? { bound: false, scanStatus: 'idle', qrExpiresAt: 0, nickname: '', company: '', boundAt: '', ...saved }
        : { bound: false, scanStatus: 'idle', qrExpiresAt: 0, nickname: '', company: '', boundAt: '' };
    } catch (error) {
      return { bound: false, scanStatus: 'idle', qrExpiresAt: 0, nickname: '', company: '', boundAt: '' };
    }
  },

  saveAccountBindingState(state) {
    localStorage.setItem('pos_account_binding', JSON.stringify(state));
  },

  openAccountBindingDialog(mode = 'status') {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;

    const appState = Store.getState();
    const binding = this.getAccountBindingState();
    const isQrMode = mode === 'qr';
    const statusBadge = binding.bound
      ? '<span class="inline-flex items-center rounded-full border border-green-100 bg-green-50 px-2.5 py-1 text-xs font-bold text-green-700">已绑定</span>'
      : '<span class="inline-flex items-center rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">未绑定</span>';
    const qrCells = Array.from({ length: 49 }).map((_, index) => {
      const active = [0, 1, 2, 6, 7, 8, 10, 14, 18, 22, 24, 25, 27, 30, 31, 34, 36, 40, 42, 43, 44, 46, 48].includes(index);
      return `<span class="${active ? 'bg-[#1d2129]' : 'bg-white'} rounded-[2px]"></span>`;
    }).join('');

    overlay.innerHTML = `
      <div class="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center backdrop-blur-sm toast-enter toast-enter-active">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col">
          <div class="px-6 py-5 border-b border-gray-100 flex justify-between items-start bg-gray-50">
            <div>
              <h3 class="font-black text-slate-800 text-lg">账号绑定</h3>
              <p class="text-xs text-slate-500 mt-1">绑定企业微信后，可用于消息通知和账号身份确认</p>
            </div>
            <button class="text-slate-400 hover:text-slate-600 account-binding-close" type="button" aria-label="关闭">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="p-6 space-y-4">
            <section class="rounded-xl border border-gray-100 bg-white p-4">
              <div class="mb-3 flex items-center justify-between">
                <h4 class="text-sm font-black text-[#1d2129]">当前账号</h4>
                ${statusBadge}
              </div>
              <div class="grid grid-cols-3 gap-3 text-sm">
                <div class="rounded-lg bg-slate-50 px-3 py-2">
                  <div class="text-xs font-semibold text-[#86909c]">用户名</div>
                  <div class="mt-1 font-bold text-[#1d2129]">${appState.userName || 'Aiden'}</div>
                </div>
                <div class="rounded-lg bg-slate-50 px-3 py-2">
                  <div class="text-xs font-semibold text-[#86909c]">角色</div>
                  <div class="mt-1 font-bold text-[#1d2129]">${appState.userRole || 'POS担当'}</div>
                </div>
                <div class="rounded-lg bg-slate-50 px-3 py-2">
                  <div class="text-xs font-semibold text-[#86909c]">登录账号</div>
                  <div class="mt-1 font-bold text-[#1d2129]">A123456</div>
                </div>
              </div>
            </section>

            ${isQrMode ? `
              <section class="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                <div class="flex gap-5">
                  <div class="shrink-0 rounded-xl border border-blue-100 bg-white p-3 shadow-sm">
                    <div class="grid h-32 w-32 grid-cols-7 gap-1">${qrCells}</div>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 text-sm font-black text-brand">
                      <i class="fa-brands fa-weixin"></i>
                      企业微信扫码绑定
                    </div>
                    <p class="mt-2 text-sm leading-6 text-[#4e5969]">请使用企业微信扫描左侧二维码完成授权。当前为演示流程，可点击下方按钮模拟绑定成功。</p>
                    <div class="mt-4 rounded-lg bg-white px-3 py-2 text-xs leading-5 text-[#86909c]">
                      绑定后，系统可将文件收取提醒、质检异常提醒推送至企业微信。
                    </div>
                  </div>
                </div>
              </section>
            ` : `
              <section class="rounded-xl border ${binding.bound ? 'border-green-100 bg-green-50/60' : 'border-amber-100 bg-amber-50/60'} p-4">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <div class="flex items-center gap-2 text-sm font-black ${binding.bound ? 'text-green-700' : 'text-amber-700'}">
                      <i class="fa-brands fa-weixin"></i>
                      企业微信
                    </div>
                    ${binding.bound ? `
                      <div class="mt-3 grid grid-cols-3 gap-3 text-sm">
                        <div>
                          <div class="text-xs font-semibold text-[#86909c]">企业微信昵称</div>
                          <div class="mt-1 font-bold text-[#1d2129]">${binding.nickname || 'Aiden'}</div>
                        </div>
                        <div>
                          <div class="text-xs font-semibold text-[#86909c]">所属企业</div>
                          <div class="mt-1 font-bold text-[#1d2129]">${binding.company || 'Orion POS'}</div>
                        </div>
                        <div>
                          <div class="text-xs font-semibold text-[#86909c]">绑定时间</div>
                          <div class="mt-1 font-bold text-[#1d2129]">${binding.boundAt || '-'}</div>
                        </div>
                      </div>
                    ` : `
                      <p class="mt-2 text-sm leading-6 text-[#4e5969]">当前账号尚未绑定企业微信。绑定后可接收业务提醒，并用于后续账号安全校验。</p>
                    `}
                  </div>
                </div>
              </section>
            `}
          </div>
          <div class="px-6 py-4 bg-gray-50 flex justify-end gap-3 border-t border-gray-100">
            <button type="button" class="px-4 py-2 text-slate-600 text-sm hover:bg-gray-100 rounded-lg transition-colors account-binding-cancel">关闭</button>
            ${isQrMode ? `
              <button type="button" class="px-4 py-2 bg-brand text-white text-sm rounded-lg hover:bg-blue-700 transition-colors shadow-sm account-binding-success">
                模拟绑定成功
              </button>
            ` : binding.bound ? `
              <button type="button" class="px-4 py-2 text-red-600 bg-red-50 text-sm rounded-lg hover:bg-red-100 transition-colors account-binding-unbind">解绑</button>
              <button type="button" class="px-4 py-2 bg-brand text-white text-sm rounded-lg hover:bg-blue-700 transition-colors shadow-sm account-binding-rebind">重新绑定</button>
            ` : `
              <button type="button" class="px-4 py-2 bg-brand text-white text-sm rounded-lg hover:bg-blue-700 transition-colors shadow-sm account-binding-start">
                绑定企业微信
              </button>
            `}
          </div>
        </div>
      </div>
    `;

    const closeDialog = () => { overlay.innerHTML = ''; };
    overlay.querySelector('.account-binding-close')?.addEventListener('click', closeDialog);
    overlay.querySelector('.account-binding-cancel')?.addEventListener('click', closeDialog);
    overlay.querySelector('.account-binding-start')?.addEventListener('click', () => this.openAccountBindingDialog('qr'));
    overlay.querySelector('.account-binding-rebind')?.addEventListener('click', () => this.openAccountBindingDialog('qr'));
    overlay.querySelector('.account-binding-success')?.addEventListener('click', () => {
      this.saveAccountBindingState({
        bound: true,
        nickname: appState.userName || 'Aiden',
        company: 'Orion POS',
        boundAt: this.getCurrentTime()
      });
      this.openAccountBindingDialog('status');
      Dialog.toast('企业微信绑定成功');
    });
    overlay.querySelector('.account-binding-unbind')?.addEventListener('click', () => {
      this.saveAccountBindingState({ bound: false, nickname: '', company: '', boundAt: '' });
      this.openAccountBindingDialog('status');
      Dialog.toast('已解除企业微信绑定');
    });
  },
  
  getCurrentTime() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  },
  
  updateTime() {
    Store.setState({ lastUpdated: this.getCurrentTime() });
  },
  
  handleRoute() {
    const hash = window.location.hash.slice(1) || 'login';
    const state = Store.getState();
    if (hash === 'settings-org') {
      window.location.hash = '#settings-users';
      return;
    }
    if (hash === 'sdk') {
      window.location.hash = '#dashboard';
      return;
    }
    
    // Auth guard
    if (hash !== 'login' && !state.isAuthenticated) {
      window.location.hash = '#login';
      return;
    }
    
    // UI Layout toggle
    const layout = document.getElementById('app-layout');
    const loginContainer = document.getElementById('login-container');
    
    if (hash === 'login') {
      layout.classList.add('hidden');
      layout.classList.remove('flex');
      loginContainer.classList.remove('hidden');
      loginContainer.classList.add('flex');

      if (typeof LoginView !== 'undefined') {
        LoginView.mount();
      }
    } else {
      layout.classList.remove('hidden');
      layout.classList.add('flex');
      loginContainer.classList.add('hidden');
      loginContainer.classList.remove('flex');
      layout.classList.remove('sidebar-open');
      this.applyRoleVisibility();
      this.syncSidebarUser();
    }

    if (hash.startsWith('settings-')) {
      const childByRoute = {
        'settings-users': '用户管理',
        'settings-roles': '角色权限',
        'settings-competitor-products': '竞品产品',
        'settings-system-names': '系统名称维护',
        'settings-logs': '系统日志'
      };
      const child = childByRoute[hash];
      const allowed = Store.isPosActor() || Boolean(child && typeof SettingsView !== 'undefined' && SettingsView.hasCurrentPermission('系统设置', child, '查看'));
      if (!allowed) {
        window.location.hash = '#dashboard';
        if (typeof Dialog !== 'undefined') Dialog.toast('当前账号无权访问该功能', 'warning');
        return;
      }
    }
    
    // Update active nav
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.remove('active', 'bg-blue-50', 'text-brand', 'font-semibold', 'shadow-sm');
      if (el.getAttribute('href') === `#${hash}`) {
        el.classList.add('active', 'bg-blue-50', 'text-brand', 'font-semibold', 'shadow-sm');
      }
    });
    const inIngestion = hash === 'ingestion';
    document.getElementById('ingestion-nav-group')?.classList.toggle('active', inIngestion);
    document.getElementById('ingestion-nav-toggle')?.classList.toggle('active', inIngestion);
    if (inIngestion && !document.getElementById('app-layout')?.classList.contains('sidebar-collapsed')) {
      document.getElementById('ingestion-subnav')?.classList.remove('hidden');
      document.getElementById('ingestion-nav-toggle')?.setAttribute('aria-expanded', 'true');
    }
    const inRules = hash.startsWith('matching-');
    document.getElementById('matching-nav-group')?.classList.toggle('active', inRules);
    document.querySelector('#matching-nav-group > button')?.classList.toggle('active', inRules);
    if (inRules) {
      document.getElementById('matching-subnav')?.classList.remove('hidden');
      document.querySelector('#matching-nav-group > button')?.setAttribute('aria-expanded', 'true');
    }
    const inQa = hash === 'qa';
    document.getElementById('qa-nav-group')?.classList.toggle('active', inQa);
    document.getElementById('qa-nav-toggle')?.classList.toggle('active', inQa);
    if (inQa && typeof QAView !== 'undefined') {
      try { QAView.activeQaTab = localStorage.getItem('pos_demo_qa_directory') || QAView.activeQaTab || 'standard'; } catch (error) {}
    }
    if (inQa && !document.getElementById('app-layout')?.classList.contains('sidebar-collapsed')) {
      document.getElementById('qa-subnav')?.classList.remove('hidden');
      document.getElementById('qa-nav-toggle')?.setAttribute('aria-expanded', 'true');
    }
    document.querySelectorAll('.subnav-item').forEach(el => {
      const qaMatch = inQa && el.hasAttribute('data-qa-directory') && el.dataset.qaDirectory === QAView?.activeQaTab;
      const regularMatch = !el.hasAttribute('data-qa-directory') && el.getAttribute('href') === `#${hash}`;
      el.classList.toggle('active', qaMatch || regularMatch);
    });
    this.syncSettingsNav(hash);
    this.syncGlobalPeriodVisibility(hash);
    
    if (hash !== 'login') {
      this.mountView(hash);
    }
  },

  syncGlobalPeriodVisibility(hash) {
    const picker = document.getElementById('global-period-picker');
    if (!picker) return;
    picker.classList.toggle('hidden', hash === 'ingestion' || hash === 'qa' || hash === 'ledger' || hash === 'analytics' || hash.startsWith('settings-') || hash.startsWith('matching-'));
  },

  syncSettingsNav(hash) {
    const layout = document.getElementById('app-layout');
    const settingsGroup = document.getElementById('settings-nav-group');
    const settingsToggle = document.getElementById('settings-nav-toggle');
    const settingsSubnav = document.getElementById('settings-subnav');
    const inSettings = hash.startsWith('settings-');

    settingsGroup?.classList.toggle('active', inSettings);
    settingsToggle?.classList.toggle('active', inSettings);
    if (settingsSubnav && settingsToggle && !layout?.classList.contains('sidebar-collapsed')) {
      settingsSubnav.classList.toggle('hidden', !inSettings && settingsToggle.getAttribute('aria-expanded') !== 'true');
      if (inSettings) settingsToggle.setAttribute('aria-expanded', 'true');
    }
  },
  
  mountView(viewName) {
    const contentArea = document.getElementById('main-content');
    const actionBarArea = document.getElementById('view-actions');
    const view = this.views[viewName];
    const placeholderTitle = this.placeholderRoutes[viewName];
    
    if (view || placeholderTitle) {
      Store.setState({ currentView: viewName });
      
      // Clear previous
      contentArea.innerHTML = '';
      actionBarArea.innerHTML = '';
      
      // Render new
      if (view?.renderAction) {
        actionBarArea.innerHTML = view.renderAction();
      }
      contentArea.innerHTML = view ? view.render() : this.renderPlaceholder(placeholderTitle);
      
      // Re-apply i18n for new DOM
      I18n.updateDOM();
      
      // Bind events
      if (view?.bindEvents) {
        view.bindEvents();
      }
    }
  },

  renderPlaceholder(title) {
    return `
      <section class="h-full min-h-[520px] rounded-2xl border border-white bg-white/90 shadow-[0_8px_30px_rgba(0,0,0,0.06)] flex items-center justify-center animate-[fadeIn_0.4s_ease-out]">
        <div class="text-center px-6">
          <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-50 text-brand flex items-center justify-center text-2xl">
            <i class="fa-solid fa-compass-drafting"></i>
          </div>
          <h2 class="text-xl font-extrabold text-[#1d2129]">${title}</h2>
          <p class="mt-2 text-sm text-[#86909c]">待设计</p>
        </div>
      </section>
    `;
  },
  
  logout() {
    Store.setState({ isAuthenticated: false });
    window.location.hash = '#login';
  }
};

// Start app
document.addEventListener('DOMContentLoaded', () => App.init());
