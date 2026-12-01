import { describe, expect, it } from 'vitest';
import { addDays, addMonths, clampDate, iso, monthGrid, parse, pickLocale, today, weekStart } from '../src/components/calendar.ts';

describe('calendar date math', () => {
  it('parses only real YYYY-MM-DD dates', () => {
    expect(parse('2028-02-29') && iso(parse('2028-02-29') ?? new Date(0))).toBe('2028-02-29');
    for (const bad of ['2027-02-29', '2026-13-01', '2026-1-01', '01.12.2026', '', undefined]) expect(parse(bad), String(bad)).toBeUndefined();
  });
  it('steps days and months across year ends, leap days and month ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-03-31', -1)).toBe('2028-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-06-15', -12)).toBe('2025-06-15');
  });
  it('ignores the local clock change: every day of a year is exactly one step apart', () => {
    let d = '2026-01-01';
    for (let i = 0; i < 365; i++) d = addDays(d, 1);
    expect(d).toBe('2027-01-01');
  });
  it('takes today from the local calendar, not UTC', () => {
    expect(today(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01');
    expect(today(new Date(2026, 11, 1, 0, 1))).toBe('2026-12-01');
  });
  it('clamps into min and max', () => {
    expect(clampDate('2026-05-05', '2026-06-01', '2026-07-01')).toBe('2026-06-01');
    expect(clampDate('2026-08-05', '2026-06-01', '2026-07-01')).toBe('2026-07-01');
    expect(clampDate('2026-06-15')).toBe('2026-06-15');
  });
  it('picks the first usable language tag, else the browser\'s', () => {
    expect(pickLocale(undefined, '', 'ru')).toBe('ru');
    expect(pickLocale('de', 'ru')).toBe('de');
    expect(pickLocale('not a tag!', 'ja')).toBe('ja');
    expect(pickLocale()).toBe(new Intl.DateTimeFormat().resolvedOptions().locale);
  });
  it('starts the week where the locale does', () => {
    expect(weekStart('en-US')).toBe(0);
    expect(weekStart('ru-RU')).toBe(1);
    expect(weekStart('de')).toBe(1);
  });
  it('falls back to a region table without Intl week info', () => {
    const proto = Intl.Locale.prototype as unknown as Record<string, unknown>;
    const saved = Object.getOwnPropertyDescriptor(proto, 'getWeekInfo');
    const savedInfo = Object.getOwnPropertyDescriptor(proto, 'weekInfo');
    delete proto['getWeekInfo'];
    delete proto['weekInfo'];
    try {
      expect(weekStart('en-US')).toBe(0);
      expect(weekStart('ja')).toBe(0);
      expect(weekStart('ru')).toBe(1);
    } finally {
      if (saved) Object.defineProperty(proto, 'getWeekInfo', saved);
      if (savedInfo) Object.defineProperty(proto, 'weekInfo', savedInfo);
    }
  });
  it('lays out six full weeks from the right weekday', () => {
    // 2026-12-01 is a Tuesday
    const mon = monthGrid('2026-12-17', 1);
    expect(mon).toHaveLength(42);
    expect(mon[0]).toBe('2026-11-30');
    expect(mon[1]).toBe('2026-12-01');
    const sun = monthGrid('2026-12-17', 0);
    expect(sun[0]).toBe('2026-11-29');
    expect(sun[2]).toBe('2026-12-01');
    // a month starting on the week's first day still gets a full grid, starting on the 1st
    expect(monthGrid('2026-06-10', 1)[0]).toBe('2026-06-01');
    expect(monthGrid('2026-06-10', 1)[41]).toBe('2026-07-12');
  });
});
