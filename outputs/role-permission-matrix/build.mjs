import fs from 'node:fs/promises';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';

const workbook = Workbook.create();
const guide = workbook.worksheets.add('填写说明');
const matrix = workbook.worksheets.add('功能权限矩阵');
const scope = workbook.worksheets.add('数据范围确认');

const navy = '#123B6D';
const blue = '#1769E0';
const paleBlue = '#EAF3FF';
const paleGray = '#F4F6F8';
const border = '#D8E0EA';
const green = '#E9F7EF';
const amber = '#FFF6DF';
const red = '#FDECEC';
const text = '#25364D';

function title(sheet, range, value, subtitleRange, subtitle) {
  sheet.getRange(range).merge();
  sheet.getRange(range).values = [[value]];
  sheet.getRange(range).format = {
    fill: navy,
    font: { bold: true, color: '#FFFFFF', size: 18 },
    verticalAlignment: 'center',
    horizontalAlignment: 'left',
  };
  sheet.getRange(range).format.rowHeight = 34;
  sheet.getRange(subtitleRange).merge();
  sheet.getRange(subtitleRange).values = [[subtitle]];
  sheet.getRange(subtitleRange).format = {
    fill: paleBlue,
    font: { color: text, size: 10 },
    verticalAlignment: 'center',
    wrapText: true,
  };
  sheet.getRange(subtitleRange).format.rowHeight = 30;
}

title(
  guide,
  'A1:F1',
  'POS数据管理平台｜角色权限确认说明',
  'A2:F2',
  '用于确认领导、营业T、POS担当在各模块中的查看范围和可执行动作。请在黄色单元格中选择权限，确认后作为菜单、按钮、数据范围和流程权限配置依据。'
);

guide.getRange('A4:B8').values = [
  ['标记项', '含义'],
  ['允许', '角色可以查看并执行该动作'],
  ['仅查看', '角色可以进入页面并查看数据，但不能执行新增、修改、提交、作废或导出等动作'],
  ['不允许', '角色不展示对应菜单、页面入口或操作按钮'],
  ['待确认', '客户尚未确认，实施前需要补充确认'],
];
guide.getRange('A4:B4').format = { fill: blue, font: { bold: true, color: '#FFFFFF' } };
guide.getRange('A5:B8').format = { borders: { preset: 'inside', style: 'thin', color: border }, wrapText: true };
guide.getRange('A5:A5').format.fill = green;
guide.getRange('A6:A6').format.fill = paleBlue;
guide.getRange('A7:A7').format.fill = red;
guide.getRange('A8:A8').format.fill = amber;

guide.getRange('D4:F9').values = [
  ['确认步骤', '负责人', '说明'],
  ['1', '客户业务负责人', '逐项选择各角色的功能权限'],
  ['2', '客户数据负责人', '确认各角色可查看的数据范围'],
  ['3', '项目组', '根据确认结果配置菜单、按钮和数据权限'],
  ['4', '客户验收人', '在测试环境验证权限是否符合预期'],
  ['5', '双方', '确认版本并留档'],
];
guide.getRange('D4:F4').format = { fill: blue, font: { bold: true, color: '#FFFFFF' } };
guide.getRange('D5:F9').format = { borders: { preset: 'inside', style: 'thin', color: border }, wrapText: true };

guide.getRange('A11:F11').merge();
guide.getRange('A11:F11').values = [['注意：功能权限与数据权限需同时确认。例如“允许导出”只代表具备导出动作权限，实际可导出的数据仍受“数据范围确认”工作表限制。']];
guide.getRange('A11:F11').format = { fill: amber, font: { bold: true, color: '#7A5200' }, wrapText: true };
guide.getRange('A11:F11').format.rowHeight = 36;
guide.getRange('A1:F11').format.font.name = 'Microsoft YaHei';
guide.getRange('A:A').format.columnWidth = 16;
guide.getRange('B:B').format.columnWidth = 58;
guide.getRange('C:C').format.columnWidth = 4;
guide.getRange('D:D').format.columnWidth = 12;
guide.getRange('E:E').format.columnWidth = 20;
guide.getRange('F:F').format.columnWidth = 48;
guide.showGridLines = false;
guide.freezePanes.freezeRows(2);

