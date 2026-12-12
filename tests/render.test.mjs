import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'

const requireFromRuntime = createRequire(new URL('./runtime/package.json', import.meta.url))
const React = requireFromRuntime('react')
const { renderToStaticMarkup } = requireFromRuntime('react-dom/server')

globalThis.window = { __ModuleLoader__: { load() {} } }
globalThis.document = {
  documentElement: { lang: 'zh-CN' },
  head: { appendChild() {} },
  body: { style: {} },
  visibilityState: 'visible',
  createElement() {
    return { dataset: {}, textContent: '', remove() {} }
  },
  addEventListener() {},
  removeEventListener() {},
}

const moduleRegistration = await (async () => {
  let captured
  globalThis.window.__ModuleLoader__.load = value => { captured = value }
  await import('../client.js?render-test')
  return captured
})()
const exports = moduleRegistration.factory(specifier => {
  if (specifier === 'react') return React
  throw new Error(`unexpected client import ${specifier}`)
})
const { store, MemoryPage, FactViewDialog, FactEditDialog, ProfileViewDialog, ProfileEditDialog, ConfirmDialog, WorkspaceGroup } = exports.__test
assert.ok(store && MemoryPage)

const DICT = {
  'panel.memory': '记忆',
  'panel.archive': '记忆归档',
  'page.memory.title': '记忆',
  'page.memory.subtitle': '工作区长期记忆',
  'page.archive.title': '记忆归档',
  'page.archive.subtitle': '已归档的记忆条目',
  'page.archive.open': '记忆归档',
  'page.memory.open': '返回记忆',
  'stats.active': '活跃 {n}',
  'stats.archived': '归档 {n}',
  'stats.profiles': '常驻档案 {n}',
  'stats.workspaces': '{n} 个工作区',
  'search.placeholder': '搜索…',
  'filter.all': '全部',
  'refresh': '刷新',
  'refreshing': '刷新中…',
  'section.profile': '常驻档案',
  'section.profile.hint': '工作区级 · 每轮会话自动注入',
  'section.profile.count': '{n}/{max} 条',
  'section.profile.add': '新增条目',
  'section.facts': '记忆事实',
  'section.facts.hint': '条目级 · 按需召回',
  'kind.preference': '偏好',
  'kind.fact': '事实',
  'kind.convention': '约定',
  'kind.decision': '决策',
  'row.updated': '编辑 {time}',
  'row.source': '来源 {session}',
  'action.view': '全文',
  'action.edit': '编辑',
  'action.archive': '归档',
  'action.restore': '恢复',
  'action.delete': '彻底删除',
  'action.close': '关闭',
  'state.archived': '已归档',
  'ws.empty': '暂无记忆条目',
  'ws.git.clean': 'Git 干净',
  'ws.git.dirty': '{n} 项未提交',
  'ws.other': '其他工作区',
  'ws.otherHint': '{n} 个注册工作区暂无记忆',
  'footer.live': '数据来源：dsh-native-memory 实时存储域 · 最后刷新 {time}',
  'footer.file': '数据来源：磁盘冷快照（只读） · 最后刷新 {time}',
  'banner.file': '实时存储域尚未打开，当前显示磁盘快照。',
  'banner.initializing': '正在打开记忆存储域…',
  'init.open': '打开存储域',
  'init.opening': '正在打开…',
  'init.retry': '重试',
  'tab.memory': '全部记忆',
  'tab.archive': '已归档',
  'footer.write': '界面写入直接更新记忆插件的内存域，无需重启。',
  'error.loading': '正在读取记忆…',
  'notice.refreshed': '已刷新',
}

function t(key, params) {
  const value = DICT[key] ?? key
  if (params === undefined) return value
  return value.replace(/\{(\w+)\}/g, (match, name) => (params[name] === undefined ? match : String(params[name])))
}

function fact(overrides) {
  return {
    id: 'f1',
    workspacePath: 'D:\\work\\demo',
    kind: 'preference',
    text: '用户偏好深色主题',
    tags: ['ui'],
    sessionId: 'session-1234567890',
    seq: 2,
    createdAt: 1700000000000,
    updatedAt: 1700000001000,
    state: 'active',
    ...overrides,
  }
}

