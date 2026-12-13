/**
 * dsh-native-memory-ui — host half.
 * Package: @JSH-BITSAE/dsh-native-memory-ui
 *
 * Serves the browser half's two authenticated, same-origin routes:
 *
 *   GET  /api/native-memory-ui/inventory
 *   POST /api/native-memory-ui/action
 *
 * The data belongs to `dsh-native-memory`. That plugin opens the
 * `dsh_memory` storage domain lazily and never publishes a service, so this
 * package deliberately does NOT open the domain itself: `DomainFacility.open`
 * rejects a second open of the same name, which would permanently poison the
 * memory plugin's cached open promise. Instead it reads the already-open
 * domain through the facility's documented `get(name)` lookup. Reads and
 * writes therefore share the memory plugin's authoritative in-memory state
 * and its per-domain write chain.
 *
 * If the domain is not open yet (no memory tool has run and no session has
 * assembled a prompt), the UI shows a read-only cold snapshot of
 * `$DSH_HOME/storages/dsh_memory.json` and refuses writes with a clear code.
 * The plugin never opens, closes, or reloads the memory domain.
 *
 * No dependency on dsh-native-memory's package files exists: the fact/profile
 * shapes are mirrored here only for display, and every write is validated
 * defensively. That keeps the memory plugin's own updates independent of this
 * bundle.
 */

import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, isAbsolute, join } from 'node:path'

/** Cordis plugin name; must equal the package and loader row name. */
export const name = '@JSH-BITSAE/dsh-native-memory-ui'

/** The host route family and the connection service that carries it. */
export const inject = ['connection']

const INVENTORY_ROUTE = '/api/native-memory-ui/inventory'
const ACTION_ROUTE = '/api/native-memory-ui/action'

const DOMAIN_NAME = 'dsh_memory'
/** Synthetic archived fact that carries a removed workspace-profile entry. */
const PROFILE_ARCHIVE_TAG = 'profile-archive'
const KINDS = ['preference', 'fact', 'convention', 'decision']
const KIND_SET = new Set(KINDS)
const WINDOWS = process.platform === 'win32'

const DEFAULT_CONFIG = Object.freeze({
  gitExecutable: '',
  gitTimeoutMs: 6000,
  gitCacheTtlMs: 60000,
  maxWorkspaces: 60,
})

const DEFAULT_CAPS = Object.freeze({
  maxFactsPerWorkspace: 300,
  maxFactChars: 2000,
  maxProfileEntries: 8,
  maxProfileEntryChars: 240,
})

const GIT_CANDIDATES = [
  'C:\\Program Files\\Git\\cmd\\git.exe',
  'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
  '/usr/bin/git',
  '/usr/local/bin/git',
  '/opt/homebrew/bin/git',
]

const NO_STORE = { 'cache-control': 'no-store' }

/** One user-facing request failure with a stable machine code. */
class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/* ------------------------------------------------------------------------- */
/* configuration                                                             */
/* ------------------------------------------------------------------------- */

function positiveInteger(value, fallback, max = 1_000_000) {
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : fallback
}

function normalizeConfig(raw) {
  const source = raw !== null && typeof raw === 'object' ? raw : {}
  return {
    gitExecutable: typeof source.gitExecutable === 'string' ? source.gitExecutable.trim() : '',
    gitTimeoutMs: positiveInteger(source.gitTimeoutMs, DEFAULT_CONFIG.gitTimeoutMs, 60000),
    gitCacheTtlMs: positiveInteger(source.gitCacheTtlMs, DEFAULT_CONFIG.gitCacheTtlMs, 600000),
    maxWorkspaces: positiveInteger(source.maxWorkspaces, DEFAULT_CONFIG.maxWorkspaces, 500),
  }
}

/**
 * Locate the memory plugin's loader row without assuming it sits at the root
 * of the entry tree. The web profile nests profile bundles under an `include`
 * group, so `resolve('dsh-native-memory')` alone is not enough; scanning the
 * tree by module specifier works for root and nested rows alike.
 */
function findMemoryEntry(ctx) {
  let scanned = false
  try {
    const loader = ctx.get('loader')
    if (loader === null || typeof loader !== 'object') return { entry: undefined, scanned: false }
    if (typeof loader.entries === 'function') {
      try {
        for (const entry of loader.entries()) {
          if (entry?.options?.name === 'dsh-native-memory') return { entry, scanned: true }
        }
        // A complete enumeration that found no row is a definite absence.
        scanned = true
      } catch {
        // An unreadable entry tree stays "unknown", not "disabled".
        scanned = false
      }
    }
    if (typeof loader.resolve === 'function') {
      for (const id of ['dsh-native-memory', 'include:dsh-native-memory']) {
        try {
          const entry = loader.resolve(id)
          if (entry !== undefined && entry !== null) return { entry, scanned: true }
        } catch {
          // Try the next spelling.
        }
      }
    }
  } catch {
    // A minimal composition may carry no loader.
  }
  return { entry: undefined, scanned }
}

/**
 * Mirror the memory plugin's caps for client-side counters and server-side
 * validation. The row's resolved loader config is the authority when the
 * loader is reachable; a profile without a loader (or a renamed row) falls
 * back to the plugin's own documented defaults.
 */
