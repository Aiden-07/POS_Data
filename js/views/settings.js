const SettingsView = {
  actionDelegationBound: false,
  competitorProducts: null,
  systemNames: null,
  competitorLogsLoaded: false,
  competitorViewLogged: false,

  escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  getSettingsCurrentTime() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  },

  users: [
    {
      id: 'u-000', name: '王敏', account: 'wangmin.sales', phone: '13800010000',
      role: '营业担当', status: '启用', lastLogin: '尚未登录'
    },
    {
      id: 'u-001',
      name: 'Aiden-HB',
      account: 'aiden_hb',
      phone: '13800010001',
      role: '华北区域经理',
      status: '启用',
      lastLogin: '2026-06-26 09:42'
    },
    {
      id: 'u-002',
      name: 'Lily-SJZ',
      account: 'lily_sjz',
      phone: '13800010002',
      role: '营业所负责人',
      status: '启用',
      lastLogin: '2026-06-25 18:20'
    },
    {
      id: 'u-003',
      name: 'POS-Admin',
      account: 'pos_admin',
      phone: '13800010003',
      role: '系统管理员',
      status: '启用',
      lastLogin: '2026-06-26 10:16'
    }
  ],
  roles: [
    {
      id: 'r-000', name: '营业担当', description: '处理所属营业Team被POS驳回的单据',
      functions: ['文件收取/文件箱:查看', '文件收取/文件箱:单据详情', '文件收取/单门店已匹配数据:查看', '文件收取/单门店已匹配数据:编辑', '文件收取/单门店已匹配数据:单据详情', '文件收取/单门店未匹配数据:查看', '文件收取/单门店未匹配数据:编辑', '文件收取/单门店未匹配数据:单据详情', '质量检查/标准POS表:查看', '质量检查/标准POS表:编辑', '质量检查/标准POS表:提交复核', '质量检查/标准POS表:单据详情', '质量检查/异常数据:查看', '质量检查/异常数据:编辑', '质量检查/异常数据:提交复核', '质量检查/异常数据:单据详情'],
      dataScope: '按组织范围', dataScopeValue: '华北Team', users: 1, status: '启用'
    },
    {
      id: 'r-001',
      name: '系统管理员',
      description: '拥有平台全部功能和全部数据权限',
      functions: ['全部权限'],
      dataScope: '全部数据',
      dataScopeValue: '全部区域',
      users: 1,
      status: '启用'
    },
    {
      id: 'r-002',
      name: '华北区域经理',
      description: '负责华北区域 POS 数据收取、质检和台账查看',
      functions: [
        '文件收取/文件箱:查看',
        '文件收取/文件箱:上传',
        '文件收取/文件箱:导出',
        '文件收取/文件箱:重复处理（覆盖、追加、忽略）',
        '文件收取/文件箱:单据详情',
        '文件收取/文件箱:作废',
        '文件收取/单门店已匹配数据:查看',
        '文件收取/单门店已匹配数据:编辑',
        '文件收取/单门店已匹配数据:质检',
        '文件收取/单门店已匹配数据:单据详情',
        '文件收取/单门店未匹配数据:查看',
        '文件收取/单门店未匹配数据:编辑',
        '文件收取/单门店未匹配数据:校验',
        '文件收取/单门店未匹配数据:单据详情',
        '质量检查/标准POS表:查看',
        '质量检查/标准POS表:编辑',
        '质量检查/标准POS表:提交复核',
        '质量检查/标准POS表:通过',
        '质量检查/标准POS表:单据详情',
        '质量检查/标准POS表:删除',
        '质量检查/异常数据:查看',
        '质量检查/异常数据:编辑',
        '质量检查/异常数据:提交复核',
        '质量检查/异常数据:通过',
        '质量检查/异常数据:单据详情',
        '台账与汇总/标准POS明细:查看',
        '台账与汇总/标准POS明细:编辑',
        '台账与汇总/标准POS明细:单据详情',
        '台账与汇总/标准POS明细:导出'
      ],
      dataScope: '按组织范围',
      dataScopeValue: '华北区域',
      users: 1,
      status: '启用'
    },
    {
      id: 'r-003',
      name: '营业所负责人',
      description: '仅管理所属营业所下经销商和门店数据',
      functions: [
        '文件收取/文件箱:查看',
        '文件收取/文件箱:单据详情',
        '文件收取/单门店已匹配数据:查看',
        '文件收取/单门店已匹配数据:编辑',
        '文件收取/单门店已匹配数据:单据详情',
        '文件收取/单门店未匹配数据:查看',
        '文件收取/单门店未匹配数据:单据详情',
        '质量检查/标准POS表:查看',
        '质量检查/标准POS表:单据详情',
        '质量检查/异常数据:查看',
        '质量检查/异常数据:单据详情',
        '台账与汇总/标准POS明细:查看',
        '台账与汇总/标准POS明细:单据详情',
      ],
      dataScope: '按组织范围',
      dataScopeValue: '石家庄营业所',
      users: 1,
      status: '启用'
    }
  ],
  selectedUserId: 'u-001',
  modules: [
    { group: '首页概览', children: [{ name: '首页概览', actions: ['查看'] }] },
    {
      group: '文件收取',
      children: [
        { name: '文件箱', statuses: [
          { name: '全部', actions: ['查看', '单据详情', '上传', '导出'] },
          { name: '校验中', actions: ['查看', '单据详情', '导出'] },
          { name: '待办', actions: ['查看', '单据详情', '覆盖', '忽略', '作废', '导出'] },
          { name: '废件箱', actions: ['查看', '单据详情', '导出'] }
        ] },
        { name: '单门店已匹配数据', statuses: [
          { name: '全部', actions: ['查看', '单据详情', '导出'] },
          { name: '待质检', actions: ['查看', '单据详情', '编辑', '质检', '作废', '导出'] },
          { name: '质检中', actions: ['查看', '单据详情', '导出'] },
          { name: '已质检', actions: ['查看', '单据详情', '导出'] },
          { name: '废件箱', actions: ['查看', '单据详情', '导出'] }
        ] },
        { name: '单门店未匹配数据', statuses: [
          { name: '全部', actions: ['查看', '单据详情', '导出'] },
          { name: '待POS担当处理', actions: ['查看', '单据详情', '编辑', '通过', '批量通过', '校验', '驳回', '作废', '导出'] },
          { name: '校验中', actions: ['查看', '单据详情', '导出'] },
          { name: '驳回待处理', actions: ['查看', '单据详情', '编辑', '提交', '导出'] },
          { name: '待POS担当复核', actions: ['查看', '单据详情', '编辑', '校验', '驳回', '作废', '导出'] },
          { name: '废件箱', actions: ['查看', '单据详情', '导出'] }
        ] }
      ]
    },
    {
      group: '质量检查',
      children: [
        { name: '标准POS表', statuses: [
          { name: '全部', actions: ['查看', '单据详情', '导出'] },
          { name: '待通过', actions: ['查看', '单据详情', '字段映射', '通过', '驳回', '作废', '导出'] },
          { name: '已通过', actions: ['查看', '单据详情', '导出'] },
          { name: '废件箱', actions: ['查看', '单据详情', '导出'] }
        ] },
        { name: '异常数据', statuses: [
          { name: '全部', actions: ['查看', '单据详情', '批量驳回', '批量删除', '删除', '导出'] },
          { name: '待POS担当处理', actions: ['查看', '单据详情', '编辑', '字段映射', '通过（强制通过）', '驳回', '批量驳回', '批量删除', '删除', '作废', '导出'] },
          { name: '驳回待处理', actions: ['查看', '单据详情', '编辑', '提交', '导出'] },
          { name: '待POS担当复核', actions: ['查看', '单据详情', '编辑', '字段映射', '复核通过', '驳回', '批量驳回', '批量删除', '删除', '作废', '导出'] },
          { name: '废件箱', actions: ['查看', '单据详情', '导出'] }
        ] }
      ]
    },
    {
      group: '匹配规则库',
      children: ['门店匹配','产品匹配','表头匹配'].map(name => ({name,actions:['导入','导出']}))
    },
    {
      group: '台账与汇总',
      children: [
        { name: '标准POS明细', actions: ['查看', '单据详情', '编辑', '导出'] }
      ]
    },
    {
      group: '系统设置',
      children: [
        { name: '用户管理', actions: ['查看', '新建', '编辑', '启用/停用', '重置密码', '删除'] },
        { name: '角色权限', actions: ['查看', '新建', '编辑', '删除'] },
        { name: '竞品产品', actions: ['查看', '新建', '编辑', '删除', '导入', '导出'] },
        { name: '系统名称维护', actions: ['查看', '新建', '编辑', '删除', '导入', '导出'] },
        { name: '系统日志', actions: ['查看', '导出'] }
      ]
    }
  ],
  orgOptions: {
    team: ['西北Team', '东北Team', '华北Team', '华东Team', '华南Team', '华中Team', '全国渠道Team'],
    region: ['西北区域', '东北区域', '华北区域', '华东区域', '华南区域', '华中区域', '全国渠道区域'],
    office: ['石家庄营业所', '北京营业所', '呼和浩特营业所', '天津营业所'],
    dealer: ['河北聚昊商贸', '邯郸格耀商贸', '维多利商业', '益尚客商贸']
  },
  orgTree: {
    西北Team: { 西北区域: ['西安营业所', '兰州营业所', '乌鲁木齐营业所'] },
    东北Team: { 东北区域: ['沈阳营业所', '长春营业所', '哈尔滨营业所'] },
    华北Team: { 华北区域: ['石家庄营业所', '北京营业所', '呼和浩特营业所', '天津营业所'] },
    华东Team: { 华东区域: ['上海营业所', '南京营业所', '杭州营业所'] },
    华南Team: { 华南区域: ['广州营业所', '深圳营业所', '南宁营业所'] },
    华中Team: { 华中区域: ['郑州营业所', '武汉营业所', '长沙营业所'] },
    全国渠道Team: { 全国渠道区域: ['全国渠道营业所'] }
  },
  fieldTypes: ['时间', '组织', '门店', '产品', '数量', '金额'],
  fieldConfigs: [
    { id: 'field-month', key: 'month', name: '年月', aliases: ['月份', '销售月份', '年月'], type: '时间', required: true, qa: true, ledger: true, enabled: true, order: 10 },
    { id: 'field-acc', key: 'acc', name: 'ACC', aliases: ['ACC', '账号', '客户编码'], type: '组织', required: true, qa: true, ledger: true, enabled: true, order: 20 },
    { id: 'field-dealer', key: 'dealerName', name: '经销商名称', aliases: ['经销商', '经销商名称', '客户名称'], type: '组织', required: true, qa: true, ledger: true, enabled: true, order: 30 },
    { id: 'field-store-code', key: 'storeCode', name: '门店编码', aliases: ['门店编码', '门店编号', 'Store ID'], type: '门店', required: true, qa: true, ledger: true, enabled: true, order: 40 },
    { id: 'field-store-name', key: 'storeName', name: '门店名称', aliases: ['门店名称', '门店', 'Store Name'], type: '门店', required: true, qa: true, ledger: true, enabled: true, order: 50 },
    { id: 'field-product-code', key: 'productCode', name: '产品编码', aliases: ['产品编码', '商品编码', 'SKU'], type: '产品', required: true, qa: true, ledger: true, enabled: true, order: 60 },
    { id: 'field-product-name', key: 'productName', name: '产品名称', aliases: ['产品名称', '商品名称', 'SKU名称'], type: '产品', required: true, qa: true, ledger: true, enabled: true, order: 70 },
    { id: 'field-barcode', key: 'barcode69', name: '69码', aliases: ['69码', '条形码', 'Barcode'], type: '产品', required: true, qa: true, ledger: true, enabled: true, order: 80 },
    { id: 'field-quantity', key: 'quantity', name: '销售数量', aliases: ['销售数量', '数量', '销量'], type: '数量', required: true, qa: true, ledger: true, enabled: true, order: 90 },
    { id: 'field-amount', key: 'amount', name: '销售金额', aliases: ['销售金额', '金额', '含税销售额'], type: '金额', required: true, qa: true, ledger: true, enabled: true, order: 100 },
    { id: 'field-cost', key: 'cost', name: '销售成本', aliases: ['销售成本', '成本', '成本金额'], type: '金额', required: true, qa: true, ledger: true, enabled: true, order: 110 },
    { id: 'field-retail', key: 'retailPrice', name: '零售价', aliases: ['零售价', '建议零售价', '单价'], type: '金额', required: true, qa: true, ledger: true, enabled: true, order: 120 },
    { id: 'field-system-calculated-quantity', key: 'systemCalculatedQuantity', name: '系统计算数量', aliases: [], type: '数值', required: false, qa: true, ledger: true, enabled: true, order: 130 },
    { id: 'field-system-calculated-amount', key: 'systemCalculatedAmount', name: '系统计算金额', aliases: [], type: '金额', required: false, qa: true, ledger: true, enabled: true, order: 140 }
  ],
  logs: [
    {
      id: 'log-001',
      time: '2026-06-26 09:12:03',
      user: 'Aiden-HB',
      account: 'aiden_hb',
      module: '登录登出',
      action: '登录',
      target: 'POS数据管理平台',
      detail: '用户通过账号密码登录系统',
      before: '-',
      after: '在线',
      ip: '10.12.8.21',
      device: 'Mac / Chrome',
      result: '成功'
    },
    {
      id: 'log-002',
      time: '2026-06-26 10:22:18',
      user: 'Lily-SJZ',
      account: 'lily_sjz',
      module: '质量检查',
      action: '查看',
      target: '门店 S0091005',
      detail: '查看保定市聚昊商贸有限公司门店质检明细',
      before: '-',
      after: '-',
      ip: '10.12.9.35',
      device: 'Windows / Edge',
      result: '成功'
    },
    {
      id: 'log-003',
      time: '2026-06-26 10:35:41',
      user: 'Aiden-HB',
      account: 'aiden_hb',
      module: '质量检查',
      action: '修改',
      target: '异常数据 QA-202606-018',
      detail: '在标准POS表中修改产品名称缺失异常',
      before: '产品名称：空；AI判断：产品名称缺失',
      after: '产品名称：好丽友果滋果心黄金奇异果味软糖70g；AI判断：已回填',
      ip: '10.12.8.21',
      device: 'Mac / Chrome',
      result: '成功'
    },
    {
      id: 'log-004',
      time: '2026-06-26 11:06:25',
      user: 'POS-Admin',
      account: 'pos_admin',
      module: '质量检查',
      action: '驳回',
      target: '异常数据 QA-202606-022',
      detail: '驳回门店编码缺失的质检记录，要求业务补充门店编码',
      before: '状态：待审核',
      after: '状态：已驳回；原因：门店编码缺失',
      ip: '10.12.1.10',
      device: 'Mac / Safari',
      result: '成功'
    },
    {
      id: 'log-005',
      time: '2026-06-26 11:40:09',
      user: 'Aiden-HB',
      account: 'aiden_hb',
      module: '台账与汇总',
      action: '导出',
      target: '标准化 POS 明细台账',
      detail: '导出筛选范围内华北区域 POS 明细数据',
      before: '-',
      after: '导出 480 条单据',
      ip: '10.12.8.21',
      device: 'Mac / Chrome',
      result: '成功'
    },
    {
      id: 'log-006',
      time: '2026-06-26 12:08:33',
      user: 'POS-Admin',
      account: 'pos_admin',
      module: '系统设置',
      action: '编辑',
      target: '角色 华北区域经理',
      detail: '调整角色功能权限和数据权限范围',
      before: '数据权限：全部区域',
      after: '数据权限：华北区域',
      ip: '10.12.1.10',
      device: 'Mac / Safari',
      result: '成功'
    },
    {
      id: 'log-007',
      time: '2026-06-26 18:18:02',
      user: 'Lily-SJZ',
      account: 'lily_sjz',
      module: '登录登出',
      action: '退出',
      target: 'POS数据管理平台',
      detail: '用户主动退出登录',
      before: '在线',
      after: '离线',
      ip: '10.12.9.35',
      device: 'Windows / Edge',
      result: '成功'
    }
  ],

  renderAction() {
    return '';
  },

  render() {
    const route = Store.getState().currentView;
    if (route === 'settings-roles') return this.renderRoles();
    if (route === 'settings-competitor-products') return this.renderCompetitorProducts();
    if (route === 'settings-system-names') return this.renderSystemNames();
    if (route === 'settings-logs') return this.renderLogs();
    return this.renderUsers();
  },

  renderUsers() {
    return `
      <section class="settings-page animate-[fadeIn_0.4s_ease-out]">
        <div class="settings-filter-row">
          <label class="settings-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input id="settings-user-search" type="text" placeholder="搜索用户姓名、账号、手机号">
          </label>
          <select id="settings-user-status" class="settings-select">
            <option>全部状态</option>
            <option>启用</option>
            <option>停用</option>
          </select>
          <select id="settings-user-role" class="settings-select">
            <option>全部角色</option>
            ${this.roles.map((role) => `<option>${role.name}</option>`).join('')}
          </select>
        </div>

        <div class="settings-card settings-table-card">
          <div class="settings-table-head">
            <span></span>
            <div class="settings-table-head-actions">
              <button id="settings-new-user" class="settings-primary-button" type="button">
                <i class="fa-solid fa-user-plus"></i>
                <span>新建用户</span>
              </button>
            </div>
          </div>
          <table class="settings-table">
            <thead>
              <tr>
                <th>用户姓名</th>
                <th>登录账号</th>
                <th>所属角色</th>
                <th>继承数据权限</th>
                <th>状态</th>
                <th>最近登录</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="settings-user-tbody">
              ${this.renderUserRows(this.users)}
            </tbody>
          </table>
        </div>
      </section>
    `;
  },

  renderUserRows(users) {
    return users.map((user) => `
      <tr class="${user.id === this.selectedUserId ? 'active' : ''}" data-user-id="${user.id}">
        <td>
          <strong>${user.name}</strong>
          <span>${user.phone}</span>
        </td>
        <td>${user.account}</td>
        <td>${user.role}</td>
        <td>${this.getRoleScopeText(this.getRoleForUser(user))}</td>
        <td><em class="settings-status ${user.status === '启用' ? 'enabled' : 'disabled'}">${user.status}</em></td>
        <td>${user.lastLogin}</td>
        <td class="settings-row-actions">
          <button type="button" data-user-action="edit" data-user-id="${user.id}">编辑</button>
          <button type="button" data-user-action="toggle" data-user-id="${user.id}">${user.status === '启用' ? '停用' : '启用'}</button>
          <button type="button" data-user-action="reset" data-user-id="${user.id}">重置密码</button>
          <button type="button" class="danger" data-user-action="delete" data-user-id="${user.id}">删除</button>
        </td>
      </tr>
    `).join('');
  },

  renderPermissionPreview(user) {
    const role = this.getRoleForUser(user);
    const scopeText = this.getRoleScopeText(role);
    return `
      <aside class="settings-card settings-preview-card" id="settings-permission-preview">
        <div class="settings-preview-head">
          <span><i class="fa-solid fa-shield-halved"></i></span>
          <div>
            <h3>权限预览</h3>
            <p>${user.name}</p>
          </div>
        </div>
        <dl class="settings-preview-list">
          <div>
            <dt>当前角色</dt>
            <dd>${user.role}</dd>
          </div>
          <div>
            <dt>继承功能权限</dt>
            <dd>${this.summarizeRoleFunctions(role)}</dd>
          </div>
          <div>
            <dt>继承数据权限</dt>
            <dd>${scopeText}</dd>
          </div>
        </dl>
        <div class="settings-scenario">
          <strong>场景说明</strong>
          <p>用户 ${user.name} 被分配角色：${user.role}。该用户不单独配置数据权限，自动继承角色下的功能权限和数据权限：${scopeText}。在文件收取、质量检查、台账与汇总页面中，仅能查看该角色权限范围内的经销商、门店及对应 POS 明细数据。</p>
        </div>
      </aside>
    `;
  },

  getRoleForUser(user) {
    return this.roles.find((item) => item.name === user.role) || this.roles[0];
  },

  getRoleScopeText(role) {
    if (!role) return '-';
    return role.dataScopeValue ? `${role.dataScope}：${role.dataScopeValue}` : role.dataScope;
  },

  getAllPermissionValues() {
    return this.modules.flatMap((module) => module.children.flatMap((child) => {
      if (child.statuses?.length) return child.statuses.flatMap((status) => status.actions.map((action) => `${module.group}/${child.name}/${status.name}:${action}`));
      return child.actions.map((action) => `${module.group}/${child.name}:${action}`);
    }));
  },

  hasCurrentPermission(group, child, action) {
    const actor = typeof Store !== 'undefined' ? Store.getState() : {};
    if (actor.isAdmin) return true;
    const role = this.roles.find((item) => item.name === actor.userRole);
    if (!role) return false;
    const functions = role.functions || [];
    if (functions.includes('全部权限') || functions.includes('全部菜单')) return true;
    const value = `${group}/${child}:${action}`;
    if (functions.includes(value)) return true;
    const currentStatus = this.getCurrentPermissionStatus(group, child);
    const actionAliases = ({
      '重复处理（覆盖、追加、忽略）': ['覆盖', '忽略'],
      '重复处理（覆盖、忽略）': ['覆盖', '忽略'],
      '提交复核': ['提交复核', '提交'],
      '调整字段映射': ['调整字段映射', '字段映射'],
      '通过': ['通过', '复核通过']
    })[action] || [action];
    const statusPrefix = `${group}/${child}/${currentStatus}`;
    if (currentStatus && actionAliases.some((item) => functions.includes(`${statusPrefix}:${item}`))) return true;
    const legacyStatus = ({
      待POS担当处理: '待处理',
      待POS担当复核: '待复核'
    })[currentStatus];
    if (legacyStatus && actionAliases.some((item) => functions.includes(`${group}/${child}/${legacyStatus}:${item}`))) return true;
    if (!currentStatus && functions.some((permission) => permission.startsWith(`${group}/${child}/`) && actionAliases.some((item) => permission.endsWith(`:${item}`)))) return true;
    const legacyAliases = {
      '文件收取/文件箱:作废': '文件收取/文件箱:删除',
      '文件收取/文件箱:重复处理（覆盖、追加、忽略）': '文件收取/文件箱:重复处理（覆盖、忽略）'
    };
    return Boolean(legacyAliases[value] && functions.includes(legacyAliases[value]));
  },

  getCurrentPermissionStatus(group, child) {
    if (group === '文件收取' && typeof IngestionView !== 'undefined') {
      const directoryByChild = {
        文件箱: 'original',
        单门店已匹配数据: 'files',
        单门店未匹配数据: 'stash'
      };
      const statusLabels = {
        original: { all: '全部', checking: '校验中', tasks: '待办', voided: '废件箱' },
        files: { all: '全部', pending: '待质检', checking: '质检中', completed: '已质检', voided: '废件箱' },
        stash: { all: '全部', pending: '待POS担当处理', checking: '校验中', processing: '驳回待处理', review: '待POS担当复核', voided: '废件箱' }
      };
      const directory = directoryByChild[child];
      const status = directory ? IngestionView.activeStatusTab?.[directory] : '';
      return statusLabels[directory]?.[status] || '';
    }
    if (group === '质量检查' && typeof QAView !== 'undefined') {
      const status = child === '标准POS表'
        ? QAView.activeQaStatusTab?.standard
        : child === '异常数据' ? QAView.activeQaStatusTab?.exception : '';
      if (!status) return '全部';
      if (status === '作废') return '废件箱';
      if (status === '待处理') return '待POS担当处理';
      if (status === '待复核') return '待POS担当复核';
      return status;
    }
    return '';
  },

  getRoleFunctionValues(role) {
    const functions = role?.functions || [];
    if (functions.includes('全部权限') || functions.includes('全部菜单')) return this.getAllPermissionValues();
    return functions.filter((item) => item.includes(':'));
  },

  roleHasPermission(role, value) {
    const functions = role?.functions || [];
    if (functions.includes('全部权限') || functions.includes('全部菜单')) return true;
    if (functions.includes(value)) return true;
    const statusPathMatch = value.match(/^([^/]+)\/([^/]+)\/([^:]+):(.+)$/);
    if (statusPathMatch) {
      const legacyValue = `${statusPathMatch[1]}/${statusPathMatch[2]}:${statusPathMatch[4]}`;
      if (functions.includes(legacyValue)) return true;
      const legacyStatusActionAliases = {
        覆盖: ['重复处理（覆盖、追加、忽略）', '重复处理（覆盖、忽略）'],
        忽略: ['重复处理（覆盖、追加、忽略）', '重复处理（覆盖、忽略）'],
        提交: ['提交复核'],
        字段映射: ['调整字段映射'],
        复核通过: ['通过']
      };
      if ((legacyStatusActionAliases[statusPathMatch[4]] || []).some((action) => functions.includes(`${statusPathMatch[1]}/${statusPathMatch[2]}:${action}`))) return true;
    }
    const legacyAliases = {
      '文件收取/文件箱:作废': '文件收取/文件箱:删除',
      '文件收取/文件箱:重复处理（覆盖、追加、忽略）': '文件收取/文件箱:重复处理（覆盖、忽略）'
    };
    if (legacyAliases[value] && functions.includes(legacyAliases[value])) return true;
    const [path] = value.split(':');
    const [group, child] = path.split('/');
    // 仅兼容旧版模块/目录级授权，禁止按同名操作跨模块兜底匹配。
    return functions.includes(group) || functions.includes(child);
  },

  summarizeRoleFunctions(role) {
    if (!role) return '-';
    const functions = role.functions || [];
    if (functions.includes('全部权限') || functions.includes('全部菜单')) return '全部模块全部权限';
    const selected = this.getRoleFunctionValues(role);
    if (!selected.length) return '-';
    const groups = this.modules
      .filter((module) => selected.some((value) => value.startsWith(`${module.group}/`)))
      .map((module) => module.group);
    return `${groups.join('、')}（${selected.length} 项）`;
  },

  getRolePermissionCount(role) {
    return this.getRoleFunctionValues(role).length;
  },

  getDefaultCompetitorProducts() {
    return [
      { id: 'competitor-001', name: '乐事原味薯片', recentOperator: 'Aiden', recentOperationTime: '2026-08-08 09:20:16', deleted: false },
      { id: 'competitor-002', name: '旺旺雪饼', recentOperator: '王敏', recentOperationTime: '2026-08-08 09:42:31', deleted: false },
      { id: 'competitor-003', name: '徐福记沙琪玛', recentOperator: 'Aiden', recentOperationTime: '2026-08-08 10:05:48', deleted: false },
      { id: 'competitor-004', name: '可比克番茄味薯片', recentOperator: 'POS-Admin', recentOperationTime: '2026-08-08 10:18:09', deleted: false }
    ];
  },

  loadCompetitorProducts() {
    if (this.competitorProducts) return this.competitorProducts;
    try {
      const saved = JSON.parse(localStorage.getItem('pos_demo_competitor_products_v1') || 'null');
      this.competitorProducts = Array.isArray(saved) ? saved : this.getDefaultCompetitorProducts();
    } catch (error) {
      this.competitorProducts = this.getDefaultCompetitorProducts();
    }
    this.loadCompetitorProductLogs();
    return this.competitorProducts;
  },

  saveCompetitorProducts() {
    localStorage.setItem('pos_demo_competitor_products_v1', JSON.stringify(this.competitorProducts || []));
  },

  loadCompetitorProductLogs() {
    if (this.competitorLogsLoaded) return;
    this.competitorLogsLoaded = true;
    try {
      const savedLogs = JSON.parse(localStorage.getItem('pos_demo_competitor_product_logs_v1') || '[]');
      if (!Array.isArray(savedLogs)) return;
      const knownIds = new Set(this.logs.map((log) => log.id));
      this.logs.unshift(...savedLogs.filter((log) => !knownIds.has(log.id)));
    } catch (error) {
      // 日志本地存储不可用时，当前会话内的日志仍保留。
    }
  },

  getCompetitorProductLogs() {
    return this.logs.filter((log) => String(log.id).startsWith('competitor-log-'));
  },

  appendCompetitorProductLog(action, target, detail, before = '-', after = '-', result = '成功') {
    const state = Store.getState();
    const log = {
      id: `competitor-log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      time: this.getSettingsCurrentTime(),
      user: state.userName || '-',
      account: state.account || '-',
      module: '系统设置',
      action,
      target,
      detail,
      before,
      after,
      ip: '127.0.0.1',
      device: `${navigator.platform || 'Web'} / ${/Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent) ? 'Safari' : 'Chrome'}`,
      result
    };
    this.logs.unshift(log);
    localStorage.setItem('pos_demo_competitor_product_logs_v1', JSON.stringify(this.getCompetitorProductLogs()));
  },

  renderCompetitorProducts() {
    const products = this.loadCompetitorProducts().filter((product) => !product.deleted);
    const canCreate = this.hasCurrentPermission('系统设置', '竞品产品', '新建');
    const canImport = this.hasCurrentPermission('系统设置', '竞品产品', '导入');
    const canExport = this.hasCurrentPermission('系统设置', '竞品产品', '导出');
    return `
      <section class="settings-page animate-[fadeIn_0.4s_ease-out]">
        <div class="settings-filter-row">
          <label class="settings-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input id="settings-competitor-search" type="text" placeholder="请输入产品名称">
          </label>
          <button id="settings-competitor-query" class="settings-primary-button" type="button"><i class="fa-solid fa-magnifying-glass"></i><span>查询</span></button>
          <button id="settings-competitor-reset" class="settings-secondary-button" type="button"><i class="fa-solid fa-rotate-right"></i><span>重置</span></button>
        </div>

        <div class="settings-card settings-table-card">
          <div class="settings-table-head">
            <span></span>
            <div class="settings-table-head-actions">
              ${canImport ? `<button id="settings-competitor-import" class="settings-table-tool-button" type="button"><i class="fa-solid fa-file-import"></i><span>导入</span></button>` : ''}
              ${canExport ? `<button id="settings-competitor-export" class="settings-table-tool-button table-export-button" type="button"><i class="fa-solid fa-download"></i><span>导出</span></button>` : ''}
              ${canCreate ? `<button id="settings-new-competitor" class="settings-primary-button" type="button"><i class="fa-solid fa-plus"></i><span>新建产品</span></button>` : ''}
            </div>
          </div>
          <table class="settings-table settings-competitor-table">
            <thead><tr><th>产品名称</th><th>最近操作人</th><th>最近操作时间</th><th>操作</th></tr></thead>
            <tbody id="settings-competitor-tbody">${this.renderCompetitorProductRows(products)}</tbody>
          </table>
        </div>
      </section>
    `;
  },

  renderCompetitorProductRows(products = []) {
    if (!products.length) return '<tr><td colspan="4" class="py-16 text-center text-[#86909c]">暂无符合条件的竞品产品</td></tr>';
    const canEdit = this.hasCurrentPermission('系统设置', '竞品产品', '编辑');
    const canDelete = this.hasCurrentPermission('系统设置', '竞品产品', '删除');
    return products.map((product) => `
      <tr data-competitor-id="${this.escapeHtml(product.id)}">
        <td><strong>${this.escapeHtml(product.name)}</strong></td>
        <td>${this.escapeHtml(product.recentOperator || '-')}</td>
        <td>${this.escapeHtml(product.recentOperationTime || '-')}</td>
        <td class="settings-row-actions">
          ${canEdit ? `<button type="button" data-competitor-action="edit" data-competitor-id="${this.escapeHtml(product.id)}">编辑</button>` : ''}
          ${canDelete ? `<button type="button" class="danger" data-competitor-action="delete" data-competitor-id="${this.escapeHtml(product.id)}">删除</button>` : ''}
          ${!canEdit && !canDelete ? '<span>-</span>' : ''}
        </td>
      </tr>
    `).join('');
  },

  getDefaultSystemNames() {
    return [
      { id: 'system-name-001', factoryCode: 'F0807952', system: '邯郸格耀', customerStoreNo: 'HDGY-001', customerStoreCode: 'C9001437', customerStoreName: '邯郸格耀商贸', transactionCode: 'F0807952', transactionName: '邯郸格耀商贸', recentOperator: 'Aiden', recentOperationTime: '2026-08-18 09:20:16', deleted: false },
      { id: 'system-name-002', factoryCode: 'S0091005', system: '河北聚昊', customerStoreNo: 'HBJH-005', customerStoreCode: 'C9001005', customerStoreName: '保定市聚昊商贸有限公司', transactionCode: 'S0091005', transactionName: '保定市聚昊商贸有限公司', recentOperator: '王敏', recentOperationTime: '2026-08-18 09:42:31', deleted: false },
      { id: 'system-name-003', factoryCode: 'S1018566', system: '韩百系统', customerStoreNo: 'HBSC-8566', customerStoreCode: 'C9001856', customerStoreName: '韩百商场', transactionCode: 'S1018566', transactionName: '韩百商场', recentOperator: 'POS-Admin', recentOperationTime: '2026-08-18 10:05:48', deleted: false }
    ];
  },

  loadSystemNames() {
    if (this.systemNames) return this.systemNames;
    try {
      const saved = JSON.parse(localStorage.getItem('pos_demo_system_names_v1') || 'null');
      this.systemNames = Array.isArray(saved)
        ? saved.map((item) => ({
            ...item,
            customerStoreNo: item.customerStoreNo || item.customerStoreCode || '',
            transactionName: item.transactionName || item.customerStoreName || ''
          }))
        : this.getDefaultSystemNames();
    } catch (error) {
      this.systemNames = this.getDefaultSystemNames();
    }
    return this.systemNames;
  },

  saveSystemNames() {
    localStorage.setItem('pos_demo_system_names_v1', JSON.stringify(this.systemNames || []));
  },

  renderSystemNames() {
    const rows = this.loadSystemNames().filter((item) => !item.deleted);
    const canCreate = this.hasCurrentPermission('系统设置', '系统名称维护', '新建');
    const canImport = this.hasCurrentPermission('系统设置', '系统名称维护', '导入');
    const canExport = this.hasCurrentPermission('系统设置', '系统名称维护', '导出');
    return `
      <section class="settings-page animate-[fadeIn_0.4s_ease-out]">
        <div class="settings-filter-row">
          <select id="settings-system-name-field" class="settings-select">
            <option value="all">全部字段</option>
            <option value="factoryCode">厂编</option>
            <option value="system">系统名称</option>
            <option value="customerStoreNo">客户门店号</option>
            <option value="customerStoreCode">客户门店编码</option>
            <option value="customerStoreName">客户门店名称</option>
            <option value="transactionCode">好丽友交易处编码</option>
            <option value="transactionName">好丽友交易处名称</option>
          </select>
          <label class="settings-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input id="settings-system-name-search" type="text" placeholder="请输入关键字">
          </label>
          <button id="settings-system-name-query" class="settings-primary-button" type="button"><i class="fa-solid fa-magnifying-glass"></i><span>查询</span></button>
          <button id="settings-system-name-reset" class="settings-secondary-button" type="button"><i class="fa-solid fa-rotate-right"></i><span>重置</span></button>
        </div>
        <div class="settings-card settings-table-card">
          <div class="settings-table-head">
            <span class="settings-table-title">系统名称数据</span>
            <div class="settings-table-head-actions">
              ${canImport ? `<button id="settings-system-name-import" class="settings-table-tool-button" type="button"><i class="fa-solid fa-file-import"></i><span>导入</span></button>` : ''}
              ${canExport ? `<button id="settings-system-name-export" class="settings-table-tool-button table-export-button" type="button"><i class="fa-solid fa-download"></i><span>导出</span></button>` : ''}
              ${canCreate ? `<button id="settings-new-system-name" class="settings-primary-button" type="button"><i class="fa-solid fa-plus"></i><span>新建</span></button>` : ''}
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="settings-table">
              <thead><tr><th>厂编</th><th>系统名称</th><th>客户门店号</th><th>客户门店编码</th><th>客户门店名称</th><th>好丽友交易处编码</th><th>好丽友交易处名称</th><th>最近操作人</th><th>最近操作时间</th><th>操作</th></tr></thead>
              <tbody id="settings-system-name-tbody">${this.renderSystemNameRows(rows)}</tbody>
            </table>
          </div>
        </div>
      </section>`;
  },

  renderSystemNameRows(rows = []) {
    if (!rows.length) return '<tr><td colspan="10" class="py-16 text-center text-[#86909c]">暂无符合条件的系统名称数据</td></tr>';
    const canEdit = this.hasCurrentPermission('系统设置', '系统名称维护', '编辑');
    const canDelete = this.hasCurrentPermission('系统设置', '系统名称维护', '删除');
    return rows.map((item) => `
      <tr data-system-name-id="${this.escapeHtml(item.id)}">
        <td><strong>${this.escapeHtml(item.factoryCode)}</strong></td>
        <td>${this.escapeHtml(item.system)}</td>
        <td>${this.escapeHtml(item.customerStoreNo)}</td>
        <td>${this.escapeHtml(item.customerStoreCode)}</td>
        <td>${this.escapeHtml(item.customerStoreName)}</td>
        <td><strong>${this.escapeHtml(item.transactionCode)}</strong></td>
        <td>${this.escapeHtml(item.transactionName)}</td>
        <td>${this.escapeHtml(item.recentOperator || '-')}</td>
        <td>${this.escapeHtml(item.recentOperationTime || '-')}</td>
        <td class="settings-row-actions">
          ${canEdit ? `<button type="button" data-system-name-action="edit" data-system-name-id="${this.escapeHtml(item.id)}">编辑</button>` : ''}
          ${canDelete ? `<button type="button" class="danger" data-system-name-action="delete" data-system-name-id="${this.escapeHtml(item.id)}">删除</button>` : ''}
          ${!canEdit && !canDelete ? '<span>-</span>' : ''}
        </td>
      </tr>`).join('');
  },

  filterSystemNames() {
    const field = document.getElementById('settings-system-name-field')?.value || 'all';
    const keyword = String(document.getElementById('settings-system-name-search')?.value || '').trim().toLowerCase();
    const fields = ['factoryCode', 'system', 'customerStoreNo', 'customerStoreCode', 'customerStoreName', 'transactionCode', 'transactionName'];
    const rows = this.loadSystemNames().filter((item) => {
      if (item.deleted || !keyword) return !item.deleted;
      return (field === 'all' ? fields : [field]).some((key) => String(item[key] || '').toLowerCase().includes(keyword));
    });
    const tbody = document.getElementById('settings-system-name-tbody');
    if (tbody) tbody.innerHTML = this.renderSystemNameRows(rows);
  },

  ensureSystemNamePermission(action) {
    if (this.hasCurrentPermission('系统设置', '系统名称维护', action)) return true;
    Dialog.toast(`当前账号无系统名称维护${action}权限`, 'warning');
    return false;
  },

  getSystemNameTradeOptions() {
    const records = [
      ['S0091005', '保定市聚昊商贸有限公司'],
      ['S0219489', '多客隆购物中心（会盟大街）'],
      ['F0807952', '邯郸格耀商贸'],
      ['S1018566', '韩百商场'],
      ['S0210780', '家得乐（新民友谊商城）'],
      ['F0514986', '家家乐超市（大市场）'],
      ['F0714211', '利好果蔬生活广场（鞍山腾鳌店）'],
      ['F0775134', '台安家得乐超市'],
      ['F0872160', '利好生活广场（太和）'],
      ['F0888730', '中心城大卖场（金鼎）']
    ];
    this.loadSystemNames().forEach((item) => {
      if (item.transactionCode && !records.some(([code]) => code === item.transactionCode)) records.push([item.transactionCode, item.transactionName || item.customerStoreName || '-']);
    });
    return records.map(([code, name]) => ({ code, name }));
  },

  bindSystemNameEvents() {
    document.getElementById('settings-new-system-name')?.addEventListener('click', () => {
      if (this.ensureSystemNamePermission('新建')) this.openSystemNameDialog();
    });
    document.getElementById('settings-system-name-query')?.addEventListener('click', () => this.filterSystemNames());
    document.getElementById('settings-system-name-search')?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.filterSystemNames();
    });
    document.getElementById('settings-system-name-reset')?.addEventListener('click', () => {
      const field = document.getElementById('settings-system-name-field');
      const input = document.getElementById('settings-system-name-search');
      if (field) field.value = 'all';
      if (input) input.value = '';
      this.filterSystemNames();
    });
    document.getElementById('settings-system-name-import')?.addEventListener('click', () => {
      if (this.ensureSystemNamePermission('导入')) this.openSystemNameImportDialog();
    });
    document.getElementById('settings-system-name-export')?.addEventListener('click', () => {
      if (this.ensureSystemNamePermission('导出')) this.exportSystemNames();
    });
  },

  openSystemNameDialog(item = null) {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const editing = Boolean(item);
    const tradeOptions = this.getSystemNameTradeOptions();
    const fields = [
      ['factoryCode', '厂编', '请输入厂编'], ['system', '系统名称', '请输入系统名称'],
      ['customerStoreNo', '客户门店号', '请输入客户门店号'], ['customerStoreCode', '客户门店编码', '请输入客户门店编码'],
      ['customerStoreName', '客户门店名称', '请输入客户门店名称'], ['transactionCode', '好丽友交易处编码', '请输入好丽友交易处编码'],
      ['transactionName', '好丽友交易处名称', '请输入好丽友交易处名称']
    ];
    overlay.innerHTML = `<div class="settings-modal-backdrop"><form id="settings-system-name-form" class="settings-modal"><div class="settings-modal-head"><div><h3>${editing ? '编辑系统名称' : '新建系统名称'}</h3><p>维护客户系统与交易处编码的对应关系</p></div><button type="button" class="settings-modal-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button></div><div class="settings-form-grid">${fields.map(([key, label, placeholder], index) => {
      if (key === 'transactionCode') return `<label style="grid-column: 1;"><span class="settings-label-title">${label} <em>*</em></span><div class="relative"><input id="settings-system-name-trade-search" name="${key}" type="search" value="${this.escapeHtml(item?.transactionCode || '')}" placeholder="输入编码或名称搜索" autocomplete="off" required><div id="settings-system-name-trade-menu" class="data-modification-select-menu hidden !left-0 !right-auto !w-full"><div class="data-modification-select-options !mt-0" role="listbox">${tradeOptions.map((option) => `<button type="button" role="option" data-trade-code="${this.escapeHtml(option.code)}" data-trade-name="${this.escapeHtml(option.name)}"><span class="font-semibold">${this.escapeHtml(option.code)}</span><span class="ml-2 truncate font-sans text-xs text-[#86909c]">${this.escapeHtml(option.name)}</span></button>`).join('')}<div id="settings-system-name-trade-empty" class="data-modification-select-empty hidden">未找到匹配的交易处</div></div></div></div></label>`;
      if (key === 'transactionName') return `<label><span class="settings-label-title">${label}</span><input name="${key}" value="${this.escapeHtml(item?.transactionName || '')}" placeholder="选择交易处编码后自动带出" readonly aria-readonly="true"></label>`;
      return `<label><span class="settings-label-title">${label} <em>*</em></span><input name="${key}" maxlength="100" value="${this.escapeHtml(item?.[key] || '')}" placeholder="${placeholder}" required ${index === 0 ? 'autofocus' : ''}></label>`;
    }).join('')}</div><div class="settings-modal-actions"><button type="button" class="settings-secondary-button settings-modal-cancel">取消</button><button type="submit" class="settings-primary-button">保存</button></div></form></div>`;
    this.bindModalClose(overlay);
    const systemNameForm = document.getElementById('settings-system-name-form');
    const tradeInput = systemNameForm?.elements.transactionCode;
    const tradeNameInput = systemNameForm?.elements.transactionName;
    const tradeMenu = document.getElementById('settings-system-name-trade-menu');
    const tradeEmpty = document.getElementById('settings-system-name-trade-empty');
    const tradeButtons = Array.from(tradeMenu?.querySelectorAll('[data-trade-code]') || []);
    const filterTrades = () => {
      const keyword = String(tradeInput?.value || '').trim().toLowerCase();
      let visible = 0;
      tradeButtons.forEach((button) => {
        const matched = !keyword || `${button.dataset.tradeCode} ${button.dataset.tradeName}`.toLowerCase().includes(keyword);
        button.classList.toggle('hidden', !matched);
        if (matched) visible += 1;
      });
      tradeEmpty?.classList.toggle('hidden', visible > 0);
      tradeMenu?.classList.remove('hidden');
    };
    tradeInput?.addEventListener('focus', filterTrades);
    tradeInput?.addEventListener('input', () => { if (tradeNameInput) tradeNameInput.value = ''; filterTrades(); });
    tradeButtons.forEach((button) => button.addEventListener('click', () => {
      if (tradeInput) tradeInput.value = button.dataset.tradeCode || '';
      if (tradeNameInput) tradeNameInput.value = button.dataset.tradeName || '';
      tradeMenu?.classList.add('hidden');
    }));
    overlay.addEventListener('click', (event) => { if (!tradeMenu?.parentElement?.contains(event.target)) tradeMenu?.classList.add('hidden'); });
    if (tradeInput?.value) {
      const selected = tradeOptions.find((option) => option.code === tradeInput.value);
      if (tradeNameInput) tradeNameInput.value = selected?.name || tradeNameInput.value;
    }
    document.getElementById('settings-system-name-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form).entries());
      Object.keys(data).forEach((key) => { data[key] = String(data[key] || '').trim(); });
      const selectedTrade = tradeOptions.find((option) => option.code.toLowerCase() === data.transactionCode.toLowerCase());
      if (!selectedTrade) { Dialog.toast('请从下拉候选中选择有效的好丽友交易处编码', 'warning'); tradeInput?.focus(); return; }
      data.transactionCode = selectedTrade.code;
      data.transactionName = selectedTrade.name;
      const duplicated = this.loadSystemNames().some((row) => !row.deleted && row.id !== item?.id && row.system.toLowerCase() === data.system.toLowerCase() && row.customerStoreCode.toLowerCase() === data.customerStoreCode.toLowerCase());
      if (duplicated) { Dialog.toast('“系统＋客户门店编码”已存在，请勿重复添加', 'warning'); return; }
      const recentOperator = Store.getState().userName || '-';
      const recentOperationTime = this.getSettingsCurrentTime();
      if (editing) Object.assign(item, data, { recentOperator, recentOperationTime });
      else this.systemNames.unshift({ id: `system-name-${Date.now()}`, ...data, recentOperator, recentOperationTime, deleted: false });
      this.saveSystemNames();
      this.appendCompetitorProductLog(editing ? '编辑' : '新建', `系统名称 ${data.system}`, `${editing ? '编辑' : '新建'}系统名称维护数据`, '-', `${data.system} / ${data.customerStoreCode}`);
      overlay.innerHTML = '';
      App.mountView('settings-system-names');
      Dialog.toast(editing ? '系统名称修改成功' : '系统名称创建成功');
    });
  },

  handleSystemNameAction(action, id) {
    const item = this.loadSystemNames().find((row) => row.id === id && !row.deleted);
    if (!item) return;
    if (action === 'edit') {
      if (!this.ensureSystemNamePermission('编辑')) return;
      Dialog.show({
        title: '编辑系统名称提示',
        content: `<div class="space-y-2"><p>修改后，新建及后续编辑的单据将使用修改后的系统名称。</p><p class="text-sm text-[#86909c]">已完成处理的历史单据仍保留原系统名称“${this.escapeHtml(item.system)}”，不会被自动修改。本次操作将记录在系统日志中。</p></div>`,
        confirmText: '继续编辑',
        cancelText: '取消',
        onConfirm: () => setTimeout(() => this.openSystemNameDialog(item), 0)
      });
      return;
    }
    if (action !== 'delete' || !this.ensureSystemNamePermission('删除')) return;
    Dialog.show({ title: '确认删除系统名称', content: `<div class="space-y-2"><p>确认删除“${this.escapeHtml(item.system)} / ${this.escapeHtml(item.customerStoreCode)}”吗？</p><p class="text-sm text-[#86909c]">删除后，该系统名称将不再出现在新增及编辑单据的下拉选项中。已关联的历史单据不会被删除或修改，仍可正常查询和查看。</p></div>`, confirmText: '确认删除', cancelText: '取消', onConfirm: () => {
      item.deleted = true;
      item.recentOperator = Store.getState().userName || '-';
      item.recentOperationTime = this.getSettingsCurrentTime();
      this.saveSystemNames();
      this.appendCompetitorProductLog('删除', `系统名称 ${item.system}`, '删除系统名称维护数据', `${item.system} / ${item.customerStoreCode}`, '已删除');
      App.mountView('settings-system-names');
      Dialog.toast('系统名称删除成功');
    } });
  },

  downloadSystemNameTemplate() {
    if (!this.ensureSystemNamePermission('导入') || typeof XLSX === 'undefined') return;
    const worksheet = XLSX.utils.aoa_to_sheet([['厂编', '系统名称', '客户门店号', '客户门店编码', '客户门店名称', '好丽友交易处编码', '好丽友交易处名称']]);
    worksheet['!cols'] = [{ wch: 18 }, { wch: 22 }, { wch: 22 }, { wch: 22 }, { wch: 36 }, { wch: 24 }, { wch: 36 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '系统名称维护');
    XLSX.writeFile(workbook, '系统名称维护导入模板.xlsx');
  },

  openSystemNameImportDialog() {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    overlay.innerHTML = `<div class="settings-modal-backdrop"><form id="settings-system-name-import-form" class="settings-modal"><div class="settings-modal-head"><div><h3>导入系统名称</h3><p>按标准模板批量维护系统名称数据</p></div><button type="button" class="settings-modal-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button></div><div class="p-6 space-y-4"><div class="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3"><div><strong class="block text-sm">第一步：下载并填写模板</strong><span class="mt-1 block text-xs text-[#86909c]">请勿修改七个标准表头</span></div><button id="settings-system-name-template" class="settings-table-tool-button bg-white" type="button"><i class="fa-solid fa-file-arrow-down"></i><span>下载模板</span></button></div><div class="rounded-xl border border-dashed border-gray-300 bg-[#f7f8fa] p-6 text-center"><input id="settings-system-name-file" class="hidden" type="file" accept=".xlsx,.xls,.csv"><i class="fa-solid fa-file-excel text-3xl text-emerald-600"></i><strong class="mt-3 block text-sm">第二步：选择填写完成的文件</strong><span id="settings-system-name-file-label" class="mt-1 block text-xs text-[#86909c]">支持 .xlsx、.xls、.csv 文件</span><button id="settings-system-name-choose" class="settings-secondary-button mt-4" type="button">选择文件</button></div></div><div class="settings-modal-actions"><button type="button" class="settings-secondary-button settings-modal-cancel">取消</button><button type="submit" class="settings-primary-button">开始导入</button></div></form></div>`;
    this.bindModalClose(overlay);
    const input = document.getElementById('settings-system-name-file');
    document.getElementById('settings-system-name-template')?.addEventListener('click', () => this.downloadSystemNameTemplate());
    document.getElementById('settings-system-name-choose')?.addEventListener('click', () => input?.click());
    input?.addEventListener('change', () => { const label = document.getElementById('settings-system-name-file-label'); if (label) label.textContent = input.files?.[0]?.name || '支持 .xlsx、.xls、.csv 文件'; });
    document.getElementById('settings-system-name-import-form')?.addEventListener('submit', (event) => { event.preventDefault(); const file = input?.files?.[0]; if (!file) { Dialog.toast('请选择需要导入的文件', 'warning'); return; } overlay.innerHTML = ''; this.importSystemNames(file); });
  },

  importSystemNames(file) {
    if (!this.ensureSystemNamePermission('导入') || typeof XLSX === 'undefined') return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const workbook = XLSX.read(reader.result, { type: 'array' });
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { header: 1, defval: '', blankrows: false });
        const headers = ['厂编', '系统名称', '客户门店号', '客户门店编码', '客户门店名称', '好丽友交易处编码', '好丽友交易处名称'];
        if (!headers.every((header, index) => String(rows[0]?.[index] || '').trim() === header)) { Dialog.toast('模板表头不正确，请重新下载模板', 'warning'); return; }
        const existing = new Set(this.loadSystemNames().filter((row) => !row.deleted).map((row) => `${row.system}|${row.customerStoreCode}`.toLowerCase()));
        let imported = 0; let skipped = 0;
        rows.slice(1).forEach((columns) => {
          const values = columns.slice(0, 7).map((value) => String(value || '').trim());
          if (!values.some(Boolean)) return;
          if (values.some((value) => !value)) { skipped += 1; return; }
          const key = `${values[1]}|${values[3]}`.toLowerCase();
          if (existing.has(key)) { skipped += 1; return; }
          existing.add(key);
          this.systemNames.unshift({ id: `system-name-${Date.now()}-${imported}`, factoryCode: values[0], system: values[1], customerStoreNo: values[2], customerStoreCode: values[3], customerStoreName: values[4], transactionCode: values[5], transactionName: values[6], recentOperator: Store.getState().userName || '-', recentOperationTime: this.getSettingsCurrentTime(), deleted: false });
          imported += 1;
        });
        this.saveSystemNames();
        App.mountView('settings-system-names');
        Dialog.toast(`成功导入 ${imported} 条${skipped ? `，跳过 ${skipped} 条` : ''}`);
      } catch (error) { Dialog.toast('文件内容无法解析，请使用下载的模板', 'warning'); }
    };
    reader.readAsArrayBuffer(file);
  },

  exportSystemNames() {
    const rows = this.loadSystemNames().filter((item) => !item.deleted);
    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const content = ['厂编,系统名称,客户门店号,客户门店编码,客户门店名称,好丽友交易处编码,好丽友交易处名称,最近操作人,最近操作时间', ...rows.map((item) => [item.factoryCode, item.system, item.customerStoreNo, item.customerStoreCode, item.customerStoreName, item.transactionCode, item.transactionName, item.recentOperator, item.recentOperationTime].map(escapeCsv).join(','))].join('\n');
    this.downloadTextFile(`\uFEFF${content}`, '系统名称维护.csv');
    Dialog.toast(`已导出 ${rows.length} 条系统名称数据`);
  },

  renderRoles() {
    return `
      <section class="settings-page animate-[fadeIn_0.4s_ease-out]">
        <div class="settings-filter-row">
          <label class="settings-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input id="settings-role-search" type="text" placeholder="搜索角色名称或说明">
          </label>
        </div>

        <div class="settings-card settings-table-card">
          <div class="settings-table-head">
            <span></span>
            <div class="settings-table-head-actions">
              <button id="settings-new-role" class="settings-primary-button" type="button">
                <i class="fa-solid fa-plus"></i>
                <span>新建角色</span>
              </button>
            </div>
          </div>
          <table class="settings-table">
            <thead>
              <tr>
                <th>角色名称</th>
                <th>角色说明</th>
                <th>功能权限</th>
                <th>角色数据权限</th>
                <th>关联用户</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="settings-role-tbody">
              ${this.renderRoleRows(this.roles)}
            </tbody>
          </table>
        </div>
      </section>
    `;
  },

  renderRoleRows(roles) {
    return roles.map((role) => `
      <tr>
        <td><strong>${this.escapeHtml(role.name)}</strong></td>
        <td>${this.escapeHtml(role.description)}</td>
        <td>${this.getRolePermissionCount(role)} 项</td>
        <td>${this.getRoleScopeText(role)}</td>
        <td>${role.users} 人</td>
        <td class="settings-row-actions">
          <button type="button" data-role-action="edit" data-role-id="${role.id}">编辑</button>
          <button type="button" class="danger" data-role-action="delete" data-role-id="${role.id}">删除</button>
        </td>
      </tr>
    `).join('');
  },

  sortFields(fields) {
    return [...fields].sort((a, b) => a.order - b.order);
  },

  getQaFields() {
    return this.sortFields(this.fieldConfigs).filter((field) => field.enabled && field.qa);
  },

  getLedgerFields() {
    return this.sortFields(this.fieldConfigs).filter((field) => field.enabled && field.ledger);
  },

  getLedgerFieldColumns() {
    const valueMap = {
      month: (item) => item.month,
      acc: (item) => item.acc,
      dealerName: (item) => item.dealer,
      storeCode: (item) => item.storeCode,
      storeName: (item) => item.storeName,
      productCode: (item) => item.productCode || item.barcode,
      productName: (item) => item.productName,
      barcode69: (item) => item.barcode,
      quantity: (item) => item.quantity,
      amount: (item) => `￥${item.amount}`,
      cost: (item) => `￥${item.cost}`,
      retailPrice: (item) => `￥${item.retailPrice}`
    };
    const metaMap = {
      month: { width: 'w-24' },
      acc: { width: 'w-20' },
      dealerName: { width: 'w-36', truncate: true },
      storeCode: { width: 'w-28', mono: true },
      storeName: { width: 'w-44', truncate: true },
      productCode: { width: 'w-36', mono: true },
      productName: { width: 'w-56', truncate: true },
      barcode69: { width: 'w-36', mono: true },
      quantity: { width: 'w-24', align: 'right' },
      amount: { width: 'w-24', align: 'right' },
      cost: { width: 'w-24', align: 'right' },
      retailPrice: { width: 'w-20', align: 'right' }
    };
    return this.getLedgerFields().map((field) => ({
      key: field.key,
      label: field.key === 'productCode' ? '产品A码' : field.name,
      order: field.order,
      value: valueMap[field.key] || (() => '-'),
      ...(metaMap[field.key] || {})
    }));
  },

  renderLogs() {
    this.loadCompetitorProductLogs();
    this.loadQaFieldMappingLogs();
    return `
      <section class="settings-page settings-log-page animate-[fadeIn_0.4s_ease-out]">
        <div class="settings-filter-row settings-log-filter">
          <select id="settings-log-range" class="settings-select">
            <option>今天</option>
            <option>近7天</option>
            <option>近30天</option>
            <option>自定义</option>
          </select>
          <select id="settings-log-user" class="settings-select">
            <option>全部用户</option>
            ${this.users.map((user) => `<option>${user.name}</option>`).join('')}
          </select>
          <select id="settings-log-module" class="settings-select">
            <option>全部模块</option>
            ${['登录登出', '文件收取', '质量检查', '台账与汇总', '系统设置'].map((item) => `<option>${item}</option>`).join('')}
          </select>
          <select id="settings-log-action" class="settings-select">
            <option>全部操作</option>
            ${['登录', '退出', '查看', '新建', '编辑', '修改', '批量修改', '调整字段映射', '审核通过', '驳回', '删除', '导出', '权限拒绝'].map((item) => `<option>${item}</option>`).join('')}
          </select>
          <label class="settings-search settings-log-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input id="settings-log-keyword" type="text" placeholder="搜索用户、门店、单据编号、异常数据">
          </label>
          <button id="settings-log-reset" class="settings-secondary-button" type="button">
            <i class="fa-solid fa-rotate-right"></i>
            <span>重置</span>
          </button>
        </div>

        <div class="settings-card settings-table-card settings-log-table-card">
          <div class="settings-table-head">
            <span class="settings-table-title">操作日志</span>
            <div class="settings-table-head-actions">
              <button id="settings-log-export" class="settings-table-tool-button table-export-button" type="button">
                <i class="fa-solid fa-download"></i>
                <span>导出</span>
              </button>
            </div>
          </div>
          <table class="settings-table settings-log-table">
            <thead>
              <tr>
                <th>时间</th>
                <th>用户</th>
                <th>模块</th>
                <th>操作类型</th>
                <th>操作对象</th>
                <th>操作详情</th>
                <th>IP / 设备</th>
                <th>结果</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="settings-log-tbody">
              ${this.renderLogRows(this.logs)}
            </tbody>
          </table>
        </div>
      </section>
    `;
  },

  loadQaFieldMappingLogs() {
    if (typeof QAForcePass !== 'undefined') {
      const escape = value => String(value || '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
      for (const record of QAForcePass.records) {
        const entry={id:record.id,time:record.at,user:escape(record.actor),account:'—',module:'质量检查',action:'强制通过',target:`异常明细 ${record.rows.length} 条`,detail:escape(record.note || '未填写说明，已提供附件凭证') + `（附件 ${record.files.length} 个，可在详情查看）`,before:'待POS担当处理',after:'人工强制通过',ip:'本地演示',device:'浏览器',result:'成功'};
        const existing=this.logs.find(log=>log.id===record.id);
        if(existing) Object.assign(existing,entry); else this.logs.unshift(entry);
      }
    }

    try {
      const savedLogs = JSON.parse(localStorage.getItem('pos_demo_qa_field_mapping_logs_v1') || '[]');
      if (!Array.isArray(savedLogs)) return;
      const knownIds = new Set(this.logs.map((log) => log.id));
      this.logs.unshift(...savedLogs.filter((log) => !knownIds.has(log.id)));
    } catch (error) {
      // 日志本地存储不可用时不影响质量检查主流程。
    }
  },

  renderLogRows(logs) {
    return logs.map((log) => `
      <tr>
        <td><strong>${log.time}</strong></td>
        <td>
          <strong>${log.user}</strong>
          <span>${log.account}</span>
        </td>
        <td>${log.module}</td>
        <td><em class="settings-log-action ${this.getLogActionClass(log.action)}">${log.action}</em></td>
        <td>${log.target}</td>
        <td>${log.detail}</td>
        <td>
          <strong>${log.ip}</strong>
          <span>${log.device}</span>
        </td>
        <td><em class="settings-status ${log.result === '成功' ? 'enabled' : 'disabled'}">${log.result}</em></td>
        <td class="settings-row-actions">
          <button type="button" data-log-action="detail" data-log-id="${log.id}">详情</button>
        </td>
      </tr>
    `).join('');
  },

  getLogActionClass(action) {
    if (['登录', '退出'].includes(action)) return 'session';
    if (['修改', '编辑', '批量修改', '调整字段映射'].includes(action)) return 'edit';
    if (['驳回'].includes(action)) return 'reject';
    if (['导出'].includes(action)) return 'export';
    return 'view';
  },

  bindEvents() {
    this.bindDelegatedActionEvents();
    const route = Store.getState().currentView;
    if (route === 'settings-roles') {
      this.bindRoleEvents();
    } else if (route === 'settings-competitor-products') {
      this.bindCompetitorProductEvents();
    } else if (route === 'settings-system-names') {
      this.bindSystemNameEvents();
    } else if (route === 'settings-logs') {
      this.bindLogEvents();
      QAForcePass.db().then(async db => {
        QAForcePass.records = await new Promise((resolve,reject) => { const request=db.transaction('events').objectStore('events').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error); });
        db.close();this.loadQaFieldMappingLogs();
        if(Store.getState().currentView==='settings-logs') this.filterLogs();
      }).catch(()=>Dialog.toast('强制通过凭证读取失败，请刷新重试','error'));
    } else {
      this.bindUserEvents();
    }
  },

  bindDelegatedActionEvents() {
    if (this.actionDelegationBound) return;
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-user-action], [data-role-action], [data-competitor-action], [data-system-name-action], [data-log-action]');
      if (!button) return;
      if (button.dataset.userAction) {
        this.handleUserAction(button.dataset.userAction, button.dataset.userId);
      } else if (button.dataset.roleAction) {
        this.handleRoleAction(button.dataset.roleAction, button.dataset.roleId);
      } else if (button.dataset.competitorAction) {
        this.handleCompetitorProductAction(button.dataset.competitorAction, button.dataset.competitorId);
      } else if (button.dataset.systemNameAction) {
        this.handleSystemNameAction(button.dataset.systemNameAction, button.dataset.systemNameId);
      } else if (button.dataset.logAction) {
        this.openLogDetail(button.dataset.logId);
      }
    }, true);
    this.actionDelegationBound = true;
  },

  bindUserEvents() {
    document.getElementById('settings-new-user')?.addEventListener('click', () => this.openUserDialog());
    document.getElementById('settings-user-search')?.addEventListener('input', () => this.filterUsers());
    document.getElementById('settings-user-status')?.addEventListener('change', () => this.filterUsers());
    document.getElementById('settings-user-role')?.addEventListener('change', () => this.filterUsers());
  },

  bindRoleEvents() {
    document.getElementById('settings-new-role')?.addEventListener('click', () => this.openRoleDialog());
    document.getElementById('settings-role-search')?.addEventListener('input', () => this.filterRoles());
  },

  bindCompetitorProductEvents() {
    document.getElementById('settings-new-competitor')?.addEventListener('click', () => {
      if (this.ensureCompetitorPermission('新建')) this.openCompetitorProductDialog();
    });
    document.getElementById('settings-competitor-query')?.addEventListener('click', () => this.filterCompetitorProducts());
    document.getElementById('settings-competitor-search')?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.filterCompetitorProducts();
    });
    document.getElementById('settings-competitor-reset')?.addEventListener('click', () => {
      const input = document.getElementById('settings-competitor-search');
      if (input) input.value = '';
      this.filterCompetitorProducts();
    });
    document.getElementById('settings-competitor-import')?.addEventListener('click', () => {
      if (this.ensureCompetitorPermission('导入')) this.openCompetitorImportDialog();
    });
    document.getElementById('settings-competitor-export')?.addEventListener('click', () => {
      if (this.ensureCompetitorPermission('导出')) this.exportCompetitorProducts();
    });
    if (!this.competitorViewLogged) {
      this.competitorViewLogged = true;
      this.appendCompetitorProductLog('查看', '竞品产品列表', '查看竞品产品列表');
    }
  },

  filterCompetitorProducts() {
    const keyword = String(document.getElementById('settings-competitor-search')?.value || '').trim().toLowerCase();
    const rows = this.loadCompetitorProducts().filter((product) => !product.deleted && (!keyword || String(product.name).toLowerCase().includes(keyword)));
    const tbody = document.getElementById('settings-competitor-tbody');
    if (tbody) tbody.innerHTML = this.renderCompetitorProductRows(rows);
  },

  ensureCompetitorPermission(action) {
    if (this.hasCurrentPermission('系统设置', '竞品产品', action)) return true;
    this.appendCompetitorProductLog('权限拒绝', `竞品产品${action}`, `当前账号尝试执行无权限的${action}操作`, '-', '-', '失败');
    Dialog.toast(`当前账号无竞品产品${action}权限`, 'warning');
    return false;
  },

  downloadTextFile(content, fileName, type = 'text/csv;charset=utf-8;') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  downloadCompetitorProductTemplate() {
    if (!this.ensureCompetitorPermission('导入')) return;
    if (typeof XLSX === 'undefined') {
      Dialog.toast('Excel组件加载失败，请刷新页面后重试', 'error');
      return;
    }
    const worksheet = XLSX.utils.aoa_to_sheet([['产品名称']]);
    worksheet['!cols'] = [{ wch: 36 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '竞品产品');
    XLSX.writeFile(workbook, '竞品产品导入模板.xlsx');
    this.appendCompetitorProductLog('导出', '竞品产品导入模板', '下载竞品产品导入模板');
    Dialog.toast('导入模板下载成功');
  },

  openCompetitorImportDialog() {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    overlay.innerHTML = `
      <div class="settings-modal-backdrop">
        <form id="settings-competitor-import-form" class="settings-modal">
          <div class="settings-modal-head">
            <div><h3>导入竞品产品</h3><p>请先下载模板并按模板填写产品名称</p></div>
            <button type="button" class="settings-modal-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-6 space-y-4">
            <div class="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
              <div><strong class="block text-sm text-[#1d2129]">第一步：填写导入模板</strong><span class="mt-1 block text-xs text-[#86909c]">模板仅包含“产品名称”一列，请勿修改表头</span></div>
              <button id="settings-competitor-dialog-template" class="settings-table-tool-button bg-white" type="button"><i class="fa-solid fa-file-arrow-down"></i><span>下载模板</span></button>
            </div>
            <div class="rounded-xl border border-dashed border-gray-300 bg-[#f7f8fa] p-6 text-center">
              <input id="settings-competitor-dialog-file" class="hidden" type="file" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv">
              <i class="fa-solid fa-file-excel text-3xl text-emerald-600"></i>
              <strong class="mt-3 block text-sm text-[#1d2129]">第二步：选择填写完成的模板</strong>
              <span id="settings-competitor-dialog-file-name" class="mt-1 block text-xs text-[#86909c]">支持 .xlsx、.xls、.csv 文件</span>
              <button id="settings-competitor-dialog-choose" class="settings-secondary-button mt-4" type="button">选择文件</button>
            </div>
          </div>
          <div class="settings-modal-actions">
            <button type="button" class="settings-secondary-button settings-modal-cancel">取消</button>
            <button type="submit" class="settings-primary-button">开始导入</button>
          </div>
        </form>
      </div>`;
    this.bindModalClose(overlay);
    const fileInput = document.getElementById('settings-competitor-dialog-file');
    const fileName = document.getElementById('settings-competitor-dialog-file-name');
    document.getElementById('settings-competitor-dialog-template')?.addEventListener('click', () => this.downloadCompetitorProductTemplate());
    document.getElementById('settings-competitor-dialog-choose')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', () => {
      if (fileName) fileName.textContent = fileInput.files?.[0]?.name || '支持 .xlsx、.xls、.csv 文件';
    });
    document.getElementById('settings-competitor-import-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const file = fileInput?.files?.[0];
      if (!file) {
        Dialog.toast('请选择需要导入的模板文件', 'warning');
        return;
      }
      overlay.innerHTML = '';
      this.importCompetitorProducts(file);
    });
  },

  parseCompetitorCsv(text = '') {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    const source = String(text).replace(/^\uFEFF/, '');
    for (let index = 0; index < source.length; index += 1) {
      const char = source[index];
      if (char === '"') {
        if (quoted && source[index + 1] === '"') { field += '"'; index += 1; }
        else quoted = !quoted;
      } else if (char === ',' && !quoted) {
        row.push(field); field = '';
      } else if ((char === '\n' || char === '\r') && !quoted) {
        if (char === '\r' && source[index + 1] === '\n') index += 1;
        row.push(field); field = '';
        if (row.some((value) => String(value).trim())) rows.push(row);
        row = [];
      } else {
        field += char;
      }
    }
    row.push(field);
    if (row.some((value) => String(value).trim())) rows.push(row);
    return rows;
  },

  importCompetitorProducts(file) {
    if (!this.ensureCompetitorPermission('导入')) return;
    if (!/\.(xlsx|xls|csv)$/i.test(file.name || '')) {
      Dialog.toast('仅支持 .xlsx、.xls、.csv 文件', 'warning');
      this.appendCompetitorProductLog('导入', file.name || '竞品产品文件', '导入失败：文件格式不支持', '-', '-', '失败');
      return;
    }
    if (typeof XLSX === 'undefined') {
      Dialog.toast('Excel组件加载失败，请刷新页面后重试', 'error');
      this.appendCompetitorProductLog('导入', file.name || '竞品产品文件', '导入失败：Excel组件未加载', '-', '-', '失败');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      let rows = [];
      try {
        const workbook = XLSX.read(reader.result, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '', blankrows: false });
      } catch (error) {
        Dialog.toast('文件内容无法解析，请使用下载的模板', 'warning');
        this.appendCompetitorProductLog('导入', file.name, '导入失败：文件内容无法解析', '-', '-', '失败');
        return;
      }
      if (String(rows[0]?.[0] || '').trim() !== '产品名称') {
        Dialog.toast('模板表头不正确，请重新下载模板', 'warning');
        this.appendCompetitorProductLog('导入', file.name, '导入失败：模板表头不正确', '-', '-', '失败');
        return;
      }
      const existing = new Set(this.loadCompetitorProducts().filter((item) => !item.deleted).map((item) => String(item.name).trim().toLowerCase()));
      const names = [];
      let duplicateCount = 0;
      rows.slice(1).forEach((columns) => {
        const name = String(columns[0] || '').trim();
        if (!name) return;
        const normalized = name.toLowerCase();
        if (existing.has(normalized)) { duplicateCount += 1; return; }
        existing.add(normalized);
        names.push(name);
      });
      if (!names.length) {
        Dialog.toast(duplicateCount ? '没有可导入的新产品，重复数据已跳过' : '模板中没有产品数据', 'warning');
        this.appendCompetitorProductLog('导入', file.name, `导入未产生新数据，重复 ${duplicateCount} 条`, '-', '-', '失败');
        return;
      }
      const operator = Store.getState().userName || '-';
      const operationTime = this.getSettingsCurrentTime();
      names.reverse().forEach((name) => this.competitorProducts.unshift({ id: `competitor-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, recentOperator: operator, recentOperationTime: operationTime, deleted: false }));
      this.saveCompetitorProducts();
      this.appendCompetitorProductLog('导入', file.name, `导入竞品产品 ${names.length} 条，跳过重复 ${duplicateCount} 条`, '-', `新增：${names.join('、')}`);
      App.mountView('settings-competitor-products');
      Dialog.toast(`成功导入 ${names.length} 条${duplicateCount ? `，跳过重复 ${duplicateCount} 条` : ''}`);
    };
    reader.onerror = () => {
      Dialog.toast('文件读取失败，请重新选择', 'error');
      this.appendCompetitorProductLog('导入', file.name || '竞品产品文件', '导入失败：文件读取失败', '-', '-', '失败');
    };
    reader.readAsArrayBuffer(file);
  },

  exportCompetitorProducts() {
    const keyword = String(document.getElementById('settings-competitor-search')?.value || '').trim().toLowerCase();
    const rows = this.loadCompetitorProducts().filter((product) => !product.deleted && (!keyword || String(product.name).toLowerCase().includes(keyword)));
    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const content = ['产品名称,最近操作人,最近操作时间', ...rows.map((product) => [product.name, product.recentOperator, product.recentOperationTime].map(escapeCsv).join(','))].join('\n');
    this.downloadTextFile(`\uFEFF${content}`, '竞品产品.csv');
    this.appendCompetitorProductLog('导出', '竞品产品列表', `导出竞品产品 ${rows.length} 条`, '-', `导出 ${rows.length} 条`);
    Dialog.toast(`已导出 ${rows.length} 条竞品产品`);
  },

  bindLogEvents() {
    ['settings-log-range', 'settings-log-user', 'settings-log-module', 'settings-log-action'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', () => this.filterLogs());
    });
    document.getElementById('settings-log-keyword')?.addEventListener('input', () => this.filterLogs());
    document.getElementById('settings-log-reset')?.addEventListener('click', () => this.resetLogFilters());
    document.getElementById('settings-log-export')?.addEventListener('click', () => this.exportLogs());
  },

  filterUsers() {
    const keyword = document.getElementById('settings-user-search')?.value.trim().toLowerCase() || '';
    const status = document.getElementById('settings-user-status')?.value || '全部状态';
    const role = document.getElementById('settings-user-role')?.value || '全部角色';
    const rows = this.users.filter((user) => {
      const keywordMatch = !keyword || `${user.name} ${user.account} ${user.phone}`.toLowerCase().includes(keyword);
      const statusMatch = status === '全部状态' || user.status === status;
      const roleMatch = role === '全部角色' || user.role === role;
      return keywordMatch && statusMatch && roleMatch;
    });
    const tbody = document.getElementById('settings-user-tbody');
    if (tbody) tbody.innerHTML = this.renderUserRows(rows);
  },

  filterRoles() {
    const keyword = document.getElementById('settings-role-search')?.value.trim().toLowerCase() || '';
    const rows = this.roles.filter((role) => !keyword || `${role.name} ${role.description}`.toLowerCase().includes(keyword));
    const tbody = document.getElementById('settings-role-tbody');
    if (tbody) tbody.innerHTML = this.renderRoleRows(rows);
  },

  getFilteredLogs() {
    const user = document.getElementById('settings-log-user')?.value || '全部用户';
    const module = document.getElementById('settings-log-module')?.value || '全部模块';
    const action = document.getElementById('settings-log-action')?.value || '全部操作';
    const keyword = document.getElementById('settings-log-keyword')?.value.trim().toLowerCase() || '';
    return this.logs.filter((log) => {
      const userMatch = user === '全部用户' || log.user === user;
      const moduleMatch = module === '全部模块' || log.module === module;
      const actionMatch = action === '全部操作' || log.action === action;
      const keywordMatch = !keyword || `${log.user} ${log.account} ${log.module} ${log.action} ${log.target} ${log.detail} ${log.before} ${log.after}`.toLowerCase().includes(keyword);
      return userMatch && moduleMatch && actionMatch && keywordMatch;
    });
  },

  filterLogs() {
    const tbody = document.getElementById('settings-log-tbody');
    if (tbody) tbody.innerHTML = this.renderLogRows(this.getFilteredLogs());
  },

  resetLogFilters() {
    const defaults = {
      'settings-log-range': '今天',
      'settings-log-user': '全部用户',
      'settings-log-module': '全部模块',
      'settings-log-action': '全部操作',
      'settings-log-keyword': ''
    };
    Object.entries(defaults).forEach(([id, value]) => {
      const node = document.getElementById(id);
      if (node) node.value = value;
    });
    this.filterLogs();
  },

  handleUserAction(action, id) {
    const user = this.users.find((item) => item.id === id);
    if (!user) return;
    if (action === 'edit') {
      this.openUserDialog(user);
    } else if (action === 'toggle') {
      user.status = user.status === '启用' ? '停用' : '启用';
      App.mountView('settings-users');
    } else if (action === 'reset') {
      Dialog.toast(`${user.name} 密码已重置为初始密码`);
    } else if (action === 'delete') {
      Dialog.show({
        title: '确认删除用户',
        content: `
          <div class="space-y-2">
            <p>删除后该用户将无法登录系统，且不会出现在用户列表中。</p>
            <p class="font-semibold text-slate-800">${user.name}（${user.account}）</p>
          </div>
        `,
        confirmText: '确认删除',
        cancelText: '取消',
        onConfirm: () => {
          this.users = this.users.filter((item) => item.id !== id);
          if (this.selectedUserId === id) this.selectedUserId = this.users[0]?.id || null;
          App.mountView('settings-users');
          Dialog.toast('用户已删除');
        }
      });
    }
  },

  handleRoleAction(action, id) {
    const role = this.roles.find((item) => item.id === id);
    if (!role) return;
    if (action === 'edit') {
      this.openRoleDialog(role);
    } else if (action === 'delete') {
      this.roles = this.roles.filter((item) => item.id !== id);
      App.mountView('settings-roles');
    }
  },

  handleCompetitorProductAction(action, id) {
    const product = this.loadCompetitorProducts().find((item) => item.id === id && !item.deleted);
    if (!product) return;
    if (action === 'edit') {
      if (this.ensureCompetitorPermission('编辑')) this.openCompetitorProductDialog(product);
      return;
    }
    if (action !== 'delete' || !this.ensureCompetitorPermission('删除')) return;
    Dialog.show({
      title: '确认删除竞品产品',
      content: `<div class="space-y-2"><p>确认删除竞品产品“${this.escapeHtml(product.name)}”吗？</p><p class="text-sm text-[#86909c]">删除后将不再出现在竞品产品列表中。</p></div>`,
      confirmText: '确认删除',
      cancelText: '取消',
      onConfirm: () => {
        const operator = Store.getState().userName || '-';
        const operationTime = this.getSettingsCurrentTime();
        product.deleted = true;
        product.recentOperator = operator;
        product.recentOperationTime = operationTime;
        this.saveCompetitorProducts();
        this.appendCompetitorProductLog('删除', `竞品产品 ${product.name}`, `删除竞品产品“${product.name}”`, `产品名称：${product.name}`, '已删除');
        App.mountView('settings-competitor-products');
        Dialog.toast('竞品产品删除成功');
      }
    });
  },

  openCompetitorProductDialog(product = null) {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const editing = Boolean(product);
    overlay.innerHTML = `
      <div class="settings-modal-backdrop">
        <form id="settings-competitor-form" class="settings-modal">
          <div class="settings-modal-head">
            <div><h3>${editing ? '编辑竞品产品' : '新建竞品产品'}</h3><p>维护非好丽友产品名称</p></div>
            <button type="button" class="settings-modal-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="settings-form-grid">
            <label class="span-2"><span class="settings-label-title">产品名称 <em>*</em></span><input name="name" maxlength="100" value="${this.escapeHtml(product?.name || '')}" placeholder="请输入产品名称" required autofocus></label>
          </div>
          <div class="settings-modal-actions">
            <button type="button" class="settings-secondary-button settings-modal-cancel">取消</button>
            <button type="submit" class="settings-primary-button">保存</button>
          </div>
        </form>
      </div>`;
    this.bindModalClose(overlay);
    document.getElementById('settings-competitor-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const name = String(new FormData(form).get('name') || '').trim();
      if (!name) {
        Dialog.toast('请输入产品名称', 'warning');
        form.elements.name?.focus();
        return;
      }
      const duplicated = this.loadCompetitorProducts().some((item) => !item.deleted && item.id !== product?.id && String(item.name).trim().toLowerCase() === name.toLowerCase());
      if (duplicated) {
        Dialog.toast('产品名称已存在，请勿重复添加', 'warning');
        form.elements.name?.focus();
        return;
      }
      const operator = Store.getState().userName || '-';
      const operationTime = this.getSettingsCurrentTime();
      if (editing) {
        const beforeName = product.name;
        product.name = name;
        product.recentOperator = operator;
        product.recentOperationTime = operationTime;
        this.appendCompetitorProductLog('编辑', `竞品产品 ${name}`, `修改竞品产品名称`, `产品名称：${beforeName}`, `产品名称：${name}`);
      } else {
        this.competitorProducts.unshift({ id: `competitor-${Date.now()}`, name, recentOperator: operator, recentOperationTime: operationTime, deleted: false });
        this.appendCompetitorProductLog('新建', `竞品产品 ${name}`, `新建竞品产品“${name}”`, '-', `产品名称：${name}`);
      }
      this.saveCompetitorProducts();
      overlay.innerHTML = '';
      App.mountView('settings-competitor-products');
      Dialog.toast(editing ? '竞品产品修改成功' : '竞品产品创建成功');
    });
  },

  openLogDetail(id) {
    const log = this.logs.find((item) => item.id === id);
    const overlay = document.getElementById('overlay-container');
    if (!log || !overlay) return;
    overlay.innerHTML = `
      <div class="settings-log-detail-backdrop">
        <aside class="settings-log-detail">
          <div class="settings-log-detail-head">
            <div>
              <h3>日志详情</h3>
              <p>${log.id}</p>
            </div>
            <button type="button" class="settings-modal-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <dl class="settings-log-detail-list">
            <div><dt>时间</dt><dd>${log.time}</dd></div>
            <div><dt>用户</dt><dd>${log.user}（${log.account}）</dd></div>
            <div><dt>模块</dt><dd>${log.module}</dd></div>
            <div><dt>操作类型</dt><dd>${log.action}</dd></div>
            <div><dt>操作对象</dt><dd>${log.target}</dd></div>
            <div><dt>操作详情</dt><dd>${log.detail}</dd></div>
            <div><dt>IP / 设备</dt><dd>${log.ip} / ${log.device}</dd></div>
            <div><dt>结果</dt><dd>${log.result}</dd></div>
          </dl>
          <div class="settings-log-change-card">
            <strong>变更前</strong>
            <p>${log.before ?? '—'}</p>
          </div>
          <div class="settings-log-change-card after">
            <strong>变更后</strong>
            <p>${log.after ?? '—'}</p>
          </div>
        </aside>
      </div>
    `;
    const record=QAForcePass.records.find(item=>item.id===id);
    if(record) {
      const list=overlay.querySelector('.settings-log-detail-list');
      const section=document.createElement('div');
      const title=document.createElement('dt');title.textContent='通过说明';
      const note=document.createElement('dd');note.style.whiteSpace='pre-wrap';note.textContent=record.note||'未填写说明，已提供附件凭证';section.append(title,note);list.append(section);
      const attachments=document.createElement('div');const heading=document.createElement('dt');heading.textContent=`附件凭证（${record.files.length}）`;attachments.append(heading);
      record.files.forEach(file=>{
        const item=document.createElement('dd');item.style.marginBottom='12px';const name=document.createElement('p');name.textContent=`${file.name} · ${(file.size/1024).toFixed(1)} KB`;item.append(name);
        const previewable=/\.(png|jpe?g|pdf|docx|xlsx)$/i.test(file.name);
        if(previewable){const preview=document.createElement('button');preview.className='text-brand mr-3';preview.textContent='预览';preview.onclick=()=>this.previewForceAttachment(file);item.append(preview);}
        const download=document.createElement('button');download.className='text-brand';download.textContent='下载';download.onclick=()=>{const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};item.append(download);attachments.append(item);
      });list.append(attachments);
      const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=`关联数据（${record.rows.length}条）`;details.append(summary);
      record.rows.forEach(row=>{const line=document.createElement('p');line.textContent=`${row.storeName||'—'}（${row.storeCode||'—'}） · ${row.productName||'—'}`;details.append(line);});list.append(details);
    }
    const close = () => {
      overlay.innerHTML = '';
    };
    overlay.querySelector('.settings-modal-close')?.addEventListener('click', close);
    overlay.querySelector('.settings-log-detail-backdrop')?.addEventListener('click', (event) => {
      if (event.target.classList.contains('settings-log-detail-backdrop')) close();
    });
  },

  async readEvidenceZipXml(file, path) {
    const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);
    let end=bytes.length-22;const lower=Math.max(0,bytes.length-65557);
    while(end>=lower&&v.getUint32(end,true)!==0x06054b50)end--;
    if(end<lower)throw new Error('无法读取文件');
    let pos=v.getUint32(end+16,true);
    for(let i=0;i<v.getUint16(end+10,true);i++) {
      const length=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true);
      if(new TextDecoder().decode(bytes.slice(pos+46,pos+46+length))===path){
        if(v.getUint32(pos+24,true)>10*1024*1024)throw new Error('内容过大，请下载查看');
        const offset=v.getUint32(pos+42,true),start=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);
        const blob=new Blob([bytes.slice(start,start+v.getUint32(pos+20,true))]);
        const method=v.getUint16(pos+10,true);if(method!==0&&method!==8)throw new Error('不支持此文件格式');
        return method===0?await blob.text():await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }pos+=46+length+extra+comment;
    }return '';
  },

  async previewForceAttachment(file) {
    const dialog=QAForcePass.dialog('附件预览');
    dialog.style.width='min(1000px,calc(100vw - 32px))';
    const body=dialog.querySelector('section');const name=document.createElement('p');name.textContent=file.name;body.append(name);
    if (/\.xlsx$/i.test(file.name)) {
      name.textContent=file.name+'（数据预览，每张工作表最多显示200行；完整内容请下载）';
      try {
        const parse=xml=>new DOMParser().parseFromString(xml,'application/xml');
        const workbook=parse(await this.readEvidenceZipXml(file,'xl/workbook.xml'));
        const relations=parse(await this.readEvidenceZipXml(file,'xl/_rels/workbook.xml.rels'));
        const strings=parse(await this.readEvidenceZipXml(file,'xl/sharedStrings.xml'));
        const shared=[...strings.getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join(''));
        for(const sheet of workbook.getElementsByTagName('sheet')){
          const relation=[...relations.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===sheet.getAttribute('r:id'));
          const target=relation?.getAttribute('Target');if(!target)continue;
          const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
          const xml=parse(await this.readEvidenceZipXml(file,path));const title=document.createElement('h4');title.textContent=sheet.getAttribute('name');body.append(title);
          const table=document.createElement('table');table.style.cssText='border-collapse:collapse;min-width:100%;font-size:12px';
          for(const row of [...xml.getElementsByTagName('row')].slice(0,200)){
            const tr=document.createElement('tr');let column=0;
            for(const cell of row.getElementsByTagName('c')){
              const letters=(cell.getAttribute('r')||'').replace(/[0-9]/g,'');let index=0;for(const letter of letters)index=index*26+letter.charCodeAt(0)-64;
              if(index>100)continue;while(column<index-1){tr.append(document.createElement('td'));column++;}
              const td=document.createElement('td');const value=cell.getElementsByTagName('v')[0]?.textContent||'';
              td.textContent=cell.getAttribute('t')==='s'?(shared[Number(value)]||''):cell.getAttribute('t')==='inlineStr'?[...cell.getElementsByTagName('t')].map(t=>t.textContent).join(''):value;
              td.style.cssText='border:1px solid #e5e7eb;padding:6px;white-space:pre-wrap;min-width:70px';tr.append(td);column++;
            }table.append(tr);
          }body.append(table);
        }
      }catch(error){const p=document.createElement('p');p.textContent='预览失败：'+error.message;body.append(p);}return;
    }
    if (/\.docx$/i.test(file.name)) {
      name.textContent=file.name+'（正文预览，原始排版请下载查看）';
      try {
        const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);
        let end=bytes.length-22;
        while(end>=Math.max(0,bytes.length-65557)&&view.getUint32(end,true)!==0x06054b50)end--;
        if(end<Math.max(0,bytes.length-65557))throw new Error('文件格式不支持');
        let pos=view.getUint32(end+16,true),xml='';
        const count=view.getUint16(end+10,true);
        for(let i=0;i<count;i++) {
          if(view.getUint32(pos,true)!==0x02014b50)break;
          const method=view.getUint16(pos+10,true),size=view.getUint32(pos+20,true),expanded=view.getUint32(pos+24,true),len=view.getUint16(pos+28,true),extra=view.getUint16(pos+30,true),comment=view.getUint16(pos+32,true),offset=view.getUint32(pos+42,true);
          const entry=new TextDecoder().decode(bytes.slice(pos+46,pos+46+len));
          if(entry==='word/document.xml') {
            if(expanded>10*1024*1024)throw new Error('文档正文过大，请下载查看');
            const start=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true);
            const blob=new Blob([bytes.slice(start,start+size)]);
            if(method!==0&&method!==8)throw new Error('不支持此压缩格式');
            xml=method===0?await blob.text():await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();break;
          }
          pos+=46+len+extra+comment;
        }
        if(!xml)throw new Error('未找到可预览正文');
        const doc=new DOMParser().parseFromString(xml,'application/xml');
        for(const paragraph of doc.getElementsByTagNameNS('*','p')) {
          const text=[...paragraph.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('');
          const p=document.createElement('p');p.textContent=text;body.append(p);
        }
      } catch(error) {const message=document.createElement('p');message.textContent='预览失败：'+error.message+'，请下载原文件查看。';body.append(message);}
      return;
    }
    const url=URL.createObjectURL(file);const pdf=/\.pdf$/i.test(file.name);
    const preview=document.createElement(pdf?'iframe':'img');preview.src=url;
    if(pdf){preview.title=file.name;preview.style.cssText='width:100%;height:58vh;border:0';}else{preview.alt=file.name;preview.style.cssText='max-width:100%;height:auto;display:block;margin:auto';}
    preview.onerror=()=>{name.textContent='附件预览失败，请关闭预览后重试或下载文件';};body.append(preview);
    dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
  },

  exportLogs() {
    const rows = this.getFilteredLogs();
    const headers = ['时间', '用户', '账号', '模块', '操作类型', '操作对象', '操作详情', '变更前', '变更后', 'IP', '设备', '结果'];
    const csvRows = [
      headers.join(','),
      ...rows.map((log) => [
        log.time,
        log.user,
        log.account,
        log.module,
        log.action,
        log.target,
        log.detail,
        log.before,
        log.after,
        log.ip,
        log.device,
        log.result
      ].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    ];
    const blob = new Blob([`\uFEFF${csvRows.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '系统日志.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    Dialog.toast(`已导出 ${rows.length} 条系统日志`);
  },

  openUserDialog(user = null) {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const editing = Boolean(user);
    overlay.innerHTML = `
      <div class="settings-modal-backdrop">
        <form id="settings-user-form" class="settings-modal">
          <div class="settings-modal-head">
            <div>
              <h3>${editing ? '编辑用户' : '新建用户'}</h3>
              <p>设置账号、密码和所属角色，权限自动继承角色配置</p>
            </div>
            <button type="button" class="settings-modal-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="settings-form-grid">
            <label><span class="settings-label-title">用户姓名 <em>*</em></span><input name="name" value="${user?.name || ''}" required></label>
            <label><span class="settings-label-title">登录账号 <em>*</em></span><input name="account" value="${user?.account || ''}" required></label>
            <label><span class="settings-label-title">初始密码 <em>*</em></span><input name="password" type="password" value="${editing ? '******' : ''}" required></label>
            <label><span class="settings-label-title">邮箱 <em>*</em></span><input name="phone" value="${user?.phone || ''}" required></label>
            <label><span class="settings-label-title">分配角色 <em>*</em></span><select name="role" required>${this.roles.map((role) => `<option ${user?.role === role.name ? 'selected' : ''}>${role.name}</option>`).join('')}</select></label>
            <label><span class="settings-label-title">账号状态 <em>*</em></span><select name="status" required><option ${user?.status === '启用' ? 'selected' : ''}>启用</option><option ${user?.status === '停用' ? 'selected' : ''}>停用</option></select></label>
          </div>
          <div class="settings-modal-actions">
            <button type="button" class="settings-secondary-button settings-modal-cancel">取消</button>
            <button type="submit" class="settings-primary-button">保存用户</button>
          </div>
        </form>
      </div>
    `;
    this.bindModalClose(overlay);
    document.getElementById('settings-user-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      const data = new FormData(event.currentTarget);
      const requiredFields = [
        ['name', '用户姓名'],
        ['account', '登录账号'],
        ['password', '初始密码'],
        ['phone', '邮箱'],
        ['role', '分配角色'],
        ['status', '账号状态']
      ];
      const missing = requiredFields.find(([key]) => !String(data.get(key) || '').trim());
      if (missing) {
        Dialog.toast(`请填写${missing[1]}`, 'error');
        event.currentTarget.querySelector(`[name="${missing[0]}"]`)?.focus();
        return;
      }
      const nextUser = {
        id: user?.id || `u-${Date.now()}`,
        name: data.get('name'),
        account: data.get('account'),
        phone: data.get('phone') || '-',
        role: data.get('role'),
        status: data.get('status'),
        lastLogin: user?.lastLogin || '尚未登录'
      };
      if (editing) {
        Object.assign(user, nextUser);
      } else {
        this.users.unshift(nextUser);
        this.selectedUserId = nextUser.id;
      }
      overlay.innerHTML = '';
      App.mountView('settings-users');
    });
  },

  renderPermissionTree(role) {
    const renderStatusRow = (module, child, status, childIndex, statusIndex) => {
      const childKey = `${module.group}/${child.name}`;
      const statusKey = `${childKey}/${status.name}`;
      return `
        <div class="settings-permission-row">
          <strong>${childIndex === 0 && statusIndex === 0 ? `<label class="settings-permission-select-label"><input type="checkbox" data-permission-select-scope="module" data-permission-module="${module.group}"><span>${module.group}</span><small data-permission-count-module="${module.group}"></small></label>` : ''}</strong>
          <span class="settings-permission-child">${statusIndex === 0 ? `<label class="settings-permission-select-label"><input type="checkbox" data-permission-select-scope="child" data-permission-module="${module.group}" data-permission-child="${childKey}"><span>${child.name}</span></label>` : ''}</span>
          <span class="settings-permission-status"><label class="settings-permission-select-label"><input type="checkbox" data-permission-select-scope="status" data-permission-module="${module.group}" data-permission-child="${childKey}" data-permission-status="${statusKey}"><span>${status.name}</span></label></span>
          <div>${status.actions.map((action) => {
            const value = `${statusKey}:${action}`;
            return `<label class="settings-permission-option" data-permission-action="${action}"><input type="checkbox" name="functions" value="${value}" data-permission-action="${action}" data-permission-module="${module.group}" data-permission-child="${childKey}" data-permission-status="${statusKey}" ${this.roleHasPermission(role, value) ? 'checked' : ''}>${action}</label>`;
          }).join('')}</div>
        </div>`;
    };
    return `
      <div class="settings-permission-toolbar">
        <div>
          <strong>功能权限</strong>
          <span id="settings-permission-summary" aria-live="polite">已选 0 / 0</span>
        </div>
        <label class="settings-permission-filter"><input type="checkbox" id="settings-permission-selected-only"><span>仅查看已选权限</span></label>
      </div>
      <div class="settings-permission-tree">
        <div class="settings-permission-head">
          <span>模块</span>
          <span>二级目录</span>
          <span>状态页签</span>
          <label class="settings-permission-select-label settings-permission-select-all"><input type="checkbox" data-permission-select-scope="all"><span>功能权限 <em class="text-red-500 not-italic">*</em></span></label>
        </div>
        ${this.modules.map((module) => module.children.map((child, childIndex) => child.statuses?.length
          ? child.statuses.map((status, statusIndex) => renderStatusRow(module, child, status, childIndex, statusIndex)).join('')
          : `
          <div class="settings-permission-row">
            <strong>${childIndex === 0 ? `<label class="settings-permission-select-label"><input type="checkbox" data-permission-select-scope="module" data-permission-module="${module.group}"><span>${module.group}</span><small data-permission-count-module="${module.group}"></small></label>` : ''}</strong>
            <span class="settings-permission-child"><label class="settings-permission-select-label"><input type="checkbox" data-permission-select-scope="child" data-permission-module="${module.group}" data-permission-child="${module.group}/${child.name}"><span>${child.name}</span></label></span>
            <span class="settings-permission-status">—</span>
            <div>
              ${child.actions.map((action) => {
                const value = `${module.group}/${child.name}:${action}`;
                return `
                  <label class="settings-permission-option" data-permission-action="${action}"><input type="checkbox" name="functions" value="${value}" data-permission-action="${action}" data-permission-module="${module.group}" data-permission-child="${module.group}/${child.name}" ${this.roleHasPermission(role, value) ? 'checked' : ''}>${action}</label>
                `;
              }).join('')}
            </div>
          </div>`).join('')).join('')}
      </div>
    `;
  },

  getPermissionFunctionInputs() {
    return [...document.querySelectorAll('#settings-role-form input[name="functions"]')];
  },

  getPermissionInputsForController(controller) {
    const scope = controller?.dataset.permissionSelectScope;
    const moduleName = controller?.dataset.permissionModule;
    const childName = controller?.dataset.permissionChild;
    const statusName = controller?.dataset.permissionStatus;
    return this.getPermissionFunctionInputs().filter((input) => {
      if (scope === 'module') return input.dataset.permissionModule === moduleName;
      if (scope === 'child') return input.dataset.permissionChild === childName;
      if (scope === 'status') return input.dataset.permissionStatus === statusName;
      return scope === 'all';
    });
  },

  syncPermissionSelectAllState() {
    document.querySelectorAll('#settings-role-form [data-permission-select-scope]').forEach((controller) => {
      const inputs = this.getPermissionInputsForController(controller).filter((input) => !input.disabled);
      const checkedCount = inputs.filter((input) => input.checked).length;
      controller.checked = inputs.length > 0 && checkedCount === inputs.length;
      controller.indeterminate = checkedCount > 0 && checkedCount < inputs.length;
      controller.disabled = inputs.length === 0;
    });
    this.updatePermissionSummary();
  },

  updatePermissionSummary() {
    const inputs = this.getPermissionFunctionInputs().filter((input) => !input.disabled);
    const checkedCount = inputs.filter((input) => input.checked).length;
    const summary = document.getElementById('settings-permission-summary');
    if (summary) summary.textContent = `已选 ${checkedCount} / ${inputs.length}`;
    document.querySelectorAll('[data-permission-count-module]').forEach((count) => {
      const moduleInputs = inputs.filter((input) => input.dataset.permissionModule === count.dataset.permissionCountModule);
      count.textContent = `${moduleInputs.filter((input) => input.checked).length}/${moduleInputs.length}`;
    });
    if (document.getElementById('settings-permission-selected-only')?.checked) {
      document.querySelectorAll('#settings-role-form .settings-permission-row').forEach((row) => {
        row.classList.toggle('hidden', !row.querySelector('input[name="functions"]:checked'));
      });
    }
  },

  bindPermissionFilter() {
    document.getElementById('settings-permission-selected-only')?.addEventListener('change', (event) => {
      document.querySelectorAll('#settings-role-form .settings-permission-row').forEach((row) => {
        row.classList.toggle('hidden', event.target.checked && !row.querySelector('input[name="functions"]:checked'));
      });
    });
  },

  bindPermissionSelectAllEvents() {
    const tree = document.querySelector('#settings-role-form .settings-permission-tree');
    if (!tree) return;
    tree.addEventListener('change', (event) => {
      const controller = event.target.closest('[data-permission-select-scope]');
      if (controller) {
        this.getPermissionInputsForController(controller).forEach((input) => {
          if (!input.disabled) input.checked = controller.checked;
        });
        this.syncPermissionSelectAllState();
        return;
      }

      const permission = event.target.closest('input[name="functions"]');
      if (!permission) return;
      const siblings = this.getPermissionFunctionInputs().filter((input) => permission.dataset.permissionStatus
        ? input.dataset.permissionStatus === permission.dataset.permissionStatus
        : input.dataset.permissionChild === permission.dataset.permissionChild);
      const viewPermission = siblings.find((input) => input.dataset.permissionAction === '查看');
      if (permission.dataset.permissionAction !== '查看' && permission.checked && viewPermission && !viewPermission.disabled) {
        viewPermission.checked = true;
      }
      if (permission.dataset.permissionAction === '查看' && !permission.checked) {
        siblings.forEach((input) => { if (input !== permission && !input.disabled) input.checked = false; });
      }
      this.syncPermissionSelectAllState();
    });
    this.syncPermissionSelectAllState();
  },

  syncRejectPermissionByDataScope() {
    document.querySelectorAll('#settings-role-form input[name="functions"][data-permission-action="驳回"]').forEach((input) => {
      const label = input.closest('.settings-permission-option');
      input.disabled = false;
      label?.classList.remove('is-disabled');
      if (label) {
        label.title = '';
        label.setAttribute('aria-disabled', 'false');
      }
    });
    this.syncPermissionSelectAllState();
  },

  openRoleDialog(role = null) {
    const overlay = document.getElementById('overlay-container');
    if (!overlay) return;
    const editing = Boolean(role);
    const selectedScopeType = role?.dataScope === '全部数据' ? '全部数据' : '按组织范围';
    const selectedScopeValues = role?.dataScopeValue
      ? role.dataScopeValue.split('、').map((item) => item.trim()).filter(Boolean)
      : [];
    overlay.innerHTML = `
      <div class="settings-modal-backdrop">
        <form id="settings-role-form" class="settings-modal wide">
          <div class="settings-modal-head">
            <div>
              <h3>${editing ? '编辑角色' : '新建角色'}</h3>
              <p>配置功能权限和默认数据权限</p>
            </div>
            <button type="button" class="settings-modal-close" aria-label="关闭"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="settings-form-grid settings-role-form-grid">
            <label><span class="settings-label-title">角色名称 <em>*</em></span><input name="name" value="${this.escapeHtml(role?.name || '')}" required></label>
            <label>
              <span class="settings-label-title">角色说明</span>
              <input name="description" value="${this.escapeHtml(role?.description || '')}" maxlength="100" placeholder="请输入该角色的职责和使用范围（选填）">
            </label>
            <label class="settings-data-permission">
              <span class="settings-label-with-help">
                <span class="settings-label-title">数据权限 <em>*</em></span>
                <span class="settings-help-wrap">
                  <button class="settings-help-button" type="button" aria-label="数据权限说明">?</button>
                  <span class="settings-help-popover">
                    ${this.renderScopeRuleGrid()}
                  </span>
                </span>
              </span>
              <select name="dataScope" id="settings-role-scope-type" required>
                ${['全部数据', '按组织范围'].map((item) => `<option ${selectedScopeType === item ? 'selected' : ''}>${item}</option>`).join('')}
              </select>
              <div id="settings-role-org-scope" class="settings-org-scope ${selectedScopeType === '全部数据' ? 'hidden' : ''}">
                ${this.renderRoleOrgDropdown(selectedScopeValues)}
              </div>
            </label>
          </div>
          ${this.renderPermissionTree(role)}
          <div class="settings-modal-actions">
            <button type="button" class="settings-secondary-button settings-modal-cancel">取消</button>
            <button type="submit" class="settings-primary-button">保存角色</button>
          </div>
        </form>
      </div>
    `;
    this.bindModalClose(overlay);
    document.getElementById('settings-role-scope-type')?.addEventListener('change', (event) => {
      document.getElementById('settings-role-org-scope')?.classList.toggle('hidden', event.target.value === '全部数据');
      this.syncRejectPermissionByDataScope();
    });
    document.getElementById('settings-org-scope-trigger')?.addEventListener('click', () => {
      document.getElementById('settings-org-scope-dropdown')?.classList.toggle('open');
    });
    document.getElementById('settings-org-scope-dropdown')?.addEventListener('click', (event) => {
      event.stopPropagation();
    });
    document.addEventListener('click', (event) => {
      const dropdown = document.getElementById('settings-org-scope-dropdown');
      if (!dropdown || dropdown.contains(event.target)) return;
      dropdown.classList.remove('open');
    });
    document.querySelector('.settings-org-dropdown-menu')?.addEventListener('change', (event) => {
      const input = event.target.closest('input[type="checkbox"]');
      if (!input) return;
      if (input.dataset.orgType === 'all') {
        document.querySelectorAll('.settings-org-tree input[data-org-type="team"], .settings-org-tree input[data-org-type="region"], .settings-org-tree input[data-org-type="office"]').forEach((item) => {
          item.checked = input.checked;
          item.indeterminate = false;
        });
        this.syncRoleOrgTree();
        return;
      }
      if (input.dataset.orgType === 'team') {
        const team = input.value;
        document.querySelectorAll(`input[data-org-type="region"][data-team="${team}"], input[data-org-type="office"][data-team="${team}"]`).forEach((child) => {
          child.checked = input.checked;
          child.indeterminate = false;
        });
        this.activateRoleOrgTeam(team);
      }
      if (input.dataset.orgType === 'region') {
        const region = input.value;
        document.querySelectorAll(`input[data-org-type="office"][data-region="${region}"]`).forEach((office) => {
          office.checked = input.checked;
        });
        this.activateRoleOrgRegion(region);
      }
      this.syncRoleOrgTree();
    });
    document.querySelector('.settings-org-tree')?.addEventListener('click', (event) => {
      const row = event.target.closest('.settings-org-nav-row');
      if (!row || event.target.closest('input[type="checkbox"]')) return;
      event.preventDefault();
      event.stopPropagation();
      if (row.dataset.team && !row.dataset.region) this.activateRoleOrgTeam(row.dataset.team);
      if (row.dataset.region) this.activateRoleOrgRegion(row.dataset.region);
    });
    this.syncRoleOrgTree();
    this.syncRejectPermissionByDataScope();
    this.bindPermissionSelectAllEvents();
    this.bindPermissionFilter();
    document.getElementById('settings-role-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const dataScope = data.get('dataScope');
      const roleName = String(data.get('name') || '').trim();
      const roleDescription = String(data.get('description') || '').trim();
      if (!roleName) {
        Dialog.toast('请输入角色名称', 'warning');
        event.currentTarget.elements.name?.focus();
        return;
      }
      const functionValues = data.getAll('functions');
      const selectedOrgValues = this.getSelectedRoleOrgValues();
      if (dataScope === '按组织范围' && selectedOrgValues.length === 0) {
        Dialog.toast('请选择至少一个营业Team、区域或营业所', 'warning');
        return;
      }
      if (functionValues.length === 0) {
        Dialog.toast('请至少选择一项功能权限', 'warning');
        event.currentTarget.querySelector('input[name="functions"]')?.focus();
        return;
      }
      const nextRole = {
        id: role?.id || `r-${Date.now()}`,
        name: roleName,
        description: roleDescription,
        functions: [...new Set(functionValues)],
        dataScope,
        dataScopeValue: dataScope === '全部数据' ? '全部区域' : selectedOrgValues.join('、'),
        users: role?.users || 0,
        status: role?.status || '启用'
      };
      if (editing) {
        Object.assign(role, nextRole);
      } else {
        this.roles.unshift(nextRole);
      }
      overlay.innerHTML = '';
      App.mountView('settings-roles');
    });
  },

  renderRoleOrgDropdown(selectedValues = []) {
    return `
      <div id="settings-org-scope-dropdown" class="settings-org-dropdown">
        <button type="button" id="settings-org-scope-trigger" class="settings-org-dropdown-trigger">
          <span id="settings-org-dropdown-summary" class="settings-org-dropdown-summary">请选择组织范围</span>
          <i class="fa-solid fa-chevron-down"></i>
        </button>
        <div class="settings-org-dropdown-menu">
          <div class="settings-org-dropdown-tools">
            <label>
              <input type="checkbox" data-org-type="all">
              <span>全选</span>
            </label>
            <small>按营业Team、区域、营业所三级选择</small>
          </div>
          <div class="settings-org-tree">
            ${this.renderRoleOrgTree(selectedValues)}
          </div>
        </div>
      </div>
    `;
  },

  renderRoleOrgTree(selectedValues = []) {
    const selected = new Set(selectedValues);
    const teams = Object.entries(this.orgTree);
    let activeTeam = teams.find(([team, regions]) => selected.has(team) || selected.has(team.replace('Team', ' Team')) || Object.entries(regions).some(([region, offices]) => selected.has(region) || offices.some((office) => selected.has(office))))?.[0] || teams[0]?.[0];
    let activeRegion = Object.keys(this.orgTree[activeTeam] || {}).find((region) => selected.has(region) || (this.orgTree[activeTeam][region] || []).some((office) => selected.has(office))) || Object.keys(this.orgTree[activeTeam] || {})[0];
    const teamColumn = teams.map(([team, regions]) => {
      const allOffices = Object.values(regions).flat();
      const checked = selected.has(team) || selected.has(team.replace('Team', ' Team'));
      const partial = !checked && (Object.keys(regions).some((region) => selected.has(region)) || allOffices.some((office) => selected.has(office)));
      return `<div class="settings-org-nav-row ${team === activeTeam ? 'is-current' : ''}" data-team="${team}"><input type="checkbox" data-org-type="team" value="${team}" ${checked ? 'checked' : ''} ${partial ? 'data-initial-partial="true"' : ''}><span><i class="fa-regular fa-folder text-blue-300"></i>${team}</span><i class="fa-solid fa-chevron-right"></i></div>`;
    }).join('');
    const regionColumn = teams.flatMap(([team, regions]) => Object.entries(regions).map(([region, offices]) => {
      const teamChecked = selected.has(team) || selected.has(team.replace('Team', ' Team'));
      const checked = teamChecked || selected.has(region);
      const partial = !checked && offices.some((office) => selected.has(office));
      return `<div class="settings-org-region-group ${team === activeTeam ? '' : 'hidden'}" data-team-group="${team}"><div class="settings-org-nav-row ${region === activeRegion ? 'is-current' : ''}" data-team="${team}" data-region="${region}"><input type="checkbox" data-org-type="region" data-team="${team}" value="${region}" ${checked ? 'checked' : ''} ${partial ? 'data-initial-partial="true"' : ''}><span><i class="fa-regular fa-folder text-blue-300"></i>${region}</span><i class="fa-solid fa-chevron-right"></i></div></div>`;
    })).join('');
    const officeColumn = teams.flatMap(([team, regions]) => Object.entries(regions).map(([region, offices]) => {
      const parentChecked = selected.has(team) || selected.has(team.replace('Team', ' Team')) || selected.has(region);
      return `<div class="settings-org-office-group ${(team === activeTeam && region === activeRegion) ? '' : 'hidden'}" data-office-group="${region}">${offices.map((office) => `<label class="settings-org-office-row"><input type="checkbox" data-org-type="office" data-team="${team}" data-region="${region}" value="${office}" ${(parentChecked || selected.has(office)) ? 'checked' : ''}><span>${office}</span></label>`).join('')}</div>`;
    })).join('');
    return `<div class="settings-org-column settings-org-team-column"><strong>营业Team</strong>${teamColumn}</div><div class="settings-org-column settings-org-region-column"><strong>区域</strong>${regionColumn}</div><div class="settings-org-column settings-org-office-column"><strong>营业所</strong>${officeColumn}</div>`;
  },

  activateRoleOrgTeam(team) {
    document.querySelectorAll('.settings-org-team-column .settings-org-nav-row').forEach((row) => row.classList.toggle('is-current', row.dataset.team === team));
    document.querySelectorAll('.settings-org-region-group').forEach((group) => group.classList.toggle('hidden', group.dataset.teamGroup !== team));
    const firstRegionRow = document.querySelector(`.settings-org-region-group[data-team-group="${team}"] .settings-org-nav-row`);
    const currentRegionRow = document.querySelector(`.settings-org-region-group[data-team-group="${team}"] .settings-org-nav-row.is-current`) || firstRegionRow;
    document.querySelectorAll('.settings-org-region-column .settings-org-nav-row').forEach((row) => row.classList.remove('is-current'));
    currentRegionRow?.classList.add('is-current');
    if (currentRegionRow?.dataset.region) this.activateRoleOrgRegion(currentRegionRow.dataset.region);
  },

  activateRoleOrgRegion(region) {
    const row = document.querySelector(`.settings-org-region-column .settings-org-nav-row[data-region="${region}"]`);
    document.querySelectorAll('.settings-org-region-column .settings-org-nav-row').forEach((item) => item.classList.toggle('is-current', item === row));
    document.querySelectorAll('.settings-org-office-group').forEach((group) => group.classList.toggle('hidden', group.dataset.officeGroup !== region));
  },

  syncRoleOrgTree() {
    const allRegionInputs = [...document.querySelectorAll('.settings-org-tree input[data-org-type="region"]')];
    const allOfficeInputs = [...document.querySelectorAll('.settings-org-tree input[data-org-type="office"]')];
    allRegionInputs.forEach((regionInput) => {
      const officeInputs = [...document.querySelectorAll(`input[data-org-type="office"][data-region="${regionInput.value}"]`)];
      const checkedCount = officeInputs.filter((input) => input.checked).length;
      regionInput.checked = officeInputs.length > 0 && checkedCount === officeInputs.length;
      regionInput.indeterminate = checkedCount > 0 && checkedCount < officeInputs.length;
    });
    document.querySelectorAll('input[data-org-type="team"]').forEach((teamInput) => {
      const officeInputs = [...document.querySelectorAll(`input[data-org-type="office"][data-team="${teamInput.value}"]`)];
      const checkedCount = officeInputs.filter((input) => input.checked).length;
      teamInput.checked = officeInputs.length > 0 && checkedCount === officeInputs.length;
      teamInput.indeterminate = checkedCount > 0 && checkedCount < officeInputs.length;
    });

    const selected = this.getSelectedRoleOrgValues();
    const selectedRegions = allRegionInputs.filter((input) => input.checked && !input.indeterminate).length;
    const selectedOffices = allOfficeInputs.filter((input) => input.checked).length;
    const allInput = document.querySelector('input[data-org-type="all"]');
    if (allInput) {
      allInput.checked = selectedOffices > 0 && selectedOffices === allOfficeInputs.length;
      allInput.indeterminate = selectedOffices > 0 && selectedOffices < allOfficeInputs.length;
    }
    const summary = document.getElementById('settings-org-dropdown-summary');
    if (summary) {
      if (!selected.length) {
        summary.textContent = '请选择组织范围';
      } else {
        const visible = selected.slice(0, 2);
        const remaining = selected.length - visible.length;
        summary.innerHTML = `
          ${visible.map((item) => `<span class="settings-org-tag">${item}</span>`).join('')}
          ${remaining > 0 ? `<span class="settings-org-tag settings-org-tag-more">+${remaining}</span>` : ''}
        `;
      }
    }
  },

  getSelectedRoleOrgValues() {
    const values = [];
    document.querySelectorAll('input[data-org-type="team"]').forEach((teamInput) => {
      if (teamInput?.checked && !teamInput.indeterminate) {
        values.push(teamInput.value);
        return;
      }
      document.querySelectorAll(`input[data-org-type="region"][data-team="${teamInput.value}"]`).forEach((regionInput) => {
        if (regionInput?.checked && !regionInput.indeterminate) {
          values.push(regionInput.value);
          return;
        }
        document.querySelectorAll(`input[data-org-type="office"][data-region="${regionInput.value}"]:checked`).forEach((office) => values.push(office.value));
      });
    });
    return values;
  },

  bindModalClose(overlay) {
    const close = () => {
      overlay.innerHTML = '';
    };
    overlay.querySelector('.settings-modal-close')?.addEventListener('click', close);
    overlay.querySelector('.settings-modal-cancel')?.addEventListener('click', close);
  },

  renderScopeRuleGrid() {
    return `
      <div class="settings-rule-grid compact">
        <div><strong>全部数据</strong><span>可查看平台内全部营业Team、区域、营业所及其下属数据。</span></div>
        <div><strong>按组织范围</strong><span>可按营业Team、区域或营业所授权；选择上级时自动包含全部下级组织。</span></div>
      </div>
    `;
  }
};
