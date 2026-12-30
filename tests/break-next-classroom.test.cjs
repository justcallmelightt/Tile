const { test } = require('node:test');
const assert = require('node:assert/strict');
const model = require('./load-model.cjs');

const ranges = [
  { name: '2교시', start: '09:20', end: '10:10' },
  { name: '3교시', start: '10:20', end: '11:10' },
];

function makeStatus(rooms) {
  const store = model.createTimetableStore();
  store.set('3교시', 2, { subject: '수학', source: 'neis', room: rooms.neis || '' });
  const resolveRoom = (period, day) => model.resolveCellInfo(
    store.get(period, day), { room: rooms.saved || '' }, { 수학: rooms.default || '' }, {}
  ).room;
  return (current, day) => model.getCurrentSubjectAndRoom(ranges, store, current, day, resolveRoom);
}

test('break shows the next lesson classroom, preferring the saved room', () => {
  const status = makeStatus({ saved: '과학실', neis: '2-3', default: '본관' });
  const actual = status({ name: '쉬는시간', type: 'break', start: '10:10' }, 3);
  assert.equal(actual.subject, '쉬는시간');
  assert.equal(actual.room, '과학실');
});

test('break uses the NEIS room and never invents a missing room', () => {
  assert.equal(makeStatus({ neis: '2-3' })({ type: 'break', start: '10:10' }, 3).room, '2-3');
  assert.equal(makeStatus({})({ type: 'break', start: '10:10' }, 3).room, '미지정');
});
