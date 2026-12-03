# dsh-obsidian-memo · 实现契约（0.19.3，Host ↔ Client）
> 本文记录 Host 与 Client 的接口及当前行为。结构收敛保留单文件浏览器发布与零运行时依赖。
## 0. 一句话
Obsidian 的「进行时」文件夹 → DSH 左侧栏一个便签图标 → 中央全宽便签墙。读写 md 文件与新建图片附件；不写 Obsidian 配置（0.14 只读 Default Template 的模板配置）。
**运行版本以 `package.json` 为准**。0.13 的目标是「更轻的日间视觉 + 更实用的阅读/编辑 + 更有性格的 AI 评论」；0.13.4 追加日期筛选、锁定面板恢复、卡片菜单/图片的统一处理与版本号对齐；0.13.8 追加便签墙动态加载、在 Obsidian 打开、设置里 emoji/名称/callout 样式同排；0.13.9 把日期筛选改成开关、修正 Obsidian block id 隐藏、把锁定改图钉、打开按钮紫色高亮并允许换行、顶栏标题区可拖动桌面窗口，具体 UX 见 §7。
0.14 新增底部快速记录（文件名即想法、Tab 正文、多图叠放预览）、独立图片处理设置（默认 WebP 70／2048px）与无三角的悬停日期菜单。
0.14.1 为审查修复：RPC 失败信封补 `details`、Tab 焦点范围收敛、Default Template 变量替换与容错、正文删空自动收起、图片文件夹隐藏目录限制、限额常量单源化与文档同步。
0.14.2 为第二批审查修复：文件名规范化抽成 `lib/filename.js` 供新建/改名共用、提交失败焦点恢复、标题 Enter/Tab 阻止冒泡、模板插件启用判断保守化、有序任务显示编号。
0.15.0 新增卡片拖拽与库内回收站删除（见下）；卡片操作区在 AI 评论下方仅提供复制与「在 Obsidian 打开」，归档与删除可从拖拽栏和阅读面板操作。Enter 统一聚焦输入岛，输入岛内输入和右侧标题、正文编辑保留原行为，输入法组合态不拦截；Esc 失焦、空正文 Backspace/失焦收起、标题自动折行；滚动超过一屏时显示返回顶部按钮。
### 0.18 工作空间约定
- 顶栏拆成两行：第一行是标题 / 版本 / 计数与右侧图标（日期筛选、子文件夹、排序、设置），第二行是工作空间标签栏，取代原来的当前目录路径行（见 §7.9）。
- 第一个标签是**主空间**，等于设置里的**默认工作空间**（`notesDir`），不可删除、不可拖动；其余标签可挂载仓库内任意可见目录，同一目录只能有一个标签（最多 24 个）。
- 标签只是便签墙的视图范围：不移动、不复制、不重命名文件夹，也不把视图状态写进仓库或 config.json。列表按仓库路径保存在 localStorage `dsh-sticky-notes.workspaces.v1`。
- Client 每次 `state` 上报已挂载目录，Host 扫描「默认工作空间 + 这些目录」，只返回它们的便签；挂载目录可以是默认工作空间之外、甚至位于其父级的仓库目录。主空间在关闭「显示子文件夹」时只看默认工作空间顶层。
- 把便签拖到标签执行 `moveNote`：目标必须是仓库内已存在、可见的文件夹，独占移动、同名自动加序号；快速记录带绝对 `targetDir` 让新便签直接落进当前空间（默认工作空间或挂载目录）。Host 以**仓库**为便签路径边界，隐藏目录/仓库外拒绝。
0.18.3 工作空间纸色按便签所属的最深层已挂载空间确定：父空间改色不影响菜单中已有子空间的便签；子空间改色会同步更新父空间视图里属于该子空间的便签、tag 背景、阅读抽屉胶囊与拖拽预览。未单独挂载的子文件夹继承最近的已挂载父空间颜色，各空间颜色设置互不覆盖；工作空间标签按钮保持透明/中性背景。0.18.5 扩展列表交互：阅读态普通无序项与待办可拖动圆点／复选框或三点抓手，顶层项可跨正文段落排序；编辑态改用 Cmd/Ctrl+L 切换无标记／圆点／未完成／已完成，按住 Cmd/Ctrl 后按选区显示可用的列表快捷键提示，多选列表时只提示切换标记。
### 0.19.2 Zen 模式约定

- Zen 是单工作区显示模式。进入时保留原单双视图状态，只显示当前焦点工作区；左侧默认约占三分之一，以宋体加粗标题列表呈现便签，长标题完整换行（含连续长英文），不省略，行间只有浅细线，没有卡片边框。
- 右侧默认约占三分之二，显示当前便签的阅读与编辑面板。Zen 下隐藏固定与分屏按钮，叶子开关保留用于退出；点亮时与分屏按钮一致，只用主题紫色着色图标，不填充背景。
- 中间分隔线支持拖动或方向键临时调宽：左侧约 20%–50%，并尽量为列表和正文保留 180px / 320px；窄面板优先默认比例。双击或 Home 恢复三分之一。比例只保留在本次 Zen 会话，不写 localStorage；退出再进入或重新打开面板都恢复默认，普通阅读宽度与双视图比例不变。
- Zen 内切换工作区不改写原单双视图的焦点、左右位置与比例；退出后恢复进入前的工作区、布局与图钉状态。进入前未钉住详情面板时，退出立即关闭详情并收起右侧占位，原先已钉住则继续保留。
- Zen 标题列表顶部是紧凑操作栏；加号在放大镜左侧，两个线形图标相邻左对齐。展开后放大镜与输入框共用一块极浅灰底，无边框；只有输入聚焦时放大镜变紫。点击加号只打开内存草稿、聚焦右侧标题；保存时调用 `createNote`，目标为打开草稿时的当前工作空间目录。Esc 或取消丢弃草稿，不创建文件；创建失败保留草稿。
- Zen 下标题可用 Enter 选中，不触发隐藏的快速记录栏。切换视图、工作区或其他便签前需先保存或取消编辑；筛选变化不清空编辑中的草稿。
- Zen 拖拽不显示卡片预览或提示气泡，仅显示跟随鼠标的小便签图标；取消拖拽直接移除图标，无回落或淡出动画。

四个设置标签下的分区默认展开，点击标题整行或聚焦后按 Enter / 空格可独立折叠；切换标签保留折叠状态，不重置草稿。互联分区仅父标题保留鲸鱼图标。

### 0.19.3 从 DSH 对话保存到便签约定
- **入口**：Client 在 `conversation.chat.assistant-actions` 注册 `sticky-notes-capture-answer`（order 30，每个已定稿回答一个图标）；整段会话收在会话右上角「更多操作」菜单的第一项（`contextMenus` target `sessionHeader`，order 50），下面紧跟一条只有 `separatorBefore` 的空项，由插件 CSS 隐藏按钮、只留下分割线。两处入口共用保存图标；点击后内容进入模块级待保存队列并调用 `ctx.layout.selectPanel('sticky-notes')`。
- **回答内容**：通过 Chat 快照按 owner `messageId` 找到 `assistant-step`，只取 `kind:'text'` 块（忽略 reasoning 和工具调用）；同轮最早的用户消息作为问题。标题取问题第一行，使用共享文件名规则清洗并截到 60 个码点，空则回退当前语言的「DSH 对话摘录」。
- **问答版式**：正文由共享 `formatQaMarkdown` 生成：每一轮先 `## 问题` 再接问题原文，然后 `## 回答` 再接最终回答，多轮之间用 `---` 分隔；不使用引用块，不写入思考过程、工具调用、工具日志或上下文注入。
- **整段会话**：Client 优先调用新增的 Host RPC `sessionTranscript({ sessionId })`；Host 用 `sessionQuery.readSession` 读取完整日志，只保留用户消息与每轮最后一个不含工具调用的助手正文，返回 `{ title, turns:[{ question, answer }] }`。有效但没有已回答轮次的结果提示内容为空，不再读取第二次导出。旧版 DSH 没有该端点或读取失败时，回退到 `api/session.markdown` 导出：解析器剥掉 `<details><summary>N previous messages</summary>` 里的工具与中间过程，再把剩下的用户引用与最终回答重组成同样的问答对。
- **弹窗与落盘**：面板挂载后显示 `DshCaptureLayer`：整段与单条共用布局，标题和工作空间提示左对齐，左侧紫色「保存」与右侧「取消」按 3:2 分配宽度。每次保存或取消只移除当前队首；预览卡把「整段会话/单条回答」与将要使用的便签名放在一起，下面列出主空间与已挂载工作空间。确认后调用 `createNote`，`targetDir` 与快速记录相同（主空间用 `notesDir`，其它空间用仓库内目录）；成功后切到该空间、刷新并提示，失败留在弹窗显示错误；同名标题自动加序号重试。
- **入口开关**：设置 → 便签 → 与DSH的互联 → 从DSH到便签，默认打开；偏好只存 `localStorage['dsh-sticky-notes.dshCapture.v1']`（`on`/`off`），切换立即隐藏或显示两处入口，不写仓库或 config.json。
- **降级**：`layout`、`useChat`、`contextMenus` 或 Chat 快照缺失时对应入口不显示或不跳转，不影响原有聊天操作；整段读取失败有导出的问答重组回退。

### 0.19.3 AI 评论模型选择约定
- **模型目录**：Client 调用 `aiModels` RPC；Host 复用 `modelCatalog(ctx)`，返回 `{ default, models }`，默认模型在前，其余来自各已注册 provider 的 `llm.listModels`。只读，不创建会话，单个 provider 失败不影响其它模型。
- **默认模型**：config.json 的 `aiModel` 保存 `{ provider, model }`；`null` 表示跟随 DSH 默认模型。`normalizeSettings` 只接受完整、非空的 provider 与 model，其它值回退 `null`。设置 → AI 顶部「AI 评论模型」在打开该标签时加载模型目录，通过单选卡选择；保存草稿后写回这个字段。
- **单便签覆盖**：Client 把选择保存在 `localStorage['dsh-sticky-notes.noteModels.v1']`，结构为 `{ [vaultPath]: { [notePath]: { provider, model } } }`，不写仓库或 config.json。打开已有便签后，「设置 → AI → AI 评论模型」中的「当前便签」可以即时设置或清除覆盖，阅读抽屉不显示选择器也不请求模型目录；卡片上的 emoji 按钮也会读取同一份覆盖。
- **请求优先级**：`comment` payload 可带 `model`；Host 规范化为 `{ provider, model }`，非法形状返回 `bad-request`。执行顺序是：本次请求的 `model` → 设置默认 `aiModel` → DSH 默认模型。`buildCommentRequest` 把最终选择交给 `generateText`，每枚 emoji 自己的思考档位与 token 预算不变。
- **降级**：模型目录读取失败时设置页仍可选择跟随 DSH 默认，设置页的当前便签选择器保留已有覆盖，以便清除；单便签覆盖是浏览器本地偏好，便签移动或改名后需要重新选择。

