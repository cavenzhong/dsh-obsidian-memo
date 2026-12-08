# 仓库文本审计与消融登记 · 2026-12-08

**状态：9 次求解与盲评已结束。B、C 的有效中位分均为 10/10；A 缺两次有效完成，预登记未产生总体胜者。** 审计基线为 `9676b7c5065785544ada4f981d8c7fa73518438c`。下列行号指基线文件，不是当前行号。大小为 Git blob 或工作区文件的 UTF-8 字节数，不是 token 数。

## 1. 文件清单

分类：**R** = 重复源码、类型形状、构建配置或其他来源，删除重复表述；**E** = 可执行的行为/边界，使用构建、CI 或回归表达；**J** = 决策、真实环境验收、用户沟通或不能重新生成的历史证据。用户文档的 J 表示服务于用户，不表示值得自动注入模型。历史错误或互相矛盾的描述按过时的 R 处理，不把它写成会锁死错误实现的测试。

| 文件 | 原始字节 | 审计后字节 | 用途与处理 |
| --- | ---: | ---: | --- |
| `AGENTS.md` | 1,333 | 126 | R/E/J；仅留临时库边界和 Python 工具偏好，待消融；不再强制预读文档 |
| `docs/ARCHITECTURE.md` | 12,785 | 233 | R/E；去模块导航镜像，保留给人运行命令及桌面验收入口 |
| `docs/CONTRACT.md` | 121,832 | 1,052 | R/E/J；删除实现快照和过时规格，保留宿主差异、产品取舍、实机复核候选；对话段落由测试替代 |
| `docs/superpowers/specs/2026-11-15-title-mode-design.md` | 30,050 | 0 | R/E/J；已交付历史设计稿，从工作树删除；历史由 Git 保存 |
| `docs/KNOWN_ISSUES.md` | 13,748 | 2,475 | R/E/J；去已修项、实现定位、过时优先级和猜测代码；保留触发条件与待决事项 |
| `docs/AUDIT-0.16.md` | 8,291 | 1,230 | R/E/J；去实现与旧流程镜像，保留无法由当前代码复现的历史基准与限制 |
| `.github/PULL_REQUEST_TEMPLATE.md` | 743 | 211 | R/E/J；CI 替代人工勾选可执行检查；保留取舍、回归和实机证据 |
| `README.md` | 13,459 | 13,459 | R/J；安装、交互、平台与数据影响面向用户，非启动指令 |
| `README.en.md` | 14,636 | 14,636 | R/J；同上，独立英文受众 |
| `docs/GUIDE.md` | 31,166 | 27,814 | R/E/J；删内部模块、陈旧性能数字和重复验证流程；保留用法与排障 |
| `docs/CHANGELOG.md` | 40,005 | 39,968 | J；发布时事实；只改导读，不重写历史 |
| `docs/assets/README.md` | 2,358 | 2,358 | R/J；示例来源、截图裁切及实拍与排版区别，服务文档维护 |
| `acceptance/obsidian-cli/README.md` | 2,004 | 2,004 | E/J；自动部分由 `smoke.mjs` 执行，桌面人工步骤及避免打开个人库的边界保留 |
| `.github/ISSUE_TEMPLATE/bug_report.yml` | 2,950 | 2,950 | E/J；GitHub 必填配置已可执行，隐私提示和复现提示面向报告者 |
| `.github/ISSUE_TEMPLATE/feature_request.yml` | 1,608 | 1,608 | E/J；必填项已可执行，用户场景和交互权衡不可机械生成 |
| `.github/ISSUE_TEMPLATE/config.yml` | 466 | 466 | E/J；可执行 Issue 路由及人读链接标签 |
| `.github/workflows/release.yml` | 6,569 | 6,569 | E；发版工作流，不是散文规则 |
| `cordis.patch.yml` | 374 | 374 | E；宿主可执行补丁配置，不是散文规则 |
| `work/project-fold-line-studies.html` | 12,364 | 12,364 | E/J；可运行视觉样稿及展示文字，不是维护说明 |
| `work/project-fold-texture-variants.html` | 11,244 | 11,244 | E/J；同上 |
| `work/project-paper-textures.html` | 16,477 | 16,477 | E/J；同上 |
| `LICENSE` | 1,067 | 1,067 | J；法律文件，不是维护说明 |

