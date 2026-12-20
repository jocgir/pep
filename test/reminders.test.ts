// Which reminders are due (shared/reminders.ts): times, timezones, the window, once a day, and only for the exercises
// of a slot of a day still to check off. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TIMES, REMINDER_STEP, REMINDER_WINDOW, TIME_CHOICES, leftIn, localClock, readTime, readTimes, readTimezone, reminderFor, reminderUrl, slotsDue, timeText,
  type ReminderDevice, type ReminderProgram } from '../shared/reminders.ts';
import type { CheckLike } from '../shared/rules.ts';

test('times: HH:MM read and written, defaults for what is missing or wrong', () => {
  assert.equal(readTime('08:00'), 480);
  assert.equal(readTime('7:05'), 425);
  assert.equal(readTime('23:59'), 1439);
  assert.equal(readTime(600), 600);
  for (const bad of ['24:00', '12:60', '8h', '', null, -1, 1440, 3.5]) assert.equal(readTime(bad), null, String(bad));
  assert.equal(timeText(425), '07:05');
  assert.deepEqual(readTimes({ morning: '06:30', noon: 'nope' }), { morning: 390, noon: DEFAULT_TIMES.noon, evening: DEFAULT_TIMES.evening });
  assert.deepEqual(readTimes(null), DEFAULT_TIMES);
});

test('times are quarter hours, the times the Worker runs at', () => {
  assert.equal(REMINDER_STEP, 15);
  assert.equal(TIME_CHOICES.length, 96);
  assert.deepEqual([TIME_CHOICES[0], TIME_CHOICES[1], TIME_CHOICES.at(-1)], [0, 15, 1425]);
  // 16:42 becomes 16:45, 7:05 becomes 7:00; late in the night stays in the day.
  assert.deepEqual(readTimes({ morning: '07:05', noon: '12:07', evening: '16:42' }), { morning: 420, noon: 720, evening: 1005 });
  assert.equal(readTimes({ evening: '23:58' }).evening, 1425);
  for (const t of Object.values(DEFAULT_TIMES)) assert.ok(TIME_CHOICES.includes(t));
});

test('a time set on a quarter hour is due at the Worker’s run of that quarter hour', () => {
  const d = device({ times: { ...DEFAULT_TIMES, evening: 16 * 60 + 45 } });
  assert.equal(slotsDue(d, mtl('2026-12-21', '16:30')), null);
  assert.deepEqual(slotsDue(d, mtl('2026-12-21', '16:45'))?.slots, ['evening']);
});

test('the local clock follows the timezone, across midnight and daylight saving time', () => {
  const at = new Date('2026-12-20T03:30:00Z');
  assert.deepEqual(localClock(at, 'UTC'), { day: '2026-12-20', minutes: 210 });
  // Montréal is 5 hours behind in winter: still the evening before.
  assert.deepEqual(localClock(at, 'America/Toronto'), { day: '2026-12-19', minutes: 22 * 60 + 30 });
  // Tokyo is 9 hours ahead; Kolkata 5:30.
  assert.deepEqual(localClock(at, 'Asia/Tokyo'), { day: '2026-12-20', minutes: 12 * 60 + 30 });
  assert.deepEqual(localClock(at, 'Asia/Kolkata'), { day: '2026-12-20', minutes: 9 * 60 });
  // Summer time: 4 hours behind.
  assert.deepEqual(localClock(new Date('2026-07-01T12:00:00Z'), 'America/Toronto'), { day: '2026-07-01', minutes: 8 * 60 });
  assert.equal(localClock(at, 'Mars/Olympus'), null);
  assert.equal(readTimezone('America/Toronto'), 'America/Toronto');
  assert.equal(readTimezone('Mars/Olympus'), null);
  assert.equal(readTimezone(42), null);
});

const device = (over: Partial<ReminderDevice> = {}): ReminderDevice => ({ tz: 'America/Toronto', times: { ...DEFAULT_TIMES }, sent: {}, ...over });
/** An instant at a local time in Montréal in winter (UTC−5). */
const mtl = (day: string, hhmm: string): Date => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), h! + 5, m!));
};

test('a slot is due from its time, for the window, once a day', () => {
  const d = device();
  assert.equal(slotsDue(d, mtl('2026-12-21', '07:59')), null, 'not yet');
  assert.deepEqual(slotsDue(d, mtl('2026-12-21', '08:00')), { day: '2026-12-21', slots: ['morning'] });
  assert.deepEqual(slotsDue(d, mtl('2026-12-21', '08:59')), { day: '2026-12-21', slots: ['morning'] }, 'a late run still sends');
  assert.equal(slotsDue(d, mtl('2026-12-21', `0${8 + REMINDER_WINDOW / 60}:00`)), null, 'too late: the window has passed');
  assert.deepEqual(slotsDue(d, mtl('2026-12-21', '12:05'))?.slots, ['noon']);
  assert.deepEqual(slotsDue(d, mtl('2026-12-21', '18:10'))?.slots, ['evening']);
  // Considered already today: not again; tomorrow, yes.
  const sent = device({ sent: { morning: '2026-12-21' } });
  assert.equal(slotsDue(sent, mtl('2026-12-21', '08:20')), null);
  assert.deepEqual(slotsDue(sent, mtl('2026-12-22', '08:20'))?.slots, ['morning']);
});