function readMemoryCaps(ctx) {
  const caps = { ...DEFAULT_CAPS }
  try {
    const { entry } = findMemoryEntry(ctx)
    const config = entry?.options?.config
    if (config === null || typeof config !== 'object') return caps
    caps.maxFactsPerWorkspace = positiveInteger(config.maxFactsPerWorkspace, caps.maxFactsPerWorkspace)
    caps.maxFactChars = positiveInteger(config.maxFactChars, caps.maxFactChars)
    caps.maxProfileEntries = Number.isSafeInteger(config.maxProfileEntries) && config.maxProfileEntries >= 0
      ? config.maxProfileEntries
      : caps.maxProfileEntries
    caps.maxProfileEntryChars = positiveInteger(config.maxProfileEntryChars, caps.maxProfileEntryChars)
  } catch {
    // A loader with an unreachable row is normal in a minimal composition.
  }
  return caps
}

/** Whether the memory plugin row exists and is enabled, when observable. */
function readMemoryPlugin(ctx, caps) {
  try {
    const { entry, scanned } = findMemoryEntry(ctx)
    if (entry !== undefined) return { installed: true, enabled: entry.disabled !== true, config: caps }
    return { installed: scanned ? false : null, enabled: scanned ? false : null, config: caps }
  } catch {
    return { installed: null, enabled: null, config: caps }
  }
}

/* ------------------------------------------------------------------------- */
/* storage-domain access                                                     */
/* ------------------------------------------------------------------------- */

/**
 * The live `dsh_memory` domain, or undefined when it is not open.
 * Never calls `storageDomain.open()` — see the module comment.
 */
function memoryDomain(ctx) {
  try {
    const facility = ctx.get('storageDomain')
    if (facility === null || typeof facility !== 'object' || typeof facility.get !== 'function') return undefined
    const domain = facility.get(DOMAIN_NAME)
    if (domain === null || typeof domain !== 'object' || typeof domain.table !== 'function') return undefined
    return domain
  } catch {
    return undefined
  }
}

function dshHome() {
  const configured = process.env.DSH_HOME
  if (typeof configured === 'string' && configured.trim() !== '') return configured
  return join(homedir(), '.dsh')
}

function pathKey(value) {
  const text = String(value)
  if (WINDOWS) return text.split('/').join('\\').replace(/\\+$/, '').toLowerCase()
  return text.replace(/\/+$/, '')
}

function clip(value, max = 300) {
  const text = typeof value === 'string' ? value : String(value ?? '')
  return text.length <= max ? text : `${text.slice(0, max)}…`
}

function displayPath(value, fallback) {
  const text = typeof value === 'string' && value !== '' ? value : fallback
  return text === undefined ? '' : text
}

/* ------------------------------------------------------------------------- */
/* records — defensive projections of dsh-native-memory's domain shapes      */
/* ------------------------------------------------------------------------- */

function sanitizeFact(raw, key) {
  if (raw === null || typeof raw !== 'object') return undefined
  const text = typeof raw.text === 'string' ? raw.text : ''
  if (text.trim() === '') return undefined
  const workspacePath = typeof raw.workspacePath === 'string' ? raw.workspacePath : ''
  if (workspacePath === '') return undefined
  const kind = KIND_SET.has(raw.kind) ? raw.kind : 'fact'
  const state = raw.state === 'archived' ? 'archived' : 'active'
  const createdAt = Number.isSafeInteger(raw.createdAt) && raw.createdAt > 0 ? raw.createdAt : 0
  const updatedAt = Number.isSafeInteger(raw.updatedAt) && raw.updatedAt > 0 ? raw.updatedAt : createdAt
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.filter(tag => typeof tag === 'string' && tag.trim() !== ''))]
    : []
  return {
    id: String(key),
    workspacePath,
    kind,
    text,
    tags,
    sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : '',
    seq: Number.isSafeInteger(raw.seq) && raw.seq >= 0 ? raw.seq : 0,
    createdAt,
    updatedAt,
    state,
  }
}

function sanitizeProfile(raw, key) {
  if (raw === null || typeof raw !== 'object') return undefined
  const workspacePath = typeof raw.workspacePath === 'string' && raw.workspacePath !== ''
    ? raw.workspacePath
    : String(key)
  if (workspacePath === '') return undefined
  const entries = Array.isArray(raw.entries)
    ? raw.entries.filter(entry => typeof entry === 'string' && entry.trim() !== '')
    : []
  const updatedAt = Number.isSafeInteger(raw.updatedAt) && raw.updatedAt > 0 ? raw.updatedAt : 0
  return { workspacePath, entries, updatedAt }
}

function readDomainData(domain) {
  const facts = []
  const profiles = new Map()
  const warnings = []
  const factsTable = domain.table('facts')
  for (const [key, raw] of factsTable.entries()) {
    const fact = sanitizeFact(raw, key)
    if (fact === undefined) {
      warnings.push(`skipped malformed fact '${clip(key, 80)}'`)
      continue
    }
    facts.push(fact)
  }
  const profilesTable = domain.table('profiles')
  for (const [key, raw] of profilesTable.entries()) {
    const profile = sanitizeProfile(raw, key)
    if (profile === undefined) {
      warnings.push(`skipped malformed profile '${clip(key, 80)}'`)
      continue
    }
    profiles.set(pathKey(profile.workspacePath), profile)
  }
  return { facts, profiles, warnings }
}

