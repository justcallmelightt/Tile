const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const script = readFileSync(`${__dirname}/../script.js`, 'utf8');

function extract(name) {
  const start = script.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const end = script.indexOf('\n}\n', start) + 2;
  assert.ok(end > start, `${name} closes`);
  return script.slice(start, end);
}

function makeStatus(rooms) {
  const cell = { dataset: { subject: '수학', source: 'neis', neisRoom: rooms.neis || '' } };
  const row = { querySelectorAll: () => [cell, cell, cell, cell, cell] };
  const context = {
    document: { querySelector: () => row },
    classroomMap: { 수학: rooms.default || '' },
    getCellStorageIndex: () => 2,
    getCellInfo: () => ({ room: rooms.saved || '' }),
    getNextScheduleAfter: () => ({ name: '3교시', type: 'schedule' }),
    toMinutes: () => 600,
  };
  return vm.runInNewContext(`${extract('getCurrentSubjectAndRoom')}; getCurrentSubjectAndRoom`, context);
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
