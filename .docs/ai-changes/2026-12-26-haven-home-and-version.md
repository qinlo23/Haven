# 2026-12-26 · Haven 用户目录与统一版本号

## 本地数据和配置

Haven 的默认 SQLite 从启动目录下的 `.data/haven.db` 迁到 `~/.haven/data/haven.db`。
`HAVEN_HOME` 可以在进程启动前指定其他用户目录。新建目录权限为 `700`，新库与备份为 `600`。
显式配置的数据库地址继续生效，部署环境沿用 PostgreSQL。

- 本机已从 `haven-python/.mda/build/.data/haven.db` 迁移。原库保留，独立备份位于
  `~/.haven/backups/haven-legacy.db`。新库与备份内容一致，均通过 SQLite 完整性检查。
- 默认用户目录首次访问数据库时检查源码根目录和 MDA 构建目录中的旧库。两份并存时需显式选择。
  已有目标库不会被覆盖。其他历史路径可用 `python -m haven.storage.migrate 旧库路径` 导入。
  旧库若在 MDA 构建目录中，应先迁移再重新构建。
- 运行配置按进程环境、用户 `.env`、用户 `config.yaml`、旧版 `.env`、内置默认值的顺序取值。
  用户配置文件均可选，未复制项目密钥。用户 YAML 支持身份、数据库、日志级别和模型参数。
- 本地 `mcp.json` 整份替换内置清单，缺失时回退，空清单关闭 MCP。MDA 构建和部署与个人配置隔离。
  独立模式仍未注册外部 MCP 工具。长期记忆和自定义技能留待后续实施。
- 修复了 SQLAlchemy 首次建表时旧包名导致的导入失败。

配置示例和迁移命令见 [后端说明](../../haven-python/README.md#用户目录)。

## 统一版本号

仓库根目录的 [VERSION](../../VERSION) 只写当前版本号，初始值沿用 Python 项目的 `0.0.1`。
以后发版只改这一行，格式为 `主版本号.次版本号.修订号`，不带 `v`。版本历史可用
`git log -p -- VERSION` 查看。

- Python 源码、`haven --version` 和 Hatchling 构建共用 `haven._version`。
  源码发行包包含版本快照，安装后的 wheel 读取包元数据。独立交付 MDA 构建时，从解压后的源码发行包构建即可携带快照。
- 前端私有包移除了原先独立的 `1.0.0`，Vite 在启动或构建时读取根文件，将版本写入 HTML 的
  `meta[name="application-version"]`。改版后需重启开发服务或重新构建。
- 隐私政策版本、审计规则版本、Python 解释器版本及依赖版本保持独立。
- 已撤回工具目录和 `skills-lock.json` 的搬迁，保留原有项目布局。

## 验证

111 项 Python 离线测试通过，Ruff、uv 锁文件核对、源码包与 wheel 构建、MDA 临时构建及前端构建通过。
已核对 CLI、wheel、MDA 构建和前端 HTML 中的版本。未执行云端部署。
