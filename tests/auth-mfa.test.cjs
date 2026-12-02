const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const source = readFileSync(`${__dirname}/../auth.js`, 'utf8');
const sql = readFileSync(`${__dirname}/../supabase/migrations/20261202_mfa_opt_in_data_access.sql`, 'utf8');

function load(name, context) {
  const start = source.indexOf(`async function ${name}(`);
  assert.notEqual(start, -1);
  const end = source.indexOf('\n  }\n', start) + 4;
  return vm.runInNewContext(`(${source.slice(start, end)})`, context);
}

test('aal1 session with enrolled factor cannot reach subscribers or automatic restore', async () => {
  const user = { id: 'u1', user_metadata: {} };
  const nodes = { signedOut: {}, signedIn: {}, recoveryForm: {}, mfaChallengeForm: {}, deletePanel: {}, restorePanel: {}, accountEntryStatus: {}, mfaChallengeMessage: {} };
  const visible = [];
  let restored = false;
  const context = {
    renderSequence: 0, currentSession: null, recoveryMode: false, authReady: false,
    pendingRestore: null, autoRestoreUserId: null, enrolledFactorId: null, pendingFactorId: null,
    nodes, sessionSubscribers: new Set([(session) => visible.push(session)]),
    client: { auth: { mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal2' }, error: null }) } } },
    setHidden: (node, hidden) => { if (node) node.hidden = hidden; }, setMessage: () => {}, setMethodsMessage: () => {},
    autoRestoreEmptyTimetable: async () => { restored = true; }, authErrorMessage: () => 'error',
  };
  await load('renderSession', context)({ user });
  assert.equal(nodes.mfaChallengeForm.hidden, false);
  assert.equal(nodes.signedIn.hidden, true);
  assert.equal(restored, false);
  assert.deepEqual(visible, [null]);
});

test('MFA challenge verifies a six digit code before releasing the session', async () => {
  let verified;
  let released = false;
  const nodes = { mfaChallengeCode: { value: '123456' }, mfaChallengeSubmit: {}, mfaChallengeMessage: {} };
  await load('verifyMfaChallenge', {
    client: { auth: { mfa: {
      listFactors: async () => ({ data: { totp: [{ id: 'factor-1', status: 'verified' }] } }),
      challenge: async () => ({ data: { id: 'challenge-1' } }),
      verify: async (value) => { verified = value; return { error: null }; },
    }, getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) } },
    currentSession: { user: { id: 'u1' } }, nodes, setBusy: () => {},
    renderSession: async () => { released = true; }, authErrorMessage: () => 'error',
  })({ preventDefault() {} });
  assert.deepEqual(JSON.parse(JSON.stringify(verified)), { factorId: 'factor-1', challengeId: 'challenge-1', code: '123456' });
  assert.equal(released, true);
  assert.equal(nodes.mfaChallengeCode.value, '');
});

test('private tables apply restrictive MFA policy to reads and writes', () => {
  for (const table of ['tile_backups', 'tile_timetable_shares']) {
    assert.match(sql, new RegExp(`on public\\.${table}[\\s\\S]*?as restrictive for all to authenticated[\\s\\S]*?with check`));
  }
  assert.match(sql, /from auth\.mfa_factors[\s\S]*?status = 'verified'/);
});
