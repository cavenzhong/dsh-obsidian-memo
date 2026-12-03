# 代码结构与修改入口（0.19.3）

先按下表定位功能，再读目标文件的导入、参数和导出。RPC 与用户交互行为以 [CONTRACT.md](CONTRACT.md) 为准；历史修复见 [CHANGELOG.md](CHANGELOG.md)，暂缓事项见 [KNOWN_ISSUES.md](KNOWN_ISSUES.md)。

## 运行与源码

```text
Harness Host → lib/index.js → lib/host/ 服务 → lib/ 基础能力 → 本地仓库
Harness Web  → lib/client.js（生成）
                    ↑ pnpm build / pnpm dev
              src/client/index.js → 面板、组件与 hooks
                    ↓ 已认证 RPC /sticky-notes
                Host RPC 路由
```

- Host 使用原生 ES 模块，入口只创建服务并注册 endpoint。
- Client 按 ES 模块维护。esbuild 仅作为开发依赖，把源码生成 Harness `window.__ModuleLoader__.load` 所需的一个文件；运行时只从宿主读取 React 和 ReactDOM。发布包包含生成文件，使用者无需构建。
- `lib/client.js` 随源码一同提交，便于直接 `link:` 安装。生成文件带来源模块注释；修改应回到 `src/client/`。构建没有时间戳或机器路径，`pnpm build:check` 检查是否与源码一致。
- `src/client/testing.js` 集中组装已有 `__test` 调试接口；业务模块不依赖测试入口。
- `src/shared/` 存放 Host 与 Client 共用的纯规则，仅显式导入同目录模块，不依赖文件系统或可变的运行环境状态。Host 的兼容入口保留在 `lib/`；Client 构建会将共享规则打入生成文件。

## Host：业务组合与状态所有权

`lib/index.js` 的 endpoint 表是 RPC 名称到实现的唯一映射。每次 `apply` 创建一套独立服务，队列、缓存、任务和撤回 token 不跨插件实例共享。

| 修改内容 | 入口 | 状态与边界 |
| --- | --- | --- |
| 认证、请求大小、信封协议 | `lib/host/rpc.js` | 只处理传输；不读写笔记 |
| endpoint 调度、操作串行化 | `lib/host/dispatch.js`、`writes.js` | 配置/删除队列、逐文件写锁；迁移时等待并暂缓其它 Host 写入 |
| 用户配置、外部变更、切换 JSON | `lib/host/configuration.js` | 持有当前设置、位置、签名和配置队列；通过 `getSettings()` 提供最新值 |
| 多根扫描单飞与写后失效 | `lib/host/scanning.js`、`lib/scan.js` | 默认工作空间 + Client 上报的挂载目录；跳过当前目录归档文件夹或 mapped 归档根，持有 scanner、epoch、roots 与扫描队列，旧扫描不会回写新状态 |
| state/settings 响应、复合 revision | `lib/host/state.js` | 组合扫描、配置与任务快照 |
| 便签读写、新建（targetDir 落进任意挂载工作空间）、改名、待办勾选与列表排序 | `lib/host/notes.js` | 复用文件边界、内容版本和扫描失效 |
| 当前仓库与便签路径 | `lib/host/vault.js` | 读取最新配置；便签以仓库为边界、拒绝隐藏目录与越界符号链接 |
| 全文与模型输入读取 | `lib/host/note-content.js` | 读原始 Markdown，不复用展示摘要 |
| 按需搜索便签正文 | `lib/host/note-search.js` | 沿用便签路径校验；以扫描摘要身份失效的有界正文缓存，只返回命中路径 |
| 本地图片读取与附件查找 | `lib/host/images.js` | 持有命中/负缓存；切库和删除后清理 |
| AI 评论任务 | `lib/host/ai-jobs.js` | 共用任务表与写锁，支持取消与状态通知；读取每便签/设置模型覆盖 |
| 评论删除与撤回 | `lib/host/comments.js`、`lib/comments.js` | 按序号定位 callout；撤回 token 与删除前原文由实例 session 持有 |
| 任务、撤回 token、过期回收 | `lib/host/session.js` | 持有当前实例的 jobs、归档与删除 token |
| 归档、工作空间迁移、删除、撤回、系统回收站 | `lib/host/mutations.js` | 负责同名避让、撤销与回收站；物理路径改变交给迁移服务 |
| 操作引擎、Obsidian CLI 预检和移动 | `lib/host/relocation.js`、`lib/obsidian-cli.js` | 只读发现实际库并按 ID 核对；CLI 更新链接；直接模式保留独占移动；不自动降级 |
| 设置页仓库诊断与设库引导 | `lib/host/vault-setup.js`、`src/client/settings/vault-settings.js` | 只读检查草稿仓库，复用 CLI 预检；新建或登记由 Obsidian 管理器处理 |
| 整段会话问答读取 | `lib/host/session-transcript.js` | 通过只读 `sessionQuery.readSession` 折叠用户输入与每轮最终回答；不创建、不保留会话 |
| 目录浏览、新建、系统选择 | `lib/host/folders.js` | 保持仓库和符号链接边界 |
| 版本、安装位置、调试日志 | `lib/host/environment.js` | 版本只读 `package.json`，旧配置仍从包根目录迁移 |