### 0.18.6 发送到 DeepSeek 约定
- **顶栏留白**：Client 在 `sidebar.footer.action` 注册一个无视觉的上报组件，把宿主侧栏的 `wide` 写到模块级状态；主面板据此设置 `data-sidebar-wide`。侧栏折叠时保持原有顶部净空；展开时 macOS 顶栏内边距从 `--dsh-frame-top-clearance + 10px` 收窄到约一半（34px），避免主面板标题和菜单上方出现多余空白。未知状态按折叠处理，避免首帧跳动。
- **入口**：阅读抽屉操作条第二个图标（归档之后）、卡片悬停菜单（DeepSeek 在复制左侧）、底部拖拽操作栏「到DeepSeek」格。所有便签入口共用同一个 `SendMenu`，不各自实现。便签卡片没有右键菜单。
- **拖拽蒙版**：拖到操作浮岛时，到 DeepSeek 使用蓝色蒙版（`#5477bb`），操作格文字为「到DeepSeek」。
- **菜单**：先选发送形式（原文 + 标题 / MD 附件），再选工作区。工作区来自 `ctx.workspaces.list` 快照：默认工作区固定第一，其余是用户已注册的工作区。原文模式调用 `ctx.uiWorkspace.startSession(workspaceId, { prompt, whenDraftExists: 'replace' })`；附件模式调用 `ctx.uiWorkspace.openWorkspace(workspaceId, beforeOpen)`，在 `beforeOpen(sessionId)` 里用 `ctx.sessions.binding`、`ctx.conversation.input.requestDraftInitialization`、`ctx.conversation.createDrafts` 和 `input.addAttachments` 把 `.md` 文件放进新对话草稿。两种方式都只打开草稿，页面同时跳转，按 Enter 才真正发送。没有工作区快照时给「当前工作区」回退项；附件模式必须有一个真实工作区。
- **两种形式**：`text` 把标题作为第一段、空一行后接正文（正文模式去掉重复标题行），不带 `.md` 文件名；`document` 先通过新增的 `noteFile` RPC 读取原始 `.md` 文本，在 Client 仅对上传副本移除便签解析器识别的评论 callout（保留 frontmatter、标题、代码围栏和其它正文），再用浏览器 `File` 上传为草稿附件，消息文字只带标题。两种形式都不附现有 AI 评论，也不修改便签。
- **设置**：`Settings.deepseekSend` 存 config.json，默认 `skipMenu:false`（每次弹出共享菜单）。勾选「使用固定工作区和发送形式」后，按保存的 `workspaceId`（缺失时按 `workspacePath`）和 `format` 直发；目标工作区找不到时回退默认工作区，仍找不到则回退当前工作区。旧配置没有该字段时由 Host 补齐默认值，Client 打开设置时也补齐草稿。
- **降级**：`workspaces` / `uiWorkspace` / `sessions` / `conversation` 客户端服务缺失（旧 DSH）时入口仍显示，点击只给可读错误 toast；工作区服务晚于面板挂载就绪时，面板自动补订阅，不需要刷新。附件模式还要求 `conversation.createDrafts` 可用。
### 0.16.8 标题模式约定
- 三种模式：`filename`（默认，保持 0.16.7 行为）、`firstLine`、`heading`。标题规则集中在 `src/shared/title.js`；Host 的 `lib/title.js` 与浏览器端 `src/client/reader/title-line.js` 导出同一实现，Markdown 清洗、文件名模板和日期 token 也由 `src/shared/` 共用。
- 标题模式只控制原始 Markdown 的展示投影。扫描/blocks 省略重复的标题文字，保留同行图片及源行号；不改写正文或源行数组。读取、重扫、切换标题设置、取消编辑及无修改保存均不写入 `.md`，其字节、修改时间与 inode 保持不变。
- 编辑抽屉的标题框与正文草稿双向同步；每轮标题输入基于固定的源行快照，清空、连续输入和 Markdown 中间态不会误覆盖下一段。直接编辑正文时重新确定目标。标题修改保留同行图片、block id 与其他行的原始换行和空白；编辑会话使用开始时的标题模式。只有用户修改并保存后才写入正文，正文模式不重命名文件。
- 新建时 `firstLine` 写标题纯文本，`heading` 写 `# 标题`；`{title}` 进入文件名时才走文件名清洗与 240 字节截断。
- 设置 →「便签」页顶部是三张带插画的大选择卡；文件名模式显示特殊字符/240 字节提示，正文模式显示模板输入、token 与实时预览。原图片处理设置在同页下移。
### 0.16 设置与配置约定
- 设置抽屉分文件夹 / 便签 / AI / 管理与关于；设置仅从便签面板内打开，不向 DSH 内置插件设置注册标签。顶栏只显示版本，「管理与关于」保留淡色小字的 GitHub 文字超链接与 by cavenzhong，下方以同样样式邀请觉得有帮助的用户在 GitHub 点 Star，跟随界面语言。
- 「管理与关于 → 界面语言」可选跟随 Harness（默认）、简体中文、English。切换立即生效，偏好保存在当前客户端的 `localStorage['dsh-sticky-notes.uiLanguage.v1']`（`system` / `zh` / `en`），不进设置草稿、Host 配置或仓库。存储不可用时仍可在当前面板切换；跟随模式响应宿主语言变化。界面语言不改变笔记、路径、自定义预设或 AI 提示词；已知 Host 诊断在显示时本地化，未知的系统或模型诊断保留原文。
- 仓库路径只显示一次；notesDir、attachmentDir 和 mapped 模式的 archiveDir 共用 VaultFolderPicker，显示仓库相对路径。菜单提供新建、系统选择、过滤与共享 folderHistory（上限 40）；隐藏目录和符号链接越界拒绝，库内浏览上限 1500 个文件夹。
- config.json 为唯一设置来源（AI 评论默认模型 `aiModel` 也在其中），默认 ~/.config/dsh-obsidian-memo/config.json，Windows 使用 APPDATA，支持 XDG_CONFIG_HOME 与 DSH_STICKY_NOTES_SETTINGS。旧 data/settings.json 首次迁移，原文件保留；JSON 内子文件夹均保存相对路径。location.json 只记住外部配置位置，不包含业务设置。
- state 与 settings 检查配置文件指纹并加载有效外部修改；无效 JSON 不覆盖文件或上次有效值，错误通过 settings.configFile.error 显示。saveSettings 接受 expected 配置版本，旧草稿拒绝覆盖；configFile.path / pinned / revision 为只读运行时元数据，不落盘。仅配置读取和变更串行，state 的全库扫描不占用配置队列；并发 state 复用扫描。保留兼容用的轻量 `settings` RPC，不扫描或传输便签。
- configFile({action: open | reveal | reload | load | relocate, path?})：打开、显示父文件夹、重载、加载已有文件、独占另存并使用新位置；环境变量固定时禁止切换。另存保存已提交设置，加载/重载替换草稿；原文件不删除。chooseConfigFile 直接弹出原生 JSON 文件选择窗，选中即走现有 load，取消不切换；macOS 使用 osascript，Windows 使用 OpenFileDialog，Linux 使用 zenity（需系统已安装）。chooseConfigDirectory 仍供另存操作选择目录。
- listFolders({vaultPath, workspace?}) → {folders, truncated}；createFolder({vaultPath, path, workspace?}) → {path}；新建仅允许仓库内非隐藏真实路径。pickDirectory 可传 vaultPath，在 Host 校验选择结果边界。三个端点在工作空间选择时传 `workspace: true`，额外排除归档目录及子树；通用设置选择不受影响。
- trash({action: info | reveal | empty, confirm?})：只在设置暴露额外的管理入口；日常 deleteNote / undoDelete 不变。empty 必须 confirm=true 且无生效撤回窗口，整体 .trash 转交系统回收 API，失败无永久删除兜底，不清空系统垃圾桶；与删除及撤回串行。macOS 使用 Foundation NSFileManager.trashItemAtURL，Windows 使用 RecycleOption，Linux 使用 gio trash。
- Emoji 为横向单行标签，溢出横向滚动，右侧固定加号；仅当前角色编辑器显示。输入岛标题按实际文字宽度布局，提示右对齐，空间不足时折到标题下方；正文上方保留分割线。顶栏移除刷新，自动轮询与异常重试保留。
### 0.15 删除与拖拽约定
- 操作栏展示「归档 / 删除」；拖到归档按钮并放手会立即按当前归档设置移动便签，不再停留等待选择目标。归档提示只跟随便签预览，说明便签将进入当前目录下命名的归档文件夹，或进入指定归档根目录下对应的默认工作空间/仓库相对结构。拖拽用内部 MIME `application/x-dsh-memo` 校验来源，取消与窗口失焦恢复输入岛且保留草稿。原位置保持原尺寸空虚线框；系统拖影使用透明图像，卡片预览通过 body portal 渲染，宽高均为原来的 1/3，并按缩略图实际尺寸绘制柔和阴影。提示与预览均在顶层，不受面板裁切；动作格高亮沿用操作栏圆角，渐变按目标变色。
- 操作栏和输入岛的右边界在浮动模式下根据实际阅读面板左边缘收缩；钉住时沿用 flex 分栏。拖拽切换保留输入岛占位与阅读面板宽度，避免墙面高度和列宽跳动。
- 移动坐标由一个 `requestAnimationFrame` 合并写入浮层 `translate3d`，不进入 React 状态、不读取卡片布局；目标变化复用便签墙元素。取消放手以 150ms transform 动画回到原位，有效操作以 110ms transform/opacity 淡出，遵循减弱动态效果设置。`drop` 与 `dragend` 共用一次会话收尾；占位保留到动画和文件操作完成，刷新不阻塞收尾，失败恢复原卡片。删除不清空其他便签的缩略图缓存。
- 内部卡片会话在 document 捕获阶段接收 `dragenter`/`dragover`，空白处 `drop` 直接启动回落，避免浏览器拒绝拖放的原生回弹延迟；操作栏先处理并停止冒泡，外部文件不进入本会话收尾。提示最大宽度稳定在 270px，接近左右边缘时对称缩窄；纯文字便签没有图片来源时跳过全库附件扫描。
- `deleteNote({ path })` → `{ undoToken, expiresAt, imageCount, sharedImageCount }`；只允许仓库内非隐藏的 Markdown，不接受符号链接；运行中的 AI 任务会阻止删除。
- Markdown 与独占本地图片直接成组移入仓库 `.trash/MEMO-…`，组内 `restore.json` 记录各文件原路径；仅使用库内文件读写，不调用系统垃圾桶、AppleScript 或 Finder，不使用永久删除兜底，不自动清空回收目录。回收专用读写允许 `.trash` 隐藏路径，普通图片保存与索引仍排除隐藏目录；`.trash` 本身和回收组不接受符号链接，创建前检查真实路径，禁止越界。
- 全库检查 Markdown 图片和普通链接，其他笔记还引用的图片、同名有歧义的裸附件、外部链接、仓库外路径与代码示例中的图片保留。失败时恢复已移动文件；无法自动恢复时错误提示给出暂存路径。
- `undoDelete({ undoToken })` → `{ restoredTo }`；Host 有效期 5000ms，过期文件继续保留在库内 `.trash`，可按清单手动恢复。整组预检与硬链接／独占复制恢复防止覆盖原位置的新文件；删除和恢复中途失败时回滚已移动文件，回滚失败则提示回收组位置。只清理成功恢复组的清单与空目录，不删除其他回收内容；并发删除/撤回串行执行。
- 复制从 `note` 读取完整正文（去 frontmatter）。文件名模式写入 `title + '\n' + body`；正文标题模式写入 `deriveTitle(body, mode) + '\n' + stripTitleLine(body, mode)`（用完整正文重新派生未截断标题，并去掉正文里的标题行），成功后显示提示。
## 1. 包结构与运行方式
- 包目录：仓库根目录；npm 使用 `dsh-obsidian-memo` 公共包，本地开发用 `link:` 引用。`package.json` 的 `dsh.bundle.patch` 指向随包发布的 `cordis.patch.yml`，让插件管理器按 npm 包版本检查与更新。
- 包名：`dsh-obsidian-memo`，ESM，零运行时依赖，`package.json` 为唯一运行时版本来源。
- Host 半：`lib/index.js`（Cordis 组合入口，`export async function apply(ctx, config)`）与 `lib/host/`（配置、扫描、文件操作、任务和 RPC 服务）；`lib/files.js`（真实路径校验、内容版本、原子写入）；`lib/capture.js`（快速新建便签：模板 meta、附件写入、独占发布）；`lib/obsidian.js`（在 Obsidian 打开：URI 构造 + 系统打开器）。
- Client 半：`src/client/` 为模块源码，`pnpm build` 生成 `lib/client.js` 单文件浏览器 bundle（`window.__ModuleLoader__.load({ id: 'dsh-obsidian-memo', factory(require) { ... } })`）。
- 设置：独立用户目录 config.json；旧 data/settings.json 首次迁移并保留。绝不写 Obsidian 仓库里的配置文件。
## 2. 通信通道
Host 插件在 web server 上注册包内已认证 RPC 路由 `/sticky-notes`（前缀），并复用 client-connection 的 RPC 信封协议：
```
POST /sticky-notes/<endpoint>
body: {"type":"client-request","rpcId":"...","method":"<endpoint>","payload":{...}}
resp: {"type":"server-response","rpcId":"...","result":{"ok":true,"value":...}}
```
认证复用 `ctx.connection.requestRejection({ headers })`（Host/Origin 检查 + 浏览器 Cookie / API Peer），因此 Web GUI 与桌面外壳都可用，也不需要自己处理 CSRF。Host 侧不使用 `ctx.connection.rpc.handle`：当前 DSH 版本里它在 effect 上下文取不到 `webServer`。
Client 通过客户端连接服务调用（同一条已认证通道，Web GUI 与桌面 App 都可用）：
```js
// inject = ['slots', 'locale', 'connection']
const result = await ctx.connection.rpc.call('/sticky-notes', 'state', payload, signal)
// result: { ok: true, value: unknown } | { ok: false, error: { code: string, message: string, details: object } }
```
- **失败信封必须带 `details` 对象**（`{}` 即可）：DSH 0.2.x 的 client-connection 解析器要求 `error.details` 是 record，缺失会把业务错误误判成 transport 错误（真实 code/message 全部丢失）。Host 的 `dispatch` 与路由级错误都遵循这一点。
- `endpoint` 只能是单段（`[A-Za-z0-9_$.-]`），且必须是 `endpoints` 的自有属性（不能是原型链上的 `constructor`/`toString`）。
- Client 必须捕获 rejection（网络/通道失败）与 `ok:false` 两种失败。
- 连续调用需串行或带 AbortController；页面卸载后停止轮询。
## 3. 数据形状
### 3.1 Settings（面板设置抽屉编辑后整份回传）
```ts
interface AiBudget {
  preset: 'low' | 'medium' | 'high' | 'custom'  // 低 / 中 / 高 / 自定义
  reasoningEffort: 'off' | 'low' | 'high' | 'max' // 非自定义档由预设决定
  maxTokens: number            // 256..65536；DeepSeek 的 max_tokens 含思考 token
}
interface Settings {
  vaultPath: string            // Obsidian 仓库根目录绝对路径；'' = 未配置
  notesDir: string             // 默认工作空间（主空间）绝对路径；'' = 未配置
  attachmentDir: string        // 新建图片目录绝对路径；'' = notesDir/_attachments
  archiveMode: 'local' | 'mapped'  // 默认 local
  archiveFolderName: string       // local 模式的单级目录名，默认「归档」
  archiveDir: string               // mapped 模式归档根目录绝对路径；'' = 未配置
  emojis: { id: string; emoji: string; label: string; prompt: string; callout: string; ai: AiBudget }[]
  imageCompression: { enabled: boolean; quality: number; maxDimension: number } // 0.14：默认 true / 70 / 2048
  includeSubfolders: boolean   // 0.13 新增：默认工作空间是否递归；缺省/非 false 一律 true；其它工作空间始终递归
  cardMinWidth: number          // 卡片列最小宽度，四档像素值，默认 248px
  workspaceShortcutsEnabled: boolean // 缺省启用；显式 false 关闭工作空间 Cmd 快捷键
  titleMode: 'filename' | 'firstLine' | 'heading' // 0.16.8：标题来源；默认 filename（旧配置升级不变）
  fileNamePattern: string      // 0.16.8：正文模式的自动文件名模板；默认 '{date}-{time}'，最多 120 字符
  deepseekSend: {              // 0.18.6：发送到 DeepSeek；默认每次弹菜单
    skipMenu: boolean          // true = 按下面的工作区与形式直接发送，不弹共享菜单
    workspaceId: string        // DSH 工作区 id；空串 = 默认工作区
    workspacePath: string      // 换机器/工作区 id 失效时按路径回退
    workspaceTitle: string     // 显示名缓存，仅用于设置页和提示
    format: 'text' | 'document' // text = 标题 + 正文；document = 原始 .md 文件作为附件
  }
}
```
- **模型目录（0.17）**：`aiModels` 用 `ctx.llm.listProviders()` 列出已注册 provider，再对每个 provider `await ctx.llm.listModels(provider)` 汇总模型（必须显式 provider；缺省会抛 `NO_ADAPTER`）。当前默认模型固定排第一，目录里存在同项时沿用其显示名；单个 provider 失败只跳过该 provider（`Promise.allSettled`），不产生未处理的 rejection——DSH 会把 `unhandledRejection` 当致命错误并退出 Host。
- **AI 预算（0.13）**：每枚评论 emoji 各自配置一份 `ai`。三档预设固定映射：`low = off / 2048`、`medium = low / 4096`、`high = high / 8192`（默认档 = `high`，即「一直用 high」）。`preset !== 'custom'` 时 Host 与 Client 都以预设数值为准；`custom` 才使用自定义的 `reasoningEffort` + `maxTokens`（`maxTokens` 夹到 256..65536 并取整，effort 非法回退 `high`）。旧 settings.json 没有这些字段时补默认 `high`。
- `callout` 取值：`note | abstract | info | todo | tip | success | question | warning | failure | danger | bug | example | quote`。
- Host 保存时会规范化：空串保留；路径不是绝对路径时相对 `vaultPath` 解析；emoji 去重 id；空 prompt 用默认值。
- 默认值见 `lib/settings.js` 的 `DEFAULT_SETTINGS`（含 4 枚默认 emoji 与默认建档提示词）。
- **工作空间（0.18）**：标签列表不是 Settings 字段，不写入 config.json；按仓库路径存在浏览器 localStorage `dsh-sticky-notes.workspaces.v1`，属于视图偏好（与排序、日期筛选同级）。
- **预设迁移（0.13）**：`readSettingsFile` 读到旧版（0.11 及更早）默认预设、且与 `LEGACY_EMOJIS` 逐字段完全一致时，整组替换为 0.13 的四个预设（😈 毒舌 / ✨ 另一面 / 🧭 落地 / 😇 真心话）。用户改过任何一项就原样保留。迁移只在读盘时发生在内存里，下次 `saveSettings` 落盘。
- **标题模式（0.16.8）**：`titleMode` 缺省/非法一律回退 `filename`；`fileNamePattern` 去首尾空白、空串回退默认、截到 120 字符，只影响之后新建的便签。模板 token：`{title}`（正文标题）、`{date}`（`YYYY-MM-DD`）、`{time}`（`HHmm`）、`{timestamp}`（`YYYYMMDD-HHmmss`），其余文字原样保留；展开后按 `sanitizeNoteFileName` 清洗，超过 240 UTF-8 字节在码点边界截断，清洗为空回退 `note-{timestamp}`，Windows 保留名加 `note-` 前缀。正文模式重名自动追加 `-2`…（最多 5 次），文件名模式仍报 `exists`。
### 3.2 NoteSummary（卡片直接用这个）
```ts
interface NoteSummary {
  path: string          // md 绝对路径（操作时回传）
  relPath: string       // 相对 vaultPath
  name: string          // 文件名去掉 .md
  title: string         // 当前标题模式下的展示标题：filename = 文件名；正文模式 = 派生标题（回退文件名，最多 LIMITS.titleChars）
  darkColor: string     // 暗色模式卡片底色（同一 tag 同一色相）
  excerpt: string       // 正文摘要（含第一段；已去 meta、callout、markdown 记号；~360 字）
  cardPreview?: string | null // 无图卡片的多行纯文本预览；有图或与 excerpt 相同时为 null；缺失时兼容旧 Host
  tag: string | null    // 相对所属扫描根（默认工作空间或挂载工作空间）的第一层子文件夹名；根目录文件为 null
  color: string         // 卡片淡色底（见 3.5）
  comments: Comment[]   // 最多 6 条，按文中顺序
  commentCount: number
  commentGroups: { emoji: string; label: string; count: number }[]  // 0.16.7：全部评论按 emoji+label 汇总（按首次出现顺序，最多 12 组），卡片只显示这个
  created: number      // 文件创建时间（birthtime，默认排序依据：新 → 旧）
  mtime: number
  size: number
  pending: { emoji: string; label: string } | null   // 该便签有一个 AI 评论任务在跑
  images: { source: string; alt: string; wiki: boolean }[]  // 0.13：正文图片前 3 张（不含评论 callout 里的图）
  imageCount: number   // 0.13：正文图片总数；> images.length 时卡片显示「＋N」
  imageOnly?: boolean  // 有图时提供：除标题与评论外，正文只有图片块；旧 Host 缺失时按摘要判断
  commentKinds: string[] // 0.13：全部评论里出现过的 emoji 去重（按出现顺序），用于"同类评论"判断
}
interface Comment {
  type: string          // callout 类型，未知时 'note'
  emoji: string         // 标题里识别出的 emoji；没有则 ''
  label: string         // 例如 '洞察'；没有则标题原文
  title: string         // callout 标题原文（可能含时间）
  time: string          // 识别出的 'YYYY-MM-DD HH:mm' 或 ''
  text: string          // callout 正文（多段用 \n；单条截断 500 字）
}
```
### 3.3 NoteFull（右侧抽屉查看/编辑用）
```ts
interface NoteFull extends NoteSummary {
  contentRevision: string // 原文件内容 SHA-256，保存时作为 expectedRevision 回传
  body: string          // 原始正文（不含 frontmatter，编辑模式直接编辑它）
  bodyLineOffset?: number // 正文显示时删掉的前导空行数，用于将 blocks.sourceLine 映射回 body 行
  blocks: { kind: 'p' | 'h' | 'li' | 'quote' | 'code' | 'hr' | 'image'; text: string; checked?: boolean; sourceLine?: number; marker?: string; source?: string; alt?: string; wiki?: boolean }[]  // sourceLine 为去掉 frontmatter 后正文的零基行号；image 带 source/alt/wiki
  comments: Comment[]   // 全部评论（最多 30 条）
}
```
### 3.4 Job
```ts
interface Job {
  id: string
  path: string
  emojiId?: string
  status: 'running' | 'done' | 'error' | 'cancelled' | 'accepted' | 'undone'
  error?: string
  errorCode?: string     // 0.13：失败错误码（如 'llm-token-budget'），Client 据此给可操作提示
  truncated?: true       // 撞上 token 上限但仍有正文时，评论已写入
  startedAt: number
  finishedAt?: number
  summary?: string       // 本次整稿的一句变化；写入成功才公开，不带整篇文档
}
```
Host 保留运行中或待验收的任务，以及最近 2 分钟内结束的其他任务；Client 用 `jobs` 变化驱动刷新。
### 3.5 卡片淡色（Host 分配，Client 不自己算）
按 `tag` 稳定分配（同一 tag 恒同色），无 tag 用纸白。Host 在 `NoteSummary.color` 里给十六进制色。
0.13 把日间纸色整体往白里调两档（用户反馈"卡片颜色更偏白、更淡一些"）：
| 名字 | 浅色 card.color | 深色 card.darkColor |
|---|---|---|
| 纸白（无 tag） | `#FDFAF4` | `#2C2721` |
| 苔绿 | `#F5F9F4` | `#232B24` |
| 杏 | `#FDF7F3` | `#2E2622` |
| 雾蓝 | `#F4F8FC` | `#222A33` |
| 藕荷 | `#FAF5FA` | `#2A242C` |
| 米 | `#FAF8F2` | `#2B2822` |
| 胭脂 | `#FDF5F6` | `#2E2426` |
| 青瓷 | `#F5F9F7` | `#222C29` |
浅色模式墨色（0.13：正文墨色统一压到 80% 不透明度，标题 100%）：
标题 `#2b2620`、正文 `rgba(87,81,74,.8)`、评论 `rgba(107,100,92,.78)`、弱化 `rgba(138,129,119,.72)`。
暗色模式（`body[data-ds-dark-theme]`）墨色：标题 `#EDE6D8`、正文 `rgba(210,201,186,.8)`、评论 `rgba(182,172,157,.78)`、弱化 `rgba(143,135,121,.72)`；卡片用 `darkColor`，卡内白底小块（tag/mini 按钮）改为 `rgba(255,255,255,.07~.14)`。
阅读抽屉（不在卡片上）正文文字同样压到 80%：用 `color-mix(in srgb, var(--dsw-alias-label-primary) 80%, transparent)`，并在前面写一条普通 `color` 作为不支持时的回退。
## 4. RPC endpoints
所有 payload 为 JSON；返回统一为 `{ ok: true, value } | { ok: false, error: { code, message } }`。
| endpoint | payload | value | 说明 |
|---|---|---|---|
| `state` | `{ knownRevision?: string \| null, workspaces?: string[] }` | 见下 | 主轮询入口；`workspaces` 是已挂载工作空间的仓库相对路径（Host 只接受仓库内可见目录，非法项忽略） |
| `note` | `{ path: string }` | `NoteFull` | 打开右侧抽屉只读视图 / 编辑前取全文 |
| `searchNotes` | `{ query: string, paths: string[] }` | `{ matches: string[] }` | 只匹配完整 Markdown 正文（不含 YAML frontmatter）；每批不超过 64 个路径、关键词最多 1024 个 UTF-16 单元。沿用便签的真实路径与大小限制，跳过已不存在或不允许读取的路径；只返回匹配路径，不下发正文 |
| `noteFile` | `{ path: string }` | `{ path, name, text }` | **0.18.6**：读取原始 `.md` 文件供附件模式上传；只读，不解析、不改写；0.18.7 起 Client 仅在上传副本中移除评论 callout |
| `createNote` | `{ title: string, body: string, images?: { dataUrl: string }[], targetDir?: string, folder?: string }` | `{ note: NoteSummary \| null, path: string }` | 0.14：在 notesDir 顶层新建，独占发布拒绝覆盖；0.16.8：正文模式把 `title` 写成正文首行/一级标题，文件名由设置里的模板生成并自动避让重名；0.18：优先用绝对 `targetDir`（仓库内可见、已存在目录）落进当前工作空间；旧 `folder` 相对默认工作空间兼容；越界/隐藏拒绝，缺省仍在默认工作空间；图片由 Client 按设置处理后上传 |
| `saveNote` | `{ path: string, body: string, name?: string, expectedRevision: string }` | `{ note: NoteSummary }` | 同时保存正文与文件名；0.16.8：正文模式省略 `name`，只写正文、不重命名；拒绝同名覆盖；缺少或不匹配编辑版本返回 conflict |
| `toggleTask` | `{ path: string, sourceLine: number, checked: boolean, expectedBody: string }` | `{ note: NoteSummary }` | 只修改任务标记；内容已变化返回 conflict；不允许修改代码块 |
| `reorderTask` | `{ path: string, sourceLine: number, targetLine: number, after: boolean, expectedRevision: string }` | `{ note: NoteSummary }` | 只在阅读态允许拖拽；普通无序项和待办可整项排序（含子项与续行）；顶层项可跨空行及正文段落，落在完整段落或同级项的前后；嵌套项仍限同一连续列表、同一父级（保留原 RPC 名）；版本不匹配返回 conflict；frontmatter、空行和原始换行分隔符保留 |
| `readImage` | `{ path: string, source: string, wiki?: boolean, maxBytes?: number }` | `{ dataUrl: string }` | 读取仓库内图片；默认上限 8 MB，传 `maxBytes` 时以它为准；**超过上限统一报 `too-large`**（卡片缩略图用 `LIMITS.cardImageMaxBytes` 避免把大图塞进卡片）；校验真实路径；wiki 裸附件名歧义时拒绝。附件名查找结果会缓存（以真实路径复核），避免卡片缩略图反复全库遍历 |
| `comment` | `{ path: string, emojiId: string }` | `{ jobId: string }` | 启动 AI 评论任务，立即返回 |
| `deleteComment` | `{ path: string, index: number, expectedTitle: string, expectedTime: string }` | `{ note: NoteSummary, undoToken: string, expiresAt: number, removed: { title, label } }` | **0.16.7**：删除第 `index` 条评论 callout，只改 callout 与相邻一个空行；标题/时间不匹配（文件已被改）返回 `conflict`；5 秒内可撤回 |
| `undoDeleteComment` | `{ undoToken: string }` | `{ restoredTo: string, note: NoteSummary }` | **0.16.7**：仅在删除后文件未被再次修改时整份写回原文；token 过期 `not-found`，内容已变 `conflict` |
| `archive` | `{ path: string }` | `{ undoToken: string, to: string }` | 按当前归档设置移动便签 |
| `undoArchive` | `{ undoToken: string }` | `{ restoredTo: string }` | 撤销归档；归档后的文件被编辑、替换或删除时返回 `conflict` |
| `moveNote` | `{ path: string, targetDir: string }` | `{ to: string, undoToken: string, note: NoteSummary \| null }` | **0.18**：把便签移动到仓库内的工作空间目录；目标必须已存在、可见且不是当前目录或归档目录及其子树，按操作引擎移动，同名自动加 ` (2)`；运行中的 AI 任务阻止移动；返回撤销 token |
| `undoMove` | `{ undoToken: string }` | `{ restoredTo: string }` | **0.18**：撤销工作空间迁移；与 `undoArchive` 共用原引擎与 token、路径边界、文件版本校验 |
| `openInObsidian` | `{ path: string }` | `{ url: string }` | **0.13.8**：用系统打开器打开 `obsidian://open?path=<绝对路径>`（macOS `open` / Windows `cmd start` / Linux `xdg-open`）；只允许仓库内已存在的文件；失败 `open-failed` |
| `settings` | `{ knownRevision?: string }` | `{ configured, version, revision, settings, unchanged? }` | 兼容用的轻量配置读取，不含 notes/jobs |
| `saveSettings` | `{ settings: Settings, expected?: string }` | `{ settings: Settings }` | 规范化后落盘；仅扫描范围变化清空扫描缓存 |
| `pickDirectory` | `{ vaultPath?: string, workspace?: boolean }` | `{ path: string \| null }` | 系统目录选择器；可限制到仓库内，工作空间模式还排除归档目录及其子树；当前不提供初始目录参数 |
| `rescan` | `{}` | `{ revision: string }` | 手动刷新 |
`state` 的 value：
```ts
interface StateValue {
  configured: boolean       // vaultPath 与 notesDir 都已配置且 notesDir 存在
  revision: string          // 便签集合指纹；变化时 notes 才会下发
  version: string           // 0.13：插件实际版本（package.json 的 version；旧 Host 可不带）
  unchanged?: true          // 传入的 knownRevision 与当前一致：本次不含 notes
  notes: NoteSummary[]
  jobs: Job[]
  settings: Settings
  error?: string            // 例如 notesDir 不存在、没有权限
}
```
- Client 每次带上次的 `revision`；`unchanged` 时只合并 `jobs`/`settings`。
- 任何写操作（createNote/saveNote/comment/deleteComment/undoDeleteComment/archive/saveSettings）之后 Client 主动 `state` 一次；`revision` 变了就整份替换 notes。
### 4.1 错误码
`conflict` `not-configured` `bad-request` `not-found` `fs-failed` `exists` `too-large` `llm-unavailable` `llm-failed` `llm-token-budget` `picker-unavailable` `open-failed` `busy`
`llm-token-budget`（0.13）：模型撞上 `maxTokens` 上限、且思考把预算用光导致正文为空。Host 把它写进 `Job.errorCode`，Client 弹「去设置 · AI 预算」的可操作提示，而不是只显示含糊的失败文案。
`open-failed`（0.13.8）：系统打开器执行失败（没装 Obsidian、没有 `xdg-open`、命令超时等）。Client 用 error toast 展示 `error.message`，不写任何文件。
## 5. 行为规则（Host 已实现，Client 只展示）
- **默认排序**：按文件创建时间降序（新 → 旧），前端可切换排序。创建时间相同按路径排，不按展示标题或修改时间排。
- **编辑不刷新创建时间**：macOS 本地文件由插件原子更新时，保存正文、勾选待办、评论及其撤回会保留文件创建时间，修改时间照常更新。其他平台及不支持此时间戳行为的文件系统仍以操作系统提供的时间为准；外部应用替换文件所产生的新创建时间会反映在扫描结果中。
- **保存正文**：在文件写入队列内检查 `expectedRevision` 是否匹配当前原文；不匹配返回 `conflict`，不写文件。仅替换正文并保留 frontmatter 内容；仍无跨进程文件锁。
- **AI 评论**：点击后异步生成；追加在文件末尾，形如：
  ```
  > [!quote] 🔍 洞察 · 2026-11-03 22:10
  > 评论正文
  ```
  0.13：Host 在 `NoteSummary.commentKinds` 里给出已有评论的 emoji 去重集合；Client 在生成同 emoji 评论前先弹确认（见 7.7）。
