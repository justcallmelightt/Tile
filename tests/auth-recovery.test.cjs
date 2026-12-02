const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const source = readFileSync(`${__dirname}/../auth.js`, 'utf8');
const html = readFileSync(`${__dirname}/../index.html`, 'utf8');

function load(name, context) {
  const start = source.indexOf(`async function ${name}(`);
  assert.notEqual(start, -1);
  const end = source.indexOf('\n  }\n', start) + 4;
  return vm.runInNewContext(`(${source.slice(start, end)})`, context);
}

test('password reset requests an approved callback without disclosing account existence', async () => {
  let request;
  const nodes = {
    lightframeEmail: { value: 'student@example.com', checkValidity: () => true },
    forgotPassword: { setAttribute() {} }, lightframeEmailMessage: { dataset: {} },
  };
  await load('sendPasswordReset', {
    client: { auth: { resetPasswordForEmail: async (...args) => { request = args; return { error: null }; } } },
    nodes, getAuthRedirectUrl: () => 'https://tile0.vercel.app/',
    setBusy: () => {}, setEmailMessage: (message) => { nodes.lightframeEmailMessage.textContent = message; },
  })();
  assert.equal(request[0], 'student@example.com');
  assert.equal(request[1].redirectTo, 'https://tile0.vercel.app/');
  assert.match(nodes.lightframeEmailMessage.textContent, /계정이 있다면/);
  assert.match(html, /id="lightframeForgotPassword"/);
});

test('recovery changes the password only after matching new passwords', async () => {
  const nodes = {
    recoveryPassword: { value: 'new-password-123' }, recoveryConfirm: { value: 'different' },
    recoverySubmit: {}, recoveryMessage: {},
  };
  let updates = 0;
  const context = {
    client: { auth: { updateUser: async () => { updates++; return { error: null }; } } },
    recoveryMode: true, currentSession: { user: { id: 'user-1' } }, nodes,
    setBusy: () => {}, renderSession: async () => {}, setMethodsMessage: () => {},
  };
  const finish = load('finishPasswordRecovery', context);
  await finish({ preventDefault() {} });
  assert.equal(updates, 0);
  nodes.recoveryConfirm.value = nodes.recoveryPassword.value;
  await finish({ preventDefault() {} });
  assert.equal(updates, 1);
  assert.equal(nodes.recoveryPassword.value, '');
});

test('recovery event is subscribed before the initial session read', () => {
  assert.ok(source.indexOf('client.auth.onAuthStateChange((event, session)') < source.indexOf('const { data, error } = await client.auth.getSession();'));
});
