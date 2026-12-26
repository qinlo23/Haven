# Haven TypeScript

单用户本地原型。Vue 虚拟陪伴网页和 CLI 共用 LangGraph 会话及 SQLite。Python 参考实现位于 [haven-python](../haven-python/README.md)。

## 启动

在 haven-ts 目录使用 Node.js 24、pnpm 12.29.0。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 Vite 显示的 localhost 地址。Fastify 仅监听 127.0.0.1:3789。网页通过 Vite 转发 /api/chat，无需单独启动 Python。也可直接执行 `pnpm cli`，输入 /exit 退出。

`pnpm test` 执行离线回归，`pnpm build` 检查类型并构建前端到 apps/web/dist。后端由 Node 24 直接运行 TypeScript 源码。构建出的网页仍需要同源 /api 代理。

## 用模拟数据体验

1. 输入 /consent 阅读本地存储说明。愿意存储时输入 /agree。
2. 输入「血压 120/80」。一分钟内相同读数不重复保存。
3. 输入「血压 165/95」。查看提示后输入 /approve 或 /reject。等待审批时仍会检查紧急词。
4. 输入 /trend 查看最近七天记录数量、均值和趋势方向。
5. /delete 需要再次批准。它会删除当前用户的个人记录和同意记录，保留去标识的操作审计。测试请使用独立目录。

```sh
HAVEN_TS_HOME="$(mktemp -d)" pnpm cli
```

## 配置与边界

- 从进程环境读取配置，根目录 .env.example 仅为示例。默认在 ~/.haven-ts/data/haven.db 创建独立数据库。HAVEN_TS_HOME 可指定实例目录，HAVEN_OWNER_ID 默认 owner。不要指向 Python 正式库。当前使用 node:sqlite 和从 Python ORM 导出的七表结构，尚未提供旧库升级或 PostgreSQL 支持。
- 默认无需模型密钥。设置服务端 DEEPSEEK_API_KEY，可用 HAVEN_MODEL 指定模型。只有 /ask 后的提问显式发给 DeepSeek，可能含个人信息，请自行脱敏。模型仅可回复或请求本地七日趋势，写入由明确命令处理。请勿启用第三方追踪或把密钥放进 VITE_ 变量。
- 浏览器会话仅存在于当前页面，服务端约 30 分钟空闲后清理。每次审批仅在原会话有效，进程退出后失效。没有跨轮模型记忆。停止接收不撤销服务端操作，连接中断后请核实记录。
- SSE 发送思考状态和最终回复。模型输出按规则过滤后才展示。原型没有远程登录、生产访问控制或临床验证，仅适合本机开发，禁止将开发服务暴露到公网。
- 如需原有关键词演示，在 apps/web/.env.local 设置 VITE_CHAT_MODE=mock 后重启。角色点击、GSAP 和 PixiJS 保留，语音与 Live2D SDK 尚未接入。

## 工作区

| 目录 | 职责 |
| --- | --- |
| apps/web、apps/server、apps/cli | Vue 交互、Fastify API、终端 |
| packages/agent | 会话串行化、LangGraph 中断恢复、DeepSeek 适配 |
| packages/core | 血压验证、趋势、紧急输入与输出过滤 |
| packages/config、packages/database | 实例配置、SQLite 事务与审计 |
| packages/shared | Zod 请求、回复及模型决策协议 |

下一阶段需要对齐 Python 的建档、草稿、跨会话待确认、完整趋势指标、工具权限及中间件、MCP 和数据迁移。当前仅覆盖原型流程。

[原版桌面预览](docs/desktop.png) · [原版手机预览](docs/mobile.png)
