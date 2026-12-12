import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { apply } = await import('../index.js')

function makeFact(overrides = {}) {
  return {
    id: 'f1',
    workspacePath: 'C:\\work\\demo',
    kind: 'fact',
    text: 'hello memory',
    tags: ['alpha'],
    sessionId: 'session-1',
    seq: 3,
    createdAt: 1000,
    updatedAt: 2000,
    state: 'active',
    ...overrides,
  }
}

class FakeTable {
  constructor(records = {}) {
    this.records = new Map(Object.entries(records).map(([key, value]) => [key, structuredClone(value)]))
  }
  get(key) { return this.records.get(key) }
  entries() { return this.records.entries() }
  keys() { return this.records.keys() }
  get size() { return this.records.size }
  async put(key, value) { this.records.set(key, structuredClone(value)) }
  async delete(key) { return this.records.delete(key) }
  async update(key, fn) {
    if (!this.records.has(key)) {
      const error = new Error("domain 'dsh_memory' table 'facts' has no record '" + key + "' to update")
      error.code = 'missing-key'
      throw error
    }
    const next = fn(structuredClone(this.records.get(key)))
    this.records.set(key, structuredClone(next))
    return next
  }
}

function makeContext({ domain, domainRef, registry, memoryConfig, entries, agents, tools } = {}) {
  const routes = new Map()
  const effects = []
  const state = domainRef ?? { value: domain }
  const facility = {
    opened: false,
    open() {
      facility.opened = true
      throw new Error('the UI must never open the memory domain')
    },
    get(name) { return name === 'dsh_memory' ? state.value : undefined },
  }
  const loader = {
    ...(entries !== undefined ? { entries: () => entries[Symbol.iterator]() } : {}),
    resolve(name) {
      if (name !== 'dsh-native-memory') throw new Error(`unknown entry ${name}`)
      return { options: { config: memoryConfig ?? {} }, disabled: false }
    },
  }
  const ctx = {
    logger() { return { info() {}, warn() {}, error() {} } },
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
    },
    get(name) {
      if (name === 'storageDomain') return facility
      if (name === 'workspaceRegistry') return registry ?? { list: () => [] }
      if (name === 'loader') return loader
      if (name === 'agents') return agents
      if (name === 'tools') return tools
      return undefined
    },
    connection: {
      fetch: {
        register(route) {
          routes.set(`${route.methods[0]} ${route.path}`, route)
          return async () => {}
        },
      },
    },
  }
  return { ctx, routes, facility, state }
}

function makeDomain() {
  const facts = new FakeTable({
    f1: makeFact(),
    f2: makeFact({ id: 'f2', text: 'archived memory', state: 'archived', updatedAt: 1500 }),
  })
  const profiles = new FakeTable({
    'C:\\work\\demo': {
      workspacePath: 'C:\\work\\demo',
      entries: ['profile one'],
      updatedAt: 3000,
    },
  })
  return {
    name: 'dsh_memory',
    table(name) {
      if (name === 'facts') return facts
      if (name === 'profiles') return profiles
      throw new Error(`unknown table ${name}`)
    },
  }
}

function makeConfig() {
  return {
    gitExecutable: 'definitely-not-a-real-git-binary',
    gitTimeoutMs: 800,
    gitCacheTtlMs: 1000,
    maxWorkspaces: 10,
  }
}