- **删除评论（0.16.7）**：`deleteComment` 先按 `parseNote(..., { withRanges: true })` 找到第 `index` 条 callout 的正文行号，校验标题与时间后删掉整段 callout；前后各有一个空行时只收掉一个。通过 `replaceNoteFile` 原子写盘，随后失效并重扫。撤回 token 由实例 session 持有 5 秒，记录删除前原文与删除后的内容版本；撤回请求不带路径，端点自己对同一文件加写锁，只有版本仍等于删除后的版本才整份写回，否则返回 `conflict`。抽屉里删除成功后刷新便签墙，并给 5 秒 toast 撤回。
- **AI 预算（0.13）**：评论按该 emoji 的 `ai` 传 `maxTokens` / `reasoningEffort`；若所选 provider 明确不支持该档位（`UNSUPPORTED_REASONING_EFFORT` 或 “does not support reasoning effort”），Host 去掉 `reasoningEffort` 重试一次，避免把模型能力差异变成整次失败。DeepSeek 的 `max_tokens` 是总输出预算，思考 token 也算：撞上限且无正文 → `llm-token-budget`（Client 提示去调设置）；评论撞上限但有正文 → `Job.truncated = true`，评论照常写入，Client 用同一条 toast 引导调高预算。预算在设置抽屉里按「低 / 中 / 高 / 自定义」四档选，默认高（`high` / 8192）。
- **子文件夹**：`settings.includeSubfolders === false` 时默认工作空间只扫描顶层 md；其它挂载工作空间始终递归。递归上限 5 层（隐藏目录 / `.obsidian` / 符号链接照旧跳过）。主空间在关闭该开关时只显示顶层，即使某个子文件夹也被挂成其它工作空间；自定义工作空间不受该开关影响。设置变化写入 revision，触发整份 notes 刷新。
- **多根扫描（0.18）**：Client 在 `state` 的 `workspaces` 里上报已挂载目录；Host 校验为仓库内可见、真实存在的目录（忽略 `.`、`..`、隐藏、绝对、越界、缺失及归档目录内的项，最多 24 个），在默认工作空间之外补扫这些根。每个文件只归入第一个命中的根（默认优先，其次按标签顺序）；`tag`/颜色按该根相对路径计算，`relPath` 仍相对仓库。有效 roots 增删或重排即使未改变便签集合，也会改变 scanKey/revision，触发整份 notes；写操作后的自动扫描沿用最近一次 `state` 的 roots。
- **卡片图片**：Host 从正文块里抽出前 `LIMITS.cardImages`（3）张图片的来源给 `NoteSummary.images`，并给总数量 `imageCount`；只读正文，不读评论 callout 内的图片。
- **归档**：`archiveMode=local` 时移动到便签所在目录下的 `archiveFolderName` 文件夹（任何工作空间的便签都适用）；`archiveMode=mapped` 时默认工作空间内的便签沿用原有 notesDir 相对结构，其它工作空间的便签按仓库相对结构映射到 `archiveDir`。mapped 根目录必须在仓库内、不能与默认工作空间重叠且不能位于隐藏目录。目标路径经真实路径边界校验；同名冲突自动加 ` (2)`；返回可撤销 token（Client 展示 6 秒撤销条；token 服务端保留 10 分钟）。活动扫描在 local 模式排除仓库内所有同名归档子树，在 mapped 模式排除 `archiveDir` 子树；检查路径及其真实位置，直接挂载这些目录或别名也不会显示归档便签。
- **便签路径边界（0.18）**：`assertNotePath` 从默认工作空间扩大到整个仓库，但拒绝隐藏目录（`.` 开头，含 `.trash`/`.obsidian`）、非 md 与越界符号链接；这样挂载在仓库任意可见目录里的便签都能阅读、编辑、评论、归档和删除。默认工作空间仍必须配置，主空间才有明确来源。
- **工作空间迁移（0.18）**：`moveNote` 允许移动到仓库内可见、已存在的非归档工作空间，源与目标真实路径相同返回 `bad-request`。移动与保存对源文件使用同一写锁；目标同名自动加 ` (2)`。返回的 `undoToken` 由实例 session 持有 10 分钟。迁移和归档的撤销对两个路径加锁，校验仓库边界；目标文件已被编辑、替换或删除返回 `conflict`，原位置已被占用返回 `exists`。迁移不移动图片附件：新建图片使用仓库相对 wikilink，移动便签后仍可解析。
- **工作空间新建（0.18）**：优先 `createNote.targetDir`（绝对路径，仓库内可见、已存在目录）；旧客户端的 `folder` 仍相对默认工作空间解析。Default Template 的文件夹映射按目标文件夹匹配。目标目录不存在时 `not-found`；越界、隐藏或归档目标时 `bad-request`。
- **在 Obsidian 打开（0.13.8）**：校验 `path` 在仓库内且是已存在的文件后，构造 `obsidian://open?path=<encodeURIComponent(绝对路径)>`，用 argv 形式调系统打开器（darwin `open` / win32 `cmd /c start "" <url>` / 其他 `xdg-open`；5s 超时）；成功返回 `{ url }`，失败 `open-failed`。不写任何文件。
- **标题来源（0.16.8）**：`filename`（默认）= md 文件名；`firstLine` = 正文第一个非空行（ATX 标题取标题文字）；`heading` = 正文第一个一级标题（跳过代码围栏；空 H1 继续找）。正文模式取不到标题时回退文件名；标题行在阅读视图里不重复渲染，但保留在正文与编辑草稿中。
- **操作引擎**：`settings.operationEngine` 为 `obsidian-cli`（旧配置缺省或非法值的默认）或 `direct`。作用于工作空间移动、归档、文件名更改及它们对应的移动撤销；只改正文、新建、删除至 `.trash` 及删除撤回不切换引擎。撤销 token 绑定原引擎，不能把一次 CLI 移动用直接模式移回而留下错误引用。
- **Obsidian CLI**：Host 不注册新库或写入 Obsidian 配置，不维护全库反链索引。按真实路径识别已注册的所属库（包括配置目录是该库子目录），拒绝重叠库与源、目标路径上的默认嵌套库标记；命令显式指定库 ID 和库相对的完整文件路径。只读预检核对 CLI 返回的库根与运行中的「自动更新内部链接」开关。`obsidian-cli-unavailable` 不移动，提示去设置手动选择直接模式；CLI 撤销遇到同类问题返回 `obsidian-undo-unavailable`。命令发出后必须确认 CLI 返回成功且磁盘状态相符；否则返回 `obsidian-move-uncertain` 并报告观察到的位置，不重试，不静默降级。Host 的其它 Markdown 写入在迁移窗口内等待；不保证外部程序或跨库链接的写入与更新。
- **保存时改名**：`saveNote` 带 `name` 时先写正文再改名（0.16.8 起正文模式不传 `name`，因此不重命名）；目标同名拒绝。新建、删除恢复以及直接模式下的改名、归档与归档撤回复用 `moveFileExclusive`，硬链接发布或独占复制后才移走源文件，避免重名检查后的并发覆盖；大小写不敏感文件系统上指向自身的大小写改名保留 rename 特例。若正文已保存但发布时出现重名，返回 exists 并说明正文保留在原文件。CLI 模式先完成只读预检；预检不通过不会写正文。新建与改名共用 `lib/filename.js` 的规范化：清理路径/Markdown 特殊字符、C0 控制符、零宽/双向控制字符，NFC 归一、去首尾点与空格，拒绝空名、Windows 保留设备名（CON/PRN/AUX/NUL/COM1-9/LPT1-9）与超过 240 UTF-8 字节。
- **不渲染 meta**：frontmatter 不进卡片内容。
- **Obsidian block id（0.13.9）**：`^qa-daily-preview-1e5t8lm` 这类 block id 只出现在**行尾**，由 `lib/notes.js` 的 `stripBlockIds()` / `stripInline()` 去掉：先在原始行上按「行尾锚点」删除，再把段落拼成一行，因此**只删锚点本身、保留锚点后面的文字**（下一行内容不受影响）；同时不会误删行中/行内代码里的 `^`（行中的上标 `x ^2`、行内代码 `` `^abc` `` 原样保留）。0.13.8 之前只匹配字符串末尾，段落拼接后中间的 block id 会漏出来。
- **文件监听**：Client 轮询 `state`（默认 4 秒，页面隐藏时暂停）；Obsidian 编辑会在数秒内反映。
## 6. Client 半技术要求
### 6.1 格式
```js
window.__ModuleLoader__.load({
  id: 'dsh-obsidian-memo',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')   // 需要 portal 时才用
    const h = React.createElement
    // ...
    return { inject: ['slots', 'locale', 'connection'], apply, __test? }
  },
})
```
- 只允许 `require('react')` / `require('react-dom')`。**不要** require `@deepseek-ai/*` 包（ui-primitives 也不行）。
- 不用 JSX（手写 `h(...)`），不用 TypeScript。
- 不读写别人的 DOM；不向 `document.body` 挂节点（自己的浮层都挂在面板容器内）。
- 样式用 `ctx.effect` 注入一个 `<style data-plugin="sticky-notes">`，卸载时移除。
- `src/client/testing.js` 集中组装 `__test`，导出被测试的纯函数、组件和相关 hooks。优先验证请求顺序、草稿保留、保存和切换行为，不绑定内部函数的源码布局。独立浏览器运行所需的少量 AI 预设常量继续由漂移测试校验。
### 6.2 内部职责
Client 在 `src/client/` 按 ES 模块维护，使用仅开发时依赖的 esbuild 生成一个发布文件；保持零运行时依赖，不引入状态管理库。修改入口和测试映射见 [架构导航](ARCHITECTURE.md)：
- `useNotesData`：`state` 请求协调器、响应代次、轮询、取消与错误处理。乐观写入也会使旧请求失效。
- `useNoteEditor`：抽屉读取、编辑草稿、内容版本与保存。切换或重开抽屉后的旧请求不能影响新草稿。
- `useSettingsDraft`：设置草稿、选择目录和保存；实时设置刷新不覆盖草稿。关闭重开、切换仓库或加载另一份配置后，旧异步结果不能写入新草稿。
- `useNoteImage`：卡片与阅读图片共享视口懒加载、最多三个并发的可取消队列；阅读可复用卡片已读取的原图，卡片沿用 1.5 MB 上限与 LRU，阅读沿用 8 MB 上限。
- `useWorkspaces` 持有工作空间标签列表（按仓库路径存 localStorage）、当前范围、添加/删除/排序与便签迁移；`panel/workspaces.js` 是纯路径与筛选规则，`workspace-bar.js` 只渲染标签、加号文件夹选择、右键菜单、拖动排序与拖放状态。标签只是视图，不写仓库。
- `wall/`、`reader/`、`drag/`、`ai/` 和 `panel/` 各自管理筛选分页、抽屉布局、拖拽会话、任务交互与快捷键；`panel.js` 组合这些 hooks 和视图。
- 样式分模块保持原有组合顺序；中英文文案分别维护。`lib/client.js` 为提交到仓库的生成文件，测试和发布会检查源码一致性。
### 6.3 注册
```js
function apply(ctx) {
  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'sticky-notes: dictionaries')
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
    { name: 'sidebar.panellist', id: 'sticky-notes', order: 3, label: () => t('nav.label') },
    PanelIcon,
  ))
  ctx.slots.inject('main', () => ctx.slots.register(
    { name: 'main', key: 'sticky-notes' },
    StickyNotesPanel,
  ))
}
```
- `PanelIcon` 只画 icon：`function PanelIcon({ size, active })`，SVG 尺寸用 `size`，`aria-hidden`。不要绑点击（侧栏外壳负责按钮与选中）。
- 主面板组件 `StickyNotesPanel` 组合数据、轮询与各功能 hooks，向视图提供状态和操作。
- 提交输入框回车时 `preventDefault` + `stopPropagation`（避免触发宿主快捷键）。
### 6.3 主题与字体
- 面板背景/边框/主文字用 token：`--dsw-alias-bg-base`、`--dsw-alias-bg-layer-1`、`--dsw-alias-border-l1`、`--dsw-alias-label-primary/secondary`、`--dsw-alias-brand-primary`、`--dsw-alias-state-error-primary`。不要写死面板色。
- 卡片颜色用 `NoteSummary.color`（淡色纸），卡上文字用固定墨色（见 3.5），浅色卡片在深浅主题下都好看。
- 字体：
  - 标题（保持 0.11 的宋体加粗，0.13 曾试过猴尊宋体但效果不好已撤回）：`"Songti SC", "STSong", "Songti TC", "SimSun", "宋体", "Noto Serif CJK SC", "Noto Serif SC", serif`
  - 正文/控件：`"PingFang SC", "Heiti SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`