const permissions = [
  ['首页概览', '首页概览', '查看核心经营指标', '查看'],
  ['首页概览', '首页概览', '查看指标卡明细并跳转对应模块', '查看/跳转'],
  ['首页概览', '趋势与漏斗', '查看门店处理趋势及处理流程漏斗', '查看'],
  ['首页概览', '营业Team排名', '查看营业Team门店匹配率排名', '查看'],
  ['首页概览', '待处理工作', '查看待办并跳转至处理页面', '查看/跳转'],

  ['文件收取', '文件箱', '查看文件列表', '查看'],
  ['文件收取', '文件箱', '搜索及筛选文件', '查询'],
  ['文件收取', '文件箱', '配置列表显示字段', '配置'],
  ['文件收取', '文件箱', '查看单据详情及操作日志', '单据详情'],
  ['文件收取', '文件箱', '预览文件内容', '预览'],
  ['文件收取', '文件箱', '下载原始文件', '下载'],
  ['文件收取', '文件箱', '上传新文件', '上传'],
  ['文件收取', '文件箱', '上传驳回文件的新版本', '上传'],
  ['文件收取', '文件箱', '导出文件列表', '导出'],
  ['文件收取', '文件箱', '覆盖重复文件或门店数据', '覆盖'],
  ['文件收取', '文件箱', '追加重复文件中的新增数据', '追加'],
  ['文件收取', '文件箱', '忽略重复文件或门店数据', '忽略'],
  ['文件收取', '文件箱', '作废文件', '作废'],

  ['文件收取', '单门店已匹配数据', '查看已匹配数据列表', '查看'],
  ['文件收取', '单门店已匹配数据', '搜索及筛选数据', '查询'],
  ['文件收取', '单门店已匹配数据', '配置列表显示字段', '配置'],
  ['文件收取', '单门店已匹配数据', '按指定字段分组查看', '分组'],
  ['文件收取', '单门店已匹配数据', '查看单据详情及操作日志', '单据详情'],
  ['文件收取', '单门店已匹配数据', '编辑门店或匹配信息', '编辑'],
  ['文件收取', '单门店已匹配数据', '提交质量检查', '质检'],
  ['文件收取', '单门店已匹配数据', '归档非POS文件', '归档'],

  ['文件收取', '单门店未匹配数据', '查看未匹配数据列表', '查看'],
  ['文件收取', '单门店未匹配数据', '搜索及筛选数据', '查询'],
  ['文件收取', '单门店未匹配数据', '配置列表显示字段', '配置'],
  ['文件收取', '单门店未匹配数据', '查看单据详情及操作日志', '单据详情'],
  ['文件收取', '单门店未匹配数据', '编辑门店名称、编码及系统名称', '编辑'],
  ['文件收取', '单门店未匹配数据', '执行门店名称/编码校验', '校验'],
  ['文件收取', '单门店未匹配数据', '驳回至营业T处理', '驳回'],
  ['文件收取', '单门店未匹配数据', '提交处理结果至POS担当复核', '提交复核'],
  ['文件收取', '单门店未匹配数据', '批量提交处理结果', '批量提交'],

  ['质量检查', '标准POS表', '查看标准POS表列表', '查看'],
  ['质量检查', '标准POS表', '搜索及筛选数据', '查询'],
  ['质量检查', '标准POS表', '配置列表显示字段', '配置'],
  ['质量检查', '标准POS表', '按指定字段分组查看', '分组'],
  ['质量检查', '标准POS表', '查看单据详情及操作日志', '单据详情'],
  ['质量检查', '标准POS表', '预览原始数据与标准数据对比', '预览'],
  ['质量检查', '标准POS表', '编辑标准POS业务数据', '编辑'],
  ['质量检查', '标准POS表', '调整当前文件字段映射', '字段映射'],
  ['质量检查', '标准POS表', '保存修改并重新检查', '保存/检查'],
  ['质量检查', '标准POS表', '提交营业T处理结果至POS复核', '提交复核'],
  ['质量检查', '标准POS表', '单据质检通过', '通过'],
  ['质量检查', '标准POS表', '批量质检通过', '批量通过'],
  ['质量检查', '标准POS表', '驳回至营业T处理', '驳回'],
  ['质量检查', '标准POS表', '批量驳回', '批量驳回'],
  ['质量检查', '标准POS表', '删除标准POS单据', '删除'],

  ['质量检查', '异常数据', '查看异常数据列表', '查看'],
  ['质量检查', '异常数据', '搜索及筛选异常数据', '查询'],
  ['质量检查', '异常数据', '配置列表显示字段', '配置'],
  ['质量检查', '异常数据', '按指定字段分组查看', '分组'],
  ['质量检查', '异常数据', '查看单据详情及操作日志', '单据详情'],
  ['质量检查', '异常数据', '预览原始数据与修正数据对比', '预览'],
  ['质量检查', '异常数据', '编辑异常业务数据', '编辑'],
  ['质量检查', '异常数据', '调整当前文件字段映射', '字段映射'],
  ['质量检查', '异常数据', '保存修改并重新检查', '保存/检查'],
  ['质量检查', '异常数据', '提交营业T处理结果至POS复核', '提交复核'],
  ['质量检查', '异常数据', '异常数据通过', '通过'],
  ['质量检查', '异常数据', '整单复核通过', '批量通过'],
  ['质量检查', '异常数据', '驳回至营业T处理', '驳回'],
  ['质量检查', '异常数据', '批量驳回', '批量驳回'],

  ['台账与汇总', '标准POS明细', '查看标准POS明细', '查看'],
  ['台账与汇总', '标准POS明细', '关键字、时间及组织筛选', '查询'],
  ['台账与汇总', '标准POS明细', '配置组合筛选条件', '组合筛选'],
  ['台账与汇总', '标准POS明细', '按组织层级下钻查看', '组织下钻'],
  ['台账与汇总', '标准POS明细', '配置列表显示字段', '配置'],
  ['台账与汇总', '标准POS明细', '按指定字段分组查看', '分组'],
  ['台账与汇总', '标准POS明细', '查看单据详情', '单据详情'],
  ['台账与汇总', '标准POS明细', '编辑单条明细数据', '编辑'],
  ['台账与汇总', '标准POS明细', '批量修改选中字段', '批量修改'],
  ['台账与汇总', '标准POS明细', '导出筛选范围内明细', '导出'],

  ['数据分析', '门店对照表', '查看门店对照关系', '查看'],
  ['数据分析', '门店对照表', '按月份、状态及组织筛选', '查询'],
  ['数据分析', '门店对照表', '配置列表显示字段', '配置'],
  ['数据分析', '门店对照表', '导出门店对照表', '导出'],
  ['数据分析', '月度门店', '查看月度门店数据', '查看'],
  ['数据分析', '月度门店', '按时间范围及关键字筛选', '查询'],
  ['数据分析', '月度门店', '配置列表显示字段', '配置'],
  ['数据分析', '月度门店', '导出月度门店数据', '导出'],
  ['数据分析', '字段列表', '查看门店字段完整性', '查看'],
  ['数据分析', '字段列表', '配置字段值组合筛选', '查询'],
  ['数据分析', '字段列表', '配置列表显示字段', '配置'],
  ['数据分析', '字段列表', '导出字段列表', '导出'],
  ['数据分析', '门店提交监控', '查看门店月度提交情况', '查看'],
  ['数据分析', '门店提交监控', '按时间、状态及关键字筛选', '查询'],
  ['数据分析', '门店提交监控', '配置列表显示字段', '配置'],
  ['数据分析', '门店提交监控', '导出门店提交监控数据', '导出'],

  ['系统设置', '用户管理', '查看及搜索用户', '查看'],
  ['系统设置', '用户管理', '新建用户并分配角色', '新建'],
  ['系统设置', '用户管理', '编辑用户资料及角色', '编辑'],
  ['系统设置', '用户管理', '启用或停用用户', '启用/停用'],
  ['系统设置', '用户管理', '重置用户登录密码', '重置密码'],
  ['系统设置', '用户管理', '删除用户', '删除'],
  ['系统设置', '角色权限', '查看及搜索角色', '查看'],
  ['系统设置', '角色权限', '新建角色并配置权限', '新建'],
  ['系统设置', '角色权限', '编辑角色功能及数据权限', '编辑'],
  ['系统设置', '角色权限', '删除角色', '删除'],
  ['系统设置', '竞品产品', '查看、搜索及筛选竞品产品', '查看'],
  ['系统设置', '竞品产品', '新建竞品产品', '新建'],
  ['系统设置', '竞品产品', '编辑竞品产品', '编辑'],
  ['系统设置', '竞品产品', '删除竞品产品', '删除'],
  ['系统设置', '竞品产品', '下载竞品产品导入模板', '下载模板'],
  ['系统设置', '竞品产品', '导入竞品产品', '导入'],
  ['系统设置', '竞品产品', '导出竞品产品', '导出'],
  ['系统设置', '系统日志', '查看及筛选系统操作日志', '查看'],
  ['系统设置', '系统日志', '查看单条日志详情', '详情'],
  ['系统设置', '系统日志', '导出系统操作日志', '导出'],
];

