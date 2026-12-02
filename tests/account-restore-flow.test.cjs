const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const authSource = readFileSync(`${__dirname}/../auth.js`, 'utf8');
const scriptSource = readFileSync(`${__dirname}/../script.js`, 'utf8');
const html = readFileSync(`${__dirname}/../index.html`, 'utf8');

function helper(name, context) {
  const start = authSource.search(new RegExp(`(?:async )?function ${name}\\(`));
  assert.notEqual(start, -1);
  const end = authSource.indexOf('\n  }\n', start) + 4;
  return vm.runInNewContext(`(${authSource.slice(start, end)})`, context);
}

test('start flow offers one branded sign-in choice with automatic restore copy', () => {
  assert.match(html, /id="setupChooseSchool"/);
  assert.match(html, /id="setupChooseManual"/);
  assert.match(html, /id="setupAccountSignIn"[\s\S]*?로그인하여 시작하기/);
  assert.match(scriptSource, /getElementById\("setupAccountSignIn"\)[\s\S]*?TileAuth\?\.beginStartSignIn\?\.\(\)/);
  assert.doesNotMatch(html, /로그인해서 불러오기|id="setupChooseSignIn"|id="setupChooseAccount"/);
  assert.doesNotMatch(scriptSource, /startRestoreFlow/);
  assert.match(html, /계정에 백업이 있으면 이 기기로 불러와요/);
});

test('account backup management remains available for manual replacement', () => {
  assert.match(html, /<details class="account-manual-backup">/);
  assert.match(html, /클라우드 백업 관리/);
  assert.match(html, /id="backupCloudData"[^>]*>지금 백업하기/);
  assert.match(html, /id="restoreCloudData"[^>]*>백업 불러오기/);
  const sessionStart = authSource.indexOf('async function renderSession(');
  const sessionEnd = authSource.indexOf('\n  }\n', sessionStart) + 4;
  assert.match(authSource.slice(sessionStart, sessionEnd), /autoRestoreEmptyTimetable\(user\.id\)/);
});

test('automatic restore applies a valid backup only when this device has no timetable', async () => {
  const payload = { version: 1, values: { tile_user: JSON.stringify({ school: { name: '학교' } }) } };
  let restored = null;
  const startPanel = { hidden: true };
  const context = {
    client: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { payload }, error: null }) }) }) }) },
    currentSession: { user: { id: 'user-1' } }, autoRestoreUserId: null,
    window: { TileApp: { hasLocalTimetable: () => false, restoreAccountBackup: (value) => { restored = value; } } },
    sessionStorage: { removeItem: () => {} }, AUTH_START_KEY: 'start',
    document: { querySelector: () => startPanel }, setHidden: (node, hidden) => { node.hidden = hidden; },
    setStartState: () => {}, setMessage: () => {}, authErrorMessage: () => 'error'
  };
  await helper('autoRestoreEmptyTimetable', context)('user-1');
  assert.equal(restored, payload);
  context.autoRestoreUserId = null;
  context.window.TileApp.hasLocalTimetable = () => true;
  restored = null;
  await helper('autoRestoreEmptyTimetable', context)('user-1');
  assert.equal(restored, null);
  assert.equal(startPanel.hidden, true);
});

test('automatic restore leaves a timetable created while the backup request is pending untouched', async () => {
  let resolveBackup;
  let hasLocalTimetable = false;
  let restored = false;
  const backup = new Promise((resolve) => { resolveBackup = resolve; });
  const context = {
    client: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => backup }) }) }) },
    currentSession: { user: { id: 'user-1' } }, autoRestoreUserId: null,
    window: { TileApp: { hasLocalTimetable: () => hasLocalTimetable, restoreAccountBackup: () => { restored = true; } } },
    sessionStorage: { removeItem: () => {} }, AUTH_START_KEY: 'start',
    setStartState: () => {}, setMessage: () => {}, authErrorMessage: () => 'error'
  };
  const restoring = helper('autoRestoreEmptyTimetable', context)('user-1');
  hasLocalTimetable = true;
  resolveBackup({ data: { payload: { version: 1, values: { tile_user: JSON.stringify({ school: { name: '학교' } }) } } }, error: null });
  await restoring;
  assert.equal(restored, false);
});

test('manual restore shows a preview and waits for confirmation', async () => {
  const backup = { version: 1, values: { school: 'saved' } };
  const context = {
    client: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { payload: backup, updated_at: '2026-11-12' }, error: null }) }) }) }) },
    currentSession: { user: { id: 'user-1' } }, pendingRestore: null,
    nodes: { restorePanel: { hidden: true }, restore: {}, restoreDescription: {} },
    setHidden: (node, hidden) => { node.hidden = hidden; },
    setBusy: () => {}, setMessage: () => {}, formatDate: () => '11월 12일',
  };
  await helper('prepareRestore', context)();
  assert.equal(context.nodes.restorePanel.hidden, false);
  assert.match(context.nodes.restoreDescription.textContent, /현재 데이터는 되돌리기용으로 보관합니다/);
});
