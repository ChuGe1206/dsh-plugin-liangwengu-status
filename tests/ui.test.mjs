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
    __stateOverrides: [],
    __stateIndex: 0,
    resetHooks() {
      this.__stateOverrides = [];
      this.__stateIndex = 0;
    },
    createElement(type, props, ...children) {
      return {
        type,
        props: {
          ...(props ?? {}),
          children: children.flat().filter((child) => child !== null && child !== undefined && child !== false),
        },
      };
    },
    useState(initial) {
      const index = fakeReact.__stateIndex++;
      const override = fakeReact.__stateOverrides[index];
      const value = override !== undefined
        ? override
        : (typeof initial === 'function' ? initial() : initial);
      return [value, () => {}];
    },
    useEffect() {},
    useRef(initial) {
      return { current: initial ?? null };
    },
    useId() {
      return ':r1:';
    },
  };

  const plugin = definition.factory((id) => {
    if (id === 'react') return fakeReact;
    throw new Error(`unexpected module request: ${id}`);
  });
  return { plugin, fakeReact };
}

const { plugin, fakeReact } = await loadPluginWithReact();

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

  const expectedKeys = [
    'slotLabel',
    'name.feng',
    'name.gu',
    'status.feng',
    'status.gu',
    'tooltip',
    'aria.current',
    'hint.feng',
    'hint.gu',
    'hint.beijing',
    'nextSwitch',
    'clock',
    'countdown',
    'countdownShort',
    'aria.status',
  ];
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
  assert.equal(zh.badgeLabel, '梁文峰');
  assert.equal(zh.time, '17:21:44');
  assert.equal(zh.countdown, '00:38:16');
  assert.equal(zh.clockLine, '当前时间：17:21:44');
  assert.equal(zh.countdownLine, '距切换：00:38:16');
  assert.equal(zh.announcement, '当前是梁文峰时段。');
  assert.equal(
    zh.tooltip,
    '当前时间 17:21:44 · 距离梁文谷时段还有 00:38:16',
  );
  assert.equal(
    zh.aria,
    '北京时间17:21:44，当前是梁文峰时段。距离梁文谷时段还有00:38:16，切换时间：12月23日 周三 18:00。',
  );

  activeLocale = 'en';
  const en = plugin.__internals.textsFor(now, 'en', ctx.locale.bind('liangwengu'));
  assert.equal(en.kind, 'feng');
  assert.equal(en.status, 'Liang Wenfeng hours');
  assert.equal(en.badgeLabel, 'Liang Wenfeng');
  assert.equal(en.time, '17:21:44');
  assert.equal(en.countdown, '00:38:16');
  assert.equal(en.clockLine, 'Current time: 17:21:44');
  assert.equal(en.countdownLine, 'Switch in: 00:38:16');
  assert.equal(en.announcement, 'Current period: Liang Wenfeng hours.');
  assert.equal(
    en.tooltip,
    'Current time 17:21:44 · Next switch in 00:38:16 → Liang Wengu hours',
  );
  assert.equal(
    en.aria,
    'Beijing time 17:21:44. Current period: Liang Wenfeng hours. Next switch in 00:38:16 → Liang Wengu hours, at Wed, Dec 23, 18:00.',
  );

  for (const copy of [zh, en]) {
    assert.doesNotMatch(copy.tooltip, /\{[^}]+\}/);
    assert.doesNotMatch(copy.aria, /\{[^}]+\}/);
    assert.doesNotMatch(copy.nextLine, /\{[^}]+\}/);
    assert.doesNotMatch(copy.clockLine, /\{[^}]+\}/);
    assert.doesNotMatch(copy.countdownLine, /\{[^}]+\}/);
  }

  activeLocale = 'zh';
  fakeReact.resetHooks();
  fakeReact.__stateOverrides = [now, 'zh', false];
  const fakeProps = { useDocumentPortal: () => 'Portal' };
  const rendered = registrations[0].component(fakeProps);
  assert.equal(rendered.type, 'Fragment');
  const [styleElement, badge, liveRegion] = rendered.props.children;
  assert.equal(styleElement.type, 'style');
  const css = styleElement.props.children.join('');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /@container \(max-width: 820px\)[\s\S]*?\.lwg-badge__countdown\s*\{\s*display:\s*none;/);
  assert.match(css, /@container \(max-width: 660px\)[\s\S]*?\.lwg-badge__metrics\s*\{\s*display:\s*none;/);
  assert.match(css, /@container \(max-width: 540px\)[\s\S]*?\.lwg-badge__label\s*\{\s*display:\s*none;/);
  assert.match(css, /\.lwg-badge__metrics\s*\{[^}]*color:\s*var\(--dsw-alias-label-primary\)/);
  assert.match(css, /\.lwg-popover__hint\s*\{[^}]*color:\s*var\(--dsw-alias-label-primary\)/);
  assert.match(css, /\.lwg-popover__clock\s*\{[^}]*color:\s*var\(--dsw-alias-label-primary\)/);
  assert.equal(badge.type, 'button');
  assert.equal(badge.props.type, 'button');
  assert.equal(typeof badge.props.onClick, 'function');
  assert.equal(typeof badge.props.onBlur, 'function');
  assert.equal(typeof badge.props.onKeyDown, 'function');
  assert.equal(badge.props['aria-expanded'], false);
  assert.equal(typeof badge.props['aria-controls'], 'string');
  assert.equal(badge.props.title, '当前时间 17:21:44 · 距离梁文谷时段还有 00:38:16');
  assert.match(badge.props['aria-label'], /^北京时间17:21:44，当前是梁文峰时段。/);
  const [portraitSlot, label, metrics] = badge.props.children;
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
    badge.props['data-liangwengu-status'] === 'feng' ? '梁文峰' : '梁文谷',
  );
  assert.equal(metrics.props.className, 'lwg-badge__metrics');
  assert.equal(metrics.props['aria-hidden'], 'true');
  const [clockSlot, countdownSlot] = metrics.props.children;
  assert.equal(clockSlot.props.className, 'lwg-badge__clock');
  assert.equal(clockSlot.props.children[0], '17:21:44');
  assert.equal(countdownSlot.props.className, 'lwg-badge__countdown');
  assert.equal(countdownSlot.props.children[0], '距切换 00:38:16');
  assert.equal(liveRegion.props['aria-live'], 'polite');
  assert.equal(liveRegion.props.children[0], '当前是梁文峰时段。');

  fakeReact.resetHooks();
  fakeReact.__stateOverrides = [now, 'zh', true];
  const opened = registrations[0].component(fakeProps);
  const portal = opened.props.children.find((child) => child?.type === 'Portal');
  assert.ok(portal, 'opened badge must render its hint through the document portal');
  const popover = portal.props.children[0];
  assert.equal(popover.props.role, 'tooltip');
  assert.equal(popover.props.id, badge.props['aria-controls']);
  assert.match(popover.props.style.positionAnchor, /^--lwg-/);
  assert.equal(popover.props.style.positionAnchor, badge.props.style.anchorName);
  const [title, hint, clockLine, countdownLine, nextLine] = popover.props.children;
  assert.equal(title.props.children[0], '梁文峰时段');
  assert.equal(hint.props.children[0], '高峰时段 · 北京时间');
  assert.equal(clockLine.props.children[0], '当前时间：17:21:44');
  assert.equal(countdownLine.props.children[0], '距切换：00:38:16');
  assert.equal(nextLine.props.children[0], '下次切换：12月23日 周三 18:00 → 梁文谷时段');
});