const inventory = {
  ok: true,
  generatedAt: 1700000005000,
  source: 'live',
  writable: true,
  memory: {
    plugin: {
      installed: true,
      enabled: true,
      config: {
        maxFactsPerWorkspace: 300,
        maxFactChars: 2000,
        maxProfileEntries: 8,
        maxProfileEntryChars: 240,
      },
    },
    domainOpen: true,
    storage: { file: null, coldReadError: null, coldExists: false },
    warnings: [],
  },
  workspaces: [
    {
      id: 'w1',
      path: 'D:\\work\\demo',
      title: 'Demo',
      registered: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      order: 0,
      facts: [
        fact({}),
        fact({
          id: 'f2',
          kind: 'decision',
          text: '已归档的旧决策文本',
          state: 'archived',
          updatedAt: 1700000002000,
        }),
      ],
      profile: {
        workspacePath: 'D:\\work\\demo',
        entries: ['常驻档案第一条'],
        updatedAt: 1700000003000,
      },
      counts: {
        active: 1,
        archived: 1,
        profileEntries: 1,
        activeByKind: { preference: 1, fact: 0, convention: 0, decision: 0 },
        archivedByKind: { preference: 0, fact: 0, convention: 0, decision: 1 },
      },
      lastActiveAt: 1700000003000,
      lastArchivedAt: 1700000002000,
      lastAt: 1700000003000,
      exists: true,
      git: {
        available: true,
        repo: true,
        root: 'D:\\work\\demo',
        branch: 'main',
        detached: false,
        dirty: 2,
        staged: 1,
        modified: 1,
        untracked: 0,
        deleted: 0,
        ahead: 0,
        behind: 0,
        lastCommit: { short: 'abc1234', subject: 'initial commit', author: 'dev', date: '2026-01-01T00:00:00.000Z' },
        statusError: null,
        checkedAt: 1700000005000,
      },
    },
  ],
  totals: {
    workspaces: 1,
    workspacesWithMemory: 1,
    facts: 2,
    active: 1,
    archived: 1,
    profileEntries: 1,
    activeByKind: { preference: 1, fact: 0, convention: 0, decision: 0 },
    archivedByKind: { preference: 0, fact: 0, convention: 0, decision: 1 },
  },
}

test('the live page renders active facts, profile entries and Git state', () => {
  store.applyInventory(inventory)
  const html = renderToStaticMarkup(React.createElement(MemoryPage, {
    t,
    nmuOpenArchive() {},
    nmuOpenMemory() {},
  }))
  assert.match(html, /用户偏好深色主题/)
  assert.match(html, /常驻档案第一条/)
  assert.match(html, /偏好/)
  assert.match(html, /Demo/)
  assert.match(html, /2 项未提交/)
  assert.match(html, /Git 干净|项未提交/)
  assert.doesNotMatch(html, /已归档的旧决策文本/)
  assert.doesNotMatch(html, /彻底删除/)
})

test('the archive tab renders only archived facts and its own actions', () => {
  store.applyInventory(inventory)
  const html = renderToStaticMarkup(React.createElement(MemoryPage, {
    t,
    nmuInitialView: 'archive',
  }))
  assert.match(html, /已归档的旧决策文本/)
  assert.match(html, /恢复/)
  assert.match(html, /彻底删除/)
  assert.doesNotMatch(html, /用户偏好深色主题/)
  assert.doesNotMatch(html, /常驻档案第一条/)
})

test('a cold snapshot renders the open-store action', () => {
  store.applyInventory({
    ...inventory,
    source: 'file',
    writable: false,
    memory: {
      ...inventory.memory,
      domainOpen: false,
      storage: { file: 'D:\\data\\storages\\dsh_memory.json', coldReadError: null, coldExists: true },
    },
  })
  const html = renderToStaticMarkup(React.createElement(MemoryPage, { t }))
  assert.match(html, /打开存储域/)
  assert.match(html, /磁盘快照/)
})

test('all dialogs render against a sample entry without throwing', () => {
  const workspace = inventory.workspaces[0]
  const active = workspace.facts[0]
  const archived = workspace.facts[1]
  const noop = () => {}
  const dialogs = [
    React.createElement(FactViewDialog, {
      fact: active,
      workspace,
      t,
      busy: false,
      onClose: noop,
      onEdit: noop,
      onArchive: noop,
      onRestore: noop,
      onDelete: noop,
    }),
    React.createElement(FactEditDialog, {
      fact: active,
      caps: inventory.memory.plugin.config,
      t,
      onClose: noop,
      onSave: noop,
      busy: false,
      error: null,
    }),
    React.createElement(ProfileViewDialog, {
      workspace,
      entry: workspace.profile.entries[0],
      index: 0,
      t,
      onClose: noop,
      onEdit: noop,
      onDelete: noop,
      busy: false,
    }),
    React.createElement(ProfileEditDialog, {
      workspace,
      index: 0,
      entry: workspace.profile.entries[0],
      caps: inventory.memory.plugin.config,
      t,
      onClose: noop,
      onSave: noop,
      busy: false,
      error: null,
    }),
    React.createElement(ConfirmDialog, {
      title: '彻底删除这条记忆？',
      body: '不可恢复。',
      confirmLabel: '彻底删除',
      danger: true,
      requireAck: true,
      t,
      busy: false,
      error: null,
      onClose: noop,
      onConfirm: noop,
    }),
    React.createElement(WorkspaceGroup, {
      group: { workspace, facts: [active, archived], profiles: [{ text: workspace.profile.entries[0], index: 0 }] },
      view: 'active',
      t,
      collapsed: false,
      onToggle: noop,
      profileCap: 8,
      onAddProfile: noop,
      onViewFact: noop,
      onEditFact: noop,
      onArchiveFact: noop,
      onRestoreFact: noop,
      onDeleteFact: noop,
      onViewProfile: noop,
      onEditProfile: noop,
      onDeleteProfile: noop,
    }),
  ]
  for (const dialog of dialogs) {
    const html = renderToStaticMarkup(dialog)
    assert.ok(html.length > 0)
  }
})