async function readColdStore() {
  const filePath = join(dshHome(), 'storages', `${DOMAIN_NAME}.json`)
  let text
  try {
    const info = await stat(filePath)
    if (!info.isFile()) return { exists: false, filePath, facts: [], profiles: new Map(), error: null }
    if (info.size > 64 * 1024 * 1024) {
      return { exists: true, filePath, facts: [], profiles: new Map(), error: 'cold snapshot is larger than 64 MiB' }
    }
    text = await readFile(filePath, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return { exists: false, filePath, facts: [], profiles: new Map(), error: null }
    return { exists: false, filePath, facts: [], profiles: new Map(), error: clip(error) }
  }
  try {
    const parsed = JSON.parse(text)
    if (parsed?.unit?.name !== DOMAIN_NAME) {
      return { exists: false, filePath, facts: [], profiles: new Map(), error: 'cold snapshot belongs to another domain' }
    }
    const facts = []
    const profiles = new Map()
    for (const [key, raw] of Object.entries(parsed?.tables?.facts ?? {})) {
      const fact = sanitizeFact(raw, key)
      if (fact !== undefined) facts.push(fact)
    }
    for (const [key, raw] of Object.entries(parsed?.tables?.profiles ?? {})) {
      const profile = sanitizeProfile(raw, key)
      if (profile !== undefined) profiles.set(pathKey(profile.workspacePath), profile)
    }
    return { exists: true, filePath, facts, profiles, error: null }
  } catch (error) {
    return { exists: false, filePath, facts: [], profiles: new Map(), error: `cold snapshot is not valid JSON: ${clip(error)}` }
  }
}

/* ------------------------------------------------------------------------- */
/* workspaces                                                                */
/* ------------------------------------------------------------------------- */

function readRegistry(ctx) {
  try {
    const registry = ctx.get('workspaceRegistry')
    if (registry === null || typeof registry !== 'object' || typeof registry.list !== 'function') return []
    return registry.list().map(workspace => ({
      id: typeof workspace.id === 'string' ? workspace.id : null,
      path: typeof workspace.path === 'string' ? workspace.path : '',
      title: typeof workspace.title === 'string' ? workspace.title : '',
      createdAt: typeof workspace.createdAt === 'string' ? workspace.createdAt : null,
    })).filter(workspace => workspace.path !== '')
  } catch {
    return []
  }
}

function mergeWorkspaces(registry, data) {
  const byPath = new Map()
  const ensure = (value, registered) => {
    const key = pathKey(value)
    let workspace = byPath.get(key)
    if (workspace === undefined) {
      workspace = {
        id: null,
        path: value,
        title: basename(value) || value,
        registered: false,
        createdAt: null,
        order: Number.MAX_SAFE_INTEGER,
        facts: [],
        profile: null,
      }
      byPath.set(key, workspace)
    }
    if (registered !== undefined) {
      workspace.id = registered.id
      workspace.path = displayPath(registered.path, value)
      workspace.title = displayPath(registered.title, workspace.title)
      workspace.createdAt = registered.createdAt
      workspace.registered = true
      workspace.order = registry.indexOf(registered)
    }
    return workspace
  }

  for (const record of registry) ensure(record.path, record)
  for (const fact of data.facts) ensure(fact.workspacePath).facts.push(fact)
  for (const profile of data.profiles.values()) {
    const workspace = ensure(profile.workspacePath)
    workspace.profile = profile
  }

  const workspaces = [...byPath.values()]
  for (const workspace of workspaces) {
    workspace.facts.sort((left, right) => right.updatedAt - left.updatedAt || left.id.localeCompare(right.id))
    const activeByKind = Object.fromEntries(KINDS.map(kind => [kind, 0]))
    const archivedByKind = Object.fromEntries(KINDS.map(kind => [kind, 0]))
    let active = 0
    let archived = 0
    let lastActiveAt = 0
    let lastArchivedAt = 0
    for (const fact of workspace.facts) {
      if (fact.state === 'archived') {
        archived += 1
        archivedByKind[fact.kind] += 1
        lastArchivedAt = Math.max(lastArchivedAt, fact.updatedAt)
      } else {
        active += 1
        activeByKind[fact.kind] += 1
        lastActiveAt = Math.max(lastActiveAt, fact.updatedAt)
      }
    }
    const profileEntries = workspace.profile?.entries.length ?? 0
    const lastProfileAt = profileEntries > 0 ? (workspace.profile?.updatedAt ?? 0) : 0
    workspace.counts = {
      active,
      archived,
      profileEntries,
      activeByKind,
      archivedByKind,
    }
    workspace.lastActiveAt = Math.max(lastActiveAt, lastProfileAt)
    workspace.lastArchivedAt = lastArchivedAt
    workspace.lastAt = Math.max(lastActiveAt, lastArchivedAt, lastProfileAt)
  }

  workspaces.sort((left, right) => {
    const leftContent = left.counts.active + left.counts.archived + left.counts.profileEntries > 0 ? 1 : 0
    const rightContent = right.counts.active + right.counts.archived + right.counts.profileEntries > 0 ? 1 : 0
    if (leftContent !== rightContent) return rightContent - leftContent
    if (left.lastAt !== right.lastAt) return right.lastAt - left.lastAt
    if (left.order !== right.order) return left.order - right.order
    return left.title.localeCompare(right.title)
  })
  return workspaces
}

async function directoryExists(path) {
  let timer
  try {
    const info = await Promise.race([
      stat(path),
      new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error('stat timed out')), 1500)
        if (typeof timer.unref === 'function') timer.unref()
      }),
    ])
    return info.isDirectory()
  } catch {
    return false
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

/** Run async work over a list with a bounded number of in-flight operations. */
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length)
  let cursor = 0
  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await fn(items[index])
    }
  })
  await Promise.all(workers)
  return results
}

/* ------------------------------------------------------------------------- */
/* Git facts                                                                 */
/* ------------------------------------------------------------------------- */