function postBody(payload) {
  return new Request('http://localhost/api/dsh-native-memory-ui/action', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

test('inventory reads the already-open domain through get() and reports workspaces', async () => {
  const domain = makeDomain()
  const registry = { list: () => [{ id: 'w1', path: 'C:\\work\\demo', title: 'Demo', createdAt: '2026-01-01' }] }
  const { ctx, routes, facility } = makeContext({ domain, registry })
  apply(ctx, makeConfig())
  const route = routes.get('GET /api/dsh-native-memory-ui/inventory')
  assert.ok(route)
  const response = await route.fetch(new Request('http://localhost/api/dsh-native-memory-ui/inventory'))
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.ok, true)
  assert.equal(body.source, 'live')
  assert.equal(body.writable, true)
  assert.equal(body.memory.domainOpen, true)
  assert.equal(body.memory.plugin.installed, true)
  assert.equal(body.workspaces.length, 1)
  const workspace = body.workspaces[0]
  assert.equal(workspace.title, 'Demo')
  assert.equal(workspace.counts.active, 1)
  assert.equal(workspace.counts.archived, 1)
  assert.equal(workspace.counts.profileEntries, 1)
  assert.equal(workspace.profile.entries[0], 'profile one')
  assert.equal(workspace.git.repo, false)
  assert.equal(body.totals.active, 1)
  assert.equal(body.totals.archived, 1)
  assert.equal(facility.opened, false, 'the plugin must never open the memory domain')
})

test('fact edit, archive, unarchive and permanent delete follow the state guards', async () => {
  const domain = makeDomain()
  const registry = { list: () => [{ id: 'w1', path: 'C:\\work\\demo', title: 'Demo', createdAt: '2026-01-01' }] }
  const { ctx, routes } = makeContext({ domain, registry })
  apply(ctx, makeConfig())
  const route = routes.get('POST /api/dsh-native-memory-ui/action')

  let response = await route.fetch(postBody({ action: 'fact.edit', id: 'f1', text: 'edited text', kind: 'decision', tags: ['beta'] }))
  let body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(domain.table('facts').get('f1').text, 'edited text')
  assert.equal(domain.table('facts').get('f1').kind, 'decision')
  assert.deepEqual(domain.table('facts').get('f1').tags, ['beta'])
  assert.equal(body.inventory.workspaces[0].facts.find(fact => fact.id === 'f1').text, 'edited text')

  response = await route.fetch(postBody({ action: 'fact.delete', id: 'f1' }))
  assert.equal(response.status, 409)
  body = await response.json()
  assert.equal(body.code, 'NOT_ARCHIVED')

  response = await route.fetch(postBody({ action: 'fact.archive', id: 'f1' }))
  assert.equal(response.status, 200)
  assert.equal(domain.table('facts').get('f1').state, 'archived')

  response = await route.fetch(postBody({ action: 'fact.unarchive', id: 'f1' }))
  assert.equal(response.status, 200)
  assert.equal(domain.table('facts').get('f1').state, 'active')

  response = await route.fetch(postBody({ action: 'fact.archive', id: 'f1' }))
  assert.equal(response.status, 200)
  response = await route.fetch(postBody({ action: 'fact.delete', id: 'f1' }))
  assert.equal(response.status, 200)
  assert.equal(domain.table('facts').get('f1'), undefined)
  assert.equal(domain.table('facts').get('f2').state, 'archived')
})

test('fact edit enforces the memory plugin text cap', async () => {
  const domain = makeDomain()
  const { ctx, routes } = makeContext({ domain, memoryConfig: { maxFactChars: 50 } })
  apply(ctx, makeConfig())
  const route = routes.get('POST /api/dsh-native-memory-ui/action')
  const response = await route.fetch(postBody({ action: 'fact.edit', id: 'f2', text: 'x'.repeat(60) }))
  assert.equal(response.status, 409)
  const body = await response.json()
  assert.equal(body.code, 'CAP_EXCEEDED')
  assert.equal(domain.table('facts').get('f2').text, 'archived memory')
})

test('profile writes and archives are workspace-scoped and cap-checked', async () => {
  const domain = makeDomain()
  const registry = { list: () => [{ id: 'w1', path: 'C:\\work\\demo', title: 'Demo', createdAt: '2026-01-01' }] }
  const { ctx, routes } = makeContext({
    domain,
    registry,
    memoryConfig: { maxProfileEntries: 2, maxProfileEntryChars: 20 },
  })
  apply(ctx, makeConfig())
  const route = routes.get('POST /api/dsh-native-memory-ui/action')
  const facts = domain.table('facts')

  let response = await route.fetch(postBody({ action: 'profile.write', workspacePath: 'C:\\work\\demo', index: 1, text: 'profile two' }))
  assert.equal(response.status, 200)
  assert.deepEqual(domain.table('profiles').get('C:\\work\\demo').entries, ['profile one', 'profile two'])

  response = await route.fetch(postBody({ action: 'profile.write', workspacePath: 'C:\\work\\demo', index: 2, text: 'profile three' }))
  assert.equal(response.status, 409)
  assert.equal((await response.json()).code, 'CAP_EXCEEDED')

  response = await route.fetch(postBody({ action: 'profile.archive', workspacePath: 'C:\\work\\demo', index: 0 }))
  assert.equal(response.status, 200)
  assert.deepEqual(domain.table('profiles').get('C:\\work\\demo').entries, ['profile two'])
  let archivedProfile
  for (const [key, fact] of facts.entries()) {
    if (fact.tags.includes('profile-archive')) archivedProfile = { key, fact }
  }
  assert.ok(archivedProfile)
  assert.equal(archivedProfile.fact.state, 'archived')
  assert.equal(archivedProfile.fact.text, 'profile one')

  response = await route.fetch(postBody({ action: 'profile.restore', id: archivedProfile.key }))
  assert.equal(response.status, 200)
  assert.deepEqual(domain.table('profiles').get('C:\\work\\demo').entries, ['profile two', 'profile one'])
  assert.equal(facts.get(archivedProfile.key), undefined)

  response = await route.fetch(postBody({ action: 'profile.write', workspacePath: 'C:\\elsewhere', text: 'nope' }))
  assert.equal(response.status, 422)
  assert.equal((await response.json()).code, 'UNKNOWN_WORKSPACE')

  response = await route.fetch(postBody({ action: 'profile.delete', workspacePath: 'C:\\work\\demo', index: 0 }))
  assert.equal(response.status, 400)
  assert.equal((await response.json()).code, 'UNKNOWN_ACTION')
})

test('workspace Git state is reported for a real repository', async () => {
  let git = null
  for (const candidate of ['git', 'C:\\Program Files\\Git\\cmd\\git.exe', '/usr/bin/git']) {
    try {
      execFileSync(candidate, ['--version'], { stdio: 'ignore' })
      git = candidate
      break
    } catch {
      // Try the next candidate.
    }
  }
  if (git === null) return

  const home = await mkdtemp(join(tmpdir(), 'nmu-git-home-'))
  const repo = await mkdtemp(join(tmpdir(), 'nmu-git-repo-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    execFileSync(git, ['init'], { cwd: repo, stdio: 'ignore' })
    await writeFile(join(repo, 'a.txt'), 'hello\n')
    await mkdir(join(home, 'storages'), { recursive: true })
    await writeFile(join(home, 'storages', 'dsh_memory.json'), JSON.stringify({
      unit: { name: 'dsh_memory', version: 1 },
      global: null,
      tables: {
        facts: { cold: makeFact({ id: 'cold', text: 'git test', workspacePath: repo }) },
        profiles: {},
      },
    }))
    const { ctx, routes } = makeContext({ domain: undefined, registry: { list: () => [] } })
    apply(ctx, { gitExecutable: git, gitTimeoutMs: 5000, gitCacheTtlMs: 1000, maxWorkspaces: 10 })
    const response = await routes.get('GET /api/dsh-native-memory-ui/inventory').fetch(
      new Request('http://localhost/api/dsh-native-memory-ui/inventory'),
    )
    const body = await response.json()
    const workspace = body.workspaces[0]
    assert.equal(workspace.git.available, true)
    assert.equal(workspace.git.repo, true)
    assert.ok(workspace.git.branch === 'main' || workspace.git.branch === 'master')
    assert.ok(workspace.git.dirty >= 1)
    assert.ok(workspace.git.untracked >= 1)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
    await rm(repo, { recursive: true, force: true })
  }
})

test('memory.init asks a live agent to run the read-only memory tool and opens the domain', async () => {
  const state = { value: undefined }
  let executed = 0
  const agents = { list: () => [{ session: { header: { cwd: 'C:\\work\\demo' } } }] }
  const tools = {
    async execute(input) {
      executed += 1
      assert.equal(input.calls[0].name, 'memory_profile')
      state.value = makeDomain()
      return { results: [], additionalContexts: [], concluded: false }
    },
  }
  const { ctx, routes } = makeContext({ domainRef: state, agents, tools })
  apply(ctx, makeConfig())
  const actionRoute = routes.get('POST /api/dsh-native-memory-ui/action')
  const response = await actionRoute.fetch(postBody({ action: 'memory.init' }))
  assert.equal(response.status, 200)
  assert.equal(executed, 1)
  const body = await response.json()
  assert.equal(body.inventory.source, 'live')
  assert.equal(body.inventory.writable, true)
})

test('actions refuse to run without a live domain and the inventory falls back to a cold snapshot', async () => {
  const home = await mkdtemp(join(tmpdir(), 'nmu-test-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    await mkdir(join(home, 'storages'), { recursive: true })
    await writeFile(join(home, 'storages', 'dsh_memory.json'), JSON.stringify({
      unit: { name: 'dsh_memory', version: 1 },
      global: null,
      tables: {
        facts: { cold: makeFact({ id: 'cold', text: 'from disk', workspacePath: 'C:\\cold' }) },
        profiles: {},
      },
    }))
    const { ctx, routes } = makeContext({ domain: undefined, registry: { list: () => [] } })
    apply(ctx, makeConfig())
    const inventoryRoute = routes.get('GET /api/dsh-native-memory-ui/inventory')
    const response = await inventoryRoute.fetch(new Request('http://localhost/api/dsh-native-memory-ui/inventory'))
    const body = await response.json()
    assert.equal(body.source, 'file')
    assert.equal(body.writable, false)
    assert.equal(body.workspaces.length, 1)
    assert.equal(body.workspaces[0].title, 'cold')
    assert.equal(body.workspaces[0].facts.length, 1)
    assert.equal(body.workspaces[0].facts[0].text, 'from disk')
    assert.equal(body.workspaces[0].counts.active, 1)

    const actionRoute = routes.get('POST /api/dsh-native-memory-ui/action')
    const actionResponse = await actionRoute.fetch(postBody({ action: 'fact.archive', id: 'cold' }))
    assert.equal(actionResponse.status, 409)
    assert.equal((await actionResponse.json()).code, 'MEMORY_NOT_READY')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})

test('a text-only edit preserves every existing tag and unknown fact fields', async () => {
  const domain = makeDomain()
  const tags = Array.from({ length: 60 }, (_, index) => `tag-${index}`)
  domain.table('facts').records.set('f3', makeFact({
    id: 'f3',
    text: 'tag heavy',
    tags,
    kind: 'convention',
    extra: 'keep-me',
  }))
  const { ctx, routes } = makeContext({ domain })
  apply(ctx, makeConfig())
  const route = routes.get('POST /api/dsh-native-memory-ui/action')
  const response = await route.fetch(postBody({ action: 'fact.edit', id: 'f3', text: 'tag heavy edited' }))
  assert.equal(response.status, 200)
  const stored = domain.table('facts').get('f3')
  assert.equal(stored.text, 'tag heavy edited')
  assert.equal(stored.kind, 'convention')
  assert.deepEqual(stored.tags, tags)
  assert.equal(stored.extra, 'keep-me')
})

test('a disabled memory row is read-only and refuses writes', async () => {
  const domain = makeDomain()
  const { ctx, routes } = makeContext({
    domain,
    entries: [{ options: { name: 'dsh-native-memory', config: {} }, disabled: true }],
  })
  apply(ctx, makeConfig())
  const inventory = await (await routes.get('GET /api/dsh-native-memory-ui/inventory').fetch(
    new Request('http://localhost/api/dsh-native-memory-ui/inventory'),
  )).json()
  assert.equal(inventory.writable, false)
  assert.equal(inventory.memory.plugin.enabled, false)
  const response = await routes.get('POST /api/dsh-native-memory-ui/action').fetch(
    postBody({ action: 'fact.archive', id: 'f1' }),
  )
  assert.equal(response.status, 409)
  assert.equal((await response.json()).code, 'MEMORY_DISABLED')
  assert.equal(domain.table('facts').get('f1').state, 'active')
})

test('a missing record maps the real DomainError code to 404', async () => {
  const domain = makeDomain()
  const { ctx, routes } = makeContext({ domain })
  apply(ctx, makeConfig())
  const response = await routes.get('POST /api/dsh-native-memory-ui/action').fetch(
    postBody({ action: 'fact.edit', id: 'does-not-exist', text: 'x' }),
  )
  assert.equal(response.status, 404)
  assert.equal((await response.json()).code, 'NOT_FOUND')
})

test('profile writes resolve a case/slash variant to the existing key and keep unknown fields', async () => {
  const domain = makeDomain()
  const profiles = domain.table('profiles')
  profiles.records.get('C:\\work\\demo').extra = true
  const registry = { list: () => [{ id: 'w1', path: 'C:\\work\\demo', title: 'Demo', createdAt: '2026-01-01' }] }
  const { ctx, routes } = makeContext({ domain, registry })
  apply(ctx, makeConfig())
  const response = await routes.get('POST /api/dsh-native-memory-ui/action').fetch(
    postBody({ action: 'profile.write', workspacePath: 'C:/work/demo', index: 0, text: 'profile updated' }),
  )
  assert.equal(response.status, 200)
  assert.equal(profiles.records.size, 1)
  assert.deepEqual(profiles.get('C:\\work\\demo').entries, ['profile updated'])
  assert.equal(profiles.get('C:\\work\\demo').extra, true)
})