配置服务在接受新设置后通过 `onSettingsChange(next, previous)` 通知组合入口。只有扫描范围变化才重置 scanner，仓库或默认工作空间变化才清理图片缓存；AI/图片参数变化不会清空整库摘要。

## Client：按功能定位

| 功能 | 源码目录或文件 | 对应测试 |
| --- | --- | --- |
| 插件注册、样式/字典生命周期 | `src/client/index.js`、`runtime.js` | `test/client/registration.test.mjs` |
| 主面板组合 | `src/client/panel.js` | reader-layout、drag-sessions |
| 顶栏与全局快捷键 | `src/client/panel/`；工作空间切换与分屏快捷键在 `use-workspace-shortcuts.js` | preferences、reader-layout、workspace-shortcuts |
| 工作空间标签：主空间/默认工作空间、多根上报、路径/筛选规则、纸色、localStorage、添加删除、拖动排序、便签迁移 | `src/client/panel/workspaces.js`、`use-workspaces.js`、`use-workspace-reorder.js`、`workspace-bar.js` | workspaces |
| 工作空间固定、并排显示、Zen 单工作区、列表加号与可调分隔线 | `src/client/panel/workspace-display.js`、`workspace-panes.js`、`zen-view.js`、`use-zen-layout.js`、`src/client/wall/workspace-wall.js` | workspace-split、styles |
| 阅读抽屉重排后的卡片缓动定位和高亮 | `src/client/wall/use-card-reveal.js` | reader-avoidance |
| 数据读取、响应代次与轮询 | `src/client/data/` | data、editor |
| 卡片、排序筛选、分页、笔记操作 | `src/client/wall/` | preferences、wall-rendering、note-actions、drag-sessions |
| 工作空间独立筛选偏好、搜索栏、标题与正文搜索 | `src/client/wall/workspace-controls.js`、`use-wall-filters.js`、`use-workspace-wall-models.js`、`search-bar.js`、`use-note-search.js` | client/note-search、host/note-search |
| 阅读块、抽屉操作菜单、查看／编辑（含 Zen 临时新建草稿）、宽度、钉住和编辑草稿恢复、评论区折叠/拖高/删除、单便签 AI 模型 | `src/client/reader/`；单便签模型控件在 `src/client/settings/note-model.js`、偏好在 `src/client/ai/note-models.js`；模型目录与选择 hooks 在 `src/client/ai/use-ai-models.js`、`use-ai-model-selection.js` | editor、reader-layout、ai-model |
| 阅读态列表拖动、正文快捷键和条件提示 | `src/client/reader/use-task-reorder.js`、`list-shortcuts.js`；共享规则在 `src/shared/list-editing.js` | list-interactions、list-editing、host/task-reorder |
| 快速记录、文字草稿持久化、图片编码、输入快捷键 | `src/client/capture/` | capture、images |
| 拖拽浮层、动作栏、动画与会话（含拖到工作空间标签迁移） | `src/client/drag/` | drag-motion、drag-sessions、workspaces |
| 图片队列、LRU、视口加载 | `src/client/images/` | images |
| 评论确认与任务通知 | `src/client/ai/` | ai、notifications |
| 发送到 DeepSeek：DSH 工作区读取、共享发送菜单、选中文字右键菜单、直发设置、标题/文档内容 | `src/client/deepseek/`（`api.js`、`use-deepseek-send.js`、`send-menu.js`、`selection-menu.js`）；面板选区接线在 `src/client/panel/use-selection-menu.js`；共享规则在 `src/shared/send.js` | send、settings-ui、registration |
| 从 DSH 对话保存：回答入口、会话更多菜单、问答 Markdown、待保存队列与工作空间弹窗 | `src/client/dsh/`（`capture-entry.js`、`capture-model.js`、`capture-state.js`、`capture-dialog.js`）；共享版式在 `src/shared/conversation-note.js`；开关在 `src/client/settings/dsh-capture.js` | client/dsh-capture、host/session-transcript、registration |
| 宿主侧栏折叠上报与顶栏留白 | `src/client/sidebar-state.js`、`src/client/styles/base.js` | registration、styles |
| 设置组件、草稿、配置文件与回收站 | `src/client/settings/`（折叠标题 `section.js`、互联 `deepseek-send.js` / `dsh-capture.js`、模型 `ai-model.js`） | settings-ui、settings-draft、settings-config、ai-model |
| 便签标题三卡、正文模式文件名模板与预览 | `src/client/settings/note-title.js`、`note-title-pattern.js` | settings-ui、note-title-pattern、filename |
| 标题推导、源行编辑与浏览器会话同步 | `src/shared/title.js`、`src/client/reader/use-note-editor.js` | title-parity、title-editing、host/title-display |
| 图标、通用对话框与 toast | `src/client/components/` | ai、reader-layout、notifications |
| localStorage 兼容与抽屉尺寸约束 | `src/client/preferences.js` | preferences、reader-layout |
| 中英文文案、界面语言偏好与诊断显示 | `src/client/i18n/` | language、registration、settings-ui、ai |
| 样式、Zen 布局和主题变量 | `src/client/styles/` | styles、wall-rendering |