function runGit(executable, args, timeoutMs) {
  return new Promise(resolve => {
    try {
      execFile(executable, args, {
        timeout: timeoutMs,
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_OPTIONAL_LOCKS: '0',
          GIT_TERMINAL_PROMPT: '0',
          LC_ALL: 'C',
          LANG: 'C',
        },
      }, (error, stdout, stderr) => {
        const killed = error !== null && error !== undefined && (error.killed === true || error.signal !== undefined)
        resolve({
          ok: error === null || error === undefined,
          killed,
          stdout: typeof stdout === 'string' ? stdout : '',
          stderr: typeof stderr === 'string' ? stderr : '',
          message: error === null || error === undefined ? '' : String(error.message ?? ''),
        })
      })
    } catch (error) {
      resolve({ ok: false, killed: false, stdout: '', stderr: String(error), message: String(error) })
    }
  })
}

function createGitInspector(config) {
  let executablePromise
  const cache = new Map()

  const resolveExecutable = async () => {
    if (config.gitExecutable !== '') return config.gitExecutable
    for (const candidate of ['git', 'git.exe', ...GIT_CANDIDATES]) {
      const probe = await runGit(candidate, ['--version'], 2500)
      if (probe.ok) return candidate
    }
    return undefined
  }
  const executable = () => {
    executablePromise ??= resolveExecutable()
    return executablePromise
  }

  const statusOf = async (path) => {
    const exe = await executable()
    if (exe === undefined) {
      return { available: false, repo: false, reason: 'git-not-found', checkedAt: Date.now() }
    }
    const timeout = config.gitTimeoutMs
    const inside = await runGit(exe, ['-C', path, 'rev-parse', '--show-toplevel', '--is-inside-work-tree'], timeout)
    if (!inside.ok) {
      const notRepo = /not a git repository/i.test(inside.stderr)
      return {
        available: true,
        repo: false,
        missing: !(await directoryExists(path)),
        reason: notRepo ? 'not-a-repo' : (inside.killed ? 'timeout' : 'error'),
        error: notRepo ? null : clip(inside.stderr, 240),
        checkedAt: Date.now(),
      }
    }
    const lines = inside.stdout.trim().split(/\r?\n/)
    const root = lines[0] ?? ''
    if (lines[1] !== 'true') {
      return { available: true, repo: false, root, reason: 'bare-repository', checkedAt: Date.now() }
    }

    const [statusResult, logResult] = await Promise.all([
      runGit(exe, ['-C', path, '-c', 'core.fsmonitor=false', 'status', '--porcelain=v1', '--branch'], timeout),
      runGit(exe, ['-C', path, 'log', '-1', '--format=%h%x00%s%x00%an%x00%aI'], timeout),
    ])

    const git = {
      available: true,
      repo: true,
      root,
      branch: null,
      detached: false,
      dirty: 0,
      staged: 0,
      modified: 0,
      untracked: 0,
      deleted: 0,
      ahead: 0,
      behind: 0,
      lastCommit: null,
      statusError: null,
      checkedAt: Date.now(),
    }

    if (statusResult.ok) {
      const statusLines = statusResult.stdout.split(/\r?\n/).filter(line => line !== '')
      const head = statusLines.find(line => line.startsWith('## '))
      const rows = statusLines.filter(line => !line.startsWith('## '))
      git.dirty = rows.length
      for (const line of rows) {
        if (line.startsWith('??')) {
          git.untracked += 1
          continue
        }
        const x = line[0]
        const y = line[1]
        if (x !== undefined && x !== ' ' && x !== '?') git.staged += 1
        if (y !== undefined && y !== ' ' && y !== '?') git.modified += 1
        if (x === 'D' || y === 'D') git.deleted += 1
      }
      if (head !== undefined) {
        const value = head.slice(3).trim()
        if (value.startsWith('No commits yet on ')) {
          git.branch = value.slice('No commits yet on '.length).trim()
        } else if (value.startsWith('HEAD (no branch)')) {
          git.detached = true
        } else {
          const local = value.split('...')[0].split(' ')[0]
          if (local !== '') git.branch = local
        }
        const ahead = /\[ahead (\d+)(?:, behind (\d+))?\]/.exec(value)
        const behind = /\[behind (\d+)(?:, ahead (\d+))?\]/.exec(value)
        if (ahead !== null) {
          git.ahead = Number(ahead[1])
          git.behind = ahead[2] === undefined ? 0 : Number(ahead[2])
        } else if (behind !== null) {
          git.behind = Number(behind[1])
          git.ahead = behind[2] === undefined ? 0 : Number(behind[2])
        }
      }
    } else {
      git.statusError = statusResult.killed ? 'git status timed out' : clip(statusResult.stderr || statusResult.message, 240)
    }

    if (logResult.ok) {
      const parts = logResult.stdout.replace(/\r?\n$/, '').split('\u0000')
      if (parts.length >= 4 && parts[0] !== '') {
        git.lastCommit = {
          short: parts[0],
          subject: parts[1],
          author: parts[2],
          date: parts[3],
        }
      }
    }
    return git
  }

  return (path) => {
    const key = pathKey(path)
    const now = Date.now()
    const cached = cache.get(key)
    if (cached !== undefined) {
      if (cached.promise !== undefined) return cached.promise
      if (now - cached.at < config.gitCacheTtlMs) return Promise.resolve(cached.value)
    }
    const promise = statusOf(path).then((value) => {
      cache.set(key, { at: Date.now(), value, promise: undefined })
      return value
    }).catch((error) => {
      const value = { available: false, repo: false, reason: 'error', error: clip(error), checkedAt: Date.now() }
      cache.set(key, { at: Date.now(), value, promise: undefined })
      return value
    })
    cache.set(key, { at: cached?.at ?? 0, value: cached?.value, promise })
    return promise
  }
}

/* ------------------------------------------------------------------------- */
/* inventory                                                                 */
/* ------------------------------------------------------------------------- */