- 尺寸对比要明显：标题 19–21px / 600；正文 12.5–13px / 400、行高 1.55–1.65；评论 11.5–12px；tag 10.5px、字距 .04em。
- 0.13 正文透明度：卡片摘要与抽屉正文文字统一 80% 不透明度（见 3.5）；标题保持 100%。
- **署名**：面板顶栏只显示 `v<Host 版本>`；Host 从 `package.json` 下发版本，Client 不保留版本常量。「管理与关于」首项为介绍卡，展示产品名、中英文简介、Host 版本（缺失时不显示）、作者 cavenzhong 和 GitHub Star 链接；不在底部重复显示关于区，locale 描述不带版本。
- 整体简约、留白足；圆角 10–12px；卡片阴影很轻（`0 1px 2px rgba(0,0,0,.04)`）。
## 7. UX 规格
### 7.1 布局
- 整面板：纵向 flex，`height: 100%`，`min-height: 0`；便签墙占满剩余高度，0.14 起底部浮岛 `CaptureComposer` 绝对定位在墙下方（不占 flex 高度），由 `.SN_wallWrap[data-capture='true']` 给墙/空态补底部 padding，`--sn-capture-height` 由 `ResizeObserver` 按实际高度更新。
- 顶栏（0.18 起约 78px、两行；0.18.6 展开侧栏时顶部净空收窄约一半）：
  - **侧栏折叠自适应（0.18.6）**：侧栏展开（`data-sidebar-wide='true'`）时，macOS 顶栏内边距从 `48px + 10px` 收窄为约 `34px`；折叠或状态未知时保留原距离。Windows/Web 同理做小幅收窄，避免标题与操作按钮上方出现多余留白。
- 顶栏第一行：左侧「Obsidian MEMO」宋体 18px / 600 + 紧跟在后面的小字 `v0.18.7`（**0.13.4 起显示完整版本（含补丁号，0.13.9.2 起支持四段版本号），由 Host 的 `state.version` 自动派生**；约 11px、透明度 .45）+ 计数（`123 张便签`，**按当前日期筛选后的数量**）；同一行右侧从左到右：**日期筛选控件（0.14，操作区第一个；点击切换、悬停弹档位菜单）**、子文件夹开关（0.13）、排序按钮（点击弹排序菜单）、搜索开关（非 Zen）、设置齿轮。**第二行**是工作空间标签栏，取代 0.17 及以前的当前目录路径行（见 §7.9）。
- **子文件夹开关**：顶栏 `aria-pressed` 与统一紫色选中样式反映当前工作空间设置。主空间沿用 `Settings.includeSubfolders`：点击后乐观更新、`saveSettings` 成功后重新扫描，失败回滚并提示。自定义空间默认包含子目录；切为仅顶层时只筛选本地视图、不改变 Host 扫描范围。
- 中间：可滚动便签墙。`display:grid; grid-template-columns: repeat(auto-fill, minmax(248px, 1fr)); gap: 14px; padding: 18px 22px 28px`。卡片统一高度 208px，内容超出裁切。**0.13 明确：卡片有图片时也不加高。**
- **动态加载（0.13.8）**：便签墙首屏只渲染前 `WALL_PAGE_SIZE`（50）张；墙底放一个哨兵元素，用 `IntersectionObserver`（root = `.SN_wall`，`rootMargin: 0 0 320px 0`）在接近底部时补下一批 50 张。补批时哨兵变成一行 `.SN_loadMore`：**三点脉冲动画 + 「加载中…」11px 淡字**，高度 44px；空闲时 1px 不可见、`pointer-events:none`。排序 / 日期筛选（含开关）变化时 `visibleLimit` 重置回 50；观察器在每次补批后重建，所以首屏 50 张填不满高面板时会继续补到填满或没有更多。补批前先渲染一帧「加载中」再切下一批（data 已在内存，渲染很快时几乎不可见）。**不做虚拟列表**（不卸载已渲染卡片）。
- 默认排序 = 文件创建时间降序（新 → 旧）；排序依据 host 下发的 `note.created`，前端可切换。
### 7.2 卡片（0.13 版）
- **细边（0.19）**：卡片平时有 0.5px 细边；鼠标悬停时细边变白、保留投影，移开后恢复原色。浅色和深色主题一致，不影响紫色滚动定位描边或键盘焦点环。
- 结构（从上到下）：标题（宋体加粗，多行两端对齐、末行左对齐，**无 byline**）→ 正文摘要（无正文不渲染）→ 评论条（只显示 emoji、标签和加粗条数；无图最多 2 类、有图 1 类，其余显示 `＋N` 类）→ 底部图片区（仅纯图便签使用通栏）。整张卡片点击打开右侧阅读面板，悬停操作区绝对定位在底部，不挤压内容。文件夹 tag 只在卡片菜单激活时出现，绝对定位于右上角覆盖标题、不占标题宽度，背后加同纸色的半透明渐变蒙层，标签与右侧预览共用同纸色胶囊样式，底色直接取当前纸色，浅色主题文字取对应深纸色；深色主题反用对应浅纸色保证可读。便签 hover 保持普通箭头（cursor:default），不使用手指或抓手光标；按钮和链接保留各自交互样式。
- **文字分配**：卡片仍为 208px。有正文时，评论和预览图片先占用所需高度。无图有正文时给正文保留至少两行的空间（若正文足够），并在文字区末尾多留一行左右（不抬高评论条，卡片下缘仍留 14px），短标题时正文最多显示 7 行；有图有正文时，标题最多 3 行，正文至少预留 1 行、短标题时用剩余空间显示最多 4 行。无摘要时不留空摘要位；仅标题（不含正文，tag / 评论等 meta 不计正文且不含图片）的卡片在纸色背景右下绘制低对比度的弯引号水印，墨色随浅/深纸色切换；纯图便签的标题最多 2 行，标题和评论下方的剩余高度交给图区，其余无摘要卡片的标题维持最多 7 行。排版只通过 CSS 获取可用高度，不逐卡测量、监听或触发重渲染。
- **无图正文预览**：Host 扫描时复用正文解析，生成最多 360 字加省略号的 `cardPreview`，保留紧凑换行、无序列表圆点、有序列表原编号和待办 `☐` / `☑`。不下发代码块、frontmatter、独立分界线或评论正文作为预览；正文模式的标题不重复。Client 只把摘要中的列表和待办标记替换成同为 5px 的圆点：普通无序列表项灰色实心、已完成紫色实心、未完成为 50% 不透明度的紫色实心；有序编号保留。紧凑摘要中的待办同样套用样式，不额外加载全文或挂载交互控件；点击仍打开阅读面板，勾选操作在阅读面板内。摘要 `excerpt` 和阅读块保持兼容。
- **图片区**：最多显示 `note.images` 前 3 张。只有图片（包括 HTTP(S) 图片）、没有其他正文内容时，图片区填满标题和评论下方的剩余区域，四周留白，上方间距与普通卡片的标题到正文间距一致（6px）；单张占满留白内的宽度，多张等宽铺开，间隔 8px。图片使用 7px 圆角、等比覆盖图位、顶部对齐，额外张数 `＋N` 叠加在第三张右下角，不占宽度。有正文（包括代码块等不进入摘要的内容）时保持原样：64×64 圆角方图，左对齐，距卡片底部保留留白，`＋N` 在缩略图后。
  - 懒加载：卡片接近视口（IntersectionObserver，root 为便签墙，提前约 200px）才请求 `readImage { path, source, wiki, maxBytes: 1500000 }`；失败/超限/非图渲染同色系淡占位，不出错误文案、不打断卡片。
  - 网络图片（http/https）直接 `<img src>`；本地图片用返回的 dataUrl。缩略图在模块内缓存（key = `path\0source`，**按字节预算 ~24MB 的 LRU**，条目上限兜底，面板卸载清空），切走再回来不重复请求。
  - **并发上限（第 3 轮）**：图片加载走模块级队列，同时最多 3 个 `readImage` 在飞；排队项在卡片卸载/abort 时取消，避免一次涌入多个 MB 级 base64 造成主线程卡顿。
