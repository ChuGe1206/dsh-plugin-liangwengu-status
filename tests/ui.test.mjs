import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let loadCount = 0;

async function loadPluginWithReact() {
  let definition;
  const previousWindow = globalThis.window;
  globalThis.window = {
    __ModuleLoader__: {
      load(value) {
        definition = value;
      },
    },
  };

  try {
    const url = pathToFileURL(path.join(here, '..', 'client.js')).href
      + `?ui-test=${Date.now()}-${loadCount++}`;
    await import(url);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }

  assert.ok(definition, 'client.js must call window.__ModuleLoader__.load');
  const fakeReact = {
    Fragment: 'Fragment',
    createElement(type, props, ...children) {
      return { type, props: { ...(props ?? {}), children: children.flat() } };
    },
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}];
    },
    useEffect() {},
  };

  return definition.factory((id) => {
    if (id === 'react') return fakeReact;
    throw new Error(`unexpected module request: ${id}`);
  });
}

const plugin = await loadPluginWithReact();

test('两个头像都是 64×64 的原创 SVG，并具有不同的主题和关键道具', () => {
  const { portrait } = plugin.__internals;
  const feng = portrait('feng');
  const gu = portrait('gu');

  for (const [kind, tree] of [['feng', feng], ['gu', gu]]) {
    assert.equal(tree.type, 'svg');
    assert.equal(tree.props.viewBox, '0 0 64 64');
    assert.equal(tree.props['data-portrait'], kind);
    assert.equal(tree.props['aria-hidden'], 'true');
  }

  const fengJson = JSON.stringify(feng);
  const guJson = JSON.stringify(gu);
  assert.match(fengJson, /lwg-sun/);
  assert.match(fengJson, /#FFE1A6/);
  assert.match(guJson, /lwg-moon/);
  assert.match(guJson, /lwg-cup/);
  assert.match(guJson, /lwg-steam/);
  assert.match(guJson, /#CFEAF0/);
  assert.notEqual(fengJson, guJson);

  for (const json of [fengJson, guJson]) {
    assert.match(json, /lwg-face/);
    assert.match(json, /lwg-hair/);
    assert.match(json, /lwg-glasses/);
  }
});

test('头像内的圆形装饰不会溢出背景圆和描边', () => {
  const { portrait } = plugin.__internals;

  for (const kind of ['feng', 'gu']) {
    const violations = [];
    const visit = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'circle') {
        const { cx, cy, r = 0, strokeWidth = 0 } = node.props;
        const distance = Math.hypot(cx - 32, cy - 32) + r + strokeWidth / 2;
        if (distance > 31.15) violations.push({ kind, cx, cy, r, distance });
      }
      if (node.type === 'ellipse') {
        const { cx, cy, rx, ry, strokeWidth = 0 } = node.props;
        const distance = Math.hypot(cx - 32, cy - 32) + Math.max(rx, ry) + strokeWidth / 2;
        if (distance > 31.15) violations.push({ kind, cx, cy, rx, ry, distance });
      }
      for (const child of node.props?.children ?? []) visit(child);
    };
    visit(portrait(kind));
    assert.deepEqual(violations, [], `${kind} portrait has overflowing circles`);
  }
});

test('apply 注册右上角插槽与双语文字', () => {
  let injectedKey = '';
  const registrations = [];
  const dictionaries = {};
  let activeLocale = 'zh';

  const ctx = {
    effect(callback) {
      return callback();
    },
    locale: {
      getLocale() {
        return { active: activeLocale };
      },
      subscribe() {
        return () => {};
      },
      register(namespace, dicts) {
        dictionaries[namespace] = dicts;
        return () => {};
      },
      bind(namespace) {
        return (key) => dictionaries[namespace]?.[activeLocale]?.[key] ?? key;
      },
    },
    slots: {
      inject(key, callback) {
        injectedKey = key;
        return callback();
      },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
    },
  };

  plugin.apply(ctx);

  assert.equal(injectedKey, 'conversation.session.header.utilities');
  assert.equal(registrations.length, 1);
  assert.deepEqual(
    {
      name: registrations[0].options.name,
      id: registrations[0].options.id,
      order: registrations[0].options.order,
    },
    {
      name: 'conversation.session.header.utilities',
      id: 'liangwengu-status',
      order: 5,
    },
  );
  assert.equal(typeof registrations[0].component, 'function');

  assert.equal(registrations[0].options.label(), '梁文峰 / 梁文谷时段');
  activeLocale = 'en';
  assert.equal(registrations[0].options.label(), 'Liang Wenfeng / Liang Wengu hours');

  const expectedKeys = ['slotLabel', 'status.feng', 'status.gu', 'tooltip', 'aria.current'];
  for (const locale of ['zh', 'en']) {
    const dict = dictionaries.liangwengu?.[locale];
    assert.ok(dict, `missing ${locale} dictionary`);
    for (const key of expectedKeys) {
      assert.equal(typeof dict[key], 'string', `${locale}.${key}`);
      assert.ok(dict[key].length > 0, `${locale}.${key} must not be empty`);
    }
  }

  const now = Date.parse('2026-12-23T17:21:44+08:00');
  activeLocale = 'zh';
  const zh = plugin.__internals.textsFor(now, 'zh', ctx.locale.bind('liangwengu'));
  assert.equal(zh.kind, 'feng');
  assert.equal(zh.status, '梁文峰时段');
  assert.equal(zh.tooltip, '当前：梁文峰时段 · 下次切换：12月23日 周三 18:00 → 梁文谷时段');
  assert.equal(zh.aria, '当前是梁文峰时段。下次切换：12月23日 周三 18:00，切换到梁文谷时段。');

  activeLocale = 'en';
  const en = plugin.__internals.textsFor(now, 'en', ctx.locale.bind('liangwengu'));
  assert.equal(en.kind, 'feng');
  assert.equal(en.status, 'Liang Wenfeng hours');
  assert.equal(en.tooltip, 'Now: Liang Wenfeng hours · Next switch: Wed, Dec 23, 18:00 → Liang Wengu hours');
  assert.equal(en.aria, 'Current period: Liang Wenfeng hours. Next switch: Wed, Dec 23, 18:00, to Liang Wengu hours.');

  for (const copy of [zh, en]) {
    assert.doesNotMatch(copy.tooltip, /\{[^}]+\}/);
    assert.doesNotMatch(copy.aria, /\{[^}]+\}/);
  }

  activeLocale = 'zh';
  const rendered = registrations[0].component();
  assert.equal(rendered.type, 'Fragment');
  const [styleElement, badge] = rendered.props.children;
  assert.equal(styleElement.type, 'style');
  assert.match(styleElement.props.children.join(''), /prefers-reduced-motion/);
  assert.equal(badge.type, 'span');
  assert.equal(badge.props.role, 'status');
  assert.match(badge.props.title, /^当前：梁文(?:峰|谷)时段 · 下次切换：/);
  assert.match(badge.props['aria-label'], /^当前是梁文(?:峰|谷)时段。下次切换：/);
  const [portraitSlot, label] = badge.props.children;
  assert.equal(portraitSlot.props.className, 'lwg-badge__portrait');
  const portraitElement = portraitSlot.props.children[0];
  assert.equal(portraitElement.type, 'svg');
  assert.equal(
    portraitElement.props['data-portrait'],
    badge.props['data-liangwengu-status'],
  );
  assert.equal(label.props['aria-hidden'], 'true');
  assert.equal(
    label.props.children[0],
    badge.props['data-liangwengu-status'] === 'feng' ? '梁文峰时段' : '梁文谷时段',
  );
});
