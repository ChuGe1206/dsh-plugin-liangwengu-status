window.__ModuleLoader__.load({
  id: 'dsh-plugin-liangwengu-status',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const MINUTE_MS = 60 * 1000;
    const DAY_MS = 24 * 60 * MINUTE_MS;
    const BEIJING_OFFSET_MS = 8 * 60 * MINUTE_MS;
    const MAX_LOOKAHEAD_MINUTES = 31 * 24 * 60;
    const TICK_MS = 1000;

    // Official days off published by the State Council. Weekends are already
    // off-peak, but keeping the whole range makes the source easy to audit.
    const HOLIDAY_RANGES = Object.freeze([
      ['2026-01-01', '2026-01-03'],
      ['2026-02-15', '2026-02-23'],
      ['2026-04-04', '2026-04-06'],
      ['2026-05-01', '2026-05-05'],
      ['2026-06-19', '2026-06-21'],
      ['2026-09-25', '2026-09-27'],
      ['2026-10-01', '2026-10-07'],
      ['2027-01-01', '2027-01-03'],
      ['2027-02-05', '2027-02-13'],
      ['2027-04-03', '2027-04-05'],
      ['2027-05-01', '2027-05-05'],
      ['2027-06-09', '2027-06-09'],
      ['2027-09-15', '2027-09-15'],
      ['2027-10-01', '2027-10-07'],
    ]);

    function dateKeyFromUtcMs(ms) {
      return new Date(ms).toISOString().slice(0, 10);
    }

    function buildHolidaySet(ranges) {
      const days = new Set();
      for (const [start, end] of ranges) {
        const last = Date.parse(`${end}T00:00:00Z`);
        for (let day = Date.parse(`${start}T00:00:00Z`); day <= last; day += DAY_MS) {
          days.add(dateKeyFromUtcMs(day));
        }
      }
      return days;
    }

    const holidays = buildHolidaySet(HOLIDAY_RANGES);

    function beijingParts(ms) {
      const date = new Date(ms + BEIJING_OFFSET_MS);
      const year = date.getUTCFullYear();
      const month = date.getUTCMonth() + 1;
      const day = date.getUTCDate();
      const hour = date.getUTCHours();
      const minute = date.getUTCMinutes();
      const second = date.getUTCSeconds();
      const weekday = date.getUTCDay();
      return {
        year,
        month,
        day,
        hour,
        minute,
        second,
        weekday,
        minuteOfDay: hour * 60 + minute,
        dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      };
    }

    function isPeakParts(parts) {
      if (parts.weekday === 0 || parts.weekday === 6) return false;
      if (holidays.has(parts.dateKey)) return false;
      return (parts.minuteOfDay >= 9 * 60 && parts.minuteOfDay < 12 * 60)
        || (parts.minuteOfDay >= 14 * 60 && parts.minuteOfDay < 18 * 60);
    }

    function statusAt(ms) {
      if (!Number.isFinite(ms)) throw new TypeError('statusAt requires a finite timestamp');
      const parts = beijingParts(ms);
      return {
        kind: isPeakParts(parts) ? 'feng' : 'gu',
        isHoliday: holidays.has(parts.dateKey),
        dateKey: parts.dateKey,
      };
    }

    function nextSwitch(ms) {
      if (!Number.isFinite(ms)) throw new TypeError('nextSwitch requires a finite timestamp');
      const currentMinute = Math.floor(ms / MINUTE_MS) * MINUTE_MS;
      const currentKind = statusAt(currentMinute).kind;
      for (let offset = 1; offset <= MAX_LOOKAHEAD_MINUTES; offset += 1) {
        const at = currentMinute + offset * MINUTE_MS;
        const next = statusAt(at);
        if (next.kind !== currentKind) return { at, kind: next.kind };
      }
      return null;
    }

    const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const two = (value) => String(value).padStart(2, '0');

    function formatSwitchTime(at, locale) {
      const parts = beijingParts(at);
      const time = `${two(parts.hour)}:${two(parts.minute)}`;
      if (String(locale).toLowerCase().startsWith('zh')) {
        return `${parts.month}月${parts.day}日 ${WEEKDAYS_ZH[parts.weekday]} ${time}`;
      }
      return `${WEEKDAYS_EN[parts.weekday]}, ${MONTHS_EN[parts.month - 1]} ${parts.day}, ${time}`;
    }

    function formatClock(ms) {
      const parts = beijingParts(ms);
      return `${two(parts.hour)}:${two(parts.minute)}:${two(parts.second)}`;
    }

    function formatCountdown(targetMs, nowMs) {
      const totalSeconds = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      return `${String(hours).padStart(2, '0')}:${two(minutes)}:${two(seconds)}`;
    }

    const NAMESPACE = 'liangwengu';
    const DICTIONARIES = {
      zh: {
        slotLabel: '梁文峰 / 梁文谷时段',
        'name.feng': '梁文峰',
        'name.gu': '梁文谷',
        'status.feng': '梁文峰时段',
        'status.gu': '梁文谷时段',
        'aria.status': '当前是{status}。',
        tooltip: '当前时间 {time} · 距离{nextName}时段还有 {countdown}',
        'aria.current': '北京时间{time}，当前是{status}。距离{next}还有{countdown}，切换时间：{when}。',
        'hint.feng': '高峰时段',
        'hint.gu': '空闲时段',
        'hint.beijing': '北京时间',
        nextSwitch: '下次切换：{when} → {next}',
        clock: '当前时间：{time}',
        countdown: '距切换：{countdown}',
        countdownShort: '距切换',
      },
      en: {
        slotLabel: 'Liang Wenfeng / Liang Wengu hours',
        'name.feng': 'Liang Wenfeng',
        'name.gu': 'Liang Wengu',
        'status.feng': 'Liang Wenfeng hours',
        'status.gu': 'Liang Wengu hours',
        'aria.status': 'Current period: {status}.',
        tooltip: 'Current time {time} · Next switch in {countdown} → {next}',
        'aria.current': 'Beijing time {time}. Current period: {status}. Next switch in {countdown} → {next}, at {when}.',
        'hint.feng': 'Peak hours',
        'hint.gu': 'Off-peak hours',
        'hint.beijing': 'Beijing time',
        nextSwitch: 'Next switch: {when} → {next}',
        clock: 'Current time: {time}',
        countdown: 'Switch in: {countdown}',
        countdownShort: 'Switch in',
      },
    };

    function fillTemplate(template, values) {
      return String(template).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
    }

    function labelFor(kind, t) {
      return t(kind === 'feng' ? 'status.feng' : 'status.gu');
    }

    function nameFor(kind, t) {
      return t(kind === 'feng' ? 'name.feng' : 'name.gu');
    }

    function textsFor(nowMs, locale, t) {
      const current = statusAt(nowMs);
      const currentLabel = labelFor(current.kind, t);
      const badgeLabel = nameFor(current.kind, t);
      const announcement = fillTemplate(t('aria.status'), { status: currentLabel });
      const hint = `${t(current.kind === 'feng' ? 'hint.feng' : 'hint.gu')} · ${t('hint.beijing')}`;
      const time = formatClock(nowMs);
      const next = nextSwitch(nowMs);
      const countdown = next ? formatCountdown(next.at, nowMs) : '--:--:--';
      if (!next) {
        return {
          kind: current.kind,
          badgeLabel,
          status: currentLabel,
          tooltip: currentLabel,
          aria: currentLabel,
          announcement,
          hint,
          nextLine: currentLabel,
          time,
          countdown,
          clockLine: fillTemplate(t('clock'), { time }),
          countdownLine: fillTemplate(t('countdown'), { countdown }),
        };
      }
      const values = {
        status: currentLabel,
        nextName: nameFor(next.kind, t),
        time,
        countdown,
        when: formatSwitchTime(next.at, locale),
        next: labelFor(next.kind, t),
      };
      return {
        kind: current.kind,
        badgeLabel,
        status: currentLabel,
        tooltip: fillTemplate(t('tooltip'), values),
        aria: fillTemplate(t('aria.current'), values),
        announcement,
        hint,
        nextLine: fillTemplate(t('nextSwitch'), values),
        time,
        countdown,
        clockLine: fillTemplate(t('clock'), { time }),
        countdownLine: fillTemplate(t('countdown'), { countdown }),
      };
    }

    const SKIN = '#F6C9A5';
    const SKIN_EDGE = '#9B5C3E';
    const HAIR = '#252B35';
    const FRAME = '#1F2630';

    function faceGroup() {
      return h('g', { key: 'face', className: 'lwg-face' },
        h('ellipse', {
          cx: 32, cy: 36, rx: 16, ry: 17,
          fill: SKIN, stroke: SKIN_EDGE, strokeWidth: 1.2,
        }),
        h('circle', {
          cx: 15.5, cy: 37, r: 3.1,
          fill: SKIN, stroke: SKIN_EDGE, strokeWidth: 1.1,
        }),
        h('circle', {
          cx: 48.5, cy: 37, r: 3.1,
          fill: SKIN, stroke: SKIN_EDGE, strokeWidth: 1.1,
        }),
      );
    }

    function glassesGroup() {
      const lens = {
        fill: '#FFFFFF', fillOpacity: 0.34, stroke: FRAME, strokeWidth: 2.2,
      };
      const frame = {
        fill: 'none', stroke: FRAME, strokeWidth: 2.2, strokeLinecap: 'round',
      };
      return h('g', { key: 'glasses', className: 'lwg-glasses' },
        h('rect', { ...lens, x: 17.2, y: 33.2, width: 13.2, height: 10.2, rx: 3.6 }),
        h('rect', { ...lens, x: 33.6, y: 33.2, width: 13.2, height: 10.2, rx: 3.6 }),
        h('path', { ...frame, d: 'M30.4 37.8 Q32 36.3 33.6 37.8' }),
        h('path', { ...frame, d: 'M17.2 37.8 L15.6 37.5' }),
        h('path', { ...frame, d: 'M46.8 37.8 L48.4 37.5' }),
      );
    }

    function fengPortrait() {
      return h('svg', {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: '0 0 64 64',
        width: 26,
        height: 26,
        'aria-hidden': 'true',
        focusable: 'false',
        'data-portrait': 'feng',
        className: 'lwg-portrait lwg-portrait--feng',
        style: { display: 'block' },
      },
      h('circle', {
        key: 'bg', cx: 32, cy: 32, r: 30,
        fill: '#FFE1A6', stroke: '#E89522', strokeWidth: 2.2,
      }),
      h('g', { key: 'sun', className: 'lwg-sun' },
        h('circle', {
          cx: 49, cy: 15.2, r: 4,
          fill: '#FFCC45', stroke: '#E99A15', strokeWidth: 1.1,
        }),
        h('path', {
          d: 'M49 10.4 V9.8 M53.2 15.2 H54.3 M51.5 18.9 L52.2 19.5 M49 20.4 V21',
          fill: 'none', stroke: '#E99A15', strokeWidth: 1.5, strokeLinecap: 'round',
        }),
      ),
      h('path', {
        key: 'shoulders', className: 'lwg-shoulders',
        d: 'M17 56.5 Q21 49 28 49 L36 49 Q43 49 47 56.5 Z',
        fill: '#2D3B52',
      }),
      faceGroup(),
      h('path', {
        key: 'hair',
        className: 'lwg-hair',
        d: 'M15.5 38 C14.7 29 16.3 21.5 20.3 11.5 C21 17.5 23.8 20 25 18.5 C26.5 14.5 28 9 30.2 5.8 C32.3 10.5 33.5 16.2 34.8 20.2 C37.5 16 39.8 11.5 42.4 9 C44 14.4 45.2 18 46.7 19 C48.1 24 49 30 48.5 38 C46 32.5 42 28.5 32 28.5 C22 28.5 18 32.5 15.5 38 Z',
        fill: HAIR,
      }),
      glassesGroup(),
      h('g', { key: 'expression', className: 'lwg-expression' },
        h('path', {
          d: 'M19.5 31 Q23.4 27.8 27 30',
          fill: 'none', stroke: HAIR, strokeWidth: 1.9, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M37 30 Q40.6 27.8 44.5 31',
          fill: 'none', stroke: HAIR, strokeWidth: 1.9, strokeLinecap: 'round',
        }),
        h('circle', { cx: 23.8, cy: 39.3, r: 2.2, fill: '#1D232C' }),
        h('circle', { cx: 40.2, cy: 39.3, r: 2.2, fill: '#1D232C' }),
        h('circle', { cx: 23.1, cy: 38.5, r: 0.75, fill: '#FFFFFF' }),
        h('circle', { cx: 39.5, cy: 38.5, r: 0.75, fill: '#FFFFFF' }),
        h('circle', { cx: 21.2, cy: 45.8, r: 2.3, fill: '#F1916D', fillOpacity: 0.42 }),
        h('circle', { cx: 42.8, cy: 45.8, r: 2.3, fill: '#F1916D', fillOpacity: 0.42 }),
        h('path', {
          d: 'M32.1 40.8 Q31.2 43 32.7 43.5',
          fill: 'none', stroke: '#BC7C59', strokeWidth: 1.25, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M25.7 45.4 Q32 51.6 38.3 45.4 Q32 47.4 25.7 45.4 Z',
          fill: '#7A2D2D', stroke: '#632324', strokeWidth: 1.3, strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M27.3 45.9 Q32 47.8 36.7 45.9 L35.8 47.9 Q32 49 28.2 47.9 Z',
          fill: '#FFF8EA',
        }),
      ),
      h('path', {
        key: 'sparkle',
        className: 'lwg-sparkle',
        d: 'M53 24 L54 22 L55 24 L57 25 L55 26 L54 28 L53 26 L51 25 Z',
        fill: '#FFD34D', stroke: '#E99A15', strokeWidth: 0.6, strokeLinejoin: 'round',
      }),
      );
    }

    function guPortrait() {
      return h('svg', {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: '0 0 64 64',
        width: 26,
        height: 26,
        'aria-hidden': 'true',
        focusable: 'false',
        'data-portrait': 'gu',
        className: 'lwg-portrait lwg-portrait--gu',
        style: { display: 'block' },
      },
      h('circle', {
        key: 'bg', cx: 32, cy: 32, r: 30,
        fill: '#CFEAF0', stroke: '#5195A4', strokeWidth: 2.2,
      }),
      h('g', { key: 'moon', className: 'lwg-moon' },
        h('circle', {
          cx: 47.5, cy: 13.8, r: 4.2,
          fill: '#FFF3C3', stroke: '#D8B963', strokeWidth: 0.9,
        }),
        h('circle', { cx: 48.9, cy: 12.9, r: 2.6, fill: '#CFEAF0' }),
        h('circle', { cx: 42.5, cy: 10.8, r: 0.8, fill: '#FFF9DD' }),
        h('circle', { cx: 51.2, cy: 20.2, r: 0.65, fill: '#FFF9DD' }),
      ),
      h('path', {
        key: 'shoulders', className: 'lwg-shoulders',
        d: 'M17 56.5 Q21 49 28 49 L36 49 Q43 49 47 56.5 Z',
        fill: '#2A5867',
      }),
      faceGroup(),
      h('path', {
        key: 'hair',
        className: 'lwg-hair',
        d: 'M15.5 38 C15 29 17.2 21 22.5 18 C27 15.5 30.2 19 32 23.5 C33.8 19 37 15.5 41.5 18 C46.8 21 49 29 48.5 38 C45.2 33.2 42.4 30.2 39.5 28.5 C36.9 27 34.2 28 32 31.5 C29.8 28 27.1 27 24.5 28.5 C21.6 30.2 18.8 33.2 15.5 38 Z',
        fill: HAIR,
      }),
      glassesGroup(),
      h('g', { key: 'expression', className: 'lwg-expression' },
        h('path', {
          d: 'M19.5 31.2 Q23.4 30.2 27 31',
          fill: 'none', stroke: HAIR, strokeWidth: 1.8, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M37 31 Q40.6 30.2 44.5 31.2',
          fill: 'none', stroke: HAIR, strokeWidth: 1.8, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M21.4 39.2 Q24 41.3 26.6 39.2',
          fill: 'none', stroke: '#1D232C', strokeWidth: 1.8, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M37.4 39.2 Q40 41.3 42.6 39.2',
          fill: 'none', stroke: '#1D232C', strokeWidth: 1.8, strokeLinecap: 'round',
        }),
        h('circle', { cx: 21.2, cy: 45.8, r: 2.3, fill: '#DD8B94', fillOpacity: 0.38 }),
        h('circle', { cx: 42.8, cy: 45.8, r: 2.3, fill: '#DD8B94', fillOpacity: 0.38 }),
        h('path', {
          d: 'M32.1 40.8 Q31.2 43 32.7 43.5',
          fill: 'none', stroke: '#BC7C59', strokeWidth: 1.25, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M29.2 46.7 Q32 48.7 34.8 46.7',
          fill: 'none', stroke: '#74343C', strokeWidth: 1.9, strokeLinecap: 'round',
        }),
      ),
      h('g', { key: 'tea', className: 'lwg-tea' },
        h('g', { className: 'lwg-cup' },
          h('ellipse', {
            cx: 45, cy: 45, rx: 5, ry: 1.35,
            fill: '#FFFBF0', stroke: '#265763', strokeWidth: 1.3,
          }),
          h('path', {
            d: 'M40 45 H50 V51.5 Q50 53.5 48 53.5 H42 Q40 53.5 40 51.5 Z',
            fill: '#FFF5DF', stroke: '#265763', strokeWidth: 1.5, strokeLinejoin: 'round',
          }),
          h('path', {
            d: 'M50 47 H51.8 Q54 47 54 49.2 Q54 51.4 51.8 51.4 H50',
            fill: 'none', stroke: '#265763', strokeWidth: 1.5, strokeLinecap: 'round',
          }),
        ),
        h('g', { className: 'lwg-steam', fill: 'none', strokeLinecap: 'round' },
          h('path', {
            d: 'M43.8 43.6 C42.9 41.9 44.8 41.1 43.9 39.1',
            stroke: '#7AB7C1', strokeWidth: 2.4, strokeOpacity: 0.85,
          }),
          h('path', {
            d: 'M47.2 43.6 C46.3 41.9 48.2 41.1 47.3 39.1',
            stroke: '#7AB7C1', strokeWidth: 2.4, strokeOpacity: 0.85,
          }),
          h('path', {
            d: 'M43.8 43.6 C42.9 41.9 44.8 41.1 43.9 39.1',
            stroke: '#FFFFFF', strokeWidth: 1.2,
          }),
          h('path', {
            d: 'M47.2 43.6 C46.3 41.9 48.2 41.1 47.3 39.1',
            stroke: '#FFFFFF', strokeWidth: 1.2,
          }),
        ),
      ),
      );
    }

    function portrait(kind) {
      return kind === 'feng' ? fengPortrait() : guPortrait();
    }

    const STYLES = `
.lwg-badge {
  appearance: none;
  -webkit-appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 30px;
  margin: 0;
  padding: 2px 10px 2px 2px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  text-align: left;
  white-space: nowrap;
  user-select: none;
  flex: 0 0 auto;
  cursor: pointer;
}
.lwg-badge:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.lwg-badge--feng {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 42%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 14%, var(--dsw-alias-bg-layer-1));
}
.lwg-badge--gu {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1));
}
.lwg-badge__portrait {
  display: inline-flex;
  flex: 0 0 26px;
  width: 26px;
  height: 26px;
  transform-origin: 50% 70%;
  animation: lwg-pop .46s cubic-bezier(.2, .8, .2, 1);
}
.lwg-badge__portrait svg {
  width: 100%;
  height: 100%;
  display: block;
}
.lwg-badge__label {
  letter-spacing: .01em;
}
.lwg-badge__metrics {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 1px;
  padding-left: 7px;
  border-left: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-primary);
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.lwg-badge__clock {
  white-space: nowrap;
}
.lwg-badge__countdown {
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.lwg-badge__countdown::before {
  content: '·';
  margin-right: 5px;
  color: var(--dsw-alias-label-secondary);
  opacity: .55;
}
.lwg-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.lwg-popover {
  position: fixed;
  z-index: 1200;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: max-content;
  max-width: min(320px, calc(100vw - 24px));
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.45;
  white-space: normal;
  top: 56px;
  right: 16px;
  top: calc(anchor(bottom) + 6px);
  right: anchor(right);
}
.lwg-popover--feng {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 48%, var(--dsw-alias-border-l1));
}
.lwg-popover--gu {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, var(--dsw-alias-border-l1));
}
.lwg-popover__title {
  font-weight: 700;
}
.lwg-popover__hint {
  color: var(--dsw-alias-label-primary);
}
.lwg-popover__clock {
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
}
.lwg-popover__countdown {
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.lwg-popover__next {
  font-variant-numeric: tabular-nums;
}
@keyframes lwg-pop {
  0% { transform: scale(.8) rotate(-5deg); }
  55% { transform: scale(1.08) rotate(3deg); }
  100% { transform: scale(1) rotate(0); }
}
@media (prefers-reduced-motion: reduce) {
  .lwg-badge__portrait { animation: none; }
}
@container (max-width: 820px) {
  .lwg-badge__countdown {
    display: none;
  }
}
@container (max-width: 660px) {
  .lwg-badge__metrics {
    display: none;
  }
}
@container (max-width: 540px) {
  .lwg-badge {
    padding-right: 2px;
  }
  .lwg-badge__label {
    display: none;
  }
}
`;

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NAMESPACE, DICTIONARIES));
      const t = ctx.locale.bind(NAMESPACE);

      function LiangwenguBadge(props) {
        const Portal = props.useDocumentPortal();
        const [nowMs, setNowMs] = React.useState(() => Date.now());
        const [locale, setLocale] = React.useState(() => ctx.locale.getLocale().active);
        const [open, setOpen] = React.useState(false);
        const buttonRef = React.useRef(null);
        const panelRef = React.useRef(null);
        const reactId = String(React.useId()).replace(/[^\w-]/g, '');
        const anchorName = `--lwg-${reactId}`;
        const popoverId = `lwg-status-popover-${reactId}`;

        React.useEffect(() => {
          const tick = () => setNowMs(Date.now());
          const timer = setInterval(tick, TICK_MS);
          const onVisibilityChange = () => {
            if (!document.hidden) tick();
          };
          document.addEventListener('visibilitychange', onVisibilityChange);
          window.addEventListener('focus', tick);
          const unsubscribe = ctx.locale.subscribe(() => {
            setLocale(ctx.locale.getLocale().active);
          });
          return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('focus', tick);
            unsubscribe();
          };
        }, []);

        React.useEffect(() => {
          if (!open) return undefined;
          const handlePointerDown = (event) => {
            const target = event.target;
            if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return;
            setOpen(false);
          };
          document.addEventListener('pointerdown', handlePointerDown, true);
          return () => document.removeEventListener('pointerdown', handlePointerDown, true);
        }, [open]);

        const copy = textsFor(nowMs, locale, t);
        const handleBlur = (event) => {
          const next = event.relatedTarget;
          if (next && (buttonRef.current?.contains(next) || panelRef.current?.contains(next))) return;
          setOpen(false);
        };
        const popover = open && Portal
          ? h(Portal, {
            onKeyDown: (event) => {
              if (event.key === 'Escape') setOpen(false);
            },
          },
          h('div', {
            ref: panelRef,
            id: popoverId,
            role: 'tooltip',
            className: `lwg-popover lwg-popover--${copy.kind}`,
            style: { positionAnchor: anchorName },
          },
          h('span', { className: 'lwg-popover__title' }, copy.status),
          h('span', { className: 'lwg-popover__hint' }, copy.hint),
          h('span', { className: 'lwg-popover__clock' }, copy.clockLine),
          h('span', { className: 'lwg-popover__countdown' }, copy.countdownLine),
          h('span', { className: 'lwg-popover__next' }, copy.nextLine)))
          : null;

        return h(React.Fragment, null,
          h('style', { key: 'style' }, STYLES),
          h('button', {
            key: 'badge',
            ref: buttonRef,
            type: 'button',
            className: `lwg-badge lwg-badge--${copy.kind}`,
            title: copy.tooltip,
            'aria-label': copy.aria,
            'aria-expanded': open,
            'aria-controls': popoverId,
            onClick: () => setOpen((value) => !value),
            onBlur: handleBlur,
            onKeyDown: (event) => {
              if (event.key === 'Escape') setOpen(false);
            },
            style: { anchorName },
            'data-liangwengu-status': copy.kind,
          },
          h('span', {
            key: copy.kind,
            className: 'lwg-badge__portrait',
          }, portrait(copy.kind)),
          h('span', {
            className: 'lwg-badge__label',
            'aria-hidden': 'true',
          }, copy.badgeLabel),
          h('span', {
            className: 'lwg-badge__metrics',
            'aria-hidden': 'true',
          },
          h('span', { className: 'lwg-badge__clock' }, copy.time),
          h('span', {
            className: 'lwg-badge__countdown',
          }, `${t('countdownShort')} ${copy.countdown}`))),
          h('span', {
            key: 'live',
            className: 'lwg-sr-only',
            'aria-live': 'polite',
            'aria-atomic': 'true',
          }, copy.announcement),
          popover,
        );
      }

      ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'liangwengu-status',
        order: 5,
        label: () => t('slotLabel'),
      }, LiangwenguBadge));
    }

    return {
      inject: ['slots', 'locale'],
      __internals: {
        HOLIDAY_RANGES,
        statusAt,
        nextSwitch,
        formatSwitchTime,
        formatClock,
        formatCountdown,
        TICK_MS,
        textsFor,
        portrait,
      },
      apply,
    };
  },
});
