# 发布就绪报告

日期：2026-07-27

## 已通过

- Drizzle schema 校验：45 张表，无未生成的 schema 变更。
- 本地运行验收：61/61，通过访客、求职者、招聘方、管理员、审核、私有文件、申请与自动过期闭环。
- TypeScript 严格类型检查与 ESLint：通过。
- Vitest 单元/集成测试：4 个文件、22 项测试全部通过。
- Playwright：11 项执行通过；5 项移动项目按配置跳过重复的私有工作台流程，无失败。
- axe：核心公开页及求职者流程的 WCAG 2.2 A/AA 自动扫描无违规。
- 响应式回归：320、768、1024、1600 px 共 20 个公共页/角色工作台状态无横向溢出或缺失主标题。
- Vinext/Cloudflare Worker 生产构建：通过。
- 安全响应头：CSP、`nosniff`、拒绝 iframe、Referrer Policy 与 Permissions Policy 均已验证。

## 未通过

- 无代码、测试或构建阻塞项。

## 需人工配置或复核

- 将生产 `CRON_SECRET` 设置为至少 24 字符；当前本地开发值仅触发非阻塞警告。
- 配置唯一 HTTPS 站点 URL、管理员邮箱 allowlist、事务邮件服务、已验证发件域名、Turnstile 密钥和生产 CAPTCHA 开关。
- 在生产 D1 应用 `drizzle/` 迁移，先备份，后验证触发器和索引；私有 R2 bucket 必须保持非公开。
- 支付默认关闭。启用前需真实 Stripe 账户、产品与税务配置、Webhook secret、退款流程和测试模式切换复核。
- 隐私政策、服务条款、职位审核、反歧视、数据保留和无障碍声明仍须按首发司法辖区接受法律与合规审查。
- 发布后需使用真实邮箱完成投递率、退订、密码重置、邀请及审核通知的人工冒烟测试。

部署、备份和回滚操作分别见 `docs/deployment.md` 与 `docs/backup-and-rollback.md`。