async function buildInventory(ctx, config, gitInspector) {
  const caps = readMemoryCaps(ctx)
  const plugin = readMemoryPlugin(ctx, caps)
  const domain = memoryDomain(ctx)
  let source = domain === undefined ? 'none' : 'live'
  let data = { facts: [], profiles: new Map(), warnings: [] }
  let cold = { exists: false, filePath: null, error: null }

  if (domain !== undefined) {
    try {
      data = readDomainData(domain)
    } catch (error) {
      source = 'file'
      data = { facts: [], profiles: new Map(), warnings: [`live domain read failed: ${clip(error)}`] }
    }
  }

  if (source !== 'live') {
    cold = await readColdStore()
    if (cold.exists) {
      source = 'file'
      data = { facts: cold.facts, profiles: cold.profiles, warnings: data.warnings }
    } else {
      source = 'none'
    }
  }

  const registry = readRegistry(ctx)
  const allWorkspaces = mergeWorkspaces(registry, data)
  const workspaces = allWorkspaces.slice(0, config.maxWorkspaces)
  await mapLimit(workspaces, 4, async (workspace) => {
    workspace.exists = await directoryExists(workspace.path)
    workspace.git = await gitInspector(workspace.path)
  })

  const totals = {
    workspaces: workspaces.length,
    workspacesWithMemory: workspaces.filter(workspace => (
      workspace.counts.active + workspace.counts.archived + workspace.counts.profileEntries > 0
    )).length,
    facts: 0,
    active: 0,
    archived: 0,
    profileEntries: 0,
    activeByKind: Object.fromEntries(KINDS.map(kind => [kind, 0])),
    archivedByKind: Object.fromEntries(KINDS.map(kind => [kind, 0])),
  }
  for (const workspace of workspaces) {
    totals.facts += workspace.facts.length
    totals.active += workspace.counts.active
    totals.archived += workspace.counts.archived
    totals.profileEntries += workspace.counts.profileEntries
    for (const kind of KINDS) {
      totals.activeByKind[kind] += workspace.counts.activeByKind[kind]
      totals.archivedByKind[kind] += workspace.counts.archivedByKind[kind]
    }
  }

  return {
    ok: true,
    generatedAt: Date.now(),
    source,
    writable: source === 'live' && plugin.enabled !== false,
    memory: {
      plugin,
      domainOpen: domain !== undefined,
      storage: {
        file: cold.filePath,
        coldReadError: cold.error,
        coldExists: cold.exists,
      },
      warnings: data.warnings ?? [],
    },
    workspaces,
    totals,
  }
}

/* ------------------------------------------------------------------------- */
/* action handling                                                           */
/* ------------------------------------------------------------------------- */

function json(body, status = 200) {
  return Response.json(body, { status, headers: NO_STORE })
}

function fail(error) {
  if (error instanceof ApiError) return json({ ok: false, code: error.code, error: error.message }, error.status)
  if (error?.code === 'closed' || error?.code === 'unknown-state') {
    return json({
      ok: false,
      code: 'MEMORY_UNAVAILABLE',
      error: 'the dsh_memory domain is closing or quarantined; retry after the memory plugin reopens it',
    }, 503)
  }
  const message = clip(error instanceof Error ? error.message : String(error))
  return json({ ok: false, code: 'INTERNAL', error: message }, 500)
}

async function readBody(request) {
  let body
  try {
    body = await request.json()
  } catch {
    throw new ApiError(400, 'BAD_JSON', 'request body must be a JSON object')
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'BAD_JSON', 'request body must be a JSON object')
  }
  return body
}

function requireId(value) {
  if (typeof value !== 'string' || value === '' || value.length > 200) {
    throw new ApiError(422, 'INVALID_ID', 'a fact id is required')
  }
  return value
}

function requirePath(value) {
  if (typeof value !== 'string' || value === '' || value.length > 4096) {
    throw new ApiError(422, 'INVALID_WORKSPACE', 'a workspace path is required')
  }
  if (/[\u0000-\u001f]/.test(value) || !(isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value) || value.startsWith('\\\\'))) {
    throw new ApiError(422, 'INVALID_WORKSPACE', 'the workspace path must be absolute and contain no control characters')
  }
  return value
}

function requireKind(value) {
  if (!KIND_SET.has(value)) throw new ApiError(422, 'INVALID_KIND', 'kind must be preference, fact, convention or decision')
  return value
}

function normalizeTags(value) {
  if (!Array.isArray(value)) throw new ApiError(422, 'INVALID_TAGS', 'tags must be an array of strings')
  const tags = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const tag = entry.trim()
    if (tag === '') continue
    if (!tags.includes(tag)) tags.push(tag)
  }
  return tags
}

function tableOf(domain, tableName) {
  try {
    return domain.table(tableName)
  } catch (error) {
    throw new ApiError(503, 'MEMORY_UNAVAILABLE', `the dsh_memory domain could not serve '${tableName}': ${clip(error)}`)
  }
}

async function mutateFact(facts, id, transform) {
  try {
    return await facts.update(id, transform)
  } catch (error) {
    if (error?.code === 'missing-key' || String(error?.message ?? error).includes('missing-key')) {
      throw new ApiError(404, 'NOT_FOUND', `no fact '${id}'`)
    }
    throw error
  }
}

/**
 * Refuse unknown workspaces and return the exact spelling that owns the
 * records. Memory is keyed by exact workspace path (profiles) and exact
 * `workspacePath` (facts), so a normalized variant must never be written.
 */
