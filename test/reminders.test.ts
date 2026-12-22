// Which reminders are due (shared/reminders.ts): quarter-hour times, timezones, days of the week, the window, once a day
// per device, and only for programs with exercises of that day still to check off. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REMINDER_STEP,
  REMINDER_WINDOW,
  TIME_CHOICES,
  leftToday,
  localClock,
  readReminderTime,
  readTime,
  readTimezone,
  reminderFor,
  reminderUrl,
  rulesDue,
  snapTime,
  timeText,
  type ReminderProgram,
  type ReminderRule,
} from '../shared/reminders.ts';
import type { CheckLike } from '../shared/rules.ts';

test('times: HH:MM read and written; a reminder’s time is a quarter hour, the times the Worker runs at', () => {
  assert.equal(readTime('08:00'), 480);
  assert.equal(readTime('7:05'), 425);
  assert.equal(readTime(600), 600);
  for (const bad of ['24:00', '12:60', '8h', '', null, -1, 1440, 3.5]) assert.equal(readTime(bad), null, String(bad));
  assert.equal(timeText(425), '07:05');
  assert.equal(REMINDER_STEP, 15);
  assert.equal(TIME_CHOICES.length, 96);
  assert.deepEqual([TIME_CHOICES[0], TIME_CHOICES[1], TIME_CHOICES.at(-1)], [0, 15, 1425]);
  // 16:42 becomes 16:45, 7:05 becomes 7:00, 12:07 becomes 12:00; late in the night stays in the day.
  assert.deepEqual(['16:42', '07:05', '12:07', '23:58'].map(readReminderTime), [1005, 420, 720, 1425]);
  assert.equal(readReminderTime('nope'), null);
  assert.equal(snapTime(480), 480);
});

test('the local clock follows the timezone, across midnight and daylight saving time', () => {
  const at = new Date('2026-12-20T03:30:00Z');
  assert.deepEqual(localClock(at, 'UTC'), { day: '2026-12-20', weekday: 0, minutes: 210 });
  // Montréal is 5 hours behind in winter: still Saturday evening.
  assert.deepEqual(localClock(at, 'America/Toronto'), { day: '2026-12-19', weekday: 6, minutes: 22 * 60 + 30 });
  assert.deepEqual(localClock(at, 'Asia/Tokyo'), { day: '2026-12-20', weekday: 0, minutes: 12 * 60 + 30 });
  assert.deepEqual(localClock(at, 'Asia/Kolkata'), { day: '2026-12-20', weekday: 0, minutes: 9 * 60 });
  // Summer time: 4 hours behind.
  assert.deepEqual(localClock(new Date('2026-07-01T12:00:00Z'), 'America/Toronto'), { day: '2026-07-01', weekday: 3, minutes: 8 * 60 });
  assert.equal(localClock(at, 'Mars/Olympus'), null);
  assert.equal(readTimezone('America/Toronto'), 'America/Toronto');
  assert.equal(readTimezone('Mars/Olympus'), null);
  assert.equal(readTimezone(42), null);
});

/** An instant at a local time in Montréal in winter (UTC−5). 2026-12-21 is a Monday, 2026-12-26 a Saturday. */
const mtl = (day: string, hhmm: string): Date => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), h! + 5, m!));
};
const EVERY = [0, 1, 2, 3, 4, 5, 6],
  WEEK = [1, 2, 3, 4, 5],
  WEEKEND = [0, 6];
const rule = (id: string, hhmm: string, days = EVERY, program: string | null = null): ReminderRule => ({
  id,
  time: readTime(hhmm)!,
  days,
  program,
});
const ids = (d: ReturnType<typeof rulesDue>) => d?.rules.map(r => r.id) ?? [];

test('a reminder is due from its time, for the window, on its days, once a day per device', () => {
  const rules = [rule('week', '07:30', WEEK), rule('weekend', '09:00', WEEKEND), rule('eve', '16:45')];
  const tz = 'America/Toronto';
  assert.deepEqual(rulesDue(rules, tz, {}, mtl('2026-12-21', '07:15')), null, 'not yet');
  assert.deepEqual(rulesDue(rules, tz, {}, mtl('2026-12-21', '07:30')), { day: '2026-12-21', rules: [rules[0]] });
  assert.deepEqual(ids(rulesDue(rules, tz, {}, mtl('2026-12-21', '08:15'))), ['week'], 'a missed run: still within the hour');
  assert.equal(rulesDue(rules, tz, {}, mtl('2026-12-21', `0${7 + REMINDER_WINDOW / 60}:30`)), null, 'the window has passed');
  assert.equal(rulesDue(rules, tz, {}, mtl('2026-12-21', '09:00')), null, 'the weekend one, on a Monday');
  assert.deepEqual(ids(rulesDue(rules, tz, {}, mtl('2026-12-26', '09:00'))), ['weekend']);
  assert.equal(rulesDue(rules, tz, {}, mtl('2026-12-26', '07:30')), null, 'the weekday one, on a Saturday');
  assert.deepEqual(
    ids(rulesDue(rules, tz, {}, mtl('2026-12-21', '16:45'))),
    ['eve'],
    'a quarter-hour time, at the Worker’s run of that quarter hour',
  );
  // Considered already today for this device: not again; tomorrow, yes.
  assert.equal(rulesDue(rules, tz, { week: '2026-12-21' }, mtl('2026-12-21', '07:45')), null);
  assert.deepEqual(ids(rulesDue(rules, tz, { week: '2026-12-21' }, mtl('2026-12-22', '07:45'))), ['week']);
  // Two at the same time: both.
  assert.deepEqual(ids(rulesDue([rules[0]!, rule('also', '07:30')], tz, {}, mtl('2026-12-21', '07:30'))), ['week', 'also']);
});

