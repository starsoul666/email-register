# 邮箱管理 MVP 设计

## 1. 背景与目标

本项目用于支持内部运营人员管理邮箱注册任务与已注册邮箱账号，首期仅覆盖 Outlook/Hotmail 场景。系统不执行第三方邮箱站点自动注册，不处理验证码绕过，不做登录有效性校验，也不做自动收件同步。

MVP 目标：

- 生成用于注册的基础资料，如用户名、密码、姓名等。
- 以任务清单形式组织人工注册流程，支持运营人员执行并回填结果。
- 将注册成功的邮箱账号沉淀为可管理数据。
- 在邮箱账号下通过弹框维护关联的平台账号。
- 提供一套全局代理配置，供运营参考和后续扩展使用。

## 2. 范围定义

### 2.1 本期包含

- 内部运营账号登录。
- 注册任务创建、查看、开始处理、成功回填、失败回填。
- Outlook/Hotmail 注册资料自动生成。
- 固定步骤清单展示与外链跳转。
- 邮箱账号的查看、编辑、删除。
- 关联平台账号的新增、编辑、删除，入口放在邮箱账号页面弹框中。
- 全局代理设置的查看与修改。

### 2.2 本期不包含

- 第三方邮箱站点自动注册。
- 验证码、短信、人机验证绕过或自动处理。
- 批量注册执行引擎。
- 邮箱账号登录有效性校验。
- IMAP/POP3/OAuth 收件同步。
- 多供应商适配框架以外的真实接入实现。

## 3. 用户与使用场景

### 3.1 目标用户

- 内部运营人员：创建注册任务、按清单执行外部注册、回填结果、维护账号信息。
- 系统管理员：维护代理设置与内部账号。

### 3.2 核心场景

1. 运营新建一个 Outlook/Hotmail 注册任务。
2. 系统生成注册资料和步骤清单。
3. 运营打开任务详情，复制资料，到外部邮箱站点手工完成注册。
4. 运营将结果回填为成功或失败。
5. 成功任务生成邮箱账号记录，后续可在邮箱账号页维护关联平台账号。

## 4. 总体架构

系统采用单体架构：

- 前端：React 运营后台。
- 后端：Python 单体 API 服务。
- 数据库：MySQL。

后端按模块拆分，避免首期单体代码耦合过深：

- `auth/users`：内部账号认证与会话。
- `registration_tasks`：注册任务与步骤清单。
- `mail_accounts`：邮箱账号主档案。
- `linked_accounts`：关联平台账号。
- `settings`：全局代理与系统配置。
- `generators`：注册资料生成规则。

这种结构满足首期快速落地，同时保留后续接入更多邮箱供应商、增加自动校验或批处理能力的扩展空间。

## 5. 信息架构与页面设计

### 5.1 顶部导航

顶部导航只保留以下模块：

- 仪表盘
- 注册任务
- 邮箱账号
- 设置

`关联账号` 不作为独立导航项。

### 5.2 注册任务列表页

注册任务列表页作为运营主入口，包含：

- 搜索任务编号或邮箱名称。
- 按状态筛选：`draft`、`ready`、`in_progress`、`success`、`failed`。
- 新建任务按钮。
- 任务列表，展示任务编号、邮箱供应商、状态、创建时间等摘要信息。

### 5.3 注册任务详情页

任务详情页采用三栏布局：

- 资料区：展示系统生成的注册资料，支持一键复制。
- 步骤清单区：展示注册步骤说明与外部注册链接。
- 结果回填区：填写最终邮箱地址、最终密码、状态、失败原因、备注等。

### 5.4 邮箱账号页

邮箱账号页用于管理已落库的邮箱账号，支持：

- 查看邮箱地址、供应商、状态、备注。
- 编辑账号信息。
- 删除账号。
- 打开关联账号管理弹框。

### 5.5 关联账号弹框

关联账号管理通过邮箱账号页面内弹框完成，支持：

- 新增关联平台账号。
- 编辑关联账号用户名、密码、备注。
- 删除关联账号。

弹框字段：

- 平台名称
- 用户名
- 密码
- 备注

### 5.6 设置页

设置页只维护一套全局代理配置，字段包括：

- 代理主机
- 代理端口
- 代理用户名
- 代理密码

## 6. 任务流程设计

### 6.1 主流程

1. 运营创建注册任务。
2. 系统生成注册资料。
3. 系统生成固定步骤清单。
4. 运营进入详情页，复制资料并到外部站点手工操作。
5. 运营回填成功或失败结果。
6. 若成功，系统创建邮箱账号记录；若失败，系统记录失败原因并结束任务。

### 6.2 任务状态

- `draft`：任务刚创建，允许编辑资料。
- `ready`：资料和步骤已生成，等待运营处理。
- `in_progress`：运营已开始执行外部注册。
- `success`：任务成功，已生成邮箱账号。
- `failed`：任务失败，记录失败原因。

### 6.3 状态约束

- 只有 `ready` 状态任务允许开始处理，变更为 `in_progress`。
- 只有 `in_progress` 状态任务允许回填成功或失败。
- `success` 与 `failed` 为终态，终态任务不可再次开始处理。
- `success` 回填时必须提供最终邮箱地址和最终密码。
- `failed` 回填时必须提供失败原因。