title(
  matrix,
  'A1:I1',
  'POS数据管理平台｜角色功能权限确认矩阵',
  'A2:I2',
  '请客户在“领导、营业T、POS担当”列中通过下拉框选择：允许、仅查看、不允许或待确认。备注栏可填写审批条件、例外人员或补充说明。'
);
matrix.getRange('A4:I4').values = [[
  '序号', '一级模块', '二级功能/页面', '具体动作', '动作类型', '领导', '营业T', 'POS担当', '备注/审批条件'
]];
matrix.getRange('A4:I4').format = {
  fill: blue,
  font: { bold: true, color: '#FFFFFF' },
  horizontalAlignment: 'center',
  verticalAlignment: 'center',
  wrapText: true,
};

const rows = permissions.map((row, idx) => [idx + 1, ...row, '待确认', '待确认', '待确认', '']);
matrix.getRange(`A5:I${rows.length + 4}`).values = rows;
matrix.getRange(`A5:I${rows.length + 4}`).format = {
  font: { color: text, name: 'Microsoft YaHei', size: 10 },
  verticalAlignment: 'center',
  borders: { insideHorizontal: { style: 'thin', color: border } },
  wrapText: true,
};
matrix.getRange(`A5:A${rows.length + 4}`).format.horizontalAlignment = 'center';
matrix.getRange(`E5:H${rows.length + 4}`).format.horizontalAlignment = 'center';
matrix.getRange(`F5:H${rows.length + 4}`).format.fill = amber;
matrix.getRange(`F5:H${rows.length + 4}`).dataValidation = {
  rule: { type: 'list', values: ['允许', '仅查看', '不允许', '待确认'] },
};
matrix.getRange(`F5:H${rows.length + 4}`).conditionalFormats.add('containsText', { text: '允许', format: { fill: green, font: { color: '#13733A', bold: true } } });
matrix.getRange(`F5:H${rows.length + 4}`).conditionalFormats.add('containsText', { text: '仅查看', format: { fill: paleBlue, font: { color: '#1769E0', bold: true } } });
matrix.getRange(`F5:H${rows.length + 4}`).conditionalFormats.add('containsText', { text: '不允许', format: { fill: red, font: { color: '#B42318', bold: true } } });
matrix.getRange(`F5:H${rows.length + 4}`).conditionalFormats.add('containsText', { text: '待确认', format: { fill: amber, font: { color: '#8A5A00', bold: true } } });