`panel/wall-interactions.js` 管理墙面点击、卡片悬停与打开抽屉的联动；`ai/model-options.js` 为设置单选卡和阅读区 `reader/comment-model.js` 统一保留离线模型选项。

`panel.js` 组合数据、编辑、设置与交互 hooks，并把明确的回调交给视图。每个 hook 持有自己创建的 state/ref/effect；异步任务继续通过 `aliveRef`、请求代次和会话代次拒绝过期回调。高频拖拽移动仍只更新浮层 transform，不经过整墙渲染。

样式按 base（含顶栏、工作空间标签与发送设置）→ capture → wall → search → reader → settings → send → dsh-capture → overrides 顺序组合。最后一层保留原有覆盖与深色规则；拆分时不调整 CSS 层叠顺序。

## 基础能力

`src/shared/markdown.js` 管 callout/引用行识别、围栏、换行/block id/行内 Markdown 清洗；`conversation-note.js` 管问答便签的 `## 问题`/`## 回答` 版式；`send.js` 管发送设置、两种发送形式、MD 附件消息/评论 callout 清理与 DSH 工作区选择；`title.js` 管三种标题模式与标题行草稿；`datetime.js` 管模板日期 token；`filename.js` 管文件名规则与正文模式的文件名模板；`note-rules.js` 管两端共用的标题与文件名限额；`note-colors.js` 是 Host 的 tag 纸色与 Client 工作空间纸色共用的色板。`lib/` 中的对应入口导出共享实现。

`lib/files.js` 管路径、内容版本和原子/独占文件操作；`notes.js` 管 Markdown 展示解析与用户操作后的写回；`comments.js` 管评论汇总与删除纯函数；`scan.js` 管摘要和全文缓存（缓存 key 含标题模式）；`capture.js` 管新建笔记、标题行、模板和附件；`settings.js` 管配置格式与持久化；`ai.js` 管模型请求/输出；`trash.js` 管回收组；`obsidian.js`、`config-picker.js` 管系统交互。业务服务调用这些能力，基础模块不依赖 Host 或浏览器组合层。显示模式变化只派生视图，不调用文件写入。

## 开发与验证

```bash
pnpm install --frozen-lockfile
pnpm build              # 修改浏览器源码后更新 lib/client.js
pnpm dev                # 持续构建，配合 Harness HMR
pnpm build:check        # 只检查产物一致性，不改写文件
pnpm test               # 一致性、架构边界和全部回归
node --test test/client/drag-sessions.test.mjs
node --test test/host/configuration.test.mjs
pnpm bench              # 临时数据性能基准
pnpm pack               # 自动构建并生成可安装的 tgz
```

先构建再运行定向浏览器测试，保证测试的是当前源码生成的发布文件。浏览器行为测试仍执行真正的 bundle，少量历史结构断言读取手写源码。`test-support/client.mjs` 提供 React/hook 运行器；`test-support/host.mjs` 提供临时仓库与认证 RPC 运行器，每个测试进程独立隔离。

新增代码应保持静态模块依赖无环，浏览器仅允许 React/ReactDOM 外部依赖，基础模块不反向依赖组合层，手写生产文件不超过 500 行。`test/architecture.test.mjs` 自动检查这些边界；超出时应重新划分职责，生成文件单独排除。
