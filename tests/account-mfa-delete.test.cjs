const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const source = readFileSync(`${__dirname}/../api/account.ts`, 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function bearer(aal) {
  const encoded = Buffer.from(JSON.stringify({ sub: 'user-1', aal })).toString('base64url');
  return `Bearer header.${encoded}.signature`;
}

async function run(aal, factors) {
  const calls = [];
  const sandbox = {
    exports: {}, Buffer,
    process: { env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SECRET_KEY: 'secret' } },
    fetch: async (url, options) => {
      calls.push([url, options]);
      if (url.endsWith('/user')) return { ok: true, json: async () => ({ id: 'user-1' }) };
      if (url.endsWith('/factors')) return { ok: true, json: async () => factors };
      if (options.method === 'DELETE') return { ok: true };
      throw new Error(`Unexpected request: ${url}`);
    },
  };
  vm.runInNewContext(compiled, sandbox);
  const response = {
    code: 0, body: null, setHeader() {}, status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }, end() { return this; },
  };
  await sandbox.exports.default({ method: 'DELETE', headers: { authorization: bearer(aal) } }, response);
  return { response, calls };
}

test('account deletion rejects a first-factor session when MFA is enrolled', async () => {
  const { response, calls } = await run('aal1', [{ status: 'verified' }]);
  assert.equal(response.code, 403);
  assert.equal(calls.some(([, options]) => options.method === 'DELETE'), false);
});

test('account deletion allows a verified second factor', async () => {
  const { response, calls } = await run('aal2', [{ status: 'verified' }]);
  assert.equal(response.code, 200);
  assert.equal(calls.some(([, options]) => options.method === 'DELETE'), true);
});

test('account deletion keeps working for accounts without MFA', async () => {
  const { response } = await run('aal1', []);
  assert.equal(response.code, 200);
});