matrix.getRange(`A1:I${rows.length + 4}`).format.font.name = 'Microsoft YaHei';
matrix.getRange('A:A').format.columnWidth = 8;
matrix.getRange('B:B').format.columnWidth = 16;
matrix.getRange('C:C').format.columnWidth = 23;
matrix.getRange('D:D').format.columnWidth = 38;
matrix.getRange('E:E').format.columnWidth = 13;
matrix.getRange('F:H').format.columnWidth = 14;
matrix.getRange('I:I').format.columnWidth = 34;
matrix.getRange(`A5:I${rows.length + 4}`).format.rowHeight = 28;
matrix.showGridLines = false;
matrix.freezePanes.freezeRows(4);
matrix.freezePanes.freezeColumns(3);
const permissionTable = matrix.tables.add(`A4:I${rows.length + 4}`, true, 'RolePermissionMatrix');
permissionTable.style = 'TableStyleMedium2';
permissionTable.showFilterButton = true;

title(
  scope,
  'A1:H1',
  'POS数据管理平台｜角色数据范围确认',
  'A2:H2',
  '请为每个角色确认默认数据范围及特殊能力。功能权限决定“能否执行”，本表决定“可以针对哪些数据执行”。'
);
scope.getRange('A4:H4').values = [[
  '角色', '默认数据范围', '允许跨营业T查看', '敏感字段可见', '允许批量导出', '允许查看操作日志', '允许查看他人待办', '补充说明'
]];
scope.getRange('A5:H7').values = [
  ['领导', '待确认', '待确认', '待确认', '待确认', '待确认', '待确认', ''],
  ['营业T', '待确认', '待确认', '待确认', '待确认', '待确认', '待确认', ''],
  ['POS担当', '待确认', '待确认', '待确认', '待确认', '待确认', '待确认', ''],
];
scope.getRange('A4:H4').format = { fill: blue, font: { bold: true, color: '#FFFFFF' }, horizontalAlignment: 'center', verticalAlignment: 'center', wrapText: true };
scope.getRange('A5:H7').format = { font: { color: text, name: 'Microsoft YaHei' }, borders: { insideHorizontal: { style: 'thin', color: border } }, verticalAlignment: 'center', wrapText: true };
scope.getRange('A5:A7').format = { fill: paleGray, font: { bold: true, color: navy }, horizontalAlignment: 'center' };
scope.getRange('B5:B7').format.fill = amber;
scope.getRange('C5:G7').format.fill = amber;
scope.getRange('B5:B7').dataValidation = { rule: { type: 'list', values: ['全部数据', '所属营业T数据', '本人负责数据', '仅汇总数据', '待确认'] } };
scope.getRange('C5:G7').dataValidation = { rule: { type: 'list', values: ['允许', '不允许', '待确认'] } };
scope.getRange('B5:G7').conditionalFormats.add('containsText', { text: '允许', format: { fill: green, font: { color: '#13733A', bold: true } } });
scope.getRange('B5:G7').conditionalFormats.add('containsText', { text: '不允许', format: { fill: red, font: { color: '#B42318', bold: true } } });
scope.getRange('B5:G7').conditionalFormats.add('containsText', { text: '待确认', format: { fill: amber, font: { color: '#8A5A00', bold: true } } });
scope.getRange('A1:H7').format.font.name = 'Microsoft YaHei';
scope.getRange('A:A').format.columnWidth = 14;
scope.getRange('B:B').format.columnWidth = 22;
scope.getRange('C:G').format.columnWidth = 19;
scope.getRange('H:H').format.columnWidth = 38;
scope.getRange('A5:H7').format.rowHeight = 34;
scope.showGridLines = false;
scope.freezePanes.freezeRows(4);
const scopeTable = scope.tables.add('A4:H7', true, 'RoleDataScope');
scopeTable.style = 'TableStyleMedium2';

const outputDir = new URL('.', import.meta.url).pathname;
for (const [sheetName, fileName, range] of [
  ['填写说明', 'preview-guide.png', 'A1:F11'],
  ['功能权限矩阵', 'preview-matrix.png', `A1:I${rows.length + 4}`],
  ['数据范围确认', 'preview-scope.png', 'A1:H7'],
]) {
  const preview = await workbook.render({ sheetName, range, scale: 1, format: 'png' });
  await fs.writeFile(`${outputDir}${fileName}`, new Uint8Array(await preview.arrayBuffer()));
}

const inspect = await workbook.inspect({
  kind: 'table',
  range: `功能权限矩阵!A1:I${rows.length + 4}`,
  include: 'values,formulas',
  tableMaxRows: 35,
  tableMaxCols: 9,
});
console.log(inspect.ndjson);

const errors = await workbook.inspect({
  kind: 'match',
  searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A',
  options: { useRegex: true, maxResults: 100 },
  summary: 'final formula error scan',
});
console.log(errors.ndjson);

const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(`${outputDir}POS数据管理平台-角色权限确认矩阵.xlsx`);