function assertKnownWorkspace(ctx, domain, workspacePath) {
  const wanted = pathKey(workspacePath)
  for (const record of readRegistry(ctx)) {
    if (pathKey(record.path) === wanted) return record.path
  }
  try {
    for (const [, fact] of domain.table('facts').entries()) {
      if (fact?.workspacePath !== undefined && pathKey(fact.workspacePath) === wanted) return fact.workspacePath
    }
    for (const [key, profile] of domain.table('profiles').entries()) {
      if (pathKey(profile?.workspacePath ?? key) === wanted) return profile?.workspacePath ?? key
    }
  } catch {
    // Fall through to the refusal below.
  }
  throw new ApiError(422, 'UNKNOWN_WORKSPACE', 'the workspace is not registered and holds no memory')
}

/** Resolve an existing profile record together with its authoritative table key. */
function existingProfile(profiles, workspacePath) {
  const exact = profiles.get(workspacePath)
  if (exact !== null && typeof exact === 'object') return { key: workspacePath, record: exact }
  const wanted = pathKey(workspacePath)
  try {
    for (const [key, profile] of profiles.entries()) {
      if (pathKey(profile?.workspacePath ?? key) === wanted) return { key, record: profile }
    }
  } catch {
    // Treat as absent; the caller will create it.
  }
  return undefined
}

async function applyFactEdit(facts, caps, body) {
  const id = requireId(body.id)
  if (body.text === undefined && body.kind === undefined && body.tags === undefined) {
    throw new ApiError(422, 'INVALID_ARGS', 'memory_edit: provide at least one of text, kind, or tags')
  }
  const requestedText = body.text
  if (requestedText !== undefined && typeof requestedText !== 'string') {
    throw new ApiError(422, 'INVALID_TEXT', 'text must be a string')
  }
  const requestedKind = body.kind === undefined ? undefined : requireKind(body.kind)
  const requestedTags = body.tags === undefined ? undefined : normalizeTags(body.tags)
  await mutateFact(facts, id, (value) => {
    const text = requestedText === undefined ? value.text : requestedText
    if (text.trim() === '') throw new ApiError(422, 'INVALID_TEXT', 'fact text must not be empty')
    if ([...text].length > caps.maxFactChars) {
      throw new ApiError(409, 'CAP_EXCEEDED', `fact text is ${[...text].length} characters, over the cap of ${caps.maxFactChars}`)
    }
    return {
      ...value,
      text,
      kind: requestedKind ?? value.kind,
      tags: requestedTags ?? value.tags,
      updatedAt: Date.now(),
    }
  })
}

async function applyFactArchive(facts, body) {
  const id = requireId(body.id)
  await mutateFact(facts, id, (value) => {
    if (value.state === 'archived') throw new ApiError(409, 'ALREADY_ARCHIVED', 'this memory is already archived')
    return { ...value, state: 'archived', updatedAt: Date.now() }
  })
}

async function applyFactUnarchive(facts, caps, body) {
  const id = requireId(body.id)
  await mutateFact(facts, id, (value) => {
    if (value.state !== 'archived') throw new ApiError(409, 'NOT_ARCHIVED', 'this memory is not archived')
    let active = 0
    for (const [, fact] of facts.entries()) {
      if (fact?.workspacePath === value.workspacePath && fact?.state === 'active') active += 1
    }
    if (active >= caps.maxFactsPerWorkspace) {
      throw new ApiError(409, 'CAP_EXCEEDED', `workspace already holds ${caps.maxFactsPerWorkspace} active facts; archive or delete another fact first`)
    }
    return { ...value, state: 'active', updatedAt: Date.now() }
  })
}

async function applyFactDelete(facts, body) {
  const id = requireId(body.id)
  // Validate at the record's write-chain slot. A queued upstream write can
  // still reactivate the record between this update and the delete below; the
  // domain API has no conditional delete, so the window is not removable from
  // this package. The update makes it far narrower and fails closed on the
  // common cases (another tab restoring the record first).
  await mutateFact(facts, id, (value) => {
    if (value.state !== 'archived') {
      throw new ApiError(409, 'NOT_ARCHIVED', 'archive this memory before deleting it permanently')
    }
    return value
  })
  const removed = await facts.delete(id)
  if (!removed) throw new ApiError(404, 'NOT_FOUND', `no fact '${id}'`)
}

function nextProfileEntries(currentEntries, body, caps) {
  const entries = [...currentEntries]
  const index = body.index === undefined ? entries.length : body.index
  if (!Number.isSafeInteger(index) || index < 0) {
    throw new ApiError(422, 'INVALID_INDEX', 'index must be a non-negative integer')
  }
  if (index > entries.length) {
    throw new ApiError(422, 'INVALID_INDEX', `index ${index} is beyond the ${entries.length} profile entries`)
  }
  const text = body.text === undefined ? '' : body.text
  if (typeof text !== 'string') throw new ApiError(422, 'INVALID_TEXT', 'text must be a string')
  if (text.trim() === '') {
    if (index === entries.length) throw new ApiError(422, 'INVALID_INDEX', 'no profile entry exists at the append position')
    entries.splice(index, 1)
  } else {
    entries[index] = text
  }
  if (entries.length > caps.maxProfileEntries) {
    throw new ApiError(409, 'CAP_EXCEEDED', `the workspace profile would hold ${entries.length} entries, over the cap of ${caps.maxProfileEntries}`)
  }
  for (const entry of entries) {
    if (entry.trim() === '') continue
    if ([...entry].length > caps.maxProfileEntryChars) {
      throw new ApiError(409, 'CAP_EXCEEDED', `a profile entry is ${[...entry].length} characters, over the cap of ${caps.maxProfileEntryChars}`)
    }
  }
  return entries
}