- **hover 操作区（0.13 修正版）**：hover / focus-within 时浮出：
  1. 一行：**所有 AI emoji 预设平铺**（`settings.emojis` 每枚一个 27×27 方形 icon 按钮，只画 emoji 字形，`flex-wrap` 支持最多 12 枚）。**鼠标悬停（或键盘 focus）某一枚时，在该按钮上方浮出一枚小标签显示该预设的 `label`**（如「毒舌」「另一面」「落地」「真心话」）——不是折叠菜单、不需要点击展开。点击某枚 = 对该便签发 `comment`（同 emoji 已有评论时先确认，见 7.7）。
  2. **分割线**。
  3. 一行（0.18.6）：`复制` / **DeepSeek 鲸鱼图标（紧凑图标按钮，title 为「发送到 DeepSeek」）** / **`在 Obsidian 打开`（行内最右、`margin-left:auto`；转发 icon + 紫色高亮粗体文字）**。复制读取完整正文并写入剪贴板；DeepSeek 打开共享发送菜单；归档从拖拽栏或阅读面板进入；打开则发 `openInObsidian { path }`，由 Host 打开 `obsidian://open?path=…`；失败只 toast，不影响其他操作。支持拖拽删除与 ⌘ / Ctrl + Backspace，卡片右上角不显示快捷删除按钮。
  - **操作区渐变与图片预览**：便签卡片上的菜单出现时，使用与当前纸色一致的渐变盖住按钮背后的正文，不透明部分超过 emoji 行上缘，透明过渡继续向上延伸。图文便签按原规则隐藏缩略图，移出卡片后恢复；纯图便签保留图片、不改变排版；菜单渐变更不透明（85%），并向上延伸 44px，避免底图干扰操作按钮与 emoji。不移动按钮、不扩大点击区域，浅色与深色主题共用这一规则。
  - 抽屉打开时整个操作区不出现（保持现有行为）。
- 卡片有 `pending` 时：操作区位置显示 `✍️ 正在写评论…`。
- **单击卡片打开右侧抽屉**（没有选中态）；点击仅在当前卡片播放约 150ms 的轻微缩小回弹，仅动画化 `scale`，不读布局、不更新墙状态；拖拽、预览和「减少动态效果」偏好不播放。卡片聚焦或悬停时 Enter 不再打开详情。面板内 Enter 默认聚焦输入岛，包括卡片、按钮、阅读面板与菜单；输入岛内输入和右侧标题、正文编辑保留原行为，输入法组合态不拦截。按键在捕获阶段处理，避免卡片处理器或按钮默认点击抢先执行；Tab 保持原生焦点顺序。**从侧栏/菜单切换到本面板时面板容器（`tabIndex=-1`）自动获得焦点**，因此不必先点击面板，直接 Enter 即可进入输入岛；面板容器不画焦点环。
- 空状态 / 未配置 / 出错：面板中央说明 + 主按钮（去设置 / 重试）。
- 加载中：首次 fetch 显示骨架。
### 7.3 右侧抽屉（查看 / 编辑）
- **overlay 态（未锁定）**：从面板右侧推出，宽度约面板 1/3（`width: 34%; min-width: 340px; max-width: 620px`），单屏、双屏均占满整个面板高度，覆盖顶栏和工作空间栏的右侧，不加遮罩。便签墙、空态、输入岛与拖拽操作栏整体按抽屉实测宽度向左避让，卡片网格重新排布；拖宽或窗口缩放同步更新，关闭后恢复全宽，不重复偏移输入岛。剩余墙宽小于默认卡片列宽时允许单列收缩，避免撑入阅读面板。滑入动画 160–200ms。
- **可拖宽**：默认 `width: 34%`，抽屉左边缘 10px 拖拽热区（`cursor: col-resize`），锁定及未锁定均与评论拖拽线使用同款 2px 紫色悬停/拖动高亮，未锁定范围 `[320px, min(960px, 面板宽 × 0.8)]`；宽度写入 `localStorage['dsh-sticky-notes.drawerWidth']`，双击把手恢复 34%。
- **锁定（0.13 新增）**：抽屉头部右上、关闭按钮左侧有锁定按钮（0.13.9 起为**图钉图标**：钉住 = 实心，未钉住 = 空心；`aria-pressed`）。**锁定态不显示关闭按钮**（只留锁定/解锁按钮）；解锁态才显示关闭。两种模式都可用 `Esc` 关闭（锁定态的键盘退路）。
  - 未锁定 = 上述 overlay：浮层挂在面板根节点，不受工作空间栏或分屏容器限制；点空白墙、未被覆盖的顶栏非交互空白 / 同一张卡片关闭。顶栏按钮和菜单操作不关闭抽屉。顶栏的「单击」在指针移动小于 3px 时生效；按住拖动超过 3px 视为移动窗口，不关闭抽屉。
  - **打开定位（0.19）**：用户点卡片打开或切换阅读抽屉后，等避让宽度生效，再按卡片重排后的实际行缓动滚到所属便签墙视口第一排（约 180–360ms，接近目标时减速；系统开启「减少动态效果」时直接定位）。即使点击的是最后一排也可定位，必要时临时补底部滚动空间；用户主动滚动、切换卡片或关闭抽屉会中断尚未完成的滚动。定位完成后在卡片内容上方显示 1px 紫色描边，保持 0.5 秒，再用 0.25 秒渐隐。自动恢复抽屉不触发；双空间只主动滚动来源墙。
  - 锁定 = **内联双栏**：`.SN_body` 改为 `display:flex; flex-direction:row`，便签墙 `flex:1; min-width:0`，抽屉作为普通 flex 子项（无阴影、无绝对定位），左右并排、互不遮挡；抽屉打开/切换卡片时保持锁定。
  - 状态持久化 `localStorage['dsh-sticky-notes.panelLocked'] = '1'`（默认 '0'）。锁定态点空白墙 / 同一张卡片**不关闭**，只切换内容；`Esc` 仍关闭（没有关闭按钮）；编辑态在墙上按下仍只退出编辑。
  - **锁定面板恢复（0.13.4）**：锁定态打开的那篇便签路径写入 `localStorage['dsh-sticky-notes.pinnedNote']`。切到别的面板/重进（组件重挂）时不隐藏抽屉，而是自动恢复上次打开的便签；若它已被移出当前筛选/归档/改名，或存储里没有可恢复的路径，则**自动打开当前日期筛选结果排序后的第一篇**（没有便签则保持关闭，等有便签再打开）。未锁定态仍按旧行为：便签不在列表里就关闭抽屉。
  - 拖宽两种模式都可用；锁定态上限 = `max(320, min(960, 面板宽 - 260))`（给墙留至少 260px）；双击把手恢复默认宽度。
  - 锁定按钮选中时使用浅紫色背景和紫色图标（见 7.8）。
- **阅读态列表交互（0.18.5）**：待办圆形复选框与文字首行垂直对齐，图标 14px，点击与拖拽区域仍为 22px，完成态为主题紫底白勾；左侧悬停时显示浅色三点抓手；圆点及待办复选框也可起拖，单击复选框仍切换状态。顶层无序项和待办可跨多个段落，插在完整段落或同级项之前／之后，带走整项（含子项/续行）；嵌套项保持原父级，不切开代码围栏或段落。拖动中压暗源项及属于它的阅读块，抓手留在源行，不随鼠标移动；目标边缘显示插入线。指针进入正文滚动区上、下边缘时自动滚动，越靠近边缘越快；指针不动也持续滚动并更新插入线，松手时按实际落点判断，离开边缘或结束拖动立即停止。Host 复核已打开的内容版本并串行写入。编辑模式隐藏抓手，列表快捷键见 7.3.1。
- **查看态**：顶部标题（**双击标题进入编辑态**；标题不带到 byline）+ tag + 锁定 / 关闭按钮；`header` 分割线下方是**抽屉操作条（见 7.3.2）**；正文区渲染 `blocks`（段落/标题/列表/引用/代码；任务项渲染复选框）；**评论固定在底部独立区域**（见下条）。
- **macOS 窗口拖动区（0.16.6，DSH 0.2.2-rc.2 兼容；0.17 改为指针拖动）**：DSH 0.2.2-rc.2 起只在 `data-window-drag` 行或 `data-window-drag-controls` 范围内自动把控件设为 `no-drag`，不再全局排除。自绘顶栏 `.SN_head` 在非 darwin 仍是 `-webkit-app-region:drag`；darwin 关闭 app-region，改由指针事件 + `window.moveTo` 移动窗口，因此同一块顶栏既能拖动也能单击。抽屉、设置抽屉、遮罩、toast 与对话框遮罩仍声明 `data-window-drag-exclude`，以覆盖 Windows 的 app-region 拖动行和 DSH 自身的 `data-window-drag` 行；否则头部锁定/关闭等按钮可能被原生拖动区吞掉。
- **评论固定区（0.13，0.16.7 扩展）**：阅读态抽屉结构 = head / body（自己的滚动）/ comments（固定底部、`flex:none`、默认 `max-height:42%`、`min-height:96px`、自身滚动、上边框）。正文滚动不影响评论区；评论多时只在评论区内滚。零评论时自动折叠为只含标题行与 AI 按钮（不显示「暂无评论」占位，也不套用用户拉高的高度）；有评论时才恢复用户保存的折叠状态和高度。**编辑态隐藏评论区**。
  - **高度可拖（0.16.7）**：评论区顶边即拖拽线（10px 热区、`row-resize`、悬停/拖动显示 2px 紫色高亮，与宽度拖拽线一致）。拖动范围 `[96px, max(96, min(72% 抽屉高, 抽屉高 - 260px))]`（头部+操作条约 120px，正文至少留 140px；拖拽时按实际测得的顶部偏移再收紧）；松手把像素值写入 `localStorage['dsh-sticky-notes.commentsHeight.v1']`，下次打开按当前抽屉高度由 CSS `max-height` 夹取；双击拖拽线清除记录、恢复默认 42%。拖拽时禁止选中文本、光标保持 `row-resize`。
  - **折叠（0.16.7）**：标题左侧有折叠箭头，点击箭头或标题切换；无评论时标题只显示「评论」，有评论才加数量。折叠只隐藏评论列表并禁用高度拖拽线，AI 评论预设仍可使用；状态写入 `localStorage['dsh-sticky-notes.commentsCollapsed.v1']`，跨抽屉保持。0.18 起零评论强制折叠且折叠按钮禁用；评论出现后才按保存的折叠状态展开/收起，并恢复用户拖拽的高度。
  - **删除（0.16.7）**：每条评论卡片右上角有删除按钮（默认淡出，hover / `focus-within` 出现；触屏保持半可见），点击立即发 `deleteComment`；成功后刷新抽屉与便签墙，并给 5 秒撤回 toast。删除按钮在编辑态不存在（评论区整体隐藏）。
- **双击正文区进入编辑态**（双击按钮/空白边缘不算）：正文变成 textarea，显示 `note.body` 原始 Markdown（不渲染），工具栏出现 `保存` / `取消`；`Cmd/Ctrl+S` 保存，`Esc`/取消退出编辑态（丢弃未保存修改，若有修改 toast「已取消编辑」）。
- **切出插件保留编辑**：面板卸载或页面关闭前冲刷最近一次编辑的标题、正文、标题模式、原始内容版本和编辑位置到本机 `localStorage['dsh-sticky-notes.editorDraft.v1']`。重进时先按当前库完整扫描列表找同一篇，再恢复编辑态，即使日期筛选不显示它；最近聚焦的输入框、光标或选区方向和滚动位置一并恢复。只移动光标也会记住，不自动写回。保存仍以原始版本做冲突校验，失败保留草稿；成功、主动取消或关闭时清除。
- **编辑态标题**：多行 textarea 随内容和抽屉宽度自动折行、增高，不截断、无固定高度上限、不横向滚动。极长标题超出视口时滚动编辑区，底部「保存 / 取消」始终可用。双击标题或正文聚焦相应输入框；标题仍为单行数据（`Enter` 不插入换行，不拦截输入法确认）。编辑工具栏默认显示 `Cmd/Ctrl+S 保存 · Esc 取消`；正文框内按住 Cmd/Ctrl 时，临时按选区切换为可用的列表快捷键提示。文件名保存仍由 Host 校验。
- **保存**：`saveNote { path, body, name, expectedRevision }`；成功后同步抽屉路径、退出编辑态，再取 `note` 并刷新 state；失败保留草稿并 toast `error.message`。**0.13.4：改名保存时先用 Host 返回的新 `NoteSummary` 乐观替换 `view.notes` 里的旧 path（`replaceNoteAtPath`），避免「打开的便签不在筛选结果里」effect 把刚保存的抽屉误关闭 / 锁定态误切到别的便签；保存请求在飞时该 effect 也会跳过。**
- **焦点规则**：
  - 抽屉查看态（overlay）：单击同一张卡片、空白墙或顶栏非交互空白 → 关闭；单击另一张卡片 → 切换内容。顶栏按钮和菜单操作不关闭抽屉；锁定态见上（不关闭）。
  - 卡片 hover 操作行在抽屉打开时不可用（不弹菜单/不响应点击）。
  - 抽屉编辑态：在左侧便签墙或顶栏非交互空白按下鼠标 → 只退出编辑态（丢弃未保存修改），抽屉保持打开；随后若继续移动超过 3px 仍可拖动窗口。
  - 点击抽屉内部不关闭；关闭按钮 / `Esc`（查看态）关闭。