test('each device has its own times and timezone', () => {
  const at = new Date('2026-12-21T13:05:00Z');
  assert.deepEqual(slotsDue(device(), at)?.slots, ['morning'], 'Montréal: 8:05');
  assert.equal(slotsDue(device({ tz: 'Europe/Paris' }), at), null, 'Paris: 14:05');
  assert.deepEqual(slotsDue(device({ tz: 'Europe/Paris', times: { ...DEFAULT_TIMES, noon: 14 * 60 } }), at)?.slots, ['noon']);
  // Times close together: both due.
  assert.deepEqual(slotsDue(device({ times: { morning: 470, noon: 480, evening: 1080 } }), at)?.slots, ['morning', 'noon']);
  assert.equal(slotsDue(device({ tz: 'Nowhere/Land' }), at), null);
});

// A program done in the morning and the evening, on weekdays (Monday to Friday). 2026-12-21 is a Monday, 2026-12-26 a Saturday.
const program = (over: Partial<ReminderProgram> = {}): ReminderProgram => ({
  id: 'p1', name: 'Genou', slots: ['morning', 'evening'], days: [1, 2, 3, 4, 5], positionsOff: [],
  items: [
    { id: 'a', active: true, slots: null, days: null, position: 'lying' },
    { id: 'b', active: true, slots: ['evening'], days: null, position: 'sitting' },
    { id: 'c', active: true, slots: null, days: [6], position: 'standing' },
    { id: 'd', active: false, slots: null, days: null, position: 'lying' }
  ],
  ...over
});
const check = (item: string, day: string, slot: CheckLike['slot'], done = true, at = '2026-12-21T12:00:00Z'): CheckLike => ({ item, day, slot, done, at });

test('the exercises left in a slot: scheduled that day, in that slot, chosen, shown, not checked off', () => {
  const p = program(), mon = '2026-12-21', sat = '2026-12-26';
  assert.equal(leftIn(p, [], mon, 'morning'), 1, 'a only: b is evening only, c is Saturday, d is not chosen');
  assert.equal(leftIn(p, [], mon, 'evening'), 2, 'a and b');
  assert.equal(leftIn(p, [], mon, 'noon'), 0, 'the program has no noon');
  assert.equal(leftIn(p, [], sat, 'morning'), 1, 'c has its own day');
  assert.equal(leftIn(p, [check('a', mon, 'morning')], mon, 'morning'), 0);
  assert.equal(leftIn(p, [check('a', mon, 'morning')], mon, 'evening'), 2, 'another slot stays to do');
  assert.equal(leftIn(p, [check('a', '2026-12-20', 'morning')], mon, 'morning'), 1, 'another day does not count');
  // Checked, then unchecked (the database keeps the latest): still to do.
  assert.equal(leftIn(p, [check('a', mon, 'morning', false)], mon, 'morning'), 1);
  assert.equal(leftIn(program({ positionsOff: ['lying'] }), [], mon, 'morning'), 0, 'a hidden position is not shown, so not reminded');
});

test('a reminder lists the programs with exercises left, and leads to the right day', () => {
  const mon = '2026-12-21';
  const other = program({ id: 'p2', name: 'Épaule', slots: ['morning'], days: [0, 1, 2, 3, 4, 5, 6], items: [{ id: 'x', active: true, slots: null, days: null, position: 'standing' }] });
  const r = reminderFor([program(), other], [], mon, 'morning');
  assert.deepEqual(r, { day: mon, slot: 'morning', programs: [{ id: 'p1', name: 'Genou', left: 1 }, { id: 'p2', name: 'Épaule', left: 1 }] });
  assert.equal(reminderUrl(r!), '/');
  const one = reminderFor([program(), other], [check('x', mon, 'morning')], mon, 'morning')!;
  assert.deepEqual(one.programs.map(p => p.id), ['p1']);
  assert.equal(reminderUrl(one), '/#today=p1');
  assert.equal(reminderFor([program(), other], [check('x', mon, 'morning'), check('a', mon, 'morning')], mon, 'morning'), null, 'all done: no reminder');
  assert.equal(reminderFor([program()], [], '2026-12-27', 'morning'), null, 'Sunday: nothing scheduled');
  assert.equal(reminderFor([], [], mon, 'morning'), null);
});
