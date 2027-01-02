const { test } = require('node:test');
const assert = require('node:assert/strict');
const model = require('./load-model.cjs');

const ranges = [
  { name: '조회', start: '08:10', end: '08:20', merged: true },
  { name: '1교시', start: '08:20', end: '09:10' },
  { name: '2교시', start: '09:20', end: '10:10', dayRanges: { 3: { start: '09:30', end: '10:20' } } },
  { name: '중식', start: '12:10', end: '13:00', merged: true },
];

test('an unknown cell is empty and a partial update keeps the other fields', () => {
  const store = model.createTimetableStore();
  assert.equal(store.get('1교시', 0).subject, '');
  store.set('1교시', 0, { subject: '수학', source: 'neis', room: '2-3', teacher: '김' });
  store.set('1교시', 0, { subject: '과학', source: 'local' });
  assert.deepEqual({ ...store.get('1교시', 0) }, { subject: '과학', source: 'local', room: '2-3', teacher: '김' });
  assert.equal(store.get('1교시', 1).subject, '');
});

test('a snapshot does not change with later edits', () => {
  const store = model.createTimetableStore();
  store.set('1교시', 0, { subject: '수학' });
  const saved = store.snapshot();
  store.set('1교시', 0, { subject: '과학' });
  assert.equal(saved.get('1교시_0').subject, '수학');
});

test('renaming a period moves its subjects and leaves no stale cells', () => {
  const store = model.createTimetableStore();
  store.set('방과후 A', 0, { subject: '수학' });
  store.set('동아리', 1, { subject: '예전 과목' });
  store.renamePeriod('방과후 A', '동아리');
  assert.equal(store.get('동아리', 0).subject, '수학');
  assert.equal(store.get('동아리', 1).subject, '');
  assert.equal(store.get('방과후 A', 0).subject, '');
});

test('subjects in a removed period do not count as a timetable', () => {
  const store = model.createTimetableStore();
  store.set('방과후 A', 0, { subject: '수학' });
  assert.equal(model.hasAnySubject(ranges, store), false);
  store.set('1교시', 4, { subject: '영어' });
  assert.equal(model.hasAnySubject(ranges, store), true);
});

test('room and teacher prefer saved, then NEIS, then the shared subject info', () => {
  const cell = { subject: '수학', source: 'neis', room: '2-3', teacher: '김' };
  const resolve = (target, saved) => ({ ...model.resolveCellInfo(target, saved, { 수학: '본관' }, { 수학: '박' }) });
  assert.deepEqual(resolve(cell, { room: '과학실' }), { room: '과학실', teacher: '김' });
  assert.deepEqual(resolve(cell, {}), { room: '2-3', teacher: '김' });
  assert.deepEqual(resolve({ ...cell, source: 'local' }, {}), { room: '본관', teacher: '박' });
});

test('current schedule covers lessons, breaks, weekday overrides and after hours', () => {
  const at = (time, day) => model.getCurrentSchedule(ranges, model.toMinutes(time), day);
  assert.equal(at('08:20', 1).name, '1교시');
  assert.equal(at('09:10', 1).type, 'break');
  assert.equal(at('09:25', 1).name, '2교시');
  assert.equal(at('09:25', 3).type, 'break');
  assert.equal(at('13:00', 1), null);
});

test('next school start skips the weekend', () => {
  const friday = new Date(2026, 11, 25, 17, 0, 0);
  assert.equal(model.formatNextSchoolStart(ranges, friday, 17 * 60, 5), '2일 15시간 10분 00초 전');
});
