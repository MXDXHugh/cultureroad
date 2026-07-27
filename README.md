# 艺途 CulturePath（cultureroad）

艺途是面向艺术、文化、创意与遗产行业的双语求职招聘平台。它包含公开职位市场、求职者工作台、招聘组织工作台和服务端鉴权的管理员审核后台。仓库中的组织、职位与文章均为明确标识的虚构 Demo 数据，不代表真实合作关系。

## 技术栈

- Next.js App Router + React + TypeScript strict + Tailwind CSS
- Vinext + Cloudflare Sites/Workers
- Cloudflare D1（SQL 数据库）与 R2（私有简历、作品图、验证材料）
- Drizzle schema/migrations + Zod 服务端校验
- Vitest + Playwright + axe
- 可替换事务邮件适配层；可选 Stripe 托管结账与验签 Webhook

D1 是本项目针对 Sites 运行环境选择的成熟关系数据库适配器。领域层、迁移与 SQL 访问边界保持清晰，可在面向其他部署环境时迁移到 PostgreSQL。

## 本地运行

要求 Node.js 22.13 或更高版本。

```bash
npm install
cp .env.example .env.local
npm run dev
```

Windows PowerShell 可用 `Copy-Item .env.example .env.local`。首次请求会在本地 D1 中幂等创建开发表并写入 Demo 分类、组织、职位和文章。开发模式访问 `/dev/access` 可建立真实数据库会话，分别演示求职者、招聘方和管理员权限；该路由在生产环境返回 404。

## 数据库与存储

- 权威模型：[db/schema.ts](./db/schema.ts)
- SQL 迁移：`drizzle/0000` 至当前 `drizzle/meta/_journal.json` 所列版本
- 本地幂等启动与 Demo seed：[db/bootstrap.ts](./db/bootstrap.ts)
- Sites 能力声明：[.openai/hosting.json](./.openai/hosting.json)

修改 schema 后运行：

```bash
npm run db:generate
```

本地重置：先停止开发服务，再删除项目内 `.wrangler/state`，重新启动即可。不要对生产数据库执行该操作。生产部署应先在目标 D1 应用版本化迁移；R2 的 `FILES` binding 必须保持私有，下载只能经授权路由。

## 验证

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run env:check
```

`tests/unit` 验证行业准入、薪酬与截止日期、职位状态机、权限、密码哈希和支付 Webhook；`tests/e2e` 验证公开搜索、鉴权边界与核心可访问性。

## 环境变量

复制 `.env.example` 后按部署环境配置。真实部署至少需要：

- `NEXT_PUBLIC_SITE_URL`：生产 canonical origin
- `ADMIN_EMAIL_ALLOWLIST`：安全授予管理员身份的显式邮箱 allowlist
- 事务邮件 provider 配置：生产环境的验证、重置及通知投递
- `TURNSTILE_SECRET_KEY` 与 `CAPTCHA_REQUIRED=true`
- 如启用支付：Stripe 测试/生产模式对应密钥和 Webhook secret
- `CRON_SECRET`：外部定时触发时使用

不得将真实密钥写入仓库。Sites 部署时通过运行时 secret 管理配置。

私有预览可显式设置 `TRANSACTIONAL_EMAIL_MODE=local` 与
`SHOW_LOCAL_EMAIL_ACTIONS=true`，此时验证/重置链接只显示在预览页面，所有事件仍写入数据库通知
outbox；公开上线必须改为 `provider` 并配置真实事务邮件服务。

在 CI/生产预检中设置 `ENV_STRICT=true` 后运行 `npm run env:check`，它会拒绝 HTTP/示例域名、未启用 CAPTCHA、缺少真实邮件 provider、短 cron secret 以及启用支付却缺少 Stripe secret 的配置。

## 核心行为

- 访客只能读取已发布、未暂停、未删除且有效期内的公开职位。
- 收藏、订阅、申请和发布要求登录；管理员不能公开注册。
- 职位必须满足行业准入 A 或 B，具备完整薪酬区间与未来截止时间，再进入人工审核。
- 组织“已验证”只能由管理员审核授予，不能购买。
- 内部申请有草稿、预览、提交、状态时间线与受限撤回；外部申请只记录“打开链接”。
- 简历、作品图与验证材料是私有对象；服务端检查本人、申请关联、组织角色或管理员权限。
- 支付订单与职位状态分离，Webhook 验签且按事件 ID 幂等。

## 文档

- [实施进度](./docs/implementation-plan.md)
- [信息架构](./docs/information-architecture.md)
- [核心用户流程](./docs/user-flows.md)
- [架构说明](./docs/architecture.md)
- [权限矩阵](./docs/permissions.md)
- [审核政策](./docs/moderation-policy.md)
- [生产部署](./docs/deployment.md)
- [备份与回滚](./docs/backup-and-rollback.md)

政策页面与仓库文档都是通用产品草案，不构成法律意见。上线前必须按首发司法辖区完成劳动、招聘、隐私、消费者保护、无障碍与税务审查。
