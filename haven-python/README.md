# Haven（健健）

这里是 Haven 的主项目，后续开发与维护以此为准。参见[项目文档](.docs/README.md)和[变更记录](.docs/version.md)。

个人高血压管理智能体：记录与转达健康数据，不做医疗诊断。支持独立 LangGraph
命令行与 MDA 托管入口；一个部署只服务一个人。

## 开发环境

使用 Python 3.14（`.python-version`）与 uv：

```bash
uv sync --locked --extra dev
uv run python -m haven
uv run haven "您好"
```

本地运行前在 `~/.haven/.env` 填入 `DEEPSEEK_API_KEY`，变量见
[`.env.example`](.env.example)。已有项目 `.env` 仍可使用。
首次升级如有 MDA 旧库，**请先迁移再运行 mda dev 或 mda build**，构建会清空旧目录。

旧命令 `uv run python haven.py` 已由上面的包入口替代。
交互模式支持 `/approve`、`/reject` 和 `/exit`，详见
[独立入口说明](.docs/standalone.md)。

## 用户目录

默认使用当前系统账户的 `~/.haven`。切换实例时在启动前设置进程环境变量
`HAVEN_HOME`，建议使用项目外的绝对路径，例如
`HAVEN_HOME="$HOME/.haven-dev" uv run haven`。显式配置的数据库地址仍然优先，
切换实例时也请检查旧项目 `.env` 中的 `DATABASE_URL` 和 `HAVEN_OWNER_ID`。

| 相对路径 | 用途 |
| --- | --- |
| `data/haven.db` | 第一次访问数据库时创建的默认 SQLite |
| `backups/haven-legacy.db` | 从旧库迁移时生成的独立快照 |
| `.env` | 可选，模型密钥、MCP 令牌和运行配置 |
| `config.yaml` | 可选，个人模型、身份和数据库设置 |
| `mcp.json` | 可选，本机 MCP 服务器清单 |

在支持 POSIX 权限的系统上，新建用户目录和数据子目录使用 `700`，默认数据库与备份使用
`600`。建议将个人配置也设为 `600`。已有文件和目录权限保持不变。

### 旧数据库迁移

先停止使用旧库的进程。在源码或 editable 模式下，首次访问默认库时会检查
项目下的 `.data/haven.db` 和 `.mda/build/.data/haven.db`。只发现一份时，
通过 SQLite 备份接口读取已提交的数据，校验快照后创建备份和新库，原库保留。
两份并存时需显式选择。新库已存在时直接使用，不覆盖、不合并。

在其他工作目录启动过旧版、安装 wheel、显式设置 `HAVEN_HOME` 或有多份旧库时，
请在首次使用新库前手动指定源文件。以下示例在 `haven-python/` 执行。

```bash
uv run python -m haven.storage.migrate .mda/build/.data/haven.db
```

该命令的目标始终是用户目录下的 `data/haven.db`。显式 `DATABASE_URL` 或 YAML 中的
`database_url` 会跳过自动迁移，指向相对路径的 URL 仍按启动目录解释。
手动迁移后如需切换到新库，请移除旧地址。部署时使用 PostgreSQL。

### 个人配置

同一设置按下列顺序取值，前者优先。配置更改后重启进程。

1. 进程环境变量
2. 用户目录的 `.env`
3. 用户目录的 `config.yaml`
4. 旧版 `.env`（源码和 editable 使用项目根，wheel 使用启动目录）
5. 包内 `src/haven/config/model.yaml` 和代码默认值

例如在 `~/.haven/config.yaml` 中只指定需要调整的参数，其余参数沿用内置值。

```yaml
log_level: INFO
model:
  name: deepseek:deepseek-v4-flash
  params:
    max_tokens: 4096
    timeout: 60
```

还可设置 `owner_id` 和 `database_url`，对应 `HAVEN_OWNER_ID` 和 `DATABASE_URL`。
更换身份后旧身份下的数据不可见。用户 YAML 格式或字段错误时停止启动，防止误用其他数据库。

本机 `mcp.json` 存在时整份替换包内清单，空白或 `{}` 关闭 MCP。只有文件缺失时
才使用包内 `src/haven/config/mcp.json`。密钥用 `${VAR}` 引用，依次从进程环境、
用户 `.env`、旧版 `.env` 读取。独立模式提供配置读取，远端工具注册通过 `mda dev`。
MDA 构建提取和部署使用包内清单及项目部署配置，不读取本机个人配置。

## 目录与接口

- `src/haven/`：业务包，工具、中间件、存储与独立会话。
- `agent.py`、`identity.py`：MDA 装配与身份声明。
- `tools/mcp.py`：MDA 0.10 的 MCP 发现入口；业务工具在包内。
- `instructions.md`：提示词唯一编辑源，构建时加入 wheel 资源。
- `src/tests/`：模拟模型及临时数据库的离线回归。

```python
from haven import HavenSession, SessionReply, create_haven, run_once
```

普通 `import haven` 不创建模型、不读取提示词、不连接数据库。

## 验证与构建

```bash
uv run python -m unittest discover -s src/tests -v
uv run ruff check src agent.py identity.py tools
uv run pyright
uv build
```

MDA CLI 使用项目锁定的 0.10.1，部署目标由 `[tool.mda]` 固定为 Python 3.14：

```bash
uv run mda build
uv run mda dev --no-browser --no-reload
```

MCP 使用 `define_mcp`，工具名为 `{server}_{tool}`；白名单为空则服务器不启用，
工具调用仍受策略中间件的审计和降级约束。健康数据不写入 MDA 共享记忆。
MDA 自动发布的 `haven--general-purpose` 图也显式复用主入口的安全中间件链。
本次结构迁移不包含云端部署、HTTP 服务或持久会话检查点。