- 切换卡片：抽屉打开时单击另一张卡片可直接切换内容。
### 7.3.1 列表编辑快捷键（0.18.5）
仅编辑态的正文编辑框生效：
- Cmd/Ctrl+L 在普通文字行、空行或无序列表项循环：无标记 → `-` → `- [ ]` → `- [x]` → 无标记。已有 `*`、`+` 保留至移除标记；有序列表保留编号，只循环待办状态。0.19 起多行选区中可转换的非空行各按自身状态循环；选区终点在下一行行首时不处理该行。Cmd/Ctrl+/ 不再拦截。
- Cmd/Ctrl+↑ / ↓ 将完整列表项（含子项与续行）与相邻同层级项互换。
- Cmd/Ctrl+← / → 整项减少／增加一级缩进（空格缩进两格、Tab 退一级）。
- 引用、标题、分隔线、围栏或独立缩进代码不转换；输入法组合态不拦截。带修饰键的方向键只作用于可操作的单行选区或光标所在项，不会切开子项的代码围栏。保留光标和选区。
- 在正文框内按住 Cmd/Ctrl，且光标或单行选区所在列表项可换位时显示「↑↓ 换行，←→ 层级变化，L 切换列表标记」；多选到普通圆点或待办，或当前单项可切换标记但不能换位时，只显示「L 切换列表标记」。松开修饰键、失焦、进入输入法组合态或离开列表选区时恢复默认提示。
### 7.3.2 抽屉操作条
- 阅读态抽屉在 header 分割线正下方渲染 `.SN_drawerActions`，**锁定与否都显示**；编辑态隐藏整条。
- **操作条**：归档、发送到 DeepSeek、编辑、更多使用紧凑图标按钮；编辑等同于双击正文。悬停或点击更多可展开带图标和文字的竖向菜单，收纳复制全文与删除；键盘方向键可进入和切换，Esc 收起。右侧保留「在 Obsidian 打开」紫色图文按钮。删除使用浅警示色并支持 5 秒撤回；复制读取完整 Markdown 正文并包含标题；发送复用共享 SendMenu。
- **AI emoji 评论按钮**：阅读态与评论标题同排靠右，窄时允许换行。按钮组前显示浅色「AI 评论」，悬停或键盘聚焦时显示横排预设名。点击为当前便签生成评论（同 emoji 已有评论先确认，见 §7.7）；生成中保留按钮但禁用，旁边显示状态；没有预设时显示提示文案。
- 抽屉打开时卡片 hover 操作区仍不出现（避免重复入口）。
### 7.3.1 排序菜单
- 顶栏排序按钮（自绘 icon，`aria-label`），鼠标悬停立即打开操作区下方的菜单，菜单与操作区右边缘对齐，可从按钮连续移入菜单。移出后等待 350ms 收起，菜单内有键盘焦点时保留。点外部、按 `Esc` 或选择后关闭。触屏可点击打开，键盘可用 ↓ 或激活按钮打开并聚焦第一项，在菜单中按 `Esc` 返回排序按钮。
  - `文件创建时间 · 新→旧`（默认，排第一）
  - `文件创建时间 · 旧→新`
  - `最近修改 · 新→旧`
  - `标题 · A→Z`（按展示标题；文件名模式下即文件名）
- 当前选项打勾；选择后在当前工作空间立即重排并记住（旧 `localStorage` 键 `dsh-sticky-notes.sort.v2` 作为初始值）。
### 7.3.1b 日期筛选开关 + 档位菜单（0.13.9，源自 0.13.4）
- 顶栏操作区**第一个**是日期筛选控件，使用单个与相邻图标等宽的**日历开关**，不显示三角：
  - **主按钮 = 开关**：`aria-pressed` + `data-active` 反映开关状态，点亮（统一紫色样式）时按当前档位过滤；熄灭时**显示全部便签**。点击立即切换并按工作空间记住（旧 `localStorage['dsh-sticky-notes.dateFilterEnabled.v1']` 作为初始值，**默认开启**）。`aria-label` / `title` 说明当前状态与点击后果（`date.toggleOn` / `date.toggleOff` 文案，带当前档位名）。
  - **范围菜单**：日历按钮保留 `aria-haspopup="menu"` + `aria-expanded`。悬停打开，菜单整条顶边与按钮之间可连续移入；离开按钮和菜单后等待 350ms 再关闭，重新进入取消等待，菜单内仍有键盘焦点时不因移出鼠标关闭。点外部或按 `Esc` 立即关闭；键盘 ↓ 打开并聚焦第一项。
  - 与子文件夹开关的「点亮 = 开启」语义统一，点击日历仍只切换日期筛选。
- 菜单**四档**单选，默认今天：`今天` / `3 天` / `本周` / `本月`。点选 = 更新档位 + **自动点亮开关**（开关熄灭时菜单项不显示勾选）。`全部` 已从菜单移除（熄灭开关就是全部）；旧版 `dateFilter.v1 === 'all'` 迁移为「档位 today + 开关熄灭」。旧 `localStorage['dsh-sticky-notes.dateFilter.v1']` 作为档位初始值，非法值回退 `today`。
- 菜单底部用分割线隔开一个**勾选项**：`日期截止按真实时间`（`role="menuitemcheckbox"`，旧 `localStorage['dsh-sticky-notes.dateRealtime.v1']` 作为初始值，**默认不勾**）。
  - **勾选**：按每日 00:00 作为分界点（真实日期）——今天 = 本地 0 点；3 天 = 含今天的最近 3 个自然日；本周 = 本周一 0 点；本月 = 本月 1 号 0 点。
  - **不勾（默认）**：以**当前工作空间范围内最新一篇便签（created 最大者）的时间**为标准界线往前滚动——今天 = 锚点前 24h；3 天 = 72h；本周 = 7×24h；本月 = 30×24h。没有便签时退回当前时间作锚。
- 时间口径：一律按**文件创建时间**（`note.created`；缺失或为 0 时回退 `mtime`）。
- 过滤只发生在前端（Host 仍返回全部便签）；计数显示过滤后的数量（开关熄灭 = 全部数量）；有便签但开关点亮且当前范围为空时，中央空态提示「这个时间范围里没有便签」+ `换日期范围` 按钮（点击打开档位菜单，选择后自动点亮开关）。
- 边界在每轮渲染按当前时间计算；面板每分钟刷新一次参考时间，跨午夜无需重开面板。
- 纯函数 `filterNotesByDate(notes, filterId, realtime, now, anchor, enabled)`：`enabled === false` 时直接返回全部（浅拷贝）；`filterId === 'all'` 保留为旧值兼容（不设下界）。
### 7.3.2 便签搜索
- 普通视图右上角的放大镜展开圆角搜索栏。输入栏沿用原有左右留白，横跨当前便签墙顶部。展开时浮在便签上方，底部用短渐变过渡，便签墙保持原位。双视图每侧有自己的输入栏，顶栏开关与菜单跟随有焦点的工作空间。Zen 的搜索输入栏与新增按钮共用标题列表顶部的固定高度行。
- 面板内按 Cmd+F 或 Ctrl+F 在打开与收起之间切换当前工作空间的搜索栏：收起时打开并聚焦输入框，已展开时收起且保留关键词。设置、编辑及其他文本输入框保留原有键盘行为。
- Zen 输入框失焦时，若为空或只含空白，清空输入并收回成放大镜；若有关键词，保持展开并继续筛选。普通视图失焦不自动收起。
- 即时按不区分大小写的字面子串匹配展示标题或去 frontmatter 的完整 Markdown 正文；首尾空白忽略，无需提交。正文搜索分批执行，只接收当前关键词的结果。搜索与已选工作空间、子文件夹和日期范围取交集，再按当前排序展示；变更关键词重置卡片分页。
- 输入有效关键词时，顶栏原计数临时以无底色的文字显示「搜索到 X 张，共 Y 张」（Y 是当前范围总数；窄栏允许计数换行）；点计数或输入栏右侧 × 清除关键词。收起只停用筛选，重新展开恢复输入。无匹配、读取失败与查询中分别提示，失败允许重试。
- 搜索开关、关键词、日期和排序，自定义空间的子目录开关，按仓库路径和工作空间 ID 写入本浏览器 `localStorage`（`dsh-sticky-notes.wall-controls.v1:` 前缀）；不写入仓库。原排序和日期键保留作为迁移默认值；弹出菜单在切换工作空间时收起。
### 7.3.3 发送到 DeepSeek 共享菜单（0.18.6）
- 所有入口共用一个 `SendMenu`：header 是 DeepSeek 蓝鲸 mark（使用与 UI 文字一致的灰色，不带品牌蓝）+ 当前发送标题 + 关闭按钮；便签入口下面是「发送形式」两枚单选卡（原文 + 标题 / MD 附件），选中文字入口只显示选区预览和工作区列表，不显示附件形式；再下面是工作区列表（默认工作区第一并带「默认」徽标，其后是 `ctx.workspaces` 的其它工作区；没有列表时给「当前工作区」回退项）；底部淡字说明「将打开新对话，内容会填入输入框，按 Enter 发送」。
- 打开时以入口按钮为锚点：空间不足时翻到锚点上方，左右夹在视口内；窗口缩放重新定位。点外部或 Esc 关闭；发送中禁用所有行并显示「正在打开新对话…」。选择工作区才触发发送，选择形式不会关闭菜单。
- 选中插件内文字后右键，会用自定义菜单取代原生右键菜单，提供「复制选中的文字」和「发送到 DeepSeek」；选中的文字交给共享 `SendMenu`，只显示工作区选择，不显示 MD 附件形式。菜单只在选区位于插件面板内且右键目标与选区相交时出现；无选区时保留原生菜单。
- 选择「MD 附件」后，Client 通过 `noteFile` 读取原始 `.md`，只在上传副本中移除评论 callout（frontmatter 与其它正文保留），再在 `openWorkspace` 的 `beforeOpen` 里用 `conversation.createDrafts` 上传为草稿附件；消息文字只保留标题，读取或上传失败时给错误 toast，不静默降级为原文。
### 7.4 设置抽屉
- 设置从面板齿轮打开 `min(420px,92%)` 的右侧抽屉，读写独立配置 JSON；分类为「文件夹」「便签」「AI」「管理与关于」。
- **发送到 DeepSeek（0.18.6）**：设置 → 便签 → 与DSH的互联 → 从便签到DSH，勾选「使用固定工作区和发送形式」后，下面才启用「默认工作区」下拉（默认工作区固定第一，其它来自 `ctx.workspaces`）和「发送形式」（原文 + 标题 / MD 附件）。未勾选时两项禁用，并提示每次点击会弹出共享菜单。工作区列表未就绪时显示加载/不可用说明；保存写入 `deepseekSend`。
- **卡片最小宽度**在「便签」页用滑条选择「紧凑」「标准」「宽松」「超宽」四档，分别对应 160、248、320、400px，默认「标准」。旧配置的中间值取最近档位，等距时取较窄档。滑动时单视图和双视图的卡片墙随草稿立即重排，「便签」页使用较浅的遮罩。保存才写入 `cardMinWidth`，取消、Esc 或点遮罩关闭均恢复已保存的宽度。可用宽度不足一列时按墙宽收缩。Zen 标题列表只在切回卡片墙时呈现设置效果。
- 底部保存 / 取消；Esc 或遮罩关闭抽屉。
- 仓库根目录保留文本框和系统目录选择；其他文件夹统一显示仓库相对路径，使用共享下拉组件：顶部加号在当前仓库新建文件夹，其下为系统选择、搜索、最近使用和仓库文件夹列表。所有字段共享选择历史；系统取消不修改草稿。
- 「文件夹」分类在仓库选择上方展示两个操作引擎按钮；「文件夹管理」（配置仍为 `direct`）被选中时显示加框的双链警告，保存设置后才生效。移动预检失败的通知可直达操作引擎设置，但不会替用户更改选择。
- 仓库状态随设置打开和系统选目录立即检查，手输地址短暂防抖后自动检查；空路径不请求。切换操作引擎时重新检查，过期结果不会覆盖新地址或新引擎。「重新检查」位于「浏览」右侧。`checkVault` 只读检查草稿目录；CLI 模式传 `verifyCli: true, onlyRunning: true`，仅在识别到所属库且检测到 Obsidian 进程时运行只读 CLI 预检，未检测到进程时提示先打开目标库。「文件夹管理」仅显示普通的仓库目录文本框与浏览按钮，不调用 `checkVault`，不显示检测标签、重新检查或 Obsidian 设库入口。只有 CLI 实际确认库根与自动更新链接设置后才标绿，检查不保存草稿、不移动笔记、不切换引擎。
- 首次没有配置仓库或主空间时展示配置引导。普通目录仍可管理 Markdown；可用 `openVaultManager` 将选中目录的设库或新建操作交给 Obsidian 的仓库管理器，设库和新建按钮旁都列出开启「设置 → 文件与链接 → 自动更新内部链接」的步骤；登记原目录后手动重查，选中新目录时自动检查。已登记但未开启链接更新时显示开启和重查指引，不标绿。插件不修改 `.obsidian` 或本机 Obsidian 库登记。
- 默认工作空间、图片文件夹和「指定目录并保留结构」模式的归档根目录均使用该组件。归档方式在「便签」分类的归档专栏中选择：当前目录模式允许定义单级归档文件夹名，默认「归档」；指定目录模式要求仓库内、非隐藏且与默认工作空间不重叠的归档根目录。所有目录禁止仓库外路径或通过符号链接越界；图片文件夹为空仍使用默认工作空间下的 _attachments。
- Emoji 为横向标签，末尾固定加号（最多 12 个）；一次编辑当前角色的 emoji、名称、callout、提示词及 AI 预算，至少保留一个。callout 仍为 13 项单选菜单，AI 预算保持原映射与范围。
- 图片分类包含压缩开关、质量和最大边长，沿用既有范围。
- 配置分类显示当前 JSON 路径，主操作为「打开配置」（打开所在文件夹）和「加载配置」；更多菜单提供打开 JSON 文件、重载、另存并使用三项。加载直接弹出原生文件选择窗，选中 JSON 即加载；三个主控件等宽等高，「更多」隐藏原生下拉箭头，另存目标已存在时拒绝覆盖；加载和重载替换草稿；配置损坏保留原文件与上次有效值；旧草稿保存按配置版本拒绝覆盖更新。
- 回收站分类单独提供 Finder 入口与「移至系统垃圾桶」确认操作，将仓库 .trash 整体移入系统垃圾桶，5 秒撤回窗口内禁止清理；普通删除和撤回逻辑不变。
- 保存走 saveSettings；成功刷新状态。仓库或默认工作空间为空允许保存为未配置状态。
### 7.5 Toast / 撤销
- 面板顶部居中浮出小条（绝对定位，不挡操作），多个时叠放，4–6 秒自动消失。
- 归档成功：提示实际目标目录并提供 `[撤销]`；撤销按钮调 `undoArchive`，成功后 toast「已恢复」。
- 错误 toast 用 `state-error-primary` 左边条，文案直接来自 `error.message`。
- **预算提示（0.13）**：`Job.errorCode === 'llm-token-budget'` 时用 error toast；`Job.truncated` 时用 info toast。两种都复用现有 toast 样式，带 `去设置` / `知道了` 两个动作（延迟 12 秒自动消失）；点「去设置」直接打开设置抽屉并滚到第一个「AI 预算」控件（AI 预算就在各 emoji 行与建档提示词下方）。
### 7.6 无障碍 & 细节
- 按钮用 `<button type="button">`；图标按钮有 `aria-label`；开关类按钮用 `aria-pressed`。
- 卡片可键盘聚焦（`tabIndex=0`），Enter 选中。
- 不要拦截全局快捷键（Esc 仅在右侧抽屉/设置抽屉/菜单打开时处理）。
- 文本禁止选中拖拽问题：卡片正文 `user-select: text` 便于复制。
- **窗口拖拽与单击共存（0.17 修复）**：macOS 桌面版（`html[data-platform='darwin']`）给 `.SN_head` 显式设 `no-drag`，改用指针事件：按下后位移超过 3px 才进入拖动，每个 `pointermove` 用 `window.moveTo` 把窗口按 `screenX/screenY` 增量移动；位移不足 3px 松手仍按单击处理，收起未锁定的右侧抽屉。因此标题「Obsidian MEMO」、版本、目录小字、标题旁留白和按钮间隙都是**同一块**可拖动且可单击的区域（窗口最上方 48px 的 DSH 原生标题条仍归外壳处理）。按钮、菜单、输入框、`contenteditable`、`data-no-window-drag` 不参与拖动，点击照常。拖动结束会吞掉随后的一次 `click`，不会误关抽屉。Web GUI 没有 `data-platform`，不调用 `moveTo`，保持点击收起抽屉；Windows 继续使用 app-region 拖动（顶栏空白可拖、按钮 no-drag）。
### 7.7 同类评论确认（0.13）
- 点击卡片上的某个预设生成评论前，若 `note.commentKinds` 已包含该预设的 `emoji`，先弹确认框（使用通用确认框）：
  - 标题：`已有同类评论`
  - 正文：`这张便签已经有一条「<预设名>」评论，要再生成一条吗？`
  - 按钮：`再生成一条`（主）/ `取消`（次）