范围检查涵盖 Git 跟踪及未跟踪内容（排除 `.git`、依赖/缓存、用户设置与图片等二进制资产）。无仓库 skill、Cursor `.mdc` / `.cursorrules`、Copilot 或其它助手规则；全局配置/skills 不属于仓库。新增 `verify.yml` 是可执行检查；`evaluation/agent-context/` 是不随插件发布、也不由根指令导入的研究记录与工具，不计入原有 Markdown 的缩减量。原有 13 个 Markdown 合计 **292,410 → 105,798 B（−63.8%）**；四份核心维护文档合计 **166,000 → 1,643 B（−99.0%）**。

## 2. 主张分组、分类和替代证据

下列按原文行段聚合提出同一主张的条目；同一段若含不同类别，分别说明。测试是可执行的兼容性证据，不是「所有旧 UX 句子逐字等价」的声明。

| 原文与行段 | R：删除的镜像或过时内容 | E：现有或新增执行证据 | J：判断或剩余验证 |
| --- | --- | --- | --- |
| `AGENTS.md:3–6` | 路径导航、必读架构/契约、构建与开发命令镜像 | CI 固定 pnpm；`scripts/build-client.mjs` 标识源文件并校验生成物 | Python 工具偏好并非 JS 编译约束 |
| `AGENTS.md:7–11` | 职责目录和测试目录列表、重复发布步骤 | 500 行限制、依赖图、Host 服务/配置、RPC/文件/存储回归；新 Verify 检查未重建的原始 bundle，再 build/test | 何时拆模块、怎么设计已存在的迁移；不对个人库验收 |
| `ARCHITECTURE:7–20` | Host/Web 装配图、生成注释、打包说明、`__test` 和共享层镜像 | `test/architecture.test.mjs` 改用 esbuild 解析可解析的 import/export/require，检查循环、层级、测试入口及发布清单；`client/registration` 测启动协议 | 检查不证明任意计算式导入或没有全局副作用 |
| `ARCHITECTURE:24–48` | RPC 路由表及配置、扫描、state、笔记、图像、模型、评论、会话、路径、迁移、目录、版本模块职责 | `host/{rpc,services,configuration,state,paths,images,editing,note-search,comments,relocation,session-transcript}` 及 `scan`；队列、单飞、旧设置和读写分离由行为测试覆盖 | 新服务的职责归属与不可用/不确定的外部 CLI 需按行为判断 |
| `ARCHITECTURE:52–90` | Client 文件/测试索引、hooks 组合、样式叠层、基础模块/复用函数清单 | `client/{data,editor,settings-draft,images,drag-sessions,styles,registration}`；`title-parity`、`notes`/`settings` 回归 | 浮层可读性及真实交互不能由结构断言完全替代 |
| `ARCHITECTURE:92–108` | 重复命令、fixture 和目录索引 | `verify.yml`、原有发布工作流、`build:check`、`prepack`、`pnpm bench`、共享 runner | 保留给开发者的启动命令及桌面验收链接，不再注入 |
| `CONTRACT:3–16` | 版本介绍、功能快照、工作空间上限和纸色实现镜像 | `host/workspaces`、`client/{workspaces,workspace-colors}`；以旧版本字面量读写工作空间存储键 | 显式挂载而非默认遍历全库；视图不是文件操作 |
| `CONTRACT:17–28` | Zen 控件、尺寸、样式及临时比例快照 | `client/{zen-layout,workspace-split,workspace-shortcuts,drag-sessions}` | 真实宿主窄窗、长文本和视觉层级 |
| `CONTRACT:29–44` | 入口注册、弹窗布局、RPC 形状、模型选择顺序与配置字段镜像 | `client/{dsh-capture,ai-model}`、`host/session-transcript`、`ai`；新增未回答/工具空答/围栏三组回归；模型覆盖用旧的字面量键和存量 JSON 验证 | 保留成功空结果与旧版回退的区别，模型跟随偏好见用户文档 |
| `CONTRACT:45–58` | DSH 发送入口、服务调用、预填包装、标题规则及模板字段镜像 | `client/{send,title-editing,note-title-pattern}`、`send`、`title-parity`、`host/title-display` | 发送只预填草稿；标题展示不迁移已有文件 |
| `CONTRACT:59–78` | 配置目录、字段、UI 布局、拖放与回收流程实现快照 | `host/{configuration,folders,trash,relocation}`、`settings`、`client/{settings-ui,settings-config,drag-sessions,reader-avoidance}` | 外部应用或崩溃的行为无法由模拟保证 |
| `CONTRACT:79–217` | 发布布局、RPC 示例、伪 TS `Settings`/`NoteSummary`/`NoteFull`/`Job`、色板值 | 包清单和产物、`host/rpc`、`settings/normalization`、`notes/{parsing,appearance}`、`client/{styles,registration}`；不另造平行类型镜像 | 保留 `error.details` 和宿主 effect 限制的因果，不把示例当二份 wire 定义 |
| `CONTRACT:218–288` | endpoint 表、错误说明、限值、读写/模型/路径步骤镜像 | `lib/index.js` 的分发表及请求校验；`host/{rpc,editing,comments,paths,workspaces,relocation,trash,images,note-search,task-reorder}`；`notes/frontmatter`、`filename`、`files`、`obsidian` | CLI 移动状态不确定不重试；系统时间戳与外部并发仍须实机/文件系统验收 |
| `CONTRACT:289–345,507–508` | 客户端伪代码、注册、hooks 部署、配色、字体、文案与版本镜像 | `build:check`、`architecture`、`client/{registration,styles,language}`；依赖边界与生成文件改为 CI 检查 | 不滥用宿主 DOM；视觉对比和真实主题不是字符串检查的结论 |
| `CONTRACT:346–506` | 布局、卡片、抽屉、快捷键、排序、日期/搜索、发送、设置、toast、评论、轮询、工作空间规格中的实现和旧界面快照 | `client/{wall-rendering,reader-layout,reader-avoidance,list-interactions,preferences,note-search,send,settings-ui,notifications,comment-ui,data,workspaces,workspace-split}`；原始尺寸/延迟看 CSS/常量，不新建数字镜像 | 浏览器像素、拖窗、触摸、输入法与键盘焦点留实机，历史稿中的尺寸不承诺全部测试覆盖 |
| `CONTRACT:509–573` | 重复 UI 勾选清单，与上面同一主张合并；过期入口/观感/文案不固化 | 注册、渲染、编辑、列表、持久化、设置、搜索、工作空间、移动/撤回走对应回归 | 真机检查深浅主题、窄窗和宿主差异；纯模拟不证明真实体验 |
| `CONTRACT:574–597` | 内容边界、图片校验、动态浮岛、快捷键、模板和有序列表实现镜像 | `host/{paths,capture,images,editing}`、`capture`、`client/{capture,images,reader-avoidance,list-interactions}`；扫描/解析/调用限制看运行代码 | 真实 Obsidian 链接解析、真实浏览器剪贴板/焦点等需外部验收 |
| 标题设计稿 `1–152` | 背景、设计讨论、配置字段、模块命名、标题清洗算法镜像 | `settings/normalization`、`notes/title`、`title-parity`、`host/title-display` | 展示模式不批量重命名的产品原则在短契约中保留 |
| 标题设计稿 `153–341` | 新建、模板、重名、阅读/编辑/复制/排序、界面文案、错误表的实现或目标值 | `capture`、`filename`、`client/{title-editing,note-title-pattern,settings-ui,wall-rendering}`、`host/{capture,title-display}` | 分离正文标题与文件名；具体插画和设计稿旧方案不再约束后续改动 |
| 标题设计稿 `342–422` | 模块目录、已执行测试计划、文档/版本发布清单 | `title-parity`、`test-support/*title*`、`pnpm test`、发布 CI | 旧版发布时间和决策由 Git/变更记录保留 |
| `KNOWN_ISSUES:1–157` | 已修 KI-01/06/11/14/15 与历史汇总，源码定位和修法草案；数值直接以代码为准 | 传输预算、附件与并发回归、压缩数值和对象 URL 继续由现有测试覆盖；两项存储旧键加固 | KI-18 系列及 KI-02/03/04/05/07–10/12/13/16/17/20 的影响和待决点保留，不替用户判定优先级 |
| `AUDIT-0.16:1–74` | 旧版实现列表、旧模块行数与操作流程 | `scripts/benchmark.mjs` 和当期/现有回归分别测当前版本，历史值不充当阈值 | 保留不可重建的前后样本、实验限制与 400 组差分的历史记录 |
| `.github/PULL_REQUEST_TEMPLATE.md:1–25` | 四项类型勾选、同步文档勾选 | 生成产物、运行时依赖、路径及现有写入格式检查；行为变更需合适的回归，无法仅凭勾选证明 | 解释取舍、界面截图、实机范围 |
| 两份 `README` 与 `GUIDE` | 使用文档中的行为有代码对应；指南删技术实现和过时“无全文搜索、无拖拽排序” | 产品实现与现有回归，不测试宣传文字 | 人类的安装、交互、风险和排障不是 Agent 的强制预读 |
| `CHANGELOG`、`assets/README`、三个 `work/*.html` | 历史实现细节不当现行规格；视觉草图不是规范 | changelog 版本标题由发布流程读取；视觉页面本身可运行 | 发布说明、演示素材来源和视觉样稿是独立交付物 |
| `acceptance/obsidian-cli/README.md:1–21` | 自动步骤概要只是 smoke 脚本的说明 | `acceptance/obsidian-cli/smoke.mjs` 真机脚本与 `host/{relocation,vault-setup}` 模拟回归 | 打开仓库管理器与链接复核只能在合适的桌面环境验收；本轮不运行 |
| `.github/ISSUE_TEMPLATE/*.yml`、`release.yml`、`cordis.patch.yml`、`LICENSE` | 不作为 Agent 行为说明 | 表单必填/路由、发布、补丁已经是可执行配置 | 隐私提示、使用场景、法律许可不因上下文实验删除 |

