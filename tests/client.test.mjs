import assert from 'node:assert/strict'
import { test } from 'node:test'

let registration

const fakeReact = {
  Fragment: Symbol('Fragment'),
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children }
  },
  useCallback(fn) { return fn },
  useEffect() {},
  useMemo(fn) { return fn() },
  useRef(value) { return { current: value } },
  useState(value) { return [value, () => {}] },
  useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot() },
}

globalThis.window = {
  __ModuleLoader__: {
    load(value) { registration = value },
  },
}

const styles = []
globalThis.document = {
  documentElement: { lang: 'zh-CN' },
  head: {
    appendChild(node) { styles.push(node) },
  },
  body: { style: {} },
  activeElement: null,
  visibilityState: 'visible',
  createElement(tag) {
    return {
      tag,
      dataset: {},
      textContent: '',
      remove() {},
    }
  },
  addEventListener() {},
  removeEventListener() {},
}

const client = await import('../client.js')
assert.equal(registration.id, '@JSH-BITSAE/dsh-native-memory-ui')
const exports = registration.factory(specifier => {
  if (specifier === 'react') return fakeReact
  throw new Error(`unexpected client import ${specifier}`)
})
assert.equal(typeof exports.apply, 'function')
assert.deepEqual(exports.inject, ['slots', 'locale', 'layout'])

test('client registers one sidebar entry and one main panel', () => {
  const registrations = []
  const selected = []
  let dictionaries = {}
  const locale = {
    register(namespace, value) {
      assert.equal(namespace, 'nativeMemoryUi')
      dictionaries = value
      return () => {}
    },
    bind(namespace) {
      assert.equal(namespace, 'nativeMemoryUi')
      return key => dictionaries.zh?.[key] ?? key
    },
  }
  const slots = {
    inject(_owner, callback) {
      callback()
      return () => {}
    },
    register(options, component) {
      registrations.push({ options, component })
      return () => {}
    },
  }
  const ctx = {
    slots,
    locale,
    layout: { selectPanel(id) { selected.push(id) } },
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') {
        // Keep the disposer exercised but do not unsubscribe mid-test.
        void dispose
      }
    },
  }

  exports.apply(ctx)

  const sidebar = registrations.filter(entry => entry.options.name === 'sidebar.panellist')
  const main = registrations.filter(entry => entry.options.name === 'main')
  assert.equal(sidebar.length, 1)
  assert.equal(main.length, 1)
  assert.equal(sidebar[0].options.id, 'native-memory')
  assert.equal(sidebar[0].options.order, 12)
  assert.equal(main[0].options.key, 'native-memory')
  assert.equal(sidebar[0].options.label(), '记忆')

  const icon = sidebar[0].component({ size: 16, active: false })
  assert.equal(icon.type, 'svg')
  assert.equal(icon.props['data-dsh-panel-entry'], 'native-memory')

  const face = main[0].options.inject()
  assert.equal(typeof face.nmuTranslate, 'function')
  assert.equal(face.nmuTranslate('action.edit'), '编辑')

  assert.equal(styles.length, 1)
  assert.match(styles[0].textContent, /\.nmu-page/)
  assert.match(styles[0].textContent, /nmu-ws/)
})

test('the page renders its loading shell', () => {
  const registrations = []
  let dictionaries = {}
  const ctx = {
    slots: {
      inject(_owner, callback) {
        callback()
        return () => {}
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
    locale: {
      register(namespace, value) {
        dictionaries = value
        return () => {}
      },
      bind() {
        return key => dictionaries.zh?.[key] ?? key
      },
    },
    layout: { selectPanel() {} },
    effect(fn) {
      fn()
    },
  }
  exports.apply(ctx)
  const pages = registrations.filter(entry => entry.options.name === 'main')
  const props = {
    t: key => dictionaries.zh?.[key] ?? key,
    nmuOpenArchive() {},
    nmuOpenMemory() {},
  }
  for (const page of pages) {
    const tree = page.component(props)
    assert.equal(tree.type, 'div')
    assert.equal(tree.props['data-dsh-plugin'], 'native-memory-ui')
    assert.ok(tree.children.length >= 1)
  }
})
