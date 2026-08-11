# POS 数据管理平台功能权限缺口审计

审计日期：2026-08-07

## 审计范围

对照角色权限树、主导航、各业务页面可执行操作及代码中的权限判断，覆盖：首页概览、文件收取、质量检查、台账与汇总、数据分析、系统设置。

## 结论

当前权限树的主要问题不是个别按钮遗漏，而是数据分析模块缺失、页面访问权限未形成统一路由守卫。另外，文件箱新增导出功能尚未进入权限模型，部分权限名称与实际动作不一致。字段管理功能已确认不需要，并已从代码中移除。

## 逐模块核对

| 模块 / 二级目录 | 当前权限 | 缺口或异常 | 建议权限 |
| --- | --- | --- | --- |
| 首页概览 / 首页概览 | 查看 | 权限已定义，但主导航和路由没有按“查看”隐藏或拦截 | 保留“查看”，接入菜单与路由守卫 |
| 文件收取 / 文件箱 | 查看、上传、重复处理（覆盖、忽略）、单据详情、删除 | 缺“导出”；实际重复处理还支持“追加/增量”，名称不完整 | 查看、上传、导出、重复处理（覆盖/追加/忽略）、单据详情、作废/删除 |
| 文件收取 / 单门店已匹配数据 | 查看、编辑、质检、单据详情 | 核心操作基本齐全；批量质检可沿用“质检” | 保持现状，统一单条/批量使用同一权限 |
| 文件收取 / 单门店未匹配数据 | 查看、编辑、校验、驳回、单据详情 | 营业担当存在“提交 POS 复核”，目前借用“编辑”；POS 存在“通过/复核通过”，目前借用“校验”，语义不清 | 增加“提交复核”“通过”；保留“校验”“驳回” |
| 质量检查 / 标准 POS 表 | 查看、编辑、提交复核、通过、驳回、单据详情、删除 | “删除”在页面无实际入口，属于空挂权限 | 若不允许删除则移除；若业务需要则补入口、确认和审计日志 |
| 质量检查 / 异常数据 | 查看、编辑、提交复核、通过、驳回、单据详情 | 与实际流程基本一致 | 保持现状 |
| 台账与汇总 / 标准 POS 明细 | 查看、编辑、单据详情、导出 | 与页面主要操作一致 | 保持现状 |
| 数据分析 | 权限树完全缺失 | 主导航可进入；字段清单、门店映射、月度门店、提交监控均可查看和导出，无法授权或禁用 | 新增四个二级目录，每个至少“查看、导出”；若后续支持维护映射，再增加“编辑映射” |
| 系统设置 / 用户管理 | 查看、新建、编辑、启用/停用、重置密码、删除 | 权限项齐全，但页面按钮没有逐项调用权限判断 | 保持权限项，补按钮级和提交级校验 |
| 系统设置 / 角色权限 | 查看、新建、编辑、删除 | 权限项齐全，但页面按钮没有逐项调用权限判断 | 保持权限项，补按钮级和提交级校验；删除前检查关联用户 |
| 系统设置 / 系统日志 | 查看、导出 | 权限项齐全，但页面没有逐项权限判断 | 保持现状，补查看与导出校验 |
| 设置中心 / 质量检查方式 | 无权限项 | 可切换手动/自动质量检查，属于全局业务配置，不应只依赖是否为 POS 角色 | 新增“系统配置 / 质量检查配置：查看、编辑” |

## 实施优先级

### P0：修复越权风险

1. 建立统一路由守卫：无对应“查看”权限时隐藏菜单，并阻止直接通过 hash 访问。
2. 所有写操作同时做按钮显示控制和事件提交前校验，不能只隐藏按钮。
3. 为数据分析补齐模块定义，否则该页面无法被角色体系控制。

### P1：补齐业务权限

1. 文件箱增加“导出”。
2. 单门店未匹配数据增加“提交复核”“通过”。
3. 设置中心增加“质量检查配置：查看、编辑”。
4. 将“重复处理（覆盖、忽略）”改为“重复处理（覆盖、追加、忽略）”。

### P2：清理与一致性

1. 确认标准 POS 表是否允许删除；不允许则删除空挂权限。
2. 权限标识使用稳定 code，不直接以中文文案作为唯一键，例如 `ingestion.inbox.export`。
3. 单条与批量操作复用同一 action code，并为导出、删除、驳回、权限变更记录审计日志。

## 推荐权限结构

```text
dashboard.overview: view
ingestion.inbox: view, upload, export, duplicate_resolve, detail, delete
ingestion.matched: view, edit, quality_check, detail
ingestion.unmatched: view, edit, validate, submit_review, approve, reject, detail
qa.standard: view, edit, submit_review, approve, reject, detail
qa.exception: view, edit, submit_review, approve, reject, detail
ledger.standard: view, edit, detail, export
analytics.field_list: view, export
analytics.store_mapping: view, export
analytics.monthly_store: view, export
analytics.submission_monitor: view, export
settings.users: view, create, edit, enable_disable, reset_password, delete
settings.roles: view, create, edit, delete
settings.logs: view, export
settings.quality_config: view, edit
```

## 证据与限制

- 界面证据：`01-role-permission-modal.png`。
- 代码证据：`js/views/settings.js`、`js/views/ingestion.js`、`js/views/qa.js`、`js/views/ledger.js`、`js/views/analytics.js`、`js/core/app.js`、`index.html`。
- 本次核对覆盖前端原型中的菜单、按钮和事件校验；未检查真实后端 API，因此不能确认服务端是否已有独立鉴权。
