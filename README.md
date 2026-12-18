# 记忆管理（@JSH-BITSAE/dsh-native-memory-ui）

> 非官方社区插件，由 JSH-BITSAE 独立开发维护，与 DeepSeek 官方无关。

给 [`dsh-native-memory`](https://github.com/highland0971/dsh-native-memory) 配的可视化记忆管理界面：在 DSH Web 左侧栏增加一个 **记忆** 入口，页内用「全部记忆 / 已归档」两个标签切换，按工作区查看和调整长期记忆条目。

> 这个包**不修改** `dsh-native-memory` 的任何文件、入口或配置。它只通过 DSH 存储域的公开 `get('dsh_memory')` 查询已打开的域，因此记忆插件自身的升级、重装、改配置都不会被本包覆盖或阻断。

## 功能

### 记忆（唯一左侧栏入口）

- **页内标签**：顶部「全部记忆 / 已归档」切换；归档不再单独占一个左侧栏入口。
- **按工作区归属分组**：只显示有匹配记忆的工作区；每个工作区一张扁平列表，不再按类型拆成多层卡片。
- **常驻档案（工作区级）**：每轮会话自动注入的 `profile` 条目，可查看全文、编辑、新增、归档；未归档条目只提供「归档」，不提供彻底删除。
- **记忆事实（条目级）**：`preference` / `fact` / `convention` / `decision` 四类，用行首彩色圆点 + 类型文字标注；顶部类型筛选可只看某一类。
- **每条显示**：正文两行预览、类型、编辑时间、最多两个标签；完整信息（创建时间、来源会话、ID、Git 详情）放在全文弹窗里。
- **操作**：点正文查看全文；行尾「编辑 / 归档」；归档标签下为「编辑 / 恢复 / 彻底删除」。
- **工作区 Git 状态**：标题行右侧显示分支/未提交数量/最近提交的悬停提示；不是 Git 仓库或找不到 Git 时明确标注。
- **搜索与筛选**：按正文、标签或工作区搜索；按类型筛选。
- 30 秒自动刷新，也可手动刷新。

### 归档标签

- 只显示 `state: archived` 的记忆条目。
- 支持查看全文、编辑（归档条目也允许改正文/类型/标签）。
- **恢复**：把条目改回 `active`，并遵守记忆插件的活跃条目上限。
- **彻底删除**：只对已归档条目开放（包括从常驻档案归档出来的条目）；从 `dsh_memory` 域删除该记录，需要二次确认（勾选“不可撤销”）。来源会话日志不会被删除。

## 为什么是独立插件而不是记忆插件的子插件

DSH 的 bundle 补丁只能作用于**自己的**包或 profile 层；要让本界面成为 `dsh-native-memory` 包内的“子行”，必须把行写进该包的 `cordis.patch.yml` 或 `package.json`。那样会在记忆插件每次 `pnpm install` / 升级时被覆盖，正好违反“不影响记忆插件更新”的底线。

因此采用与 `dsh-web` 全家桶相同的结构：

- 一个**独立 bundle**（本包），patch 只插入自己的一行 host 插件；
- 该行不依赖记忆插件的服务（它本来也不 publish 服务），只依赖存储域的公开查询；
- 在 Plugins 里可以单独开关本包，不影响记忆插件；
- 记忆插件停用或存储域未初始化时，界面自动降级为只读冷快照，并给出明确提示。

如果以后上游 `dsh-native-memory` 发布了管理服务，本包可以顺手接入，而不需要动它的包文件。

## 数据访问（重要）

`dsh-native-memory` 在第一次用到时懒打开 `dsh_memory` 存储域，并把它缓存住。`DomainFacility.open()` 对同一域名只允许一个句柄，第二个 `open()` 会抛 `already-open`，并且记忆插件会把失败的 promise 缓存下来——也就是说**本包绝不能自己 `open()` 这个域**。

本包的做法：

1. 每次请求调用 `ctx.storageDomain.get('dsh_memory')`（存储域包的公开诊断查询）；拿到的是记忆插件正在使用的**同一个** `Domain` 句柄。
2. 读/写都走这个句柄：读同步、写进入域自己的写链，记忆插件下一次 `memory_recall` 能看到界面刚写入的内容，无需重启。
3. 如果域尚未打开（没有任何会话触发过记忆初始化），则只读 `$DSH_HOME/storages/dsh_memory.json` 的冷快照；所有写操作返回 `MEMORY_NOT_READY`，界面进入只读模式。
4. **常驻档案的归档**：记忆插件本身没有 profile 的 `archived` 状态。本包把档案条目移出 `profiles` 的同时，在 `facts` 表里写一条带 `profile-archive` 标签的**已归档事实**作为备份；它只出现在归档标签里，可恢复（写回 profile 后删除备份）或彻底删除。这样未归档的 profile 条目就不再需要“彻底删除”。
5. **一键/自动打开存储域**：页面发现域未打开时，会自动调用一次本包的 `memory.init`；host 端借一个当前存活的 Agent，通过 `ctx.tools.execute()` 执行一次只读的 `memory_profile` / `memory_recall` 工具——这会触发记忆插件自己的 `openDomain()`，而不是由本包 `open()`。如果没有存活 Agent 或工具策略拒绝，界面显示「打开存储域」按钮供手动重试。
6. 永远不会由本包 `open()`、`close()`、重载记忆插件或其域。

写入只修改记忆记录本身：编辑改 `text/kind/tags/updatedAt`；归档/恢复改 `state/updatedAt`；彻底删除只删该记录。不会写会话日志，也不会伪造来源会话。

所有 UI 写入都经过一条插件内串行队列；对单条事实的修改在域写链的槽位内再次校验状态和上限，编辑只覆盖用户实际改动的字段（只改文本时不会重写标签或类型），profile 写入使用已有记录的精确 key 并保留未知字段。

**一个无法在本包内消除的极小窗口**：`KvTable` 没有条件删除 API。彻底删除会先在写链槽位内确认 `state === archived`，再排入 delete；如果上游恰好在“确认”与“删除”之间把该记录改回 active，删除仍会执行。这个窗口极短（两次本地写链调用之间），但本包无法用现有域 API 做到原子条件删除。

## 安装

要求：DSH 0.3.0 或更新（Web profile）。。

**在 DSH Web 里装**：**Plugins** → 安装插件，填入 `github:JSH-BITSAE/dsh-native-memory-ui`，安装后启用本 bundle，再刷新页面（Ctrl+Shift+R）。

**命令行**：

```bash
dsh plugin --profile web add "github:JSH-BITSAE/dsh-native-memory-ui"
```

装完在 Plugins 页确认已启用。左侧栏会出现「记忆」入口；如果存储域未打开，页面会尝试打开，失败时提供「打开存储域」按钮。

**本地开发**：克隆本仓库后安装本地目录：

```bash
dsh plugin --profile web add "link:<本仓库路径>"
```

再在 `$DSH_HOME/profiles/web/cordis.patch.yml` 追加：

```yaml
- insert:
    - id: native-memory-ui
      name: '@JSH-BITSAE/dsh-native-memory-ui'
      config:
        gitCacheTtlMs: 60000
        gitTimeoutMs: 6000
```

`rev` 没有业务含义，改大即可让 loader 重新加载 Host 半；Client 半改动刷新页面即可。

**卸载**：`dsh plugin --profile web remove "@JSH-BITSAE/dsh-native-memory-ui"`，再删掉 patch 里对应的 `insert` 段。

## 启用 / 停用

- 单独开关：Plugins 里关掉本 bundle，或 profile 的 `cordis.patch.yml` 加：

```yaml
- id: native-memory-ui
  disabled: true
```

- 本包**不需要**和 `dsh-native-memory` 同步启停：记忆插件停用时，本包仍可打开并显示冷快照/只读提示；重新启用记忆插件并刷新后恢复可写。若已打开页面，重新启用后点击「打开存储域」或刷新即可。

## 配置

行配置（可选）：

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `gitExecutable` | 空 = 自动探测 | 指定 Git 可执行文件；自动模式依次尝试 PATH、Git for Windows 默认安装路径、常见位置 |
| `gitTimeoutMs` | `6000` | 单条 Git 命令超时 |
| `gitCacheTtlMs` | `60000` | 每个工作区 Git 状态的缓存时间 |
| `maxWorkspaces` | `60` | 一次 inventory 最多列出的工作区数 |

记忆插件自身的上限（`maxFactsPerWorkspace`、`maxFactChars`、`maxProfileEntries`、`maxProfileEntryChars`）会从 loader 行配置里读取；读取不到时使用记忆插件的文档默认值。界面用它显示字符计数、禁用超限保存，并在服务端再次校验。

## HTTP 接口

两个路由都由 DSH connection 的 exact Fetch 路由承载，经过浏览器认证、Host/Origin 校验，只有 owner Peer 可访问；没有额外的 CORS。

- `GET /api/native-memory-ui/inventory` — 工作区、记忆、常驻档案、Git 状态、插件状态的完整快照。
- `POST /api/native-memory-ui/action` — `memory.init` / `fact.edit` / `fact.archive` / `fact.unarchive` / `fact.delete` / `profile.write` / `profile.archive` / `profile.restore`，成功后返回新的 inventory。

## 安全与边界

- 只读写 `dsh_memory` 域的 `facts` / `profiles` 表；不读其他域，不读会话正文。
- 界面写入是**用户直接操作**，不经过模型工具的审批栈（`approvalWrites` 只管模型发起的写入）；服务端仍校验状态、上限和参数，破坏性操作在界面上有确认步骤。`memory.init` 只执行只读的 `memory_profile` / `memory_recall`，不写任何数据。
- 不删除、不移动任何文件；冷快照只读。
- 彻底删除只用于已归档条目，来源会话日志保留；界面会明确提示。
- Git 查询用 `execFile` 参数数组，不拼 shell；只读命令（`rev-parse` / `status` / `log`）。
- 归档条目的“彻底删除”必须二次确认；活跃条目必须先归档，服务端也会拒绝直接删除活跃条目。
- 界面样式只使用 DSH 主题 token，不依赖 `@deepseek-ai/dsh-client-ui-primitives`。

## 已知边界

- 常驻档案（profile）在记忆插件里没有 `archived` 状态；本包用一条带 `profile-archive` 标签的已归档事实保存被归档的档案文本。归档标签会把它显示为“常驻档案”，可恢复或彻底删除。
- profile 条目没有独立的创建/编辑时间，只显示整个 profile 的 `updatedAt`；归档出来的 profile 条目会带自己的归档时间。
- 冷快照路径按默认 `$DSH_HOME/storages/dsh_memory.json` 读取；如果存储后端改到了别的根目录，未初始化时只读快照可能找不到，此时界面显示“未连接”。
- Git 状态按工作区目录查询；工作区很大时 `git status` 可能较慢，已加超时和 60 秒缓存，并限制并发为 4，设置了 `GIT_OPTIONAL_LOCKS=0` / `GIT_TERMINAL_PROMPT=0`。
- 实时数据刷新是 30 秒轮询 + 操作后立即刷新，不是推送。
- 本包只提供界面，不改变记忆插件的召回、注入或审批逻辑。
- 记忆插件的上限从 loader 行配置读取；读取不到时使用其文档默认值（300 条 / 2000 字 / 8 条 / 240 字）。如果部署改过这些上限且 loader 不可达，界面计数可能偏松，但服务端仍会按读取到的值校验。
- 彻底删除的“确认—删除”之间有极小的非原子窗口，见上文“数据访问”。
- 常驻档案的条目索引按当前存储数组计；本包不做空字符串压缩（记忆插件自己的 `putProfile` 会过滤空条目）。正常数据不会出现空条目。

## 文件

| 文件 | 作用 |
| --- | --- |
| `index.js` | Host：两个 authenticated route、域只读/写、Git 查询 |
| `client.js` | Client：一个 main 面板、一个左侧栏入口、页内标签、列表/筛选/对话框/样式 |
| `cordis.patch.yml` | 插入本 bundle 的 host 行 |
| `locale/*.json` | 插件管理页的标题与描述 |
| `icon.svg` | 插件图标 |

## 许可

MIT，见 [LICENSE](LICENSE)。
