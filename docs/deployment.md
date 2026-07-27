# 生产部署

本文针对当前 Cloudflare Sites/Workers + D1 + R2 架构。生产发布前请先完成法律、隐私、无障碍和招聘政策审查。

## 1. 发布前检查

1. 从 `.env.example` 建立部署平台变量，设置 `ENV_STRICT=true`。
2. 运行 `npm run env:check`；任何错误都必须在发布前解决。
3. 运行数据库备份，并按编号顺序应用 `drizzle/` 中所有迁移。
4. 确认 D1 binding 名为 `DB`，R2 私有 bucket binding 名为 `FILES`。
5. 运行 `npm run check`、`npm run test:acceptance` 和 `npm run test:e2e`。
6. 保存并部署 Sites 版本；部署后执行首页、登录、私有文件 403、职位申请和管理员审核烟雾测试。

## 2. 必需变量与 Secret

- `NEXT_PUBLIC_SITE_URL`：唯一 HTTPS 生产 origin。
- `ADMIN_EMAIL_ALLOWLIST`：经批准的平台管理员邮箱；不得允许通配符。
- `TRANSACTIONAL_EMAIL_MODE=provider`、endpoint、API key 和已验证发件域名。
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`、`TURNSTILE_SECRET_KEY`、`CAPTCHA_REQUIRED=true`。
- 至少 24 字符的 `CRON_SECRET`。
- 支付保持 `ENABLE_PAYMENTS=false` 和数据库功能开关关闭，直至 Stripe 生产账户、产品、税务、退款流程及 Webhook 均完成验证。

所有 Secret 只配置在部署平台，不写入仓库、构建日志或客户端变量。只有明确以 `NEXT_PUBLIC_` 开头的 Turnstile site key 可公开。

## 3. 数据库迁移

权威顺序由 `drizzle/meta/_journal.json` 定义。生产使用部署平台所绑定的真实 D1 数据库执行迁移；不要在生产依赖 `db/bootstrap.ts` 代替版本化迁移。迁移前先导出备份，迁移后验证：

- 外键、唯一索引和发布/申请触发器存在；
- `job_status_events`、`application_events`、`moderation_events`、`organization_member_events`、`audit_logs` 的 append-only 触发器存在；
- 公开搜索、申请管线和提醒任务索引存在。

## 4. 定时任务

至少每日触发 Worker Scheduler；高流量环境建议每小时。Scheduler 使用绑定中的 `CRON_SECRET` 调用 `/api/cron/run`，完成：

- 职位自动过期；
- 精选开始与结束；
- 每日/每周搜索提醒；
- 三日内截止提醒。

所有任务使用状态谓词和通知幂等键，可安全重试。外部调度器调用同一路由时必须发送 `Authorization: Bearer <CRON_SECRET>`。

## 5. 发布后验证

- 响应头包含 CSP、HSTS、`nosniff`、拒绝 iframe 和最小 Permissions Policy。
- `/dashboard/*` 与私有文件响应为 `private, no-store`。
- 筛选 URL 为 `noindex`；sitemap 只包含允许索引的公开内容。
- 未验证组织、未审核职位和过期职位不会出现在有效搜索。
- 事务邮件可到达、退订/偏好生效，邮件中链接使用生产 origin。

回滚和恢复步骤见 `docs/backup-and-rollback.md`。
