const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.join(__dirname, '..');

function loadShareHandler() {
  const source = readFileSync(path.join(root, 'api/share.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  });
  const target = path.join(mkdtempSync(path.join(tmpdir(), 'tile-share-')), 'share.js');
  writeFileSync(target, outputText);
  return require(target).default;
}

function createResponse() {
  const result = { headers: {}, statusCode: 200, body: undefined };
  const response = {
    setHeader(name, value) { result.headers[name.toLowerCase()] = value; },
    status(code) { result.statusCode = code; return response; },
    json(body) { result.body = body; return response; },
    end() { return response; }
  };
  return { result, response };
}

test('anonymous share creation returns only public columns', async (t) => {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'test-secret';
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    requests.push({ url: new URL(url), method: init.method || 'GET' });
    if (init.method === 'POST') {
      // Simulate a PostgREST response that would include internal columns if select were ignored.
      return new Response(JSON.stringify({
        id: '0b9f1a52-1c7e-4c11-9a2e-2a1f1e1d1c1b', title: '시간표', description: '', payload: {}, scopes: {},
        created_at: '2026-12-18T00:00:00Z', updated_at: '2026-12-18T00:00:00Z'
      }), { status: 201 });
    }
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    return new Response('[]', { status: 200 });
  });
  const handler = loadShareHandler();
  const { result, response } = createResponse();
  await handler({
    method: 'POST',
    headers: { origin: 'https://tile0.vercel.app', 'x-real-ip': '203.0.113.20' },
    query: {},
    body: { title: '시간표', description: '', payload: { a: 1 }, scopes: { a: true } }
  }, response);

  assert.equal(result.statusCode, 201);
  const insert = requests.find((request) => request.method === 'POST');
  assert.equal(insert.url.searchParams.get('select'), 'id,title,description,payload,scopes,created_at,updated_at');
  assert.equal(result.body.share.id, '0b9f1a52-1c7e-4c11-9a2e-2a1f1e1d1c1b');
  assert.ok(result.body.share.expires_at);
  assert.equal('anonymous_key' in result.body.share, false);
  assert.equal('owner_id' in result.body.share, false);
});

test('OAuth error toast never shows attacker-controlled error_description', () => {
  const source = readFileSync(path.join(root, 'auth.js'), 'utf8');
  const start = source.indexOf('const AUTH_ERROR_MESSAGES');
  const end = source.indexOf('function consumeAuthError');
  assert.ok(start > 0 && end > start);
  const context = {};
  vm.runInNewContext(`${source.slice(start, end)}; this.authErrorMessage = authErrorMessage;`, context);
  const injected = '계정이 정지되었습니다. evil.example 에서 비밀번호를 다시 입력하세요';
  assert.doesNotMatch(context.authErrorMessage('unknown_code', injected), /evil\.example/);
  assert.doesNotMatch(context.authErrorMessage('access_denied', injected), /evil\.example/);
  assert.match(context.authErrorMessage('access_denied', injected), /취소/);
  assert.match(context.authErrorMessage('x', 'Unable to exchange external code: abc'), /연결 설정/);
});

test('every page response sends a CSP that blocks framing and base/object/form abuse', () => {
  const config = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const headers = config.headers.find((rule) => rule.source === '/(.*)').headers;
  const csp = headers.find((header) => header.key === 'Content-Security-Policy').value;
  for (const directive of ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'"]) {
    assert.ok(csp.includes(directive), directive);
  }
  // script-src is intentionally absent so Google AdSense and Analytics keep working.
  assert.doesNotMatch(csp, /script-src/);
});