## 7. 数据模型设计

### 7.1 `users`

用于内部运营登录。

关键字段：

- `id`
- `username`
- `password_hash`
- `display_name`
- `status`
- `last_login_at`
- `created_at`
- `updated_at`

### 7.2 `registration_tasks`

用于保存注册任务主体和最终结果。

关键字段：

- `id`
- `task_no`
- `provider`
- `status`
- `generated_profile_json`
- `final_email`
- `final_password`
- `failure_reason`
- `remark`
- `created_by`
- `created_at`
- `updated_at`

说明：

- `generated_profile_json` 保存系统生成的注册资料。
- `provider` 首期支持 `outlook` 与 `hotmail`。
- `final_email` 和 `final_password` 仅在成功回填后有值。

### 7.3 `registration_task_steps`

用于定义任务展示给运营的步骤清单。

关键字段：

- `id`
- `task_id`
- `step_no`
- `title`
- `instruction_text`
- `external_url`
- `is_required`
- `created_at`

说明：

- 首期步骤模板可由后端按供应商生成，不要求单独配置后台。

### 7.4 `mail_accounts`

用于保存最终沉淀的邮箱账号。

关键字段：

- `id`
- `provider`
- `email_address`
- `password`
- `profile_json`
- `source_task_id`
- `status`
- `remark`
- `created_at`
- `updated_at`

说明：

- `source_task_id` 用于追踪该邮箱账号来源于哪个注册任务。
- `profile_json` 可保留姓名、生日、地区等辅助信息。

### 7.5 `linked_platform_accounts`

用于保存邮箱账号关联的平台账号。

关键字段：

- `id`
- `mail_account_id`
- `platform_name`
- `username`
- `password`
- `remark`
- `created_at`
- `updated_at`

说明：

- 一个邮箱账号可挂接多个关联平台账号。

### 7.6 `system_settings`

用于保存全局系统设置。

关键字段：

- `id`
- `proxy_host`
- `proxy_port`
- `proxy_username`
- `proxy_password`
- `updated_by`
- `updated_at`

说明：

- 首期只维护一份全局代理配置。

## 8. API 边界

### 8.1 认证

- `POST /api/auth/login`
- `GET /api/auth/me`

### 8.2 注册任务

- `GET /api/registration-tasks`
- `POST /api/registration-tasks`
- `GET /api/registration-tasks/:id`
- `POST /api/registration-tasks/:id/start`
- `POST /api/registration-tasks/:id/complete`
- `POST /api/registration-tasks/:id/fail`

### 8.3 邮箱账号

- `GET /api/mail-accounts`
- `PATCH /api/mail-accounts/:id`
- `DELETE /api/mail-accounts/:id`

### 8.4 关联账号

- `GET /api/mail-accounts/:id/linked-accounts`
- `POST /api/mail-accounts/:id/linked-accounts`
- `PATCH /api/linked-accounts/:id`
- `DELETE /api/linked-accounts/:id`

### 8.5 设置

- `GET /api/settings/proxy`
- `PUT /api/settings/proxy`

## 9. 关键业务规则

- 成功回填任务时，更新 `registration_tasks` 和创建 `mail_accounts` 必须放在同一事务中。
- 若回填的最终邮箱地址已存在，接口应返回冲突错误，阻止重复落库。
- `linked_platform_accounts` 必须依附已存在的 `mail_accounts`。
- 删除邮箱账号时，应提示二次确认，并级联删除其关联账号。
- 任务详情页可只读展示当前全局代理配置，但不允许在任务内覆盖。

## 10. 错误处理

### 10.1 输入校验

- 校验邮箱地址格式。
- 校验密码长度和必填项。
- 校验代理端口格式。
- 校验状态变更所需字段是否完整。

### 10.2 状态错误

- 已终态任务不允许再次开始。
- 非 `in_progress` 任务不允许直接回填成功或失败。

### 10.3 冲突错误

- 成功回填时若邮箱地址已存在，应返回冲突提示。

### 10.4 系统错误

- 后端统一返回可读错误消息。
- 服务端记录日志，便于排查数据库或接口异常。

## 11. 测试策略

### 11.1 单元测试

- 注册资料生成器。
- 任务状态流转规则。
- 输入校验逻辑。

### 11.2 集成测试

- `start`、`complete`、`fail` 接口。
- 成功回填事务一致性。
- 关联账号增删改查。
- 代理设置读写。

### 11.3 前端关键流程测试

- 新建任务。
- 进入任务详情页并查看资料、步骤、回填区。
- 成功回填任务。
- 失败回填任务。
- 在邮箱账号页弹框维护关联账号。

## 12. 后续扩展方向

以下内容不纳入本期实现，但设计上应预留空间：

- 多邮箱供应商支持。
- 批量任务创建与编排。
- 登录有效性校验。
- 收件同步。
- 更细粒度的任务分配与审计。

## 13. 实施建议

首期按单体应用交付，但代码结构上保持模块边界清晰。优先完成注册任务主流程，再补齐邮箱账号管理、关联账号弹框和设置页。由于当前工作目录不是 Git 仓库，本次只能落地设计文档，无法完成提交动作。