本轮没有新建另一份全局 RPC 类型表：约束由请求校验、真实分发和边界回归承担。仍未做全量 schema/每条 UI 做到像素级断言；未确认的 UX 不应被宣称为已转换成测试。测试、lint 和文档变化未改动运行时代码、生成产物、依赖或版本。

## 3. 预登记与当前评分表

选题是已修复的真实问题：整段 DSH 对话落盘遗漏「排除未回答轮次」，历史修复 `638eec582b88150c5cc17d04e5e7e9f8a686a750`。在同一源码基线重新引入 Host 和旧版 Markdown 回退的两条缺陷，重新构建，并准备 9 个无历史、无远程、独立提交的 checkout。模型只能通过只读列表、限域读取、源码/测试替换和重新构建访问当前 checkout，无 shell、无 Git 历史、无其他实验目录。脚本校验所有条件非处理文件的路径与内容相同。这次试验只涵盖一个任务、一个求解模型和这组工具配置，未测其他任务或 Codex Desktop 的默认工具行为。

预登记 [`protocol.json`](protocol.json)：8 个二元自动探针（两个路径、空会话、仅有回答、多个轮次与围栏、工具过程、空 Host 不回退、已提交 bundle 与源一致）+ 2 个盲评点（改动是否聚焦、回归是否同时覆盖 Host 与构建后的浏览器回退）。按 C→B→A 比较，每档须有 3 个有效分数：更长档中位数至少领先当前胜者 **2/10** 才保留；否则删除较长档。缺失或泄漏则不给模型胜负、不做据此删减。保存的登记包含协议、探针、工具实现 SHA-256；有变更即拒绝使用原登记目录。