async function applyProfileWrite(profiles, caps, body, workspacePath) {
  const existing = existingProfile(profiles, workspacePath)
  if (existing !== undefined) {
    try {
      await profiles.update(existing.key, (current) => ({
        ...current,
        workspacePath: existing.key,
        entries: nextProfileEntries(current.entries, body, caps),
        updatedAt: Date.now(),
      }))
    } catch (error) {
      if (error?.code === 'missing-key' || String(error?.message ?? error).includes('missing-key')) {
        throw new ApiError(404, 'NOT_FOUND', 'this workspace profile vanished before the write landed')
      }
      throw error
    }
    return
  }
  const entries = nextProfileEntries([], body, caps)
  await profiles.put(workspacePath, { workspacePath, entries, updatedAt: Date.now() })
}

async function applyProfileArchive(facts, profiles, body, workspacePath) {
  const existing = existingProfile(profiles, workspacePath)
  if (existing === undefined) throw new ApiError(404, 'NOT_FOUND', 'this workspace has no profile')
  const index = body.index
  if (!Number.isSafeInteger(index) || index < 0) {
    throw new ApiError(422, 'INVALID_INDEX', 'index must be a non-negative integer')
  }
  const currentEntries = existing.record.entries
  if (index >= currentEntries.length) {
    throw new ApiError(422, 'INVALID_INDEX', 'the profile entry does not exist')
  }
  const text = currentEntries[index]
  if (typeof text !== 'string' || text.trim() === '') {
    throw new ApiError(422, 'INVALID_TEXT', 'the profile entry is empty')
  }
  const id = randomUUID()
  const now = Date.now()
  // Keep the text first, then remove it from the profile. A failed profile
  // write deletes the backup so the operation is all-or-nothing in practice.
  await facts.put(id, {
    id,
    workspacePath,
    kind: 'fact',
    text,
    tags: [PROFILE_ARCHIVE_TAG],
    sessionId: 'native-memory-ui:profile-archive',
    seq: 0,
    createdAt: now,
    updatedAt: now,
    state: 'archived',
  })
  try {
    await profiles.update(existing.key, current => {
      const entries = [...current.entries]
      if (index >= entries.length) throw new ApiError(422, 'INVALID_INDEX', 'the profile entry does not exist')
      if (entries[index] !== text) {
        throw new ApiError(409, 'CONFLICT', 'the profile entry changed while it was being archived; reload and retry')
      }
      entries.splice(index, 1)
      return { ...current, workspacePath: existing.key, entries, updatedAt: Date.now() }
    })
  } catch (error) {
    await facts.delete(id).catch(() => {})
    throw error
  }
}

async function applyProfileRestore(facts, profiles, caps, body) {
  const id = requireId(body.id)
  const fact = facts.get(id)
  if (fact === null || typeof fact !== 'object') throw new ApiError(404, 'NOT_FOUND', `no archived profile entry '${id}'`)
  if (fact.state !== 'archived' || !Array.isArray(fact.tags) || !fact.tags.includes(PROFILE_ARCHIVE_TAG)) {
    throw new ApiError(409, 'NOT_PROFILE_ARCHIVE', 'this archived memory is not a workspace-profile entry')
  }
  const text = typeof fact.text === 'string' ? fact.text : ''
  const workspacePath = typeof fact.workspacePath === 'string' ? fact.workspacePath : ''
  if (text.trim() === '' || workspacePath === '') {
    throw new ApiError(422, 'INVALID_RECORD', 'the archived profile entry is incomplete')
  }
  if ([...text].length > caps.maxProfileEntryChars) {
    throw new ApiError(409, 'CAP_EXCEEDED', `the profile entry is over the cap of ${caps.maxProfileEntryChars}`)
  }
  const existing = existingProfile(profiles, workspacePath)
  const now = Date.now()
  if (existing !== undefined) {
    await profiles.update(existing.key, current => {
      const entries = [...current.entries]
      if (entries.length >= caps.maxProfileEntries) {
        throw new ApiError(409, 'CAP_EXCEEDED', `the workspace profile already holds ${caps.maxProfileEntries} entries`)
      }
      entries.push(text)
      return { ...current, workspacePath: existing.key, entries, updatedAt: now }
    })
  } else {
    if (caps.maxProfileEntries < 1) {
      throw new ApiError(409, 'CAP_EXCEEDED', 'the workspace profile cap is 0')
    }
    await profiles.put(workspacePath, { workspacePath, entries: [text], updatedAt: now })
  }
  await facts.delete(id)
}

/**
 * Open the memory domain by asking the memory plugin's own read-only tool to
 * run once through the tool pipeline. The UI must not call storageDomain.open
 * itself (a second open would poison dsh-native-memory's cached open promise),
 * so it borrows a live Agent and invokes `memory_profile` / `memory_recall`;
 * those tools call the plugin's `openDomain()` internally. No turn is logged
 * because no `log` is passed, and the tools append no session events.
 */