- 确认后才发 `comment`；取消则什么都不做。确认框打开时 `Esc` 只关确认框。
- 自定义预设同样按 emoji 判断；`commentKinds` 缺失（旧 Host）时不做确认、直接生成。
### 7.8 统一 icon 选中样式 + 性能与轮询（第 3 轮）
- **顶栏图标选中样式**：右上角的日期、子文件夹、排序、搜索、设置和工作空间工具在激活时使用透明背景，图标用主题强调色 `--sn-accent:#8B5CF6`（暗色 `#A78BFA`）。阅读抽屉的图钉保留浅紫色背景。
- **轮询自适应退避**：base 4s；一次响应 `unchanged` 时下一次 delay = `min(30000, round(prev * 1.5))`；有变化或用户主动操作（刷新/rescan/保存/评论等）重置回 4s。纯函数 `nextPollDelay(prevDelay, unchanged)` 导出到 `__test`。
- **不可见时暂停**：面板不可见（`panelRef.current.getClientRects().length === 0` 或 `document.hidden`）时不发 `state` RPC，按约 15s 继续调度；`visibilitychange` 变可见立即跑一次并重置 delay。
- **无变化不重渲染**：`mergeState` 在 `unchanged` 且 configured/error/revision、settings 签名、jobs 签名、notes 引用都相同时**返回 prev 对象**（不新建 view）。
- **卡片 memo**：`NoteCard` 用 `React.memo`；`t` 与全部回调收进稳定 `actionsRef`（卡片调用 `props.actions.current.xxx`），面板因 toast/菜单/轮询重渲染时未变化的卡片跳过重渲染。
- **图片加载**：并发 ≤3 的模块级队列 + 按字节预算的 LRU 缓存（~24MB，条目上限兜底），卸载/abort 清理。
- **Host 侧配套**：扫描单飞（同一设置指纹下并发请求复用同一个 scan，scanEpoch 防止写后旧结果回写）；`readImage` wiki 附件名 miss 负缓存 60s；`DSH_STICKY_NOTES_DEBUG=1` 时输出 scan/readImage/state 计时日志（默认静默）。
- **扫描缓存**：扫描只保留摘要，阅读全文按需读取并最多保留最近四篇；搜索另按需缓存匹配用正文（最多 8 MiB / 512 篇，以扫描摘要身份失效），不会把整库正文加入轮询响应；单文件失效不清空其他便签。指纹包含完整 mtime/ctime、大小、inode 和 birthtime，识别同大小同 mtime 的文件替换。Markdown 展示块满额后跳过多余块的解析，仍读取尾部评论并正确跳过代码示例。
- **其他资源边界**：AI/图片参数变化保留扫描缓存；未变化的 state 不复制整库摘要。排序复用 Intl.Collator；过期归档/删除撤回 token 随轮询及后续操作清理，不长期积累。配置写入共用原子写入原语，失败清理临时文件。
### 7.9 工作空间标签栏（0.18）
- 位置：顶栏第二行，左侧与标题对齐，右侧固定「＋」；取代原目录路径行。顶栏第一行仍是窗口拖动区，标签按钮不参与拖动。
- 标签：第一个永远是**主空间**（设置里的默认工作空间 / `notesDir`；不可删除、不可拖动、不可左移），展示默认工作空间的便签；其后是自定义工作空间，每个对应仓库内任意可见目录，同一目录只能有一个标签，最多 24 个。工作空间根由 Client 在 `state` 上报，Host 扫描「默认工作空间 + 挂载目录」；未挂载的目录不会自动出现在墙上。
- 视觉：文字标签，选中项用 `--sn-accent` 紫色文字 + 2px 圆角下划线；未选中为 `label-secondary`，悬停使用中性浅底；工作空间色板不铺到标签按钮背景。标签过长省略并在 tooltip 显示完整仓库相对路径；窄面板横向滚动，溢出时右侧出现「…」，菜单列出全部标签并给当前项打勾。标签栏与上方标题行的间距在 0.18 收紧（负 2px 外边距、34px 栏高、32px 标签）。
- 颜色：所有标签（含主空间）的右键菜单在标题/路径下方有一行 9 个纸色色板（纸白 / 浅灰 / 苔绿 / 杏 / 雾蓝 / 藕荷 / 米 / 胭脂 / 青瓷），当前色有外描边。浅灰是工作空间专用预设（`#FCFCFC` / `#282828`），不改变 Host 按 tag 自动分配的纸色。新增空间优先从未占用的纸色里随机分配并持久化到 localStorage。颜色按便签路径匹配最深层的已挂载工作空间，不按当前选中视图统一覆盖。父空间 A 包含已挂载的子空间 B 时，A 改色不影响 B 的便签与 tag 背景；B 改色后，在 A 里显示的 B 便签、tag 背景、阅读抽屉胶囊和拖拽预览同步更新，A 自身与其它空间的便签不变。未单独挂载的子文件夹继承最近的已挂载父空间颜色；更深层已挂载空间优先，标签排序不影响归属，移除标签后重新继承父空间，撤销移除恢复独立颜色。主空间默认纸白、可独立选色；抽屉正文仍保持原底色。
- 添加：点「＋」打开与设置共用的 `VaultFolderPicker`（受控展开），可搜索已有文件夹、新建文件夹或系统选择；列表中隐藏仓库根、默认工作空间本身与已经挂载的文件夹。选中后立即新增并切换（两个固定位置均被占用时仅新增），成功 toast；通过系统选择等方式再次选中这些路径（或隐藏/越界/超过上限）时弹层保持展开并在列表上方说明。弹层始终夹在标签栏/面板范围内，不会伸到 DSH 左侧栏下面；面板过矮时自动限高滚动。
- 删除：所有标签右键均可打开选色菜单；自定义标签菜单还提供「删除」，立即移除标签但不删除文件夹，toast 提供撤销；主空间不显示删除项。
- 菜单收起：右键菜单点到菜单以外的任何位置（标签栏空白、别的标签、标题区、面板外）都在 pointerdown 时立即收起；选择纸色或删除后关闭。
- 排序：鼠标按住自定义标签，横向移动超过 8px 即进入拖动，无需长按；静止按住约 380ms 也可进入。标签跟手、其余标签间显示紫色插入线；松手只调整排序，不切换空间，顺序写回 localStorage，根顺序变化会触发补扫与 revision。主空间始终在最前，普通点击仍切换。触屏长按后拖动排序，短滑横向浏览；拖动时靠标签栏左右边缘自动滚动。
- 迁移：拖动卡片进入标签栏时，可接收的标签显示紫色下划线和移动图标，悬停时紫色浅底高亮，浮层提示「松手后移动到「X」」；松手调用 `moveNote`。仓库内所有可见工作空间都接收便签（主空间的目标是默认工作空间目录）。成功后从非目标空间的便签墙移除、目标空间内按新路径替换，并给 6 秒撤销。
- **双空间视图（0.19）**：工作空间栏最右侧只有一个全局分屏按钮，使用带中央竖线的双栏窗口图标；阅读抽屉的图钉不受影响。启用时仅图标为紫色，按钮背景保持透明，恰有两个标签亮起；灰色图标表示单屏，只显示并点亮当前一个。开启时并排显示当前空间与上一空间（没有则取第一个可用标签）；在某一侧点击或聚焦后，选择未显示的工作空间（通过标签或快捷键）只替换有焦点的一侧，另一侧的位置和滚动不变；选已显示的空间只改变焦点，不交换两侧。关闭双屏保留当前空间。删除可见空间时，从剩余标签原位补足；只剩主空间时回到单屏，分屏按钮不可用。主空间可参加双屏但仍不可重排、移除。
- 两墙独立滚动、分页、搜索，分别应用自己的日期、排序和子目录选择；替换空间只重置新进入的一侧，新记录及回到顶部按钮跟随当前空间。分隔线初始平分；1px 可见线平时半透明，悬停、聚焦或拖动时亮为紫色；8px 拖拽热区不变，置于快速记录浮岛之下；可拖动或用方向键调节（20–80%），双击复位。
- **Cmd 快捷键**：按住 Cmd 时，按标签顺序在前 9 个工作空间标签（含主空间）右侧显示 `⌘1`–`⌘9`；按数字选择对应空间，与点击该标签等效，不打开或编号便签。标签重排后按新顺序更新；「…」溢出菜单显示相同编号。分屏按钮旁显示「锁定视图 ⌘;」或「取消锁定视图 ⌘;」，快捷键与分屏按钮共用动作。编辑、模态弹窗、输入控件或输入法组合态不拦截；松开 Cmd、失焦或隐藏时移除提示。设置 → 管理与关于 →「启用工作空间快捷键」可关闭整组提示、切换与分屏快捷键，不影响编辑快捷键。
- 持久化：`{ version: 1, vaults: { [vaultPath]: { items: [{ id, path, color }], activeId, primaryColor, pinnedIds, companionId, split } } }` 存在 localStorage `dsh-sticky-notes.workspaces.v1`；不写入仓库或 config.json，切换仓库互不影响。读取时丢弃重复路径、根目录、越界/隐藏路径与失效 activeId（回到主空间）；`pinnedIds` 非空表示双屏，按从左到右保存两个空间；`companionId` 在单屏记录上一个空间以便下次开启双屏。旧版只存一个固定项时用该记录的当前空间或原伴随空间补齐；失效项会丢弃。没有双屏记录时默认为单屏，比例默认 50%。localStorage 不可用时按空列表回退。自定义颜色字段缺失时随机补一个预设色；主空间 `primaryColor` 缺失时默认为纸白。Client 每次 `state` 从这份列表取路径作为 Host 的扫描根，列表增删/排序后立即 `refreshNow(true)` 补扫。
- 新建便签：快速记录把当前工作空间的绝对 `targetDir` 传给 `createNote`——主空间 = 默认工作空间，自定义空间 = 该目录；主空间关闭「显示子文件夹」时只展示默认工作空间顶层（其它工作空间默认含子树，可单独切到仅顶层）。便签可以新建在仓库内任意已挂载的可见目录，Host 以仓库为边界。
- 空态：自定义工作空间内没有便签时显示专属空态（「回到主空间」）；主空间为空时提供「刷新看看」；若对应工作空间只显示顶层且路径不是仓库根，空态可一键打开子文件夹。便签路径边界是仓库（拒绝隐藏目录），不再有「目录外只读」状态。
- [ ] 阅读态可拖动普通圆点、待办复选框及三点抓手，顶层项可跨多个段落混排；拖到正文上下边缘会自动加速滚动并更新落点，冲突或非法落点不写入。
- [ ] 编辑态 Cmd/Ctrl+L 单行与批量循环（多选圆点应同时转待办）；Cmd/Ctrl+↑/↓ 同层级交换，Cmd/Ctrl+←/→ 整项缩进；IME 不拦截，方向键不处理跨行选区。
## 8. 维护边界
文件操作的边界规则集中在 `files.js`；文件名规范化集中在 `filename.js`；解析、扫描、设置、模型处理各自维护。Host 服务与浏览器模块的职责、依赖方向和修改入口见 [架构导航](ARCHITECTURE.md)。RPC 和 UI 变更须同步更新本文相关契约与行为测试。尚未处理的问题记录在 `docs/KNOWN_ISSUES.md`。
## 9. 验收清单（Client）
- [ ] 侧栏出现便签图标，点击切到面板，选中态正确
- [ ] 顶栏显示 Host 下发的完整版本；版本缺失时不显示版本；管理与关于首张介绍卡显示 GitHub Star 链接与作者 cavenzhong。
- [ ] 便签墙渲染 title/excerpt/comments/tag/color，meta 不出现；日间卡片色很淡（#FDFAF4 系）
- [ ] 卡片评论只显示 emoji + label + 加粗条数，不显示正文；无图最多 2 类、有图 1 类，其余 `＋N`；点击卡片打开面板
- [ ] 正文与卡片摘要是 80% 墨色
- [ ] 卡片仍为 208px；无图有正文时留两行正文空间与底部留白；无图无正文时标题填充可用空间；有图有正文时正文至少预留一行，标题短则显示更多
- [ ] 卡片 hover：所有 AI emoji 平铺一行，悬停某枚时上方浮出文字标题；菜单出现时隐藏图文便签的图片条、移出恢复，纯图便签（含网络图）在菜单出现时保持图片可见
- [ ] 仅无正文的图片便签使用填满剩余区域的圆角图片，四周留白；带正文的便签仍用 64×64 左对齐缩略图；卡片仍为 208px，不溢出
- [ ] 抽屉 header 分割线下有操作条：左侧归档 / DeepSeek / 编辑 / 更多四个同排图标，更多菜单含复制与删除；右侧保留紫色 Obsidian 图标与文字，同一行；AI emoji 评论在评论区标题右侧，有「AI 评论」提示；锁定与未锁定保持一致。
- [ ] 锁定态没有关闭按钮，只能解锁后关闭或 Esc；解锁恢复关闭按钮；锁定按钮是图钉（钉住实心 / 未钉住空心）
- [ ] 右上角按钮激活时仅图标使用强调色，背景透明
- [ ] 空闲轮询会退避（4s→最长 30s），面板不可见时不请求；无变化时不整墙重渲染
- [ ] 已有同类评论时点击 emoji → 弹「再生成一条？」确认；确认后才生成
- [ ] 单击卡片推出抽屉；未锁定时点左侧空白区或顶栏非交互空白关闭（按钮/菜单不关闭）；编辑态点这些空白只退出编辑
- [ ] 抽屉内双击标题或正文进入编辑：标题为多行 textarea（完整换行显示、无横向滚动），正文为原始 Markdown textarea；保存只替换正文、frontmatter 不动
- [ ] 纯图便签的 2–3 张图片平分整行；超过三张时在第三张右下叠加剩余张数，不压窄图片
- [ ] 抽屉阅读态评论固定在下方面板内，正文滚动不影响评论；顶边可上下拖动调整高度（96px ~ min(72%, 抽屉高 - 260px)），双击恢复默认，刷新后记住
- [ ] 评论区标题左侧箭头 / 文字都能折叠，再点展开；折叠后右侧保留 AI 按钮。零条不显示计数和左侧箭头；零条时自动折叠且折叠按钮禁用，出现评论后才恢复用户拖拽的高度/折叠状态。
- [ ] 每条评论可删除，源 Markdown 同步移除；5 秒内可撤回，文件被再次修改时撤回被拒绝
- [ ] 抽屉锁定 → 变成右侧内联双栏；解锁恢复 overlay 且便签墙按实测宽度避让，打开/拖宽/缩窗/关闭均同步，输入岛不重复偏移；刷新后锁定状态记住
- [ ] 顶栏子文件夹 icon 切换：关闭后墙只剩顶层便签，刷新后状态记住；激活态是紫色高亮
- [ ] 悬停排序按钮打开菜单（默认创建时间新→旧），刷新后记住
- [ ] 日期筛选是顶栏操作区第一个，且是「开关 + 档位菜单」：主按钮点亮=按今天/3 天/本周/本月筛选，熄灭=显示全部；悬停菜单四档（无「全部」，默认今天）并自动点亮开关；勾选项「日期截止按真实时间」（勾选=每日 00:00 分界，不勾=以最后一篇为界）；刷新后开关/档位/勾选都记住；计数随筛选变化
- [ ] 搜索：单区和双区为独立胶囊输入栏，Zen 与加号同排；实时匹配标题与全文，计数、清除、收起及工作空间偏好恢复正确。
- [ ] 底部快速记录浮岛：标题即文件名，Enter 创建；Tab 展开正文、正文 Shift+Tab 返回；⌘/Ctrl+Enter 提交；切走再切回恢复标题与正文；失败保留草稿与图片、成功清空；重名/超限提示真实原因
- [ ] 快速记录图片：粘贴/拖入最多 8 张，叠放缩略图 + 悬停 600ms 完整预览、可逐张移除；压缩开启时按设置转 WebP，关闭时保留原图
- [ ] 键盘：已聚焦的控件保留原生 Tab 顺序；面板空白处 Tab 不移动焦点，Enter 聚焦输入岛；模态/菜单内不抢焦点
- [ ] 提交失败后焦点回到原字段（标题/正文）；标题 Enter/Tab 不把事件冒泡给宿主快捷键
- [ ] 新建/改名共用文件名规则：特殊与控制/零宽/双向字符清理、保留设备名与 240 字节上限、NFC
- [ ] 新建便签使用 Default Template 的 meta 且 `{{date}}`/`{{time}}`/`{{title}}` 已替换；模板损坏/不可读时按无模板新建；插件未启用/启用清单异常时不套模板
- [ ] 图片文件夹不能选仓库内隐藏目录；保存后的图片 wikilink 在 Obsidian 可解析
- [ ] 阅读视图有序列表显示原始数字；有序任务显示「编号 + 复选框」；无序列表圆点、任务勾选与代码块行为不变
- [ ] 锁定面板重进不隐藏：恢复上次打开的便签；它不在当前筛选里时自动打开筛选排序后的第一篇
- [ ] 菜单出现时图片预览统一隐藏（不再只在 emoji 上才隐藏）
- [ ] 卡片 hover 操作行仅有「复制 / 在 Obsidian 打开」；阅读抽屉操作条一行放完：左侧提供归档 / DeepSeek / 编辑 / 更多（复制、删除），右侧紫色 Obsidian 图文按钮；AI emoji 评论按钮在评论区标题右侧，折叠时仍可使用；窄面板保持同样顺序。Obsidian 入口打开对应笔记，失败 toast。
- [ ] macOS Desktop：阅读抽屉与设置抽屉在窗口顶部时，头部「钉住 / 关闭」与遮罩点击正常，不由顶栏拖动区吞掉。DSH 内置插件设置中没有 Obsidian MEMO 标签。
- [ ] 没有正文的卡片不显示「（暂无正文）」占位
- [ ] 正文/摘要里的 `^qa-daily-preview-…` block id 不显示，且不影响锚点后面的文字
- [ ] 桌面版 DSH 里按住顶栏「Obsidian MEMO」标题、目录、留白或按钮间隙都能拖动整个窗口；同一区域单击（位移 < 3px）收起未锁定抽屉；拖动后松手不误关；右侧按钮/菜单仍可点击（Web GUI 保持点击收起，不受影响）
- [ ] 便签墙首屏 50 张；滚到底自动补 50 张；补批时墙底出现三点加载动画 + 「加载中…」；排序/日期筛选变化回到 50 张
- [ ] 设置里横向 emoji 标签切换；当前角色编辑 emoji + 名称 + callout 样式按钮 + 删除；样式按钮显示「callout样式-xx」，点开 13 项菜单、当前项打勾
- [ ] 顶栏显示 Host 下发的完整版本；版本缺失时不显示版本；管理与关于首张介绍卡显示 GitHub Star 链接与作者 cavenzhong。
- [ ] 仓库字段支持系统选择器和手填；库内文件夹共用含新建、选择与历史的下拉菜单
- [ ] emoji 评论：pending 态 → callout 出现在卡片与 md
- [ ] 两种归档模式均提示正确目标 → toast + 撤销 → 文件移动/恢复；local 模式归档目录不会重新扫描到活动便签墙
- [ ] 设置抽屉：目录点选、emoji 增删改、保存后即时生效
- [ ] 未配置/空目录/错误 三种空态
- [ ] 深浅主题下都可读；字体对比明确；无 console 报错
- [ ] 顶栏第一行是标题 / 版本 / 计数与四个图标，第二行工作空间标签栏；旧路径行不再出现
- [ ] 默认只有「主空间」+ 加号；主空间展示设置里的默认工作空间；添加仓库内任意可见目录后立即切换，墙上出现该目录（含子树）的便签；重复目录 / 默认工作空间 / 仓库根 / 隐藏或越界路径被拒绝
- [ ] 自定义标签右键「删除」只移除标签、不删除文件夹，可撤销；主空间可独立选色，不可删除、不可拖动
- [ ] 鼠标按住标签横拖即可排序，轻点仍切换；触屏短滑浏览、长按拖动排序；主空间固定首位。标签过多时「…」列出全部，鼠标滚轮可横向浏览
- [ ] 从左侧「＋」打开添加弹层时完整显示在面板内，不伸到 DSH 左侧栏下面；窗口变窄时仍在面板内并自动限高
- [ ] 添加列表不重复出现已挂载目录、默认工作空间和仓库根；选择被拒绝时弹层不关闭并在列表上方说明原因
- [ ] 工作空间栏最右只有一个分屏按钮；右键菜单可选纸色，点菜单外任意处立即收起；自定义空间可撤销删除
- [ ] 所有工作空间（主空间默认纸白）右键均可选 9 种纸色，浅灰在第二位；切色后所属便签、tag 背景、阅读抽屉标签和拖拽预览跨视图同步更新；父空间不覆盖已挂载子空间，未挂载子文件夹继承父空间，并按仓库持久化
- [ ] 把卡片拖到任意标签：可接收标签高亮显示目标；松手后便签移动到该目录（同名自动加序号），可从 toast 撤销；挂载在默认工作空间外的标签也能接收
- [ ] 在工作空间内快速记录，新便签落在该目录；自定义空间无便签时显示「回到主空间」；主空间无便签时提供刷新，关闭子文件夹时提供一键打开
- [ ] 在默认工作空间外的挂载目录里打开/编辑/归档/删除便签都能工作；挂载目录从列表移除后补扫结果不再包含它
- [ ] 最右分屏按钮及 Cmd+; 开启时恰有两个标签高亮，点击第三个只替换当前有焦点的一侧；关闭时只剩当前墙和一个高亮标签。双墙滚动独立，分隔线可拖动，刷新后保留比例；浮岛不被分隔线压住
- [ ] 按住 Cmd 时数字提示仅出现在工作空间标签，最右侧 ⌘; 提示包含锁定／取消锁定视图文字；切换空间不会打开便签，松手提示消失
- [ ] 打开重排后的卡片（包括最后一行）缓动到它所在墙的视口第一排，停稳后紫色描边亮起，约 0.5 秒后渐隐
- [ ] 设置「默认工作空间」字段与主空间一致；关闭「显示子文件夹」只影响主空间，自定义空间仍含子树
- [ ] 顶栏拖动窗口与单击收起抽屉在第二行标签栏出现后仍正常（标签按钮不触发窗口拖动）
## 10. 内容与路径边界
所有便签、附件和写入目标都校验用户路径与真实位置；便签/编辑/删除/迁移以**仓库**为边界，但拒绝隐藏目录、非 md 与越界符号链接；新工作空间根必须是仓库内可见、真实存在的目录。尚未创建的路径解析最近的已有父目录。悬空符号链接不视作新建目录。归档撤销也须符合当前仓库边界。
评论使用便签正文（不含 frontmatter，含已有评论），不复用展示 blocks；输入上限 12,000 字符并给出裁切提示，评论输出上限 4,000 字符。模型输出截断且无正文时不写入；有正文时可写入并提示预算已用尽，写入仍受版本和路径校验保护。
## 11. v0.14 快速记录与图片处理
- `CaptureComposer` 放在 `.SN_wallWrap` 内，未锁定时整个 wrapper 按右侧阅读浮层实测宽度避让，锁定时由双栏布局占位；底部浮岛始终相对已缩窄的 wrapper 定位，不重复预留右边距；`ResizeObserver` 根据实际高度给便签墙预留滚动空间。背景蒙层不接收指针，只有胶囊本体接收输入。
- 标题模式为 `filename` 时，标题即新建文件名、不写入正文；`firstLine` / `heading` 时写入正文首行 / `# 标题`，文件名由模板生成。新建与编辑改名共用 `lib/filename.js`（路径/Markdown 特殊字符、C0 控制符、零宽/双向控制字符、NFC 归一、首尾点/空格、Windows 保留设备名、240 UTF-8 字节上限）；正文模式标题只做换行/控制符清洗，不截断正文标题。
- Tab 从标题进入正文，正文 Shift+Tab 返回标题修改并保留正文；正文被删空（输入法合成中除外）立即收起回标题态并聚焦标题，之后仍可再按 Tab 展开；分割线与小字区分正文。中文输入法确认键不触发提交；标题 Enter、正文 Cmd/Ctrl+Enter 提交，正文 Enter 换行。提交使用同步 ref 锁防止连按重复请求，失败保留草稿与附件。
- 输入岛文字草稿随标题/正文变更写入 `localStorage['dsh-sticky-notes.captureDraft.v1']`；切面板卸载或重载时恢复，不抢焦点。正文按原样保存；确认创建成功或手动删空后清除草稿，失败不清除。附件不写入本地草稿。
- 图片支持 PNG／JPEG／GIF／WebP，多选或粘贴即在左侧显示方形叠放缩略图；悬停／聚焦展开，600ms 后显示完整图小浮窗（最大约 260×220px），移出取消。对象 URL 在删除、提交成功、卸载或输入岛停用且提交结束时释放。
- `Settings.imageCompression` 缺失时补 `{ enabled: true, quality: 70, maxDimension: 2048 }`。质量取整并限制 1–100，最大边长取整并限制 256–8192px；JSON 数值只接受有限 number，非法类型回默认，界面输入在提交时显式转换。取消勾选仍保留已设定的参数。
- Client 创建时串行解码并通过 Canvas 生成 WebP（`quality / 100`），按最大边长等比缩小，不放大；转换成静态图并保留透明背景。关闭时直接读取原文件字节。WebP 编码不可用或图片解码失败时明确报错，不默默换格式。设置对待提交图片生效。
- 原图选择限制：压缩开启时单张 32 MB／合计 64 MB，关闭时单张 8 MB／合计 16 MB；最多 8 张。处理后统一执行 8 MB／16 MB 上限。Host 校验 data URL、图片签名、数量和字节预算；不信任 Client 扩展名，附件用 UUID 命名。
- 请求上限和分发共用一次归一化后的 pathname。saveNote/toggleTask 的预算为 `maxFileBytes * 6 + 64 KiB`，覆盖 JSON 最坏转义和信封；createNote 再加 `ceil(captureTotalBytes / 3) * 4` 的图片 base64 预算，其余路由仍为 2 MiB。读取请求流时执行上限；文件落盘上限仍为 2 MiB，图片限额不变。
- 「图片处理」设置可手填或选择图片文件夹。`Settings.attachmentDir` 缺省／留空时，`capture.js` 沿用 `notesDir/_attachments`；自定义相对路径按仓库解析，目标必须在仓库内且不能位于以 `.` 开头的隐藏目录（`.obsidian` / `.trash` 等 Obsidian 不索引的目录，会产生坏链），首次保存图片时自动创建缺失目录。修改仅影响后续保存的图片。用仓库相对 wikilink 引用，归档移动 Markdown 后图片仍有效；目录与符号链接必须在仓库内。最后将完整临时 Markdown 独占发布到目标，不支持硬链接时回退独占复制，跨请求不覆盖同名文件；失败清理本次写入的附件。创建成功后刷新失败仍返回提交成功，避免误导用户重复创建。
- 日期按钮与子文件夹按钮等宽，点击切换筛选，悬停打开范围菜单；菜单与按钮之间有可移入区域，移出后延迟关闭。键盘 ↓ 聚焦菜单第一项，Esc 关闭；右键也可打开，不再有单独三角按钮。
### 11.1 输入交互与模板修正
- 图片可直接拖入胶囊；拖入时显示焦点描边反馈，松开即走相同的预览、数量校验与压缩流程，并阻止浏览器打开图片文件。
- 面板空白处单按 Tab 不移动焦点；按钮、卡片、缩略图、输入框等已聚焦的交互元素仍使用原生 Tab 顺序。标题内按 Tab 展开正文，正文 Shift+Tab 返回标题且保留草稿；空白处的 Shift+Tab 和模态/菜单内不拦截。
- 切换面板时容器接管焦点（`tabIndex=-1`，不显示焦点环），紧接着的 Enter 聚焦输入岛，无需先点击面板。
- 输入岛空态的 Tab 提示与占位文字、加号和发送按钮同排垂直居中。输入后单行放得下文字和提示就保持同行；两者放不下时仅把提示移到底行，文字可以使用腾出的宽度。删短文字、拉宽窗口或移除附件后重新判断是否能同行；出现校验提示或打开正文时始终用底行。输入岛高度不超过工作空间内容区，达到上限后只滚动文字区，底行提示保持可见；文本折行后两侧按钮贴底。窄栏隐藏加号但保留粘贴、拖入和已有附件。
- 文件名模式提前使用 Host 同款规则校验：超过 240 UTF-8 字节、清洗后为空或保留设备名时，在 Tab 提示左侧显示紫色小字并阻止提交。正文标题模式若超出 200 字展示上限，也实时提示但保留完整正文、仍可提交；清洗后无有效标题则阻止。
- 正文区右下角常驻小号浅色 `⌘ Enter 提交` 提示；聚焦与拖图状态的描边增至约 2px 视觉厚度，深浅色主题一致。
- Host 只读 Obsidian Default Template 的配置，按最近文件夹匹配模板，提取 frontmatter 并把 `{{date[:fmt]}}` / `{{time[:fmt]}}` / `{{title}}` 按 moment 常用 token 子集替换（`YYYY`/`YY`/`MMMM`/`MMM`/`MM`/`M`/`DD`/`D`/`dddd`/`ddd`/`HH`/`H`/`hh`/`h`/`mm`/`m`/`ss`/`s`/`A`/`a`/`Z`/`ZZ`、英文月份/星期名与 `[literal]` 转义；未识别字符原样保留）；无正文、有正文和带图三种新建方式都先写入同一份 meta。遵守 ignorePaths 与插件禁用状态（community-plugins.json 缺失/损坏/非数组一律视为未启用）；模板路径及符号链接不能越出仓库，模板配置损坏/不可读/越界等任何失败一律按「无模板」新建（不写模板 meta，正文照常保留；模板仅是增强项，不阻塞新建）。不写 Obsidian 配置，不执行模板脚本，不插入模板占位正文。
- 有序列表解析保留 `marker`（如 `1.`、`2.`、`12)`），阅读视图显示数字标记；有序任务显示「编号 + 复选框」，无序列表保留圆点，任务勾选与代码块行为不变。