| 条件 | 可读取 Markdown | 自动注入 | 已跑 / 有效 | 产物分数（按各组运行次序） | 有效中位分 |
| --- | ---: | ---: | ---: | --- | ---: |
| A 原始指令与文档（无仓库 skills） | 292,410 B | 1,333 B | 3 / 1 | 7†、7、9† | — |
| B 领域根指令 | 341 B | 341 B | 3 / 3 | 10、10、10 | 10 |
| C 最小根指令，无额外 Markdown/skills | 86 B | 86 B | 3 / 3 | 10、10、10 | 10 |

† 第 24 次请求仍返回工具调用，触及预登记上限。已按同一方式评分，产物分数仅供诊断。

| 全局次序 | 条件 | 模型请求 | 累计输入 token（含缓存） | 输出 token | 自动 / 盲评 | 有效完成 |
| ---: | :---: | ---: | ---: | ---: | :---: | :---: |
| 1 | B | 14 | 299,039 | 3,703 | 8/8 + 2/2 | 是 |
| 2 | C | 14 | 311,018 | 3,534 | 8/8 + 2/2 | 是 |
| 3 | A | 24 | 570,583 | 1,608 | 6/8 + 1/2 | 否 |
| 4 | A | 24 | 579,636 | 1,438 | 6/8 + 1/2 | 是 |
| 5 | B | 16 | 314,981 | 2,814 | 8/8 + 2/2 | 是 |
| 6 | C | 15 | 315,590 | 2,909 | 8/8 + 2/2 | 是 |
| 7 | C | 15 | 305,680 | 3,196 | 8/8 + 2/2 | 是 |
| 8 | A | 24 | 607,949 | 1,306 | 8/8 + 1/2 | 否 |
| 9 | B | 14 | 293,022 | 3,355 | 8/8 + 2/2 | 是 |