test('each device has its own timezone', () => {
  const rules = [rule('r', '08:00')],
    at = new Date('2026-12-21T13:00:00Z');
  assert.deepEqual(ids(rulesDue(rules, 'America/Toronto', {}, at)), ['r'], 'Montréal: 8:00');
  assert.equal(rulesDue(rules, 'Europe/Paris', {}, at), null, 'Paris: 14:00');
  assert.deepEqual(ids(rulesDue(rules, 'Europe/Paris', {}, new Date('2026-12-21T07:00:00Z'))), ['r'], 'Paris: 8:00');
  assert.equal(rulesDue(rules, 'Nowhere/Land', {}, at), null);
  // Late Sunday in Montréal is already Monday in Tokyo: the day of the week is the device's.
  assert.deepEqual(ids(rulesDue([rule('mon', '14:00', [1])], 'Asia/Tokyo', {}, new Date('2026-12-21T05:00:00Z'))), ['mon']);
});

// A program done in the morning and the evening, on weekdays.
const program = (over: Partial<ReminderProgram> = {}): ReminderProgram => ({
  id: 'p1',
  name: 'Genou',
  slots: ['morning', 'evening'],
  days: WEEK,
  positionsOff: [],
  items: [
    { id: 'a', active: true, slots: null, days: null, position: 'lying' },
    { id: 'b', active: true, slots: ['evening'], days: null, position: 'sitting' },
    { id: 'c', active: true, slots: null, days: [6], position: 'standing' },
    { id: 'd', active: false, slots: null, days: null, position: 'lying' },
  ],
  ...over,
});
const check = (item: string, day: string, slot: CheckLike['slot'], done = true): CheckLike => ({
  item,
  day,
  slot,
  done,
  at: '2026-12-21T12:00:00Z',
});

test('the boxes left in a day: each exercise shown that day, in each of its slots, not checked off', () => {
  const p = program(),
    mon = '2026-12-21',
    sat = '2026-12-26';
  assert.equal(leftToday(p, [], mon), 3, 'a morning and evening, b evening; c is Saturday, d not chosen');
  assert.equal(leftToday(p, [], sat), 2, 'c has its own day');
  assert.equal(leftToday(p, [], '2026-12-27'), 0, 'Sunday');
  assert.equal(leftToday(p, [check('a', mon, 'morning')], mon), 2);
  assert.equal(leftToday(p, [check('a', mon, 'morning'), check('a', mon, 'evening'), check('b', mon, 'evening')], mon), 0);
  assert.equal(leftToday(p, [check('a', '2026-12-20', 'morning')], mon), 3, 'another day does not count');
  assert.equal(leftToday(p, [check('a', mon, 'morning', false)], mon), 3, 'unchecked since');
  assert.equal(leftToday(program({ positionsOff: ['lying'] }), [], mon), 1, 'a hidden position is not shown, so not counted');
});

test('a notification is about the programs of the reminders due, with boxes left, and leads to the right day', () => {
  const mon = '2026-12-21';
  const shoulder = program({
    id: 'p2',
    name: 'Épaule',
    slots: ['noon'],
    days: EVERY,
    items: [{ id: 'x', active: true, slots: null, days: null, position: 'standing' }],
  });
  const both = [program(), shoulder];
  const r = reminderFor(both, [], mon, [rule('all', '08:00')])!;
  assert.deepEqual(r, {
    day: mon,
    programs: [
      { id: 'p1', name: 'Genou', left: 3 },
      { id: 'p2', name: 'Épaule', left: 1 },
    ],
  });
  assert.equal(reminderUrl(r), '/');
  // A reminder about one program speaks only of it.
  const one = reminderFor(both, [], mon, [rule('sh', '12:00', EVERY, 'p2')])!;
  assert.deepEqual(
    one.programs.map(p => p.id),
    ['p2'],
  );
  assert.equal(reminderUrl(one), '/#today=p2');
  assert.equal(reminderFor(both, [check('x', mon, 'noon')], mon, [rule('sh', '12:00', EVERY, 'p2')]), null, 'its program is done: nothing');
  // Two reminders due together, about two programs: one notification for both.
  assert.deepEqual(
    reminderFor(both, [], mon, [rule('k', '08:00', EVERY, 'p1'), rule('sh', '08:00', EVERY, 'p2')])!.programs.map(p => p.id),
    ['p1', 'p2'],
  );
  assert.equal(reminderFor(both, [], '2026-12-27', [rule('k', '08:00', EVERY, 'p1')]), null, 'Sunday: the knee program rests');
  assert.equal(reminderFor([], [], mon, [rule('all', '08:00')]), null);
});
