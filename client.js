window.__ModuleLoader__.load({
  id: '@JSH-BITSAE/dsh-native-memory-ui',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const {
      useCallback,
      useEffect,
      useMemo,
      useRef,
      useState,
      useSyncExternalStore,
    } = React

    /* --------------------------------------------------------------------- */
    /* identity, routes, dictionaries                                         */
    /* --------------------------------------------------------------------- */

    /** This package's module id; also the client-side style tag marker. */
    const ID = '@JSH-BITSAE/dsh-native-memory-ui'
    /** Locale namespace owned by this plugin. */
    const NS = 'nativeMemoryUi'
    /** Sidebar id and key of the memory panel (archive is an internal tab). */
    const PANEL_MEMORY = 'native-memory'
    /** Synthetic archived fact that carries a removed workspace-profile entry. */
    const PROFILE_ARCHIVE_TAG = 'profile-archive'
    /** Document-relative routes (the GUI may be mounted below a prefix). */
    const ROUTE_INVENTORY = 'api/native-memory-ui/inventory'
    const ROUTE_ACTION = 'api/native-memory-ui/action'
    /** How often a visible panel re-reads the inventory. */
    const POLL_MS = 30000
    /** Reuse a snapshot younger than this when a panel remounts. */
    const FRESH_MS = 4000
    const KIND_ORDER = ['preference', 'fact', 'convention', 'decision']

    const ZH = {
      'panel.memory': '记忆',
      'panel.archive': '记忆归档',
      'page.memory.title': '记忆',
      'page.memory.subtitle': '工作区长期记忆 · 按工作区与类型整理',
      'page.archive.title': '记忆归档',
      'page.archive.subtitle': '已归档的记忆条目 · 可恢复或彻底删除',
      'page.archive.open': '记忆归档',
      'page.memory.open': '返回记忆',
      'tab.memory': '全部记忆',
      'tab.archive': '已归档',
      'ws.count': '{n} 条',
      'init.open': '打开存储域',
      'init.opening': '正在打开…',
      'init.retry': '重试',
      'banner.initializing': '正在打开记忆存储域…',
      'stats.active': '活跃 {n}',
      'stats.archived': '归档 {n}',
      'stats.profiles': '常驻档案 {n}',
      'stats.workspaces': '{n} 个工作区',
      'search.placeholder': '搜索文本、标签、ID 或来源会话…',
      'filter.all': '全部',
      'filter.kinds': '类型',
      'refresh': '刷新',
      'refreshing': '刷新中…',
      'banner.file': '实时记忆存储域尚未打开，当前显示磁盘快照。点击右侧按钮打开存储域，或在任一工作区开始一次对话。',
      'banner.none': '未找到记忆存储，实时存储域也尚未打开。请确认 dsh-native-memory 已启用。',
      'banner.disabled': 'dsh-native-memory 未安装或已停用，本界面只读。安装/重新启用记忆插件后刷新。',
      'banner.error': '读取记忆失败：{error}',
      'banner.coldError': '冷快照读取失败：{error}',
      'banner.refreshError': '后台刷新失败：{error}',
      'banner.warnings': '有 {n} 条记录无法解析，已跳过。',
      'section.profile': '常驻档案',
      'section.profile.hint': '工作区级 · 每轮会话自动注入',
      'section.profile.count': '{n}/{max} 条',
      'section.profile.add': '新增条目',
      'section.facts': '记忆事实',
      'section.facts.hint': '条目级 · 按需召回',
      'kind.all': '全部',
      'kind.preference': '偏好',
      'kind.fact': '事实',
      'kind.convention': '约定',
      'kind.decision': '决策',
      'row.created': '创建 {time}',
      'row.updated': '编辑 {time}',
      'row.source': '来源 {session}',
      'row.id': 'ID {id}',
      'action.view': '全文',
      'action.edit': '编辑',
      'action.archive': '归档',
      'action.restore': '恢复',
      'action.delete': '彻底删除',
      'action.save': '保存',
      'action.cancel': '取消',
      'action.close': '关闭',
      'action.add': '新增',
      'action.clear': '清除',
      'status.live': '实时',
      'status.snapshot': '快照',
      'status.offline': '离线',
      'ws.empty': '暂无记忆条目',
      'ws.other': '其他工作区',
      'ws.otherHint': '{n} 个注册工作区没有活跃记忆',
      'ws.notRegistered': '未登记工作区',
      'ws.missing': '目录不存在',
      'ws.git.clean': 'Git 干净',
      'ws.git.dirty': '{n} 项未提交',
      'ws.git.noRepo': '非 Git 仓库',
      'ws.git.noGit': '未找到 Git',
      'ws.git.error': 'Git 读取失败',
      'ws.git.unknown': 'Git 状态未知',
      'ws.git.detached': '游离 HEAD',
      'ws.git.ahead': '领先 {n}',
      'ws.git.behind': '落后 {n}',
      'ws.git.commit': '最近提交 {short} · {subject}',
      'ws.profile.missing': '该工作区还没有常驻档案。',
      'ws.profile.noMatch': '没有匹配的常驻档案条目。',
      'dialog.view.title': '记忆全文',
      'dialog.profile.view.title': '常驻档案全文',
      'dialog.edit.title': '编辑记忆',
      'dialog.edit.profile.title': '编辑常驻档案',
      'dialog.add.profile.title': '新增常驻档案条目',
      'dialog.archive.title': '归档这条记忆？',
      'dialog.archive.body': '归档后，记忆不再被召回，但仍保留在归档区，可随时恢复。',
      'dialog.restore.title': '恢复这条记忆？',
      'dialog.restore.body': '恢复后，记忆重新参与召回，并计入工作区的活跃条目上限。',
      'dialog.delete.title': '彻底删除这条记忆？',
      'dialog.delete.body': '将从此工作区的记忆库中移除这条记录，无法恢复。来源会话日志仍保留原始内容。',
      'dialog.delete.ack': '我了解此操作不可撤销',
      'dialog.delete.hint': '彻底删除只对已归档条目开放；如需删除，请先归档。',
      'dialog.profile.delete.title': '删除这条常驻档案？',
      'dialog.profile.delete.body': '将从该工作区每轮注入的常驻档案中移除。此操作不可撤销。',
      'dialog.profile.archive.title': '归档这条常驻档案？',
      'dialog.profile.archive.body': '将从每轮注入的常驻档案中移出，放入归档标签；可随时恢复。',
      'dialog.profile.restore.title': '恢复这条常驻档案？',
      'dialog.profile.restore.body': '将把它放回该工作区的常驻档案，重新参与每轮注入。',
      'dialog.busy': '正在处理…',
      'dialog.charCount': '{n} / {max}',
      'dialog.overCap': '超出上限 {n} 个字符',
      'dialog.textLabel': '内容',
      'dialog.kindLabel': '类型',
      'dialog.tagsLabel': '标签（逗号分隔）',
      'dialog.tagsHint': '标签用于召回路由，可留空。',
      'dialog.profilePosition': '位置：第 {n} 条（共 {max} 条上限）',
      'dialog.edit.profile.body': '常驻档案随每轮会话注入，请保持简短、信息密度高。',
      'meta.kind': '类型',
      'meta.state': '状态',
      'meta.workspace': '工作区',
      'meta.created': '创建时间',
      'meta.updated': '编辑时间',
      'meta.source': '来源会话',
      'meta.id': '记录 ID',
      'meta.tags': '标签',
      'meta.git': '工作区 Git',
      'state.active': '活跃',
      'state.archived': '已归档',
      'notice.archived': '已归档 1 条记忆',
      'notice.restored': '已恢复 1 条记忆',
      'notice.deleted': '已彻底删除 1 条记忆',
      'notice.saved': '已保存修改',
      'notice.profileSaved': '常驻档案已更新',
      'notice.profileDeleted': '常驻档案条目已删除',
      'notice.profileArchived': '常驻档案已归档',
      'notice.profileRestored': '常驻档案已恢复',
      'notice.refreshed': '已刷新',
      'error.title': '操作失败',
      'error.refresh': '读取失败',
      'error.notReady': '记忆服务尚未初始化，暂时无法修改。',
      'error.disabled': '记忆插件已停用，暂时无法修改。',
      'error.cap': '超出记忆插件配置的上限。',
      'error.notFound': '这条记忆已不存在，刷新后再试。',
      'error.notArchived': '这条记忆还不是归档状态。',
      'error.notProfileArchive': '这条归档不是常驻档案。',
      'error.alreadyArchived': '这条记忆已经归档。',
      'error.workspace': '工作区不存在或没有记忆记录。',
      'error.index': '档案条目位置无效。',
      'error.unavailable': '记忆存储暂不可用。',
      'error.noAgent': '请先在任意工作区打开一个会话，再点击「打开存储域」。',
      'error.toolsUnavailable': '工具服务不可用，请先打开一个会话。',
      'error.badRequest': '请求参数无效。',
      'error.unknown': '未知错误。',
      'error.retry': '重试',
      'error.loading': '正在读取记忆…',
      'empty.active.title': '还没有记忆',
      'empty.active.body': '当模型调用 memory_remember 时，条目会出现在这里；也可以让代理为当前工作区写入长期记忆。',
      'empty.archive.title': '归档区是空的',
      'empty.archive.body': '在「记忆」页归档的条目会出现在这里，可恢复或彻底删除。',
      'empty.filter.title': '没有匹配的条目',
      'empty.filter.body': '换个关键词或清除类型筛选。',
      'footer.live': '数据来源：dsh-native-memory 实时存储域 · 最后刷新 {time}',
      'footer.file': '数据来源：磁盘冷快照（只读） · 最后刷新 {time}',
      'footer.none': '未连接到记忆存储 · 最后刷新 {time}',
      'footer.write': '界面写入直接更新记忆插件的内存域，无需重启。',
      'footer.readonly': '只读模式：初始化记忆域后才能编辑。',
    }

    const EN = {
      'panel.memory': 'Memory',
      'panel.archive': 'Memory archive',
      'page.memory.title': 'Memory',
      'page.memory.subtitle': 'Long-term workspace memory · grouped by workspace and kind',
      'page.archive.title': 'Memory archive',
      'page.archive.subtitle': 'Archived memory entries · restore or delete permanently',
      'page.archive.open': 'Memory archive',
      'page.memory.open': 'Back to memory',
      'tab.memory': 'All memory',
      'tab.archive': 'Archived',
      'ws.count': '{n} entries',
      'init.open': 'Open memory store',
      'init.opening': 'Opening…',
      'init.retry': 'Retry',
      'banner.initializing': 'Opening the memory store…',
      'stats.active': 'Active {n}',
      'stats.archived': 'Archived {n}',
      'stats.profiles': 'Profile {n}',
      'stats.workspaces': '{n} workspaces',
      'search.placeholder': 'Search text, tags, id or source session…',
      'filter.all': 'All',
      'filter.kinds': 'Kind',
      'refresh': 'Refresh',
      'refreshing': 'Refreshing…',
      'banner.file': 'The live memory store is not open, so this is a disk snapshot. Open it with the button, or start a conversation in any workspace.',
      'banner.none': 'No memory storage is readable and the live store is not open. Confirm dsh-native-memory is enabled.',
      'banner.disabled': 'dsh-native-memory is not installed or is disabled; this page is read-only. Install or re-enable it, then refresh.',
      'banner.error': 'Could not read memory: {error}',
      'banner.coldError': 'Cold snapshot failed: {error}',
      'banner.refreshError': 'Background refresh failed: {error}',
      'banner.warnings': '{n} record(s) could not be parsed and were skipped.',
      'section.profile': 'Workspace profile',
      'section.profile.hint': 'Workspace level · injected into every turn',
      'section.profile.count': '{n}/{max} entries',
      'section.profile.add': 'Add entry',
      'section.facts': 'Memory facts',
      'section.facts.hint': 'Entry level · recalled on demand',
      'kind.all': 'All',
      'kind.preference': 'Preference',
      'kind.fact': 'Fact',
      'kind.convention': 'Convention',
      'kind.decision': 'Decision',
      'row.created': 'Created {time}',
      'row.updated': 'Edited {time}',
      'row.source': 'Source {session}',
      'row.id': 'ID {id}',
      'action.view': 'Full text',
      'action.edit': 'Edit',
      'action.archive': 'Archive',
      'action.restore': 'Restore',
      'action.delete': 'Delete permanently',
      'action.save': 'Save',
      'action.cancel': 'Cancel',
      'action.close': 'Close',
      'action.add': 'Add',
      'action.clear': 'Clear',
      'status.live': 'Live',
      'status.snapshot': 'Snapshot',
      'status.offline': 'Offline',
      'ws.empty': 'No memory entries yet',
      'ws.other': 'Other workspaces',
      'ws.otherHint': '{n} registered workspaces have no active memory',
      'ws.notRegistered': 'Unregistered workspace',
      'ws.missing': 'Directory missing',
      'ws.git.clean': 'Git clean',
      'ws.git.dirty': '{n} uncommitted',
      'ws.git.noRepo': 'Not a Git repository',
      'ws.git.noGit': 'Git not found',
      'ws.git.error': 'Git read failed',
      'ws.git.unknown': 'Git state unknown',
      'ws.git.detached': 'Detached HEAD',
      'ws.git.ahead': 'Ahead {n}',
      'ws.git.behind': 'Behind {n}',
      'ws.git.commit': 'Last commit {short} · {subject}',
      'ws.profile.missing': 'This workspace has no profile yet.',
      'ws.profile.noMatch': 'No profile entry matches the filter.',
      'dialog.view.title': 'Memory entry',
      'dialog.profile.view.title': 'Workspace profile entry',
      'dialog.edit.title': 'Edit memory',
      'dialog.edit.profile.title': 'Edit profile entry',
      'dialog.add.profile.title': 'Add profile entry',
      'dialog.archive.title': 'Archive this memory?',
      'dialog.archive.body': 'Archived memories are no longer recalled but stay in the archive and can be restored at any time.',
      'dialog.restore.title': 'Restore this memory?',
      'dialog.restore.body': 'Restored memories take part in recall again and count toward the workspace active-memory cap.',
      'dialog.delete.title': 'Delete this memory permanently?',
      'dialog.delete.body': 'This removes the record from the workspace memory store; it cannot be undone. The source session log still contains the original text.',
      'dialog.delete.ack': 'I understand this cannot be undone',
      'dialog.delete.hint': 'Permanent delete is available for archived entries only; archive this memory first.',
      'dialog.profile.delete.title': 'Delete this profile entry?',
      'dialog.profile.delete.body': 'This removes the entry from the profile injected into every turn. It cannot be undone.',
      'dialog.profile.archive.title': 'Archive this profile entry?',
      'dialog.profile.archive.body': 'It moves out of the injected profile into the Archived tab and can be restored at any time.',
      'dialog.profile.restore.title': 'Restore this profile entry?',
      'dialog.profile.restore.body': 'It goes back into the workspace profile and participates in every turn again.',
      'dialog.busy': 'Working…',
      'dialog.charCount': '{n} / {max}',
      'dialog.overCap': '{n} characters over the cap',
      'dialog.textLabel': 'Text',
      'dialog.kindLabel': 'Kind',
      'dialog.tagsLabel': 'Tags (comma separated)',
      'dialog.tagsHint': 'Tags route recall; leave empty if unused.',
      'dialog.profilePosition': 'Position: entry {n} (cap {max})',
      'dialog.edit.profile.body': 'Profile entries are injected into every turn; keep them short and dense.',
      'meta.kind': 'Kind',
      'meta.state': 'State',
      'meta.workspace': 'Workspace',
      'meta.created': 'Created',
      'meta.updated': 'Edited',
      'meta.source': 'Source session',
      'meta.id': 'Record id',
      'meta.tags': 'Tags',
      'meta.git': 'Workspace Git',
      'state.active': 'Active',
      'state.archived': 'Archived',
      'notice.archived': 'Archived 1 memory',
      'notice.restored': 'Restored 1 memory',
      'notice.deleted': 'Permanently deleted 1 memory',
      'notice.saved': 'Changes saved',
      'notice.profileSaved': 'Profile updated',
      'notice.profileDeleted': 'Profile entry deleted',
      'notice.profileArchived': 'Profile entry archived',
      'notice.profileRestored': 'Profile entry restored',
      'notice.refreshed': 'Refreshed',
      'error.title': 'Action failed',
      'error.refresh': 'Read failed',
      'error.notReady': 'The memory service is not initialized yet; editing is unavailable.',
      'error.disabled': 'dsh-native-memory is disabled; editing is unavailable.',
      'error.cap': 'The request exceeds a configured memory cap.',
      'error.notFound': 'This memory no longer exists; refresh and try again.',
      'error.notArchived': 'This memory is not archived.',
      'error.notProfileArchive': 'This archived memory is not a profile entry.',
      'error.alreadyArchived': 'This memory is already archived.',
      'error.workspace': 'The workspace does not exist or holds no memory.',
      'error.index': 'The profile entry position is invalid.',
      'error.unavailable': 'The memory store is unavailable.',
      'error.noAgent': 'Open a session in any workspace, then click "Open memory store" again.',
      'error.toolsUnavailable': 'The tool service is unavailable; open a session first.',
      'error.badRequest': 'Invalid request parameters.',
      'error.unknown': 'Unknown error.',
      'error.retry': 'Retry',
      'error.loading': 'Reading memory…',
      'empty.active.title': 'No memory yet',
      'empty.active.body': 'Entries appear here when the model calls memory_remember, or when an agent writes long-term memory for this workspace.',
      'empty.archive.title': 'The archive is empty',
      'empty.archive.body': 'Memories archived on the Memory page appear here, where they can be restored or deleted permanently.',
      'empty.filter.title': 'Nothing matches',
      'empty.filter.body': 'Try another keyword or clear the kind filter.',
      'footer.live': 'Source: dsh-native-memory live domain · refreshed {time}',
      'footer.file': 'Source: read-only cold snapshot · refreshed {time}',
      'footer.none': 'No memory store connected · refreshed {time}',
      'footer.write': 'Writes update the memory plugin’s in-memory domain directly; no restart needed.',
      'footer.readonly': 'Read-only: initialize the memory domain to enable editing.',
    }

    const KIND_LABEL_KEY = {
      preference: 'kind.preference',
      fact: 'kind.fact',
      convention: 'kind.convention',
      decision: 'kind.decision',
    }

    /** Path case matters on POSIX; the Host applies the same rule. */
    const WINDOWS_UI = typeof navigator !== 'undefined'
      && /Windows/i.test(String(navigator.userAgent ?? navigator.platform ?? ''))

    function interpolate(text, params) {
      if (params === undefined || params === null) return String(text)
      return String(text).replace(/\{(\w+)\}/g, (match, name) => (
        params[name] === undefined || params[name] === null ? match : String(params[name])
      ))
    }

    function documentLanguage() {
      const fromDocument = typeof document !== 'undefined' ? document.documentElement?.lang : ''
      const fromNavigator = typeof navigator !== 'undefined' ? navigator.language : ''
      return String(fromDocument || fromNavigator || 'en')
    }

    function dictionaryText(key) {
      const pack = documentLanguage().toLowerCase().startsWith('zh') ? ZH : EN
      return pack[key] ?? EN[key] ?? key
    }

    /**
     * Resolve copy through the Client locale service when present, then the
     * document language. The service's bound function reads the active language
     * at call time, so a language switch re-renders the panel's labels.
     */
    function createTranslator(ctx) {
      let bound = null
      try {
        bound = typeof ctx.locale?.bind === 'function' ? ctx.locale.bind(NS) : null
      } catch {
        bound = null
      }
      return (key, params) => {
        let value
        if (bound !== null) {
          try {
            value = bound(key)
          } catch {
            value = undefined
          }
        }
        if (value === undefined || value === null || value === key) value = dictionaryText(key)
        return interpolate(value, params)
      }
    }

    /* --------------------------------------------------------------------- */
    /* API client                                                            */
    /* --------------------------------------------------------------------- */

    class ClientApiError extends Error {
      constructor(message, code, status) {
        super(message)
        this.name = 'ClientApiError'
        this.code = code
        this.status = status
      }
    }

    async function readApiResponse(response) {
      let body
      try {
        body = await response.json()
      } catch {
        body = undefined
      }
      if (!response.ok || body === null || typeof body !== 'object' || body.ok === false) {
        const message = typeof body?.error === 'string' ? body.error : `HTTP ${response.status}`
        const code = typeof body?.code === 'string' ? body.code : 'HTTP_ERROR'
        throw new ClientApiError(message, code, response.status)
      }
      return body
    }

    async function fetchInventory() {
      const response = await fetch(ROUTE_INVENTORY, {
        cache: 'no-store',
        headers: { accept: 'application/json' },
      })
      return readApiResponse(response)
    }

    async function postAction(payload) {
      const response = await fetch(ROUTE_ACTION, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      return readApiResponse(response)
    }

    /* --------------------------------------------------------------------- */
    /* inventory store                                                       */
    /* --------------------------------------------------------------------- */

    const store = {
      state: { status: 'idle', data: null, error: null, at: 0 },
      listeners: new Set(),
      inflight: null,
      revision: 0,
      subscribe(listener) {
        store.listeners.add(listener)
        return () => {
          store.listeners.delete(listener)
        }
      },
      getSnapshot() {
        return store.state
      },
      emit() {
        for (const listener of [...store.listeners]) {
          try {
            listener()
          } catch {
            // A broken listener must not stop the rest of the panel.
          }
        }
      },
      setState(next) {
        store.state = next
        store.emit()
      },
      applyInventory(data) {
        store.revision += 1
        store.setState({ status: 'ready', data, error: null, at: Date.now() })
      },
      load(force) {
        if (store.inflight !== null) return store.inflight
        if (!force && store.state.data !== null && Date.now() - store.state.at < FRESH_MS) {
          return Promise.resolve(store.state.data)
        }
        const revision = store.revision
        store.setState({ ...store.state, status: 'loading', error: null })
        store.inflight = fetchInventory().then((body) => {
          if (store.revision !== revision) return store.state.data
          if (body?.inventory !== undefined) store.applyInventory(body.inventory)
          else if (body?.ok === true) store.applyInventory(body)
          else throw new ClientApiError('inventory response has no payload', 'BAD_RESPONSE', 0)
          return store.state.data
        }).catch((error) => {
          if (store.revision !== revision) return store.state.data
          store.setState({
            status: store.state.data === null ? 'error' : 'ready',
            data: store.state.data,
            error: error instanceof Error ? error : new Error(String(error)),
            at: store.state.at,
          })
          throw error
        }).finally(() => {
          store.inflight = null
        })
        // A background refresh must not surface an unhandled rejection.
        store.inflight.catch(() => {})
        return store.inflight
      },
    }

    function useInventory() {
      return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
    }

    /* --------------------------------------------------------------------- */
    /* formatting helpers                                                    */
    /* --------------------------------------------------------------------- */

    function formatDate(milliseconds) {
      if (!Number.isFinite(milliseconds) || milliseconds <= 0) return '—'
      try {
        return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(milliseconds))
      } catch {
        return new Date(milliseconds).toLocaleString()
      }
    }

    function formatStamp(milliseconds) {
      if (!Number.isFinite(milliseconds) || milliseconds <= 0) return '—'
      try {
        return new Intl.DateTimeFormat(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(milliseconds))
      } catch {
        return new Date(milliseconds).toLocaleString()
      }
    }

    function shortId(id) {
      const text = String(id ?? '')
      return text.length <= 10 ? text : text.slice(0, 8)
    }

    function shortSession(sessionId) {
      const text = String(sessionId ?? '')
      if (text === '') return ''
      const bare = text.startsWith('session-') ? text.slice('session-'.length) : text
      return bare.length <= 10 ? bare : `${bare.slice(0, 8)}…`
    }

    function workspaceKey(workspace) {
      const text = String(workspace?.path ?? '')
      if (!WINDOWS_UI) return text.replace(/\/+$/, '')
      return text.split('/').join('\\').replace(/\\+$/, '').toLowerCase()
    }

    function factHaystack(fact) {
      return `${fact.text}\n${fact.id}\n${fact.sessionId}\n${(fact.tags ?? []).join(' ')}`.toLowerCase()
    }

    function sectionCounts(group, mode) {
      let facts = 0
      let profiles = 0
      for (const fact of group.facts) {
        if (mode === 'archive' ? fact.state === 'archived' : fact.state === 'active') facts += 1
      }
      if (mode === 'active') profiles = group.profiles.length
      return { facts, profiles }
    }

    function gitSummary(git, t) {
      if (git === null || git === undefined) return null
      if (git.available === false) {
        return { label: t('ws.git.noGit'), tone: 'muted', title: git.error ?? '' }
      }
      if (!git.repo) {
        if (git.missing) return { label: t('ws.missing'), tone: 'muted', title: git.error ?? '' }
        if (git.reason === 'not-a-repo') return { label: t('ws.git.noRepo'), tone: 'muted', title: git.root ?? '' }
        return { label: t('ws.git.error'), tone: 'danger', title: git.error ?? git.reason ?? '' }
      }
      if (git.statusError) {
        return {
          label: t('ws.git.unknown'),
          tone: 'warn',
          title: [git.branch, git.root, git.statusError].filter(Boolean).join('\n'),
        }
      }
      const details = []
      if (git.branch) details.push(git.branch)
      if (git.detached) details.push(t('ws.git.detached'))
      if (git.ahead > 0) details.push(t('ws.git.ahead', { n: git.ahead }))
      if (git.behind > 0) details.push(t('ws.git.behind', { n: git.behind }))
      if (git.root) details.push(git.root)
      if (git.statusError) details.push(git.statusError)
      if (git.lastCommit) {
        details.push(t('ws.git.commit', {
          short: git.lastCommit.short,
          subject: String(git.lastCommit.subject ?? '').slice(0, 80),
        }))
      }
      const label = git.dirty > 0 ? t('ws.git.dirty', { n: git.dirty }) : t('ws.git.clean')
      return { label, tone: git.dirty > 0 ? 'warn' : 'success', title: details.join('\n') }
    }

    function friendlyActionError(error, t) {
      if (!(error instanceof ClientApiError)) {
        return `${t('error.unknown')} ${error instanceof Error ? error.message : String(error)}`
      }
      if (error.code === 'MEMORY_NOT_READY') return t('error.notReady')
      if (error.code === 'MEMORY_DISABLED') return t('error.disabled')
      if (error.code === 'CAP_EXCEEDED') return `${t('error.cap')} ${error.message}`
      if (error.code === 'NOT_FOUND') return t('error.notFound')
      if (error.code === 'NOT_ARCHIVED') return t('error.notArchived')
      if (error.code === 'NOT_PROFILE_ARCHIVE') return t('error.notProfileArchive')
      if (error.code === 'ALREADY_ARCHIVED') return t('error.alreadyArchived')
      if (error.code === 'UNKNOWN_WORKSPACE') return t('error.workspace')
      if (error.code === 'INVALID_INDEX') return t('error.index')
      if (error.code === 'MEMORY_UNAVAILABLE') return t('error.unavailable')
      if (error.code === 'NO_LIVE_AGENT') return t('error.noAgent')
      if (error.code === 'TOOLS_UNAVAILABLE') return t('error.toolsUnavailable')
      if (error.code.startsWith('INVALID_') || error.code === 'BAD_JSON' || error.code === 'UNKNOWN_ACTION') {
        return `${t('error.badRequest')} ${error.message}`
      }
      return error.message
    }

    /* --------------------------------------------------------------------- */
    /* shared controls                                                       */
    /* --------------------------------------------------------------------- */

    function KindBadge({ kind, t }) {
      return h('span', { className: `nmu-kind nmu-kind-${kind}` }, t(KIND_LABEL_KEY[kind] ?? 'kind.fact'))
    }

    function Tag({ text }) {
      return h('span', { className: 'nmu-tag', title: text }, text)
    }

    function Button({ children, onClick, variant, disabled, title, type, autofocus }) {
      const classes = ['nmu-btn']
      if (variant === 'primary') classes.push('nmu-btn-primary')
      if (variant === 'danger') classes.push('nmu-btn-danger')
      if (variant === 'ghost') classes.push('nmu-btn-ghost')
      return h('button', {
        type: type ?? 'button',
        className: classes.join(' '),
        onClick,
        disabled: disabled === true,
        title,
        'data-autofocus': autofocus === true ? '' : undefined,
      }, children)
    }

    function LinkButton({ children, onClick, danger, disabled, title }) {
      return h('button', {
        type: 'button',
        className: `nmu-link-btn${danger === true ? ' nmu-link-danger' : ''}`,
        onClick,
        disabled: disabled === true,
        title,
      }, children)
    }

    function Spinner() {
      return h('span', { className: 'nmu-spinner', 'aria-hidden': 'true' })
    }

    function EmptyState({ title, body }) {
      return h('div', { className: 'nmu-empty' },
        h('div', { className: 'nmu-empty-mark', 'aria-hidden': 'true' }, '◇'),
        h('h2', null, title),
        h('p', null, body),
      )
    }

    function Banner({ tone, children, action }) {
      return h('div', { className: `nmu-banner nmu-banner-${tone}`, role: tone === 'error' ? 'alert' : 'status' },
        h('span', { className: 'nmu-banner-icon', 'aria-hidden': 'true' }, tone === 'error' ? '!' : 'i'),
        h('div', { className: 'nmu-banner-text' }, children),
        action === undefined ? null : h('div', { className: 'nmu-banner-action' }, action),
      )
    }

    /* --------------------------------------------------------------------- */
    /* dialog shell                                                          */
    /* --------------------------------------------------------------------- */

    function Modal({ title, onClose, children, footer, wide, danger, closeLabel, dismissible = true }) {
      const rootRef = useRef(null)
      const closeRef = useRef(onClose)
      closeRef.current = onClose
      const dismissibleRef = useRef(dismissible)
      dismissibleRef.current = dismissible

      useEffect(() => {
        const previous = document.activeElement
        const root = rootRef.current
        const page = root?.closest?.('.nmu-page') ?? null
        const previousPageOverflow = page === null ? undefined : page.style.overflow
        if (page !== null) page.style.overflow = 'hidden'
        const focusables = () => {
          if (root === null) return []
          return [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
            .filter(element => !element.disabled && element.getClientRects().length > 0)
        }
        const first = root?.querySelector('[data-autofocus]') ?? focusables()[0]
        if (first !== undefined && first !== null && typeof first.focus === 'function') first.focus()
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && dismissibleRef.current) {
            event.preventDefault()
            event.stopPropagation()
            closeRef.current()
            return
          }
          if (event.key !== 'Tab') return
          const list = focusables()
          if (list.length === 0) return
          const firstElement = list[0]
          const lastElement = list[list.length - 1]
          if (!root.contains(document.activeElement)) {
            event.preventDefault()
            ;(event.shiftKey ? lastElement : firstElement).focus()
          } else if (event.shiftKey && document.activeElement === firstElement) {
            event.preventDefault()
            lastElement.focus()
          } else if (!event.shiftKey && document.activeElement === lastElement) {
            event.preventDefault()
            firstElement.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => {
          document.removeEventListener('keydown', onKeyDown, true)
          document.body.style.overflow = previousOverflow
          if (page !== null) page.style.overflow = previousPageOverflow ?? ''
          try {
            if (previous !== null && typeof previous.focus === 'function') previous.focus()
          } catch {
            // The opener may have unmounted.
          }
        }
      }, [])

      return h('div', {
        className: 'nmu-overlay',
        onMouseDown: (event) => {
          if (dismissible === true && event.target === event.currentTarget) onClose()
        },
        onWheel: (event) => {
          if (event.target === event.currentTarget) event.stopPropagation()
        },
      }, h('div', {
        ref: rootRef,
        className: `nmu-modal${wide === true ? ' nmu-modal-wide' : ''}${danger === true ? ' nmu-modal-danger' : ''}`,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': title,
      },
      h('div', { className: 'nmu-modal-head' },
        h('h2', { className: 'nmu-modal-title' }, title),
        h('button', {
          type: 'button',
          className: 'nmu-icon-btn',
          'aria-label': typeof closeLabel === 'string' ? closeLabel : 'Close',
          disabled: dismissible !== true,
          onClick: onClose,
        }, '×'),
      ),
      h('div', { className: 'nmu-modal-body' }, children),
      footer === undefined ? null : h('div', { className: 'nmu-modal-actions' }, footer),
      ))
    }

    function ErrorNote({ text }) {
      if (text === null || text === undefined || text === '') return null
      return h('div', { className: 'nmu-form-error', role: 'alert' }, text)
    }

    /* --------------------------------------------------------------------- */
    /* fact and profile rows                                                 */
    /* --------------------------------------------------------------------- */

    function FactRow({ fact, t, readOnly, onView, onEdit, onArchive, onRestore, onDelete }) {
      const archived = fact.state === 'archived'
      const isProfileArchive = (fact.tags ?? []).includes(PROFILE_ARCHIVE_TAG)
      const readOnlyTitle = readOnly ? t('footer.readonly') : undefined
      const kindLabel = isProfileArchive
        ? t('section.profile')
        : (KIND_LABEL_KEY[fact.kind] === undefined ? String(fact.kind) : t(KIND_LABEL_KEY[fact.kind]))
      const kindClass = isProfileArchive ? 'profile' : fact.kind
      const tags = (fact.tags ?? []).filter(tag => tag !== PROFILE_ARCHIVE_TAG).slice(0, 2)
      return h('li', { className: 'nmu-row' },
        h('button', {
          type: 'button',
          className: 'nmu-row-main',
          title: t('action.view'),
          onClick: () => onView(fact),
        },
        h('span', { className: 'nmu-row-text' }, fact.text),
        h('span', { className: 'nmu-row-meta' },
          h('span', { className: `nmu-kind-inline nmu-kind-inline-${kindClass}` },
            h('i', { className: 'nmu-kind-dot' }),
            kindLabel,
          ),
          h('span', null, t('row.updated', { time: formatStamp(fact.updatedAt) })),
          tags.map(tag => h('span', { key: tag, className: 'nmu-tag-inline' }, `#${tag}`)),
        ),
        ),
        h('span', { className: 'nmu-row-actions' },
          h(LinkButton, { onClick: () => onEdit(fact), disabled: readOnly, title: readOnlyTitle }, t('action.edit')),
          archived
            ? h(LinkButton, { onClick: () => onRestore(fact), disabled: readOnly, title: readOnlyTitle }, t('action.restore'))
            : h(LinkButton, { onClick: () => onArchive(fact), disabled: readOnly, title: readOnlyTitle }, t('action.archive')),
          archived
            ? h(LinkButton, { danger: true, onClick: () => onDelete(fact), disabled: readOnly, title: readOnlyTitle }, t('action.delete'))
            : null,
        ),
      )
    }

    function ProfileRow({ entry, index, workspace, t, readOnly, onView, onEdit, onArchive }) {
      const readOnlyTitle = readOnly ? t('footer.readonly') : undefined
      return h('li', { className: 'nmu-row nmu-row-profile' },
        h('button', {
          type: 'button',
          className: 'nmu-row-main',
          title: t('action.view'),
          onClick: () => onView(workspace, index, entry),
        },
        h('span', { className: 'nmu-row-text' }, entry),
        h('span', { className: 'nmu-row-meta' },
          h('span', { className: 'nmu-index' }, `#${index + 1}`),
          h('span', null, t('row.updated', { time: formatStamp(workspace.profile?.updatedAt ?? 0) })),
        ),
        ),
        h('span', { className: 'nmu-row-actions' },
          h(LinkButton, { onClick: () => onEdit(workspace, index, entry), disabled: readOnly, title: readOnlyTitle }, t('action.edit')),
          h(LinkButton, { onClick: () => onArchive(workspace, index, entry), disabled: readOnly, title: readOnlyTitle }, t('action.archive')),
        ),
      )
    }

    function WorkspaceGroup({ group, view, t, collapsed, onToggle, profileCap, readOnly, onAddProfile, ...rowActions }) {
      const workspace = group.workspace
      const git = gitSummary(workspace.git, t)
      const open = collapsed !== true
      const profileEntries = group.profiles
      const hasProfile = view === 'active' && workspace.profile !== null && workspace.profile !== undefined
      const profileTotal = workspace.profile?.entries.length ?? 0
      const visibleCount = group.facts.length + (view === 'active' ? profileEntries.length : 0)

      return h('section', { className: 'nmu-group' },
        h('button', {
          type: 'button',
          className: 'nmu-group-head',
          onClick: () => onToggle(workspace),
          'aria-expanded': open,
        },
        h('span', { className: `nmu-caret${open ? ' nmu-caret-open' : ''}`, 'aria-hidden': 'true' }),
        h('span', { className: 'nmu-group-title' },
          h('span', { className: 'nmu-group-name' }, workspace.title || workspace.path),
          h('span', { className: 'nmu-group-path', title: workspace.path }, workspace.path),
        ),
        h('span', { className: 'nmu-group-meta' },
          git === null ? null : h('span', {
            className: `nmu-git-text nmu-git-text-${git.tone}`,
            title: git.title,
          }, h('i', { className: 'nmu-git-dot' }), git.label),
          h('span', { className: 'nmu-group-count' }, t('ws.count', { n: visibleCount })),
        ),
        ),
        open ? h('div', { className: 'nmu-group-body' },
          hasProfile ? h('div', { className: 'nmu-profile-block' },
            h('div', { className: 'nmu-subhead nmu-subhead-profile' },
              h('span', { className: 'nmu-subhead-title' }, t('section.profile')),
              h('span', { className: 'nmu-subhead-meta' }, t('section.profile.count', { n: profileTotal, max: profileCap })),
              h(LinkButton, {
                onClick: () => onAddProfile(workspace),
                disabled: readOnly || profileCap === 0 || profileTotal >= profileCap,
                title: readOnly ? t('footer.readonly') : undefined,
              }, t('section.profile.add')),
            ),
            profileEntries.length === 0
              ? h('p', { className: 'nmu-block-empty' },
                profileTotal > 0 ? t('ws.profile.noMatch') : t('ws.profile.missing'))
              : h('ul', { className: 'nmu-rows' }, profileEntries.map(entry => h(ProfileRow, {
                key: `${workspace.path}:${entry.index}`,
                entry: entry.text,
                index: entry.index,
                workspace,
                t,
                readOnly,
                onView: rowActions.onViewProfile,
                onEdit: rowActions.onEditProfile,
                onArchive: rowActions.onArchiveProfile,
              }))),
          ) : null,
          view === 'active' && group.facts.length > 0 ? h('div', { className: 'nmu-subhead nmu-subhead-facts' },
            h('span', { className: 'nmu-subhead-title' }, t('section.facts')),
            h('span', { className: 'nmu-subhead-meta' }, t('ws.count', { n: group.facts.length })),
          ) : null,
          group.facts.length === 0
            ? (view === 'archive' ? h('p', { className: 'nmu-block-empty' }, t('ws.empty')) : null)
            : h('ul', { className: 'nmu-rows' }, group.facts.map(fact => h(FactRow, {
              key: fact.id,
              fact,
              t,
              readOnly,
              onView: rowActions.onViewFact,
              onEdit: rowActions.onEditFact,
              onArchive: rowActions.onArchiveFact,
              onRestore: rowActions.onRestoreFact,
              onDelete: rowActions.onDeleteFact,
            }))),
        ) : null,
      )
    }

    function FactViewDialog({ fact, workspace, t, readOnly, onClose, onEdit, onArchive, onRestore, onDelete, busy }) {
      const archived = fact.state === 'archived'
      const isProfileArchive = (fact.tags ?? []).includes(PROFILE_ARCHIVE_TAG)
      const visibleTags = (fact.tags ?? []).filter(tag => tag !== PROFILE_ARCHIVE_TAG)
      const footer = [
        h(Button, { key: 'edit', onClick: () => onEdit(fact), disabled: busy || readOnly }, t('action.edit')),
        archived
          ? h(Button, { key: 'restore', onClick: () => onRestore(fact), disabled: busy || readOnly }, t('action.restore'))
          : h(Button, { key: 'archive', onClick: () => onArchive(fact), disabled: busy || readOnly }, t('action.archive')),
        archived
          ? h(Button, { key: 'delete', variant: 'danger', onClick: () => onDelete(fact), disabled: busy || readOnly }, t('action.delete'))
          : null,
        h(Button, { key: 'close', variant: 'primary', onClick: onClose }, t('action.close')),
      ].filter(Boolean)
      return h(Modal, { title: t('dialog.view.title'), onClose, wide: true, footer, closeLabel: t('action.close'), dismissible: !busy },
        h('div', { className: 'nmu-fulltext' }, fact.text),
        h('dl', { className: 'nmu-meta-grid' },
          h('dt', null, t('meta.kind')),
          h('dd', null, isProfileArchive
            ? h('span', { className: 'nmu-kind-inline nmu-kind-inline-profile' }, h('i', { className: 'nmu-kind-dot' }), t('section.profile'))
            : h(KindBadge, { kind: fact.kind, t })),
          h('dt', null, t('meta.state')),
          h('dd', null, h('span', { className: 'nmu-state-chip' }, t(archived ? 'state.archived' : 'state.active'))),
          h('dt', null, t('meta.workspace')),
          h('dd', null, h('span', { className: 'nmu-path-value' }, workspace.path)),
          h('dt', null, t('meta.created')),
          h('dd', null, formatDate(fact.createdAt)),
          h('dt', null, t('meta.updated')),
          h('dd', null, formatDate(fact.updatedAt)),
          h('dt', null, t('meta.source')),
          h('dd', null, isProfileArchive || fact.sessionId === ''
            ? '—'
            : h('span', { className: 'nmu-mono', title: fact.sessionId }, `${shortSession(fact.sessionId)}#${fact.seq}`)),
          h('dt', null, t('meta.id')),
          h('dd', null, h('span', { className: 'nmu-mono' }, fact.id)),
          h('dt', null, t('meta.tags')),
          h('dd', null, visibleTags.length === 0 ? '—' : visibleTags.map(tag => h(Tag, { key: tag, text: tag }))),
          h('dt', null, t('meta.git')),
          h('dd', null, gitSummary(workspace.git, t)?.label ?? '—'),
        ),
        archived ? null : h('p', { className: 'nmu-dialog-hint' }, t('dialog.delete.hint')),
      )
    }

    function ProfileViewDialog({ workspace, entry, index, t, readOnly, onClose, onEdit, onArchive, busy }) {
      const footer = [
        h(Button, { key: 'edit', onClick: () => onEdit(workspace, index, entry), disabled: busy || readOnly }, t('action.edit')),
        h(Button, { key: 'archive', onClick: () => onArchive(workspace, index, entry), disabled: busy || readOnly }, t('action.archive')),
        h(Button, { key: 'close', variant: 'primary', onClick: onClose }, t('action.close')),
      ]
      return h(Modal, { title: t('dialog.profile.view.title'), onClose, wide: true, footer, closeLabel: t('action.close'), dismissible: !busy },
        h('div', { className: 'nmu-fulltext' }, entry),
        h('dl', { className: 'nmu-meta-grid' },
          h('dt', null, t('meta.workspace')),
          h('dd', null, h('span', { className: 'nmu-path-value' }, workspace.path)),
          h('dt', null, t('meta.updated')),
          h('dd', null, formatDate(workspace.profile?.updatedAt ?? 0)),
          h('dt', null, t('meta.git')),
          h('dd', null, gitSummary(workspace.git, t)?.label ?? '—'),
        ),
      )
    }

    function parseTagsInput(value) {
      return [...new Set(String(value).split(/[,，\n]/).map(part => part.trim()).filter(part => part !== ''))]
    }

    function FactEditDialog({ fact, caps, t, onClose, onSave, busy, error }) {
      const [text, setText] = useState(fact.text)
      const [kind, setKind] = useState(fact.kind)
      const initialTagsText = (fact.tags ?? []).join(', ')
      const [tags, setTags] = useState(initialTagsText)
      const tagsChanged = tags !== initialTagsText
      const count = [...text].length
      const over = count > caps.maxFactChars
      const empty = text.trim() === ''
      const footer = [
        h(Button, { key: 'cancel', onClick: onClose, disabled: busy }, t('action.cancel')),
        h(Button, {
          key: 'save',
          variant: 'primary',
          disabled: busy || over || empty,
          onClick: () => onSave({
            id: fact.id,
            text,
            kind,
            ...(tagsChanged ? { tags: parseTagsInput(tags) } : {}),
          }),
        }, busy ? t('dialog.busy') : t('action.save')),
      ]
      return h(Modal, { title: t('dialog.edit.title'), onClose, wide: true, footer, closeLabel: t('action.close'), dismissible: !busy },
        h(ErrorNote, { text: error }),
        h('label', { className: 'nmu-field' },
          h('span', { className: 'nmu-label' }, t('dialog.textLabel')),
          h('textarea', {
            className: 'nmu-textarea',
            value: text,
            rows: 9,
            'data-autofocus': '',
            onChange: event => setText(event.target.value),
          }),
          h('span', { className: `nmu-counter${over ? ' nmu-counter-over' : ''}` },
            t('dialog.charCount', { n: count, max: caps.maxFactChars })),
          over ? h('span', { className: 'nmu-counter nmu-counter-over' }, t('dialog.overCap', { n: count - caps.maxFactChars })) : null,
        ),
        h('div', { className: 'nmu-field-row' },
          h('label', { className: 'nmu-field nmu-field-half' },
            h('span', { className: 'nmu-label' }, t('dialog.kindLabel')),
            h('select', {
              className: 'nmu-select',
              value: kind,
              onChange: event => setKind(event.target.value),
            }, KIND_ORDER.map(item => h('option', { key: item, value: item }, t(KIND_LABEL_KEY[item])))),
          ),
          h('label', { className: 'nmu-field nmu-field-half' },
            h('span', { className: 'nmu-label' }, t('dialog.tagsLabel')),
            h('input', {
              className: 'nmu-input',
              value: tags,
              onChange: event => setTags(event.target.value),
            }),
            h('span', { className: 'nmu-hint' }, t('dialog.tagsHint')),
          ),
        ),
      )
    }

    function ProfileEditDialog({ workspace, index, entry, caps, t, onClose, onSave, busy, error }) {
      const [text, setText] = useState(entry)
      const count = [...text].length
      const over = count > caps.maxProfileEntryChars
      const empty = text.trim() === ''
      const maxEntries = caps.maxProfileEntries
      const isAdd = index >= (workspace.profile?.entries.length ?? 0)
      const footer = [
        h(Button, { key: 'cancel', onClick: onClose, disabled: busy }, t('action.cancel')),
        h(Button, {
          key: 'save',
          variant: 'primary',
          disabled: busy || over || empty,
          onClick: () => onSave({
            workspacePath: workspace.profile?.workspacePath ?? workspace.path,
            index,
            text,
          }),
        }, busy ? t('dialog.busy') : t('action.save')),
      ]
      return h(Modal, {
        title: isAdd ? t('dialog.add.profile.title') : t('dialog.edit.profile.title'),
        onClose,
        wide: true,
        footer,
        closeLabel: t('action.close'),
        dismissible: !busy,
      },
      h(ErrorNote, { text: error }),
      h('p', { className: 'nmu-dialog-hint' }, t('dialog.edit.profile.body')),
      h('label', { className: 'nmu-field' },
        h('span', { className: 'nmu-label' }, t('dialog.textLabel')),
        h('textarea', {
          className: 'nmu-textarea',
          value: text,
          rows: 7,
          'data-autofocus': '',
          onChange: event => setText(event.target.value),
        }),
        h('span', { className: `nmu-counter${over ? ' nmu-counter-over' : ''}` },
          t('dialog.charCount', { n: count, max: caps.maxProfileEntryChars })),
        over ? h('span', { className: 'nmu-counter nmu-counter-over' }, t('dialog.overCap', { n: count - caps.maxProfileEntryChars })) : null,
      ),
      h('p', { className: 'nmu-dialog-hint' }, t('dialog.profilePosition', {
        n: index + 1,
        max: maxEntries,
      })),
      )
    }

    function ConfirmDialog({ title, body, detail, confirmLabel, danger, requireAck, t, busy, error, onClose, onConfirm }) {
      const [ack, setAck] = useState(false)
      const footer = [
        h(Button, { key: 'cancel', onClick: onClose, disabled: busy, autofocus: true }, t('action.cancel')),
        h(Button, {
          key: 'confirm',
          variant: danger === true ? 'danger' : 'primary',
          disabled: busy || (requireAck === true && !ack),
          onClick: onConfirm,
        }, busy ? t('dialog.busy') : confirmLabel),
      ]
      return h(Modal, { title, onClose, danger: danger === true, footer, closeLabel: t('action.close'), dismissible: !busy },
        h(ErrorNote, { text: error }),
        detail === undefined || detail === null ? null : h('div', { className: 'nmu-confirm-target' }, detail),
        h('p', { className: 'nmu-confirm-body' }, body),
        requireAck === true
          ? h('label', { className: 'nmu-ack' },
            h('input', { type: 'checkbox', checked: ack, onChange: event => setAck(event.target.checked) }),
            h('span', null, t('dialog.delete.ack')),
          )
          : null,
      )
    }

    /* --------------------------------------------------------------------- */
    /* page                                                                  */
    /* --------------------------------------------------------------------- */

    function MemoryPage(props) {
      const t = useTranslator(props)
      const state = useInventory()
      const data = state.data
      const loading = state.status === 'loading'
      const [view, setView] = useState(props.nmuInitialView === 'archive' ? 'archive' : 'active')
      const [query, setQuery] = useState('')
      const [kinds, setKinds] = useState([])
      const [collapsed, setCollapsed] = useState({})
      const [notice, setNotice] = useState(null)
      const [manualRefresh, setManualRefresh] = useState(false)
      const [actionError, setActionError] = useState(null)
      const [busy, setBusy] = useState(false)
      const [initializing, setInitializing] = useState(false)
      const [initError, setInitError] = useState(null)
      const [viewFactId, setViewFactId] = useState(null)
      const [viewProfile, setViewProfile] = useState(null)
      const [editFactId, setEditFactId] = useState(null)
      const [profileEditor, setProfileEditor] = useState(null)
      const [confirm, setConfirm] = useState(null)
      const [dialogError, setDialogError] = useState(null)
      const autoInitRef = useRef(false)

      const load = store.load

      useEffect(() => {
        void load(false).catch(() => {})
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') void load(true).catch(() => {})
        }, POLL_MS)
        const onVisible = () => {
          if (document.visibilityState === 'visible') void load(false).catch(() => {})
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [load])

      useEffect(() => {
        if (notice === null) return undefined
        const timer = setTimeout(() => setNotice(null), 3500)
        return () => clearTimeout(timer)
      }, [notice])

      const caps = data?.memory?.plugin?.config ?? {
        maxFactsPerWorkspace: 300,
        maxFactChars: 2000,
        maxProfileEntries: 8,
        maxProfileEntryChars: 240,
      }
      const writable = data?.writable === true
      const allFacts = useMemo(() => {
        const list = []
        for (const workspace of data?.workspaces ?? []) {
          for (const fact of workspace.facts ?? []) list.push({ fact, workspace })
        }
        return list
      }, [data])
      const factIndex = useMemo(() => new Map(allFacts.map(entry => [entry.fact.id, entry])), [allFacts])
      const workspaceIndex = useMemo(() => new Map((data?.workspaces ?? []).map(workspace => [workspaceKey(workspace), workspace])), [data])

      const initDomain = useCallback(async () => {
        if (initializing) return false
        setInitializing(true)
        setInitError(null)
        try {
          const body = await postAction({ action: 'memory.init' })
          if (body?.inventory !== undefined && body.inventory !== null) store.applyInventory(body.inventory)
          else await load(true).catch(() => {})
          return true
        } catch (error) {
          setInitError(friendlyActionError(error, t))
          return false
        } finally {
          setInitializing(false)
        }
      }, [initializing, load, t])

      useEffect(() => {
        if (data === null || data.source === 'live') return
        if (data.memory?.plugin?.enabled === false) return
        if (autoInitRef.current) return
        autoInitRef.current = true
        void initDomain()
      }, [data, initDomain])

      const filtered = useMemo(() => {
        const groups = []
        if (data === null) return groups
        const needle = query.trim().toLowerCase()
        const selectedKinds = new Set(kinds)
        for (const workspace of data.workspaces) {
          const workspaceHaystack = `${workspace.title}\n${workspace.path}`.toLowerCase()
          const workspaceMatches = needle === '' || workspaceHaystack.includes(needle)
          const facts = (workspace.facts ?? []).filter(fact => (
            (view === 'archive' ? fact.state === 'archived' : fact.state === 'active')
            && (selectedKinds.size === 0 || selectedKinds.has(fact.kind))
            && (needle === '' || workspaceMatches || factHaystack(fact).includes(needle))
          ))
          let profiles = []
          if (view === 'active' && workspace.profile !== null && workspace.profile !== undefined) {
            profiles = workspace.profile.entries
              .map((text, index) => ({ text, index }))
              .filter(entry => needle === '' || workspaceMatches || entry.text.toLowerCase().includes(needle))
          }
          if (facts.length > 0 || profiles.length > 0) groups.push({ workspace, facts, profiles })
        }
        return groups
      }, [data, view, query, kinds])

      const viewFactEntry = viewFactId === null ? undefined : factIndex.get(viewFactId)
      const editFactEntry = editFactId === null ? undefined : factIndex.get(editFactId)
      const viewProfileWorkspace = viewProfile === null ? undefined : workspaceIndex.get(String(viewProfile.workspaceKey))
      const profileEditorWorkspace = profileEditor === null ? undefined : workspaceIndex.get(workspaceKey({ path: profileEditor.workspacePath }))

      useEffect(() => {
        if (viewFactId !== null && viewFactEntry === undefined) setViewFactId(null)
      }, [viewFactId, viewFactEntry])
      useEffect(() => {
        if (editFactId !== null && editFactEntry === undefined) setEditFactId(null)
      }, [editFactId, editFactEntry])
      useEffect(() => {
        if (viewProfile !== null && viewProfileWorkspace === undefined) setViewProfile(null)
      }, [viewProfile, viewProfileWorkspace])
      useEffect(() => {
        if (profileEditor !== null && profileEditorWorkspace === undefined) setProfileEditor(null)
      }, [profileEditor, profileEditorWorkspace])
      useEffect(() => {
        if (confirm === null) return
        if ((confirm.kind.startsWith('fact.') || confirm.kind === 'profile.restore') && !factIndex.has(confirm.fact.id)) {
          setConfirm(null)
          setDialogError(null)
          return
        }
        if (confirm.kind === 'profile.archive' && !workspaceIndex.has(workspaceKey({ path: confirm.workspacePath }))) {
          setConfirm(null)
          setDialogError(null)
        }
      }, [confirm, factIndex, workspaceIndex])

      const toggleKind = useCallback((kind) => {
        setKinds(previous => previous.includes(kind) ? previous.filter(item => item !== kind) : [...previous, kind])
      }, [])

      const toggleWorkspace = useCallback((workspace) => {
        const key = workspaceKey(workspace)
        setCollapsed(previous => ({ ...previous, [key]: previous[key] !== true }))
      }, [])

      const clearDialog = useCallback(() => {
        setDialogError(null)
        setActionError(null)
      }, [])

      const closeFactView = useCallback(() => {
        setViewFactId(null)
        clearDialog()
      }, [clearDialog])
      const closeFactEdit = useCallback(() => {
        setEditFactId(null)
        clearDialog()
      }, [clearDialog])
      const closeProfileView = useCallback(() => {
        setViewProfile(null)
        clearDialog()
      }, [clearDialog])
      const closeProfileEditor = useCallback(() => {
        setProfileEditor(null)
        clearDialog()
      }, [clearDialog])
      const closeConfirm = useCallback(() => {
        setConfirm(null)
        clearDialog()
      }, [clearDialog])

      const runAction = useCallback(async (payload, successKey) => {
        setBusy(true)
        setDialogError(null)
        setActionError(null)
        try {
          const body = await postAction(payload)
          if (body?.inventory !== undefined && body.inventory !== null) store.applyInventory(body.inventory)
          else void load(true).catch(() => {})
          if (successKey !== undefined) setNotice({ text: t(successKey), at: Date.now() })
          return true
        } catch (error) {
          const message = friendlyActionError(error, t)
          setDialogError(message)
          setActionError(message)
          return false
        } finally {
          setBusy(false)
        }
      }, [load, t])

      const onViewFact = useCallback((fact) => {
        clearDialog()
        setViewFactId(fact.id)
      }, [clearDialog])
      const onEditFact = useCallback((fact) => {
        clearDialog()
        setViewFactId(null)
        setEditFactId(fact.id)
      }, [clearDialog])
      const onArchiveFact = useCallback((fact) => {
        clearDialog()
        setViewFactId(null)
        setConfirm({ kind: 'fact.archive', fact })
      }, [clearDialog])
      const onRestoreFact = useCallback((fact) => {
        clearDialog()
        setViewFactId(null)
        const kind = (fact.tags ?? []).includes(PROFILE_ARCHIVE_TAG) ? 'profile.restore' : 'fact.restore'
        setConfirm({ kind, fact })
      }, [clearDialog])
      const onDeleteFact = useCallback((fact) => {
        clearDialog()
        setViewFactId(null)
        setConfirm({ kind: 'fact.delete', fact })
      }, [clearDialog])
      const onViewProfile = useCallback((workspace, index, entry) => {
        clearDialog()
        setViewProfile({ workspaceKey: workspaceKey(workspace), index, entry })
      }, [clearDialog])
      const onEditProfile = useCallback((workspace, index, entry) => {
        clearDialog()
        setViewProfile(null)
        setProfileEditor({
          workspacePath: workspace.profile?.workspacePath ?? workspace.path,
          index,
          entry,
        })
      }, [clearDialog])
      const onArchiveProfile = useCallback((workspace, index, entry) => {
        clearDialog()
        setViewProfile(null)
        setConfirm({
          kind: 'profile.archive',
          workspacePath: workspace.profile?.workspacePath ?? workspace.path,
          index,
          entry,
        })
      }, [clearDialog])
      const onAddProfile = useCallback((workspace) => {
        clearDialog()
        setProfileEditor({
          workspacePath: workspace.profile?.workspacePath ?? workspace.path,
          index: workspace.profile?.entries.length ?? 0,
          entry: '',
        })
      }, [clearDialog])

      const saveFact = useCallback(async (payload) => {
        const ok = await runAction({ action: 'fact.edit', ...payload }, 'notice.saved')
        if (ok) {
          setEditFactId(null)
          clearDialog()
        }
      }, [runAction, clearDialog])
      const saveProfile = useCallback(async (payload) => {
        const ok = await runAction({ action: 'profile.write', ...payload }, 'notice.profileSaved')
        if (ok) {
          setProfileEditor(null)
          clearDialog()
        }
      }, [runAction, clearDialog])
      const confirmAction = useCallback(async () => {
        if (confirm === null) return
        let ok = false
        if (confirm.kind === 'fact.archive') {
          ok = await runAction({ action: 'fact.archive', id: confirm.fact.id }, 'notice.archived')
        } else if (confirm.kind === 'fact.restore') {
          ok = await runAction({ action: 'fact.unarchive', id: confirm.fact.id }, 'notice.restored')
        } else if (confirm.kind === 'fact.delete') {
          ok = await runAction({ action: 'fact.delete', id: confirm.fact.id }, 'notice.deleted')
        } else if (confirm.kind === 'profile.archive') {
          ok = await runAction({
            action: 'profile.archive',
            workspacePath: confirm.workspacePath,
            index: confirm.index,
          }, 'notice.profileArchived')
        } else if (confirm.kind === 'profile.restore') {
          ok = await runAction({ action: 'profile.restore', id: confirm.fact.id }, 'notice.profileRestored')
        }
        if (ok) {
          setConfirm(null)
          clearDialog()
        }
      }, [confirm, runAction, clearDialog])

      const refresh = useCallback(() => {
        setManualRefresh(true)
        void load(true)
          .then(() => setNotice({ text: t('notice.refreshed'), at: Date.now() }))
          .catch(() => {})
          .finally(() => setManualRefresh(false))
      }, [load, t])

      /* ---- render ---- */

      const totals = data?.totals
      const activeCount = totals?.active ?? 0
      const archivedCount = totals?.archived ?? 0
      const canInit = data !== null && data.source !== 'live' && data.memory?.plugin?.enabled !== false
      const emptyTitle = query.trim() !== '' || kinds.length > 0
        ? t('empty.filter.title')
        : t(view === 'archive' ? 'empty.archive.title' : 'empty.active.title')
      const emptyBody = query.trim() !== '' || kinds.length > 0
        ? t('empty.filter.body')
        : t(view === 'archive' ? 'empty.archive.body' : 'empty.active.body')

      const header = h('header', { className: 'nmu-header' },
        h('div', { className: 'nmu-heading' },
          h('h1', { className: 'nmu-title' }, t('page.memory.title')),
          h('p', { className: 'nmu-subtitle' }, t(view === 'archive' ? 'page.archive.subtitle' : 'page.memory.subtitle')),
        ),
        h('div', { className: 'nmu-header-actions' },
          h(Button, { onClick: refresh, disabled: manualRefresh }, manualRefresh ? t('refreshing') : t('refresh')),
        ),
      )

      const tabs = h('div', { className: 'nmu-tabs', role: 'tablist' },
        h('button', {
          type: 'button',
          role: 'tab',
          className: `nmu-tab${view === 'active' ? ' nmu-tab-active' : ''}`,
          'aria-selected': view === 'active',
          onClick: () => setView('active'),
        }, t('tab.memory'), h('span', { className: 'nmu-tab-count' }, activeCount)),
        h('button', {
          type: 'button',
          role: 'tab',
          className: `nmu-tab${view === 'archive' ? ' nmu-tab-active' : ''}`,
          'aria-selected': view === 'archive',
          onClick: () => setView('archive'),
        }, t('tab.archive'), h('span', { className: 'nmu-tab-count' }, archivedCount)),
      )

      const toolbar = h('div', { className: 'nmu-toolbar' },
        tabs,
        h('label', { className: 'nmu-search' },
          h('span', { className: 'nmu-search-icon', 'aria-hidden': 'true' }, '⌕'),
          h('input', {
            type: 'search',
            value: query,
            placeholder: t('search.placeholder'),
            onChange: event => setQuery(event.target.value),
          }),
          query === '' ? null : h('button', {
            type: 'button',
            className: 'nmu-search-clear',
            'aria-label': t('action.clear'),
            onClick: () => setQuery(''),
          }, '×'),
        ),
      )

      const filters = h('div', { className: 'nmu-filters' },
        h('span', { className: 'nmu-filters-label' }, t('filter.kinds')),
        h('button', {
          type: 'button',
          className: `nmu-filter${kinds.length === 0 ? ' nmu-filter-active' : ''}`,
          'aria-pressed': kinds.length === 0,
          onClick: () => setKinds([]),
        }, t('filter.all')),
        KIND_ORDER.map(kind => h('button', {
          key: kind,
          type: 'button',
          className: `nmu-filter nmu-filter-${kind}${kinds.includes(kind) ? ' nmu-filter-active' : ''}`,
          'aria-pressed': kinds.includes(kind),
          onClick: () => toggleKind(kind),
        }, h('i', { className: `nmu-dot nmu-dot-${kind}` }), t(KIND_LABEL_KEY[kind]))),
      )

      const banners = []
      const dialogOpen = viewFactId !== null
        || viewProfile !== null
        || editFactId !== null
        || profileEditor !== null
        || confirm !== null
      if (data?.memory?.plugin?.enabled === false) {
        banners.push(h(Banner, { key: 'disabled', tone: 'warn' }, t('banner.disabled')))
      } else if (initializing) {
        banners.push(h(Banner, { key: 'initializing', tone: 'muted' }, h('span', { className: 'nmu-inline-loading' }, h(Spinner), t('banner.initializing'))))
      } else if (canInit && initError === null) {
        banners.push(h(Banner, {
          key: 'store',
          tone: 'warn',
          action: h(Button, { onClick: initDomain, disabled: initializing }, t('init.open')),
        }, data.source === 'file' ? t('banner.file') : t('banner.none')))
      } else if (data?.source === 'live' && writable === false) {
        banners.push(h(Banner, { key: 'readonly', tone: 'warn' }, t('footer.readonly')))
      }
      if (initError !== null) {
        banners.push(h(Banner, {
          key: 'init-error',
          tone: 'error',
          action: h(Button, { onClick: initDomain, disabled: initializing }, t('init.retry')),
        }, initError))
      }
      if (data?.memory?.storage?.coldReadError) {
        banners.push(h(Banner, { key: 'cold', tone: 'error' }, t('banner.coldError', { error: data.memory.storage.coldReadError })))
      }
      if ((data?.memory?.warnings ?? []).length > 0) {
        banners.push(h(Banner, { key: 'warnings', tone: 'muted' }, t('banner.warnings', { n: data.memory.warnings.length })))
      }
      if (state.error !== null && data === null) {
        banners.push(h(Banner, {
          key: 'error',
          tone: 'error',
          action: h(Button, { onClick: () => { void load(true).catch(() => {}) }, disabled: loading }, t('error.retry')),
        }, t('banner.error', { error: state.error.message })))
      } else if (state.error !== null && data !== null) {
        banners.push(h(Banner, {
          key: 'refresh-error',
          tone: 'warn',
          action: h(Button, { onClick: () => { void load(true).catch(() => {}) }, disabled: loading }, t('error.retry')),
        }, t('banner.refreshError', { error: state.error.message })))
      }
      if (actionError !== null && !dialogOpen) {
        banners.push(h(Banner, { key: 'action-error', tone: 'error' }, actionError))
      }
      if (notice !== null) {
        banners.push(h(Banner, { key: 'notice', tone: 'success' }, notice.text))
      }

      const groups = filtered.map(group => h(WorkspaceGroup, {
        key: group.workspace.path,
        group,
        view,
        t,
        collapsed: collapsed[workspaceKey(group.workspace)] === true,
        onToggle: toggleWorkspace,
        profileCap: caps.maxProfileEntries,
        readOnly: writable !== true,
        onAddProfile,
        onViewFact,
        onEditFact,
        onArchiveFact,
        onRestoreFact,
        onDeleteFact,
        onViewProfile,
        onEditProfile,
        onArchiveProfile,
      }))

      const body = data === null
        ? state.status === 'error'
          ? h('div', { className: 'nmu-empty nmu-load-error' },
            h('h2', null, t('error.refresh')),
            h('p', null, state.error?.message ?? t('error.unknown')),
            h(Button, { onClick: () => { void load(true).catch(() => {}) }, disabled: loading }, t('error.retry')),
          )
          : h('div', { className: 'nmu-loading' }, h(Spinner), h('span', null, t('error.loading')))
        : groups.length === 0
          ? h(EmptyState, { title: emptyTitle, body: emptyBody })
          : h('div', { className: 'nmu-list' }, groups)

      const footerText = data === null
        ? ''
        : t(`footer.${data.source === 'live' ? 'live' : data.source === 'file' ? 'file' : 'none'}`, { time: formatDate(data.generatedAt) })

      const viewFactDialog = viewFactEntry === undefined ? null : h(FactViewDialog, {
        fact: viewFactEntry.fact,
        workspace: viewFactEntry.workspace,
        t,
        busy,
        readOnly: !writable,
        onClose: closeFactView,
        onEdit: onEditFact,
        onArchive: onArchiveFact,
        onRestore: onRestoreFact,
        onDelete: onDeleteFact,
      })

      const viewProfileDialog = viewProfileWorkspace === undefined ? null : h(ProfileViewDialog, {
        workspace: viewProfileWorkspace,
        entry: viewProfile?.entry ?? '',
        index: viewProfile?.index ?? 0,
        t,
        busy,
        readOnly: !writable,
        onClose: closeProfileView,
        onEdit: onEditProfile,
        onArchive: onArchiveProfile,
      })

      const editFactDialog = editFactEntry === undefined ? null : h(FactEditDialog, {
        key: editFactEntry.fact.id,
        fact: editFactEntry.fact,
        caps,
        t,
        busy,
        error: dialogError,
        onClose: closeFactEdit,
        onSave: saveFact,
      })

      const profileEditDialog = profileEditorWorkspace === undefined || profileEditor === null ? null : h(ProfileEditDialog, {
        key: `${profileEditor.workspacePath}:${profileEditor.index}`,
        workspace: profileEditorWorkspace,
        index: profileEditor.index,
        entry: profileEditor.entry,
        caps,
        t,
        busy,
        error: dialogError,
        onClose: closeProfileEditor,
        onSave: saveProfile,
      })

      const confirmDetail = confirm === null
        ? null
        : confirm.kind === 'fact.archive' || confirm.kind === 'fact.restore' || confirm.kind === 'fact.delete' || confirm.kind === 'profile.restore'
          ? h(React.Fragment, null,
            h('div', { className: 'nmu-confirm-quote' }, confirm.fact.text.length > 240 ? `${confirm.fact.text.slice(0, 240)}…` : confirm.fact.text),
            h('div', { className: 'nmu-confirm-path' }, confirm.fact.workspacePath),
          )
          : h(React.Fragment, null,
            h('div', { className: 'nmu-confirm-quote' }, confirm.entry.length > 240 ? `${confirm.entry.slice(0, 240)}…` : confirm.entry),
            h('div', { className: 'nmu-confirm-path' }, confirm.workspacePath),
          )

      const confirmDialog = confirm === null ? null : h(ConfirmDialog, {
        title: confirm.kind === 'fact.archive'
          ? t('dialog.archive.title')
          : confirm.kind === 'fact.restore'
            ? t('dialog.restore.title')
            : confirm.kind === 'fact.delete'
              ? t('dialog.delete.title')
              : confirm.kind === 'profile.restore'
                ? t('dialog.profile.restore.title')
                : t('dialog.profile.archive.title'),
        body: confirm.kind === 'fact.archive'
          ? t('dialog.archive.body')
          : confirm.kind === 'fact.restore'
            ? t('dialog.restore.body')
            : confirm.kind === 'fact.delete'
              ? t('dialog.delete.body')
              : confirm.kind === 'profile.restore'
                ? t('dialog.profile.restore.body')
                : t('dialog.profile.archive.body'),
        detail: confirmDetail,
        confirmLabel: confirm.kind === 'fact.archive' || confirm.kind === 'profile.archive'
          ? t('action.archive')
          : confirm.kind === 'fact.restore' || confirm.kind === 'profile.restore'
            ? t('action.restore')
            : t('action.delete'),
        danger: confirm.kind === 'fact.delete',
        requireAck: confirm.kind === 'fact.delete',
        t,
        busy,
        error: dialogError,
        onClose: closeConfirm,
        onConfirm: confirmAction,
      })

      return h('div', { className: 'nmu-page', 'data-dsh-plugin': 'native-memory-ui' },
        h('div', { className: 'nmu-shell' },
          header,
          toolbar,
          filters,
          banners,
          body,
          h('footer', { className: 'nmu-footer' }, h('span', null, footerText)),
        ),
        viewFactDialog,
        viewProfileDialog,
        editFactDialog,
        profileEditDialog,
        confirmDialog,
      )
    }

    function useTranslator(props) {
      const bound = typeof props.t === 'function' ? props.t : null
      const injected = typeof props.nmuTranslate === 'function' ? props.nmuTranslate : null
      return useCallback((key, params) => {
        let value
        if (bound !== null) {
          try {
            value = bound(key)
          } catch {
            value = undefined
          }
        }
        if (value === undefined || value === null || value === key) {
          if (injected !== null) {
            try {
              value = injected(key)
            } catch {
              value = undefined
            }
          }
        }
        if (value === undefined || value === null || value === key) value = dictionaryText(key)
        return interpolate(value, params)
      }, [bound, injected])
    }

    /* --------------------------------------------------------------------- */
    /* icons                                                                 */
    /* --------------------------------------------------------------------- */

    function MemoryPanelIcon({ size }) {
      const edge = Number.isFinite(size) ? size : 16
      return h('svg', {
        viewBox: '0 0 24 24',
        width: edge,
        height: edge,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        'data-dsh-panel-entry': PANEL_MEMORY,
      },
      h('path', { d: 'M2 4.5c3-1.6 6.2-1.6 9 0 2.8-1.6 6-1.6 9 0v15.5c-3-1.6-6.2-1.6-9 0-2.8-1.6-6-1.6-9 0Z' }),
      h('path', { d: 'M11 4.5v15.5' }),
      h('path', { d: 'M4.8 8.2c1.8-.5 3.5-.4 4.8.2M12.4 8.4c1.3-.6 3-.7 4.8-.2' }),
      )
    }

    const CSS = `
.nmu-page{--nmu-primary:var(--dsw-alias-button-primary-fill,#4a6cf7);--nmu-primary-text:var(--dsw-alias-label-primary-foreground,#fff);height:100%;overflow-y:auto;box-sizing:border-box;padding:22px clamp(18px,3.2vw,36px) 44px;color:var(--dsw-alias-label-primary,#1f2328);font-size:13px;line-height:1.55}
html[data-platform='darwin'] .nmu-page{padding-top:calc(22px + var(--dsh-frame-top-clearance,0px))}
.nmu-page *,.nmu-page *::before,.nmu-page *::after{box-sizing:border-box}
.nmu-shell{max-width:1080px;margin:0 auto;display:flex;flex-direction:column;gap:16px}
.nmu-header{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;flex-wrap:wrap}
.nmu-heading{min-width:0;display:flex;flex-direction:column;gap:4px}
.nmu-title-row{display:flex;align-items:center;gap:9px;min-height:26px}
.nmu-title{margin:0;font-size:22px;line-height:1.25;font-weight:650;letter-spacing:-.012em}
.nmu-subtitle{margin:0;color:var(--dsw-alias-label-secondary,#57606a);font-size:13px}
.nmu-summary{margin:2px 0 0;color:var(--dsw-alias-label-tertiary,#8c959f);font-size:12px}
.nmu-live-dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-success-primary,#2f9e6e);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e6e) 16%,transparent);flex:none}
.nmu-readonly-chip{color:var(--dsw-alias-state-warn-label,var(--dsw-alias-state-warn-primary,#b45309));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#b45309) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary,#b45309) 22%,transparent);border-radius:999px;padding:1px 7px;font-size:10.5px;font-weight:600;letter-spacing:.02em;text-transform:uppercase}
.nmu-header-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:2px}
.nmu-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2,#d0d7de);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2328);height:32px;padding:0 12px;border-radius:8px;font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background-color .14s,border-color .14s,color .14s,opacity .14s;white-space:nowrap}
.nmu-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#0000000d)}
.nmu-btn:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 64%,transparent);outline-offset:1px}
.nmu-btn:disabled{opacity:.45;cursor:default}
.nmu-btn-primary{background:var(--nmu-primary);border-color:transparent;color:var(--nmu-primary-text)}
.nmu-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--nmu-primary) 88%,#000);border-color:transparent}
.nmu-btn-danger{background:var(--dsw-alias-state-error-primary,#d64545);border-color:transparent;color:var(--dsw-alias-label-on-color,var(--dsw-alias-label-primary-foreground,#fff))}
.nmu-btn-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 88%,#000);border-color:transparent}
.nmu-banner{display:flex;align-items:flex-start;gap:9px;padding:9px 12px;border-radius:9px;border:1px solid var(--dsw-alias-border-l1,#e1e5ea);background:var(--dsw-alias-bg-layer-2,#f2f4f7);color:var(--dsw-alias-label-secondary,#57606a);font-size:12.5px}
.nmu-banner-icon{width:17px;height:17px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none;font-size:11px;font-weight:700;border:1px solid currentColor;margin-top:1px}
.nmu-banner-text{min-width:0;flex:1}
.nmu-banner-action{flex:none;display:flex;align-items:center}
.nmu-banner-warn{color:var(--dsw-alias-state-warn-label,var(--dsw-alias-state-warn-primary,#b45309));border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#b45309) 28%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#b45309) 8%,transparent)}
.nmu-banner-error{color:var(--dsw-alias-label-error,var(--dsw-alias-state-error-primary,#d64545));border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 8%,transparent)}
.nmu-banner-success{color:var(--dsw-alias-state-success-secondary,var(--dsw-alias-state-success-primary,#2f9e6e));border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e6e) 28%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e6e) 8%,transparent)}
.nmu-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.nmu-search{display:flex;align-items:center;gap:7px;flex:1 1 260px;max-width:430px;height:34px;padding:0 9px;border:1px solid var(--dsw-alias-border-l2,#d0d7de);border-radius:9px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-tertiary,#8c959f);transition:border-color .14s,box-shadow .14s}
.nmu-search:focus-within{border-color:var(--nmu-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--nmu-primary) 14%,transparent)}
.nmu-search-icon{font-size:16px;line-height:1;flex:none;transform:translateY(-1px)}
.nmu-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--dsw-alias-label-primary,#1f2328);font:inherit;font-size:12.5px}
.nmu-search input::placeholder{color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-search input::-webkit-search-cancel-button,.nmu-search input::-webkit-search-decoration{-webkit-appearance:none;appearance:none;display:none}
.nmu-search-clear{border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8c959f);cursor:pointer;font-size:15px;line-height:1;padding:2px 3px;border-radius:4px}
.nmu-search-clear:hover{color:var(--dsw-alias-label-primary,#1f2328);background:var(--dsw-alias-interactive-bg-hover,#0000000d)}
.nmu-chips{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.nmu-chip{appearance:none;border:1px solid var(--dsw-alias-border-l1,#e1e5ea);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-secondary,#57606a);border-radius:999px;padding:4px 10px;font:inherit;font-size:11.5px;font-weight:500;cursor:pointer;transition:background-color .14s,border-color .14s,color .14s}
.nmu-chip:hover{border-color:var(--dsw-alias-border-l2,#d0d7de);color:var(--dsw-alias-label-primary,#1f2328)}
.nmu-chip-active{color:var(--nmu-primary);border-color:color-mix(in srgb,var(--nmu-primary) 46%,transparent);background:color-mix(in srgb,var(--nmu-primary) 10%,transparent)}
.nmu-groups{display:flex;flex-direction:column;gap:11px}
.nmu-ws{border:1px solid var(--dsw-alias-border-l2,#d0d7de);background:var(--dsw-alias-bg-layer-1,#fff);border-radius:12px;box-shadow:var(--dsw-shadow-lv1,0 1px 3px #00000014);overflow:hidden}
.nmu-ws-head{appearance:none;border:0;width:100%;font:inherit;color:inherit;text-align:left;background:transparent;display:flex;align-items:center;gap:10px;padding:11px 13px;cursor:pointer;transition:background-color .14s}
.nmu-ws-head:hover{background:var(--dsw-alias-interactive-bg-hover,#0000000a)}
.nmu-ws-head:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 55%,transparent);outline-offset:-2px}
.nmu-chevron{color:var(--dsw-alias-label-tertiary,#8c959f);font-size:17px;line-height:1;flex:none;transition:transform .16s;width:12px;display:inline-flex;justify-content:center}
.nmu-chevron-open{transform:rotate(90deg)}
.nmu-ws-ident{min-width:0;display:flex;flex-direction:column;gap:1px;flex:1}
.nmu-ws-title-row{display:flex;align-items:center;gap:7px;min-width:0}
.nmu-ws-title{font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nmu-registered-chip{color:var(--dsw-alias-label-tertiary,#8c959f);border:1px dashed var(--dsw-alias-border-l2,#d0d7de);border-radius:999px;padding:0 6px;font-size:10px;flex:none}
.nmu-ws-path{color:var(--dsw-alias-label-tertiary,#8c959f);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.nmu-ws-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex:none}
.nmu-ws-counts{display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-tertiary,#8c959f);font-size:11px;white-space:nowrap}
.nmu-ws-counts span{background:var(--dsw-alias-bg-layer-2,#f2f4f7);border-radius:999px;padding:1px 7px}
.nmu-git{border-radius:999px;padding:1px 7px;font-size:10.5px;font-weight:600;white-space:nowrap;border:1px solid transparent}
.nmu-git-success{color:var(--dsw-alias-state-success-secondary,#2f9e6e);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e6e) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary,#2f9e6e) 22%,transparent)}
.nmu-git-warn{color:var(--dsw-alias-state-warn-label,var(--dsw-alias-state-warn-primary,#b45309));background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#b45309) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#b45309) 22%,transparent)}
.nmu-git-danger{color:var(--dsw-alias-label-error,var(--dsw-alias-state-error-primary,#d64545));background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 9%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 22%,transparent)}
.nmu-git-muted{color:var(--dsw-alias-label-tertiary,#8c959f);background:var(--dsw-alias-bg-layer-2,#f2f4f7);border-color:var(--dsw-alias-border-l1,#e1e5ea)}
.nmu-ws-body{border-top:1px solid var(--dsw-alias-border-l1,#e1e5ea);padding:0 13px 11px}
.nmu-section-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 0 7px;flex-wrap:wrap}
.nmu-section-title-wrap{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;min-width:0}
.nmu-section-title{font-size:12px;font-weight:650;color:var(--dsw-alias-label-primary,#1f2328)}
.nmu-section-hint{font-size:11px;color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-section-count{font-size:11px;color:var(--dsw-alias-label-tertiary,#8c959f);background:var(--dsw-alias-bg-layer-2,#f2f4f7);border-radius:999px;padding:0 7px}
.nmu-section-empty{margin:2px 0 7px;color:var(--dsw-alias-label-tertiary,#8c959f);font-size:12px}
.nmu-profile-section{margin-top:2px}
.nmu-rows{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.nmu-row{display:flex;align-items:flex-start;gap:10px;padding:9px 10px;border:1px solid var(--dsw-alias-border-l1,#e1e5ea);background:var(--dsw-alias-bg-layer-2,#f2f4f7);border-radius:9px;transition:background-color .14s,border-color .14s}
.nmu-row:hover{background:var(--dsw-alias-interactive-bg-hover,#0000000a);border-color:var(--dsw-alias-border-l2,#d0d7de)}
.nmu-row-archived{opacity:.94}
.nmu-row-profile{background:color-mix(in srgb,var(--nmu-primary) 4%,var(--dsw-alias-bg-layer-1,#fff))}
.nmu-row-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.nmu-row-title{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.nmu-row-text{font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-primary,#1f2328);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.nmu-row-meta{display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;color:var(--dsw-alias-label-tertiary,#8c959f);font-size:11px}
.nmu-row-actions{display:flex;align-items:center;gap:1px;flex-wrap:wrap;justify-content:flex-end;flex:none}
.nmu-link-btn{appearance:none;border:0;background:transparent;color:var(--dsw-alias-link,var(--dsw-alias-label-primary-bluish,#4a6cf7));font:inherit;font-size:11.5px;cursor:pointer;padding:4px 7px;min-height:26px;border-radius:6px;transition:background-color .13s,color .13s;white-space:nowrap}
.nmu-link-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#0000000d)}
.nmu-link-btn:disabled{opacity:.45;cursor:default}
.nmu-link-btn:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 55%,transparent);outline-offset:1px}
.nmu-link-danger{color:var(--dsw-alias-label-error,var(--dsw-alias-state-error-primary,#d64545))}
.nmu-link-danger:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 9%,transparent)}
.nmu-kind{border-radius:5px;padding:0 5px;font-size:10px;font-weight:600;line-height:17px;white-space:nowrap;border:1px solid var(--dsw-alias-border-l1,#e1e5ea);color:var(--dsw-alias-label-primary,#1f2328);background:var(--dsw-alias-bg-layer-2,#f2f4f7);display:inline-flex;align-items:center;gap:4px}
.nmu-kind::before{content:"";width:5px;height:5px;border-radius:50%;background:currentColor;flex:none}
.nmu-kind-preference{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4a5fa8) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4a5fa8) 9%,transparent)}
.nmu-kind-preference::before{background:var(--dsw-alias-state-business-primary,#4a5fa8)}
.nmu-kind-fact{border-color:color-mix(in srgb,var(--dsw-alias-link,#4a6cf7) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-link,#4a6cf7) 9%,transparent)}
.nmu-kind-fact::before{background:var(--dsw-alias-link,#4a6cf7)}
.nmu-kind-convention{border-color:color-mix(in srgb,var(--dsw-alias-state-success-secondary,#2f9e6e) 38%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-secondary,#2f9e6e) 10%,transparent)}
.nmu-kind-convention::before{background:var(--dsw-alias-state-success-secondary,#2f9e6e)}
.nmu-kind-decision{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-label,#b45309) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-label,#b45309) 9%,transparent)}
.nmu-kind-decision::before{background:var(--dsw-alias-state-warn-label,#b45309)}
.nmu-state-chip{border-radius:999px;padding:0 7px;font-size:10px;font-weight:600;line-height:17px;color:var(--dsw-alias-label-secondary,#57606a);background:color-mix(in srgb,var(--dsw-alias-label-primary,#1f2328) 6%,transparent);white-space:nowrap}
.nmu-tag{max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary,#57606a);background:color-mix(in srgb,var(--dsw-alias-label-primary,#1f2328) 5%,transparent);border-radius:4px;padding:0 5px;font-size:10.5px;line-height:17px}
.nmu-more-tags{color:var(--dsw-alias-label-tertiary,#8c959f);font-size:10px}
.nmu-index-badge{width:18px;height:18px;border-radius:5px;background:color-mix(in srgb,var(--nmu-primary) 12%,transparent);color:var(--nmu-primary);font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex:none}
.nmu-profile-chip{font-size:10px;color:var(--dsw-alias-label-tertiary,#8c959f);font-weight:600}
.nmu-mono{font-family:var(--dsh-font-family-code,ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace);font-size:10.5px;background:color-mix(in srgb,var(--dsw-alias-label-primary,#1f2328) 6%,transparent);border-radius:4px;padding:0 5px;white-space:nowrap}
.nmu-kind-section{padding-top:1px}
.nmu-kind-head{display:flex;align-items:center;gap:7px;padding:8px 0 5px}
.nmu-kind-count{font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-other{border:1px dashed var(--dsw-alias-border-l2,#d0d7de);border-radius:10px;padding:8px 12px;color:var(--dsw-alias-label-secondary,#57606a);font-size:12px}
.nmu-other summary{cursor:pointer;user-select:none;outline:none;color:var(--dsw-alias-label-secondary,#57606a)}
.nmu-other summary:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 50%,transparent);outline-offset:2px;border-radius:4px}
.nmu-other-list{list-style:none;margin:8px 0 2px;padding:0;display:flex;flex-direction:column;gap:4px}
.nmu-other-item{display:flex;align-items:center;gap:8px;min-width:0;padding:3px 0}
.nmu-other-title{font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:32%}
.nmu-other-path{color:var(--dsw-alias-label-tertiary,#8c959f);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
.nmu-empty{border:1px dashed var(--dsw-alias-border-l2,#d0d7de);border-radius:14px;padding:46px 24px;text-align:center;color:var(--dsw-alias-label-secondary,#57606a);background:var(--dsw-alias-bg-layer-1,#fff)}
.nmu-empty-mark{font-size:28px;line-height:1;color:var(--dsw-alias-label-tertiary,#8c959f);margin-bottom:10px}
.nmu-empty h2{margin:0 0 5px;font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary,#1f2328)}
.nmu-empty p{margin:0 auto;max-width:520px;font-size:12.5px;line-height:1.65}
.nmu-load-error .nmu-btn{margin-top:12px}
.nmu-loading{display:flex;align-items:center;justify-content:center;gap:9px;padding:48px 20px;color:var(--dsw-alias-label-secondary,#57606a);font-size:12.5px;border:1px dashed var(--dsw-alias-border-l2,#d0d7de);border-radius:14px}
.nmu-spinner{width:14px;height:14px;border-radius:50%;border:2px solid color-mix(in srgb,var(--nmu-primary) 24%,transparent);border-top-color:var(--nmu-primary);animation:nmu-spin .8s linear infinite;display:inline-block;flex:none}
@keyframes nmu-spin{to{transform:rotate(360deg)}}
.nmu-footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-top:3px;color:var(--dsw-alias-label-tertiary,#8c959f);font-size:11px}
.nmu-overlay{position:fixed;inset:0;z-index:1000;background:var(--dsw-alias-bg-mask-1,rgba(15,18,25,.5));backdrop-filter:var(--dsw-mask-blur,blur(4px));display:flex;align-items:center;justify-content:center;padding:18px;overscroll-behavior:contain;animation:nmu-fade .14s ease-out}
.nmu-modal{width:min(660px,100%);max-height:calc(100vh - 36px);max-height:calc(100dvh - 36px);display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328);border:1px solid var(--dsw-alias-border-l2,#d0d7de);border-radius:14px;box-shadow:var(--dsw-shadow-lv3,0 16px 48px #00000038);overflow:hidden;animation:nmu-rise .16s ease-out}
.nmu-modal-wide{width:min(800px,100%)}
.nmu-modal-danger{border-top:3px solid var(--dsw-alias-state-error-primary,#d64545)}
.nmu-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px 0}
.nmu-modal-title{margin:0;font-size:15.5px;font-weight:600;line-height:1.4}
.nmu-icon-btn{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-tertiary,#8c959f);width:28px;height:28px;border-radius:7px;cursor:pointer;font-size:20px;line-height:1;display:inline-flex;align-items:center;justify-content:center;flex:none}
.nmu-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover,#0000000d);color:var(--dsw-alias-label-primary,#1f2328)}
.nmu-icon-btn:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 55%,transparent);outline-offset:1px}
.nmu-modal-body{padding:13px 18px 6px;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px;min-height:0}
.nmu-modal-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:12px 18px 16px;flex-wrap:wrap;border-top:1px solid var(--dsw-alias-border-l1,#e1e5ea)}
.nmu-fulltext{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;line-height:1.7;background:var(--dsw-alias-bg-layer-2,#f2f4f7);border:1px solid var(--dsw-alias-border-l1,#e1e5ea);border-radius:9px;padding:11px 13px;max-height:340px;overflow:auto}
.nmu-meta-grid{display:grid;grid-template-columns:108px minmax(0,1fr);gap:6px 12px;margin:0;font-size:12px;align-items:start}
.nmu-meta-grid dt{color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-meta-grid dd{margin:0;min-width:0;display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.nmu-path-value{overflow-wrap:anywhere;font-family:var(--dsh-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:11.5px}
.nmu-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.nmu-field-row{display:flex;gap:12px;flex-wrap:wrap}
.nmu-field-half{flex:1 1 220px}
.nmu-label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#57606a)}
.nmu-textarea,.nmu-input,.nmu-select{border:1px solid var(--dsw-alias-border-l2,#d0d7de);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2328);font:inherit;font-size:13px;border-radius:8px;padding:8px 10px;outline:none;transition:border-color .14s,box-shadow .14s}
.nmu-textarea{width:100%;min-height:130px;resize:vertical;line-height:1.6}
.nmu-input,.nmu-select{height:33px;padding:0 9px;font-size:12.5px}
.nmu-textarea:focus,.nmu-input:focus,.nmu-select:focus{border-color:var(--nmu-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--nmu-primary) 13%,transparent)}
.nmu-counter{font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8c959f);text-align:right}
.nmu-counter-over{color:var(--dsw-alias-label-error,var(--dsw-alias-state-error-primary,#d64545))}
.nmu-hint{font-size:10.5px;color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-dialog-hint{margin:0;color:var(--dsw-alias-label-secondary,#57606a);font-size:12px}
.nmu-form-error{border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 30%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 8%,transparent);color:var(--dsw-alias-label-error,var(--dsw-alias-state-error-primary,#d64545));border-radius:8px;padding:7px 10px;font-size:12px}
.nmu-confirm-body{margin:0;color:var(--dsw-alias-label-secondary,#57606a);font-size:12.5px;line-height:1.65}
.nmu-confirm-target{border:1px solid var(--dsw-alias-border-l1,#e1e5ea);background:var(--dsw-alias-bg-layer-2,#f2f4f7);border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:4px;min-width:0}
.nmu-confirm-quote{color:var(--dsw-alias-label-primary,#1f2328);font-size:12.5px;line-height:1.55;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.nmu-confirm-path{color:var(--dsw-alias-label-tertiary,#8c959f);font-family:var(--dsh-font-family-code,ui-monospace,SFMono-Regular,Consolas,monospace);font-size:10.5px;overflow-wrap:anywhere}
.nmu-ack{display:flex;align-items:center;gap:8px;border:1px dashed color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 38%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#d64545) 5%,transparent);border-radius:8px;padding:8px 10px;font-size:12px;color:var(--dsw-alias-label-secondary,#57606a);cursor:pointer}
.nmu-ack input{accent-color:var(--dsw-alias-state-error-primary,#d64545);margin:0;flex:none}
@keyframes nmu-fade{from{opacity:0}to{opacity:1}}
@keyframes nmu-rise{from{opacity:0;transform:translateY(6px) scale(.99)}to{opacity:1;transform:none}}
@media (max-width:760px){
  .nmu-page{padding-left:16px;padding-right:16px}
  .nmu-ws-head{align-items:flex-start}
  .nmu-ws-meta{display:none}
  .nmu-row{flex-direction:column;gap:6px}
  .nmu-row-actions{justify-content:flex-start;padding-left:0}
  .nmu-header-actions{width:100%}
  .nmu-header-actions .nmu-btn{flex:1}
  .nmu-meta-grid{grid-template-columns:88px minmax(0,1fr)}
}
@media (prefers-reduced-motion:reduce){
  .nmu-spinner{animation-duration:2s}
  .nmu-overlay,.nmu-modal{animation:none}
  .nmu-chevron,.nmu-btn,.nmu-row,.nmu-ws-head{transition:none}
}
@media (pointer:coarse){
  .nmu-search input,.nmu-textarea,.nmu-input,.nmu-select{font-size:16px}
  .nmu-link-btn{font-size:13px;min-height:32px}
}

/* ---- simplified layout (v2) --------------------------------------------- */
.nmu-page{font-size:14px;line-height:1.6;padding:24px clamp(18px,3.2vw,40px) 48px}
html[data-platform='darwin'] .nmu-page{padding-top:calc(24px + var(--dsh-frame-top-clearance,0px))}
.nmu-page .nmu-shell{max-width:960px;gap:14px}
.nmu-page .nmu-header{align-items:flex-start;gap:16px}
.nmu-page .nmu-heading{gap:3px}
.nmu-page .nmu-title{font-size:20px;font-weight:600;letter-spacing:-.01em}
.nmu-page .nmu-subtitle{font-size:13.5px;color:var(--dsw-alias-label-secondary,#57606a)}
.nmu-page .nmu-header-actions{padding-top:2px}
.nmu-page .nmu-btn{height:32px;font-size:13px;padding:0 12px}
.nmu-page .nmu-toolbar{align-items:center;gap:10px;margin-top:4px}
.nmu-page .nmu-tabs{background:color-mix(in srgb,var(--dsw-alias-label-primary,#1f2328) 6%,transparent);border-radius:9px;padding:3px;gap:2px;display:inline-flex;flex:none}
.nmu-page .nmu-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#57606a);font:inherit;font-size:13.5px;font-weight:500;cursor:pointer;border-radius:7px;padding:4px 11px;display:inline-flex;align-items:center;gap:6px;transition:background-color .14s,color .14s}
.nmu-page .nmu-tab:hover{color:var(--dsw-alias-label-primary,#1f2328)}
.nmu-page .nmu-tab-active{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2328);font-weight:600;box-shadow:var(--dsw-shadow-lv1,0 1px 3px #00000014)}
.nmu-page .nmu-tab:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 55%,transparent);outline-offset:1px}
.nmu-page .nmu-tab-count{font-size:11.5px;font-weight:500;color:var(--dsw-alias-label-tertiary,#8c959f);background:color-mix(in srgb,var(--dsw-alias-label-primary,#1f2328) 6%,transparent);border-radius:999px;padding:0 6px;line-height:17px}
.nmu-page .nmu-tab-active .nmu-tab-count{color:var(--dsw-alias-label-secondary,#57606a)}
.nmu-page .nmu-search{height:36px;max-width:360px;margin-left:auto;flex:1 1 220px;font-size:14px}
.nmu-page .nmu-search input{font-size:14px}
.nmu-page .nmu-filters{display:flex;align-items:center;gap:3px;flex-wrap:wrap;margin-top:-2px}
.nmu-page .nmu-filters-label{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8c959f);margin-right:3px}
.nmu-page .nmu-filter{appearance:none;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary,#57606a);font:inherit;font-size:13px;cursor:pointer;border-radius:7px;padding:3px 8px;display:inline-flex;align-items:center;gap:5px;transition:background-color .13s,color .13s}
.nmu-page .nmu-filter:hover{background:var(--dsw-alias-interactive-bg-hover,#0000000a);color:var(--dsw-alias-label-primary,#1f2328)}
.nmu-page .nmu-filter-active{background:color-mix(in srgb,var(--nmu-primary) 10%,transparent);color:var(--nmu-primary);font-weight:600}
.nmu-page .nmu-filter:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 55%,transparent);outline-offset:1px}
.nmu-page .nmu-dot{width:6px;height:6px;border-radius:50%;flex:none;background:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-page .nmu-dot-preference{background:var(--dsw-alias-state-business-primary,#4a5fa8)}
.nmu-page .nmu-dot-fact{background:var(--dsw-alias-link,#4a6cf7)}
.nmu-page .nmu-dot-convention{background:var(--dsw-alias-state-success-secondary,#2f9e6e)}
.nmu-page .nmu-dot-decision{background:var(--dsw-alias-state-warn-label,#b45309)}
.nmu-page .nmu-list{border:1px solid var(--dsw-alias-border-l1,#e1e5ea);border-radius:12px;background:var(--dsw-alias-bg-layer-1,#fff);overflow:hidden;box-shadow:var(--dsw-shadow-lv1,0 1px 3px #00000014)}
.nmu-page .nmu-group{border:0;border-bottom:1px solid var(--dsw-alias-border-l1,#e1e5ea);border-radius:0;background:transparent;box-shadow:none;overflow:visible}
.nmu-page .nmu-group:last-child{border-bottom:0}
.nmu-page .nmu-group-head{appearance:none;border:0;width:100%;font:inherit;color:inherit;text-align:left;background:var(--dsw-alias-bg-layer-2,#f2f4f7);display:flex;align-items:center;gap:9px;padding:12px 14px;cursor:pointer;transition:background-color .14s}
.nmu-page .nmu-group-head:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary,#1f2328) 7%,transparent)}
.nmu-page .nmu-group-head:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 55%,transparent);outline-offset:-2px}
.nmu-page .nmu-caret{width:0;height:0;border-left:5px solid var(--dsw-alias-label-tertiary,#8c959f);border-top:4px solid transparent;border-bottom:4px solid transparent;flex:none;transition:transform .15s;transform:rotate(0)}
.nmu-page .nmu-caret-open{transform:rotate(90deg)}
.nmu-page .nmu-group-title{display:flex;flex-direction:column;gap:0;min-width:0;flex:1}
.nmu-page .nmu-group-name{font-size:15px;font-weight:650;color:var(--dsw-alias-label-primary,#1f2328);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.01em}
.nmu-page .nmu-group-path{font-size:12px;color:var(--dsw-alias-label-tertiary,#8c959f);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.nmu-page .nmu-group-meta{display:flex;align-items:center;gap:12px;flex:none;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-page .nmu-git-text{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;font-size:11.5px}
.nmu-page .nmu-git-dot{width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}
.nmu-page .nmu-git-text-success{color:var(--dsw-alias-state-success-secondary,#2f9e6e)}
.nmu-page .nmu-git-text-warn{color:var(--dsw-alias-state-warn-label,#b45309)}
.nmu-page .nmu-git-text-danger{color:var(--dsw-alias-label-error,#d64545)}
.nmu-page .nmu-git-text-muted{color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-page .nmu-group-count{color:var(--dsw-alias-label-tertiary,#8c959f);white-space:nowrap}
.nmu-page .nmu-group-body{border-top:1px solid var(--dsw-alias-border-l1,#e1e5ea);padding:0 8px 8px;background:var(--dsw-alias-bg-layer-1,#fff)}
.nmu-page .nmu-subhead{display:flex;align-items:baseline;gap:8px;padding:12px 6px 5px;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l1,#e1e5ea);margin-bottom:2px}
.nmu-page .nmu-subhead-title{font-size:11.5px;font-weight:600;letter-spacing:.08em;color:var(--dsw-alias-label-tertiary,#8c959f);display:inline-flex;align-items:center;gap:6px}
.nmu-page .nmu-subhead-title::before{content:"";width:3px;height:10px;border-radius:2px;background:var(--dsw-alias-label-tertiary,#8c959f);display:inline-block;flex:none}
.nmu-page .nmu-subhead-profile .nmu-subhead-title::before{background:var(--nmu-primary)}
.nmu-page .nmu-subhead-facts .nmu-subhead-title::before{background:var(--dsw-alias-state-business-primary,#4a5fa8)}
.nmu-page .nmu-subhead-meta{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-page .nmu-subhead .nmu-link-btn{margin-left:auto;font-size:11.5px;color:var(--dsw-alias-link,var(--nmu-primary))}
.nmu-page .nmu-block-empty{margin:2px 6px 8px;font-size:12.5px;color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-page .nmu-rows{gap:0}
.nmu-page .nmu-row{display:flex;align-items:flex-start;gap:12px;padding:9px 6px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1,#e1e5ea);border-radius:6px;background:transparent;transition:background-color .13s}
.nmu-page .nmu-row:last-child{border-bottom:0}
.nmu-page .nmu-row:hover{background:var(--dsw-alias-interactive-bg-hover,#0000000a)}
.nmu-page .nmu-row-profile{background:transparent}
.nmu-page .nmu-row-main{appearance:none;border:0;background:transparent;color:inherit;font:inherit;text-align:left;padding:0;flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;cursor:pointer;border-radius:5px}
.nmu-page .nmu-row-main:hover .nmu-row-text{text-decoration:underline;text-underline-offset:2px;text-decoration-color:color-mix(in srgb,var(--dsw-alias-label-primary,#1f2328) 30%,transparent)}
.nmu-page .nmu-row-main:focus-visible{outline:2px solid color-mix(in srgb,var(--nmu-primary) 55%,transparent);outline-offset:2px}
.nmu-page .nmu-row-text{font-size:14px;font-weight:400;line-height:1.55;color:var(--dsw-alias-label-primary,#1f2328);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.nmu-page .nmu-row-meta{display:flex;align-items:center;gap:4px 10px;flex-wrap:wrap;color:var(--dsw-alias-label-tertiary,#8c959f);font-size:12px}
.nmu-page .nmu-kind-inline{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary,#57606a);font-size:12px;white-space:nowrap}
.nmu-page .nmu-kind-dot{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-label-tertiary,#8c959f);flex:none}
.nmu-page .nmu-kind-inline-preference .nmu-kind-dot{background:var(--dsw-alias-state-business-primary,#4a5fa8)}
.nmu-page .nmu-kind-inline-fact .nmu-kind-dot{background:var(--dsw-alias-link,#4a6cf7)}
.nmu-page .nmu-kind-inline-convention .nmu-kind-dot{background:var(--dsw-alias-state-success-secondary,#2f9e6e)}
.nmu-page .nmu-kind-inline-decision .nmu-kind-dot{background:var(--dsw-alias-state-warn-label,#b45309)}
.nmu-page .nmu-kind-inline-profile .nmu-kind-dot{background:var(--nmu-primary)}
.nmu-page .nmu-tag-inline{color:var(--dsw-alias-label-tertiary,#8c959f);font-size:12px;white-space:nowrap}
.nmu-page .nmu-index{font-family:var(--dsh-font-family-code,ui-monospace,monospace);font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8c959f)}
.nmu-page .nmu-row-actions{display:flex;align-items:center;gap:2px;flex:none;padding-top:1px}
.nmu-page .nmu-link-btn{font-size:12.5px;padding:4px 7px;min-height:26px}
.nmu-page .nmu-footer{padding-top:2px;font-size:12px}
.nmu-page .nmu-banner{font-size:13px;padding:9px 12px}
.nmu-page .nmu-inline-loading{display:inline-flex;align-items:center;gap:8px}
.nmu-page .nmu-modal-title{font-size:16px}
.nmu-page .nmu-fulltext{font-size:13.5px}
.nmu-page .nmu-meta-grid{font-size:12.5px}
.nmu-page .nmu-label{font-size:12.5px}
.nmu-page .nmu-textarea{font-size:13.5px}
.nmu-page .nmu-dialog-hint{font-size:12.5px}
@media (max-width:760px){
  .nmu-page .nmu-toolbar{flex-wrap:wrap}
  .nmu-page .nmu-search{max-width:none;flex-basis:100%;margin-left:0}
  .nmu-page .nmu-group-meta .nmu-git-text{display:none}
  .nmu-page .nmu-row{flex-direction:column;gap:5px}
  .nmu-page .nmu-row-actions{padding-left:0}
}
`

    /* --------------------------------------------------------------------- */
    /* plugin entry                                                          */
    /* --------------------------------------------------------------------- */

    /**
     * Register the panel seats, dictionaries and stylesheet.
     * @param ctx - browser plugin context.
     */
    function apply(ctx) {
      const t = createTranslator(ctx)

      ctx.effect(() => {
        try {
          return ctx.locale.register(NS, {
            zh: ZH,
            en: EN,
            ja: EN,
            es: EN,
            fr: EN,
            de: EN,
            pt: EN,
            ru: EN,
          })
        } catch {
          return () => {}
        }
      }, 'native-memory-ui: dictionaries')

      ctx.effect(() => {
        if (typeof document === 'undefined') return () => {}
        const tag = document.createElement('style')
        tag.dataset.plugin = ID
        tag.textContent = CSS
        document.head.appendChild(tag)
        return () => {
          tag.remove()
        }
      }, 'native-memory-ui: styles')

      const injectedFace = { nmuTranslate: t }

      ctx.effect(() => {
        const disposers = []
        disposers.push(ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_MEMORY,
          order: 12,
          label: () => t('panel.memory'),
          locale: NS,
        }, MemoryPanelIcon)))
        disposers.push(ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_MEMORY,
          locale: NS,
          inject: () => injectedFace,
          children: {},
        }, MemoryPage)))
        return () => {
          for (const dispose of disposers.splice(0)) {
            try {
              dispose()
            } catch {
              // The owning shell seat may already be gone.
            }
          }
        }
      }, 'native-memory-ui: panel seats')
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply,
      // Read-only handles for the package's own render smoke tests. The DSH
      // client module loader ignores extra exports; nothing else uses them.
      __test: {
        store,
        MemoryPage,
        CSS,
        FactViewDialog,
        FactEditDialog,
        ProfileViewDialog,
        ProfileEditDialog,
        ConfirmDialog,
        WorkspaceGroup,
      },
    }
  },
})
