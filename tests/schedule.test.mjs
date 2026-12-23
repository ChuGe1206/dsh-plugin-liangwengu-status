import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let loadCount = 0;

async function loadPlugin() {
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
      + `?schedule-test=${Date.now()}-${loadCount++}`;
    await import(url);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }

  assert.ok(definition, 'client.js must call window.__ModuleLoader__.load');
  return definition.factory((id) => {
    if (id === 'react') return {};
    throw new Error(`unexpected module request: ${id}`);
  });
}

const plugin = await loadPlugin();
const { statusAt, nextSwitch, formatSwitchTime, formatClock, formatCountdown } = plugin.__internals;

test('工作日只在 09:00–12:00 和 14:00–18:00 处于梁文峰时段', () => {
  const cases = [
    ['2026-12-23T08:59:59+08:00', 'gu'],
    ['2026-12-23T09:00:00+08:00', 'feng'],
    ['2026-12-23T11:59:59+08:00', 'feng'],
    ['2026-12-23T12:00:00+08:00', 'gu'],
    ['2026-12-23T13:59:59+08:00', 'gu'],
    ['2026-12-23T14:00:00+08:00', 'feng'],
    ['2026-12-23T17:59:59+08:00', 'feng'],
    ['2026-12-23T18:00:00+08:00', 'gu'],
    ['2026-12-23T23:59:59+08:00', 'gu'],
  ];

  for (const [time, expected] of cases) {
    assert.equal(statusAt(Date.parse(time)).kind, expected, time);
  }
});

test('周末全天为梁文谷时段', () => {
  assert.equal(statusAt(Date.parse('2026-12-26T10:00:00+08:00')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-12-27T15:00:00+08:00')).kind, 'gu');
});

test('2026 和 2027 年的法定节假日全天为梁文谷时段', () => {
  assert.equal(statusAt(Date.parse('2026-10-01T10:00:00+08:00')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-10-07T15:00:00+08:00')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-10-08T09:00:00+08:00')).kind, 'feng');
  assert.equal(statusAt(Date.parse('2026-02-23T10:00:00+08:00')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-02-24T09:00:00+08:00')).kind, 'feng');
  assert.equal(statusAt(Date.parse('2027-05-04T10:00:00+08:00')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2027-05-06T09:00:00+08:00')).kind, 'feng');
  assert.equal(statusAt(Date.parse('2027-09-15T10:00:00+08:00')).kind, 'gu');
});

test('调休上班的周末仍按周末处理', () => {
  assert.equal(statusAt(Date.parse('2026-01-04T10:00:00+08:00')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-02-14T10:00:00+08:00')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-02-28T10:00:00+08:00')).kind, 'gu');
  assert.equal(nextSwitch(Date.parse('2026-02-14T10:00:00+08:00')).at,
    Date.parse('2026-02-24T09:00:00+08:00'));
});

test('下一次切换指向正确的整点和目标时段', () => {
  const cases = [
    ['2026-12-23T17:21:44+08:00', '2026-12-23T18:00:00+08:00', 'gu'],
    ['2026-12-23T08:59:59+08:00', '2026-12-23T09:00:00+08:00', 'feng'],
    ['2026-12-23T09:00:00+08:00', '2026-12-23T12:00:00+08:00', 'gu'],
    ['2026-12-23T12:00:00+08:00', '2026-12-23T14:00:00+08:00', 'feng'],
    ['2026-12-23T14:00:00+08:00', '2026-12-23T18:00:00+08:00', 'gu'],
    ['2026-12-23T18:00:00+08:00', '2026-12-24T09:00:00+08:00', 'feng'],
    ['2026-12-25T18:00:00+08:00', '2026-12-28T09:00:00+08:00', 'feng'],
    ['2026-12-26T10:00:00+08:00', '2026-12-28T09:00:00+08:00', 'feng'],
    ['2026-10-01T10:00:00+08:00', '2026-10-08T09:00:00+08:00', 'feng'],
    ['2027-05-04T10:00:00+08:00', '2027-05-06T09:00:00+08:00', 'feng'],
  ];

  for (const [now, expectedAt, expectedKind] of cases) {
    const next = nextSwitch(Date.parse(now));
    assert.equal(next.at, Date.parse(expectedAt), now);
    assert.equal(next.kind, expectedKind, now);
  }
});

test('同一时刻的 UTC 输入仍按北京时间判定', () => {
  assert.equal(statusAt(Date.parse('2026-12-23T01:21:44Z')).kind, 'feng');
  assert.equal(statusAt(Date.parse('2026-12-23T14:30:00Z')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-12-23T16:30:00Z')).kind, 'gu');
  assert.equal(statusAt(Date.parse('2026-12-24T01:00:00Z')).kind, 'feng');
});

test('未收录的年份按普通工作日处理', () => {
  assert.equal(statusAt(Date.parse('2028-01-05T10:00:00+08:00')).kind, 'feng');
  assert.equal(statusAt(Date.parse('2028-01-01T10:00:00+08:00')).kind, 'gu');
});

test('切换时间格式同时支持中文和英文', () => {
  const at = Date.parse('2026-12-23T18:00:00+08:00');
  assert.equal(formatSwitchTime(at, 'zh'), '12月23日 周三 18:00');
  assert.equal(formatSwitchTime(at, 'en'), 'Wed, Dec 23, 18:00');
});

test('当前时刻按北京时间显示到秒，与输入时区无关', () => {
  assert.equal(formatClock(Date.parse('2026-12-23T17:42:08+08:00')), '17:42:08');
  assert.equal(formatClock(Date.parse('2026-12-23T17:42:08.900+08:00')), '17:42:08');
  assert.equal(formatClock(Date.parse('2026-12-23T09:05:00Z')), '17:05:00');
  assert.equal(formatClock(Date.parse('2026-12-23T16:00:00Z')), '00:00:00');
});

test('切换倒计时使用向上取整的完整秒数，并支持超过 24 小时', () => {
  assert.equal(
    formatCountdown(Date.parse('2026-12-23T18:00:00+08:00'), Date.parse('2026-12-23T17:42:08+08:00')),
    '00:17:52',
  );
  assert.equal(
    formatCountdown(Date.parse('2026-12-23T18:00:00+08:00'), Date.parse('2026-12-23T17:59:59.001+08:00')),
    '00:00:01',
  );
  assert.equal(
    formatCountdown(Date.parse('2026-12-23T18:00:00+08:00'), Date.parse('2026-12-23T18:00:00+08:00')),
    '00:00:00',
  );
  assert.equal(
    formatCountdown(Date.parse('2026-12-24T18:00:00+08:00'), Date.parse('2026-12-23T17:42:08+08:00')),
    '24:17:52',
  );
  assert.equal(
    formatCountdown(Date.parse('2026-12-23T17:00:00+08:00'), Date.parse('2026-12-23T18:00:00+08:00')),
    '00:00:00',
  );
});

test('倒计时每秒刷新', () => {
  assert.equal(plugin.__internals.TICK_MS, 1000);
});