async function initializeMemoryDomain(ctx) {
  if (memoryDomain(ctx) !== undefined) return
  const caps = readMemoryCaps(ctx)
  const plugin = readMemoryPlugin(ctx, caps)
  if (plugin.enabled === false) {
    throw new ApiError(409, 'MEMORY_DISABLED', 'dsh-native-memory is disabled; re-enable it before opening the memory store')
  }
  let agents = []
  try {
    const registry = ctx.get('agents')
    if (registry !== null && typeof registry === 'object' && typeof registry.list === 'function') agents = registry.list()
  } catch {
    agents = []
  }
  if (agents.length === 0) {
    throw new ApiError(409, 'NO_LIVE_AGENT', 'open a session in any workspace, then click "Open memory store" again')
  }
  agents = [...agents].sort((left, right) => {
    const leftCwd = left?.session?.header?.cwd
    const rightCwd = right?.session?.header?.cwd
    return (leftCwd === undefined || leftCwd === '' ? 1 : 0) - (rightCwd === undefined || rightCwd === '' ? 1 : 0)
  })
  const tools = ctx.get('tools')
  if (tools === null || typeof tools !== 'object' || typeof tools.execute !== 'function') {
    throw new ApiError(503, 'TOOLS_UNAVAILABLE', 'the tool registry is unavailable; open a session to initialize memory')
  }
  let lastError
  const deadline = Date.now() + 12000
  for (const agent of agents.slice(0, 3)) {
    if (Date.now() > deadline) break
    for (const toolName of ['memory_profile', 'memory_recall']) {
      if (Date.now() > deadline) break
      try {
        await tools.execute({
          calls: [{
            type: 'tool-call',
            id: `native-memory-ui-init-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: toolName,
            arguments: '{}',
          }],
          signal: AbortSignal.timeout(8000),
          agent,
        })
        if (memoryDomain(ctx) !== undefined) return
      } catch (error) {
        lastError = error
      }
    }
  }
  throw new ApiError(
    409,
    'MEMORY_NOT_READY',
    `the memory store did not open${lastError === undefined ? '' : `: ${clip(lastError)}`}`,
  )
}

async function handleAction(ctx, config, gitInspector, request, serialize) {
  try {
    if (request.method !== 'POST') throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'POST is required')
    const body = await readBody(request)
    const action = typeof body.action === 'string' ? body.action : ''
    await serialize(async () => {
      const caps = readMemoryCaps(ctx)
      if (readMemoryPlugin(ctx, caps).enabled === false) {
        throw new ApiError(409, 'MEMORY_DISABLED', 'dsh-native-memory is disabled; re-enable it before editing memory')
      }
      if (action === 'memory.init') {
        await initializeMemoryDomain(ctx)
        return
      }
      const domain = memoryDomain(ctx)
      if (domain === undefined) {
        throw new ApiError(
          409,
          'MEMORY_NOT_READY',
          'the dsh_memory domain is not open yet. Start a session in any workspace (or call memory_recall) so dsh-native-memory initializes it, then retry.',
        )
      }

      if (action === 'fact.edit') {
        await applyFactEdit(tableOf(domain, 'facts'), caps, body)
      } else if (action === 'fact.archive') {
        await applyFactArchive(tableOf(domain, 'facts'), body)
      } else if (action === 'fact.unarchive') {
        await applyFactUnarchive(tableOf(domain, 'facts'), caps, body)
      } else if (action === 'fact.delete') {
        await applyFactDelete(tableOf(domain, 'facts'), body)
      } else if (action === 'profile.write') {
        const workspacePath = requirePath(body.workspacePath)
        const canonical = assertKnownWorkspace(ctx, domain, workspacePath)
        await applyProfileWrite(tableOf(domain, 'profiles'), caps, body, canonical)
      } else if (action === 'profile.archive') {
        const workspacePath = requirePath(body.workspacePath)
        const canonical = assertKnownWorkspace(ctx, domain, workspacePath)
        await applyProfileArchive(tableOf(domain, 'facts'), tableOf(domain, 'profiles'), body, canonical)
      } else if (action === 'profile.restore') {
        await applyProfileRestore(tableOf(domain, 'facts'), tableOf(domain, 'profiles'), caps, body)
      } else {
        throw new ApiError(400, 'UNKNOWN_ACTION', `unknown action '${clip(action, 80)}'`)
      }
    })

    const inventory = await buildInventory(ctx, config, gitInspector).catch(error => {
      // The write already landed. Tell the caller instead of turning a
      // successful mutation into a failure; the browser half refreshes.
      return { ok: false, error: clip(error), warning: 'the write landed but the refreshed inventory failed' }
    })
    if (inventory?.ok === false) {
      return json({ ok: true, inventory: null, warning: inventory.warning, detail: inventory.error })
    }
    return json({ ok: true, inventory })
  } catch (error) {
    return fail(error)
  }
}

/* ------------------------------------------------------------------------- */
/* plugin entry                                                              */
/* ------------------------------------------------------------------------- */

/**
 * Register the two authenticated routes. Everything else (UI, dictionaries,
 * sidebar seats) lives in the browser half, so disabling this row removes both
 * halves through the ordinary Cordis effect lifecycle.
 * @param ctx - host plugin context.
 * @param rawConfig - loader row config.
 */
export function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  const gitInspector = createGitInspector(config)
  const fetchRegistry = ctx.connection?.fetch
  if (fetchRegistry === null || typeof fetchRegistry !== 'object' || typeof fetchRegistry.register !== 'function') {
    try {
      ctx.logger('native-memory-ui').warn('connection.fetch is unavailable; the memory UI routes are not mounted')
    } catch {
      // Logging is best effort.
    }
    return
  }
  let actionQueue = Promise.resolve()
  const serialize = (job) => {
    const next = actionQueue.then(job, job)
    actionQueue = next.then(() => undefined, () => undefined)
    return next
  }

  ctx.effect(() => {
    const inventoryDispose = ctx.connection.fetch.register({
      path: INVENTORY_ROUTE,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          return json(await buildInventory(ctx, config, gitInspector))
        } catch (error) {
          return fail(error)
        }
      },
    })
    const actionDispose = ctx.connection.fetch.register({
      path: ACTION_ROUTE,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => handleAction(ctx, config, gitInspector, request, serialize),
    })
    return async () => {
      await inventoryDispose()
      await actionDispose()
    }
  }, 'native-memory-ui: routes')
}