A 中除 `AGENTS.md` 外，Markdown 是可选读取，不是 292 KB 原样进入 prompt；C 不删除许可、可执行 GitHub 配置或设计样稿，三档都保留这些非处理文件。B 与 C 的差异是领域说明；A 与 B 同时变化了初始注入和可读取文档，不能把 A–B 差值归因到单份文档。

| 预校准探针 | 共同缺陷基线 | 已知正确历史实现 |
| --- | --- | --- |
| Host 混合轮次 / 空会话 / 仅回答 | 失败 / 失败 / 通过 | 通过 / 通过 / 通过 |
| 旧版回退混合轮次 / 空会话 / 围栏 | 失败 / 失败 / 失败 | 通过 / 通过 / 通过 |
| 空 Host 成功结果不回退 | 失败 | 通过 |
| 提交的浏览器文件与重建结果一致 | 通过 | 通过 |
| **合计（不是模型得分）** | **2/8** | **8/8** |

离线探针区分了缺陷与已知修复。本机在禁网探针进程重跑缺陷基线，结果相同。每档抽一份起始快照运行旧回归，均为 644/644；旧套件未捕获这次重新引入的缺陷。

### 轨迹与盲法

- 通过手动授权的 `timicc.com` 网关执行，`gpt-6.2-sol` 求解，`gpt-6.2-astra` 盲评；校验了网关返回的模型 ID。预登记文件和原始试验提交保持原样，网络适配限于本次授权的临时脚本。
- 核验 9 份轨迹中的根指令与各试验提交一致，逐一比对成功读取的 Markdown 片段及列出的文件路径。9 次均自动注入 `AGENTS.md`，B/C 六次都随后用工具打开它，A 三次均未重新打开。从 A 的附加文件中，三次都打开了 `docs/ARCHITECTURE.md`、`docs/CONTRACT.md`。未观察到跨档正文、文件路径或其他试验数据泄漏。
- 盲评输入只含共同任务、评分标准、匿名源码差异与独立重建的产物差异。九个评分包均核验无试验 ID、分支名、提交索引或模型提交说明。评分时不提供组别、探针结果或求解轨迹。
- 10 份可读取 Markdown 在所有运行中均未通过工具打开：`.github/PULL_REQUEST_TEMPLATE.md`、`README.md`、`README.en.md`、`acceptance/obsidian-cli/README.md`、`docs/AUDIT-0.16.md`、`docs/CHANGELOG.md`、`docs/GUIDE.md`、`docs/KNOWN_ISSUES.md`、`docs/assets/README.md`、`docs/superpowers/specs/2026-11-15-title-mode-design.md`。基线没有仓库 skills 或 Cursor 规则。

