window.__ModuleLoader__.load({
  id: '@local/liangwengu-status',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const MINUTE_MS = 60 * 1000;
    const DAY_MS = 24 * 60 * MINUTE_MS;
    const BEIJING_OFFSET_MS = 8 * 60 * MINUTE_MS;
    const MAX_LOOKAHEAD_MINUTES = 31 * 24 * 60;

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
      const weekday = date.getUTCDay();
      return {
        year,
        month,
        day,
        hour,
        minute,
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

    return {
      inject: ['slots', 'locale'],
      __internals: {
        HOLIDAY_RANGES,
        statusAt,
        nextSwitch,
        formatSwitchTime,
      },
      apply() {},
    };
  },
});