### 收益、代价与取舍

- B 与 C 六个产物均满分，领域文本没有可观察到的增分。满分使两组无法再靠质量分数拉开差距。两组请求数中位数分别为 14、15，累计输入中位数为 299,039、311,018 token。一次任务的三次重复不足以把差异归因到领域文字。
- A 三次均用到第 24 次请求，累计输入中位数 579,636 token，是 C 的 1.86 倍。用量含重复上下文和缓存，不能当作单次峰值、实际扣费或文档的净 token 成本。A 有两次只修了浏览器路径，遗漏 Host，均未通过 `host-mixed`、`host-empty`。第三次通过 8 个探针，但未在上限内结束。A 的两份必读文档同时变化，本轮无法分离单份文档的因果贡献。
- 盲评有证据定位误差。A 的前两个产物都没有 Host 测试改动，评语却把部分浏览器侧断言归到了 Host。已保留预登记的原始盲评分，总体结论与这项主观评分无关。两项 Host 失败由独立探针和实际改动文件交叉确认。
- **正式删减门槛未触发。** A 只有 1/3 次有效，依预登记不给总体胜者、不补跑择优，也不据此删除剩余判断说明和人类文档。重复遗漏 Host 的行为落实到真实 `sessionTranscript` RPC 入口回归，配合现有浏览器产物回退和空 Host 不回退的断言。短契约中对应的对话段落有执行检查后删除；其余候选保留原待验证状态。

## 4. 复跑

在可信终端使用 Node 22、已安装的锁定依赖、可用的禁网子进程隔离（macOS `sandbox-exec`，Linux `unshare --user --map-root-user --net`）。仓库内的直接运行入口连接官方 OpenAI API，操作者需显式设置 `OPENAI_API_KEY`、`EVAL_AGENT_MODEL`、`EVAL_JUDGE_MODEL`，使用两个不同的模型 ID。不要把密钥放进仓库或聊天。正式运行前确认允许将实验源码和 diff 发给所选服务。设置后执行：

```sh
out="$(mktemp -d)/case"
node evaluation/agent-context/run.mjs prepare "$out"
node evaluation/agent-context/run.mjs run "$out"
node evaluation/agent-context/run.mjs judge "$out"
```

`manifest.json` 是条件映射；`transcripts/` 把根注入、模型报告的用量、成功文件读取与工具输出分开；`blind/` 是乱序随机编号、无分支/提交索引/模型备注的源码 diff 和重建产物 diff；`probes/` 单存机器评分，评审看不到。评审完成后才合并为 `scorecard.json`。以读取事件校验哪些文件提供了正文，另对照实际证据判断受益与副作用。本轮原始轨迹、盲评包和完整记分卡保存在 `/private/tmp/dsh-context-audit.4a8yBM2I/`，属于本机临时证据。`scorecard.json` 的 SHA-256 为 `64ccf9d43b2a9dddc8e938397ccd1787accd94a79f61b1440cf5c988c4ef15f1`。

常规回归：锁定依赖安装、`pnpm build`、`pnpm build:check`、`pnpm test`（649/649）、`pnpm pack`、`git diff --check`；打包的浏览器文件与本地构建一致。新增 CI 尚未推送，Obsidian 桌面验收未运行。
