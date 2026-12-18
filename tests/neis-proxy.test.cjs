const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const ts = require('typescript');

// Compile the serverless functions to CommonJS, like Vercel's Node runtime does.
function load(relativePath) {
  const outDir = mkdtempSync(path.join(tmpdir(), 'tile-api-'));
  for (const file of ['api/neis.ts', 'api/_lib/rate-limit.ts']) {
    const source = readFileSync(path.join(__dirname, '..', file), 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
    });
    const target = path.join(outDir, file.replace(/\.ts$/, '.js'));
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, outputText);
  }
  return require(path.join(outDir, relativePath)).default;
}

function createResponse() {
  const result = { headers: {}, statusCode: 200, body: undefined };
  const response = {
    setHeader(name, value) { result.headers[name.toLowerCase()] = value; },
    status(code) { result.statusCode = code; return response; },
    json(body) { result.body = body; return response; },
    send(body) { result.body = body; return response; },
    end() { return response; }
  };
  return { result, response };
}

async function call(handler, query, ip = '203.0.113.10') {
  const { result, response } = createResponse();
  await handler({ method: 'GET', headers: { origin: 'https://tile0.vercel.app', 'x-real-ip': ip }, query }, response);
  return result;
}

test('NEIS proxy forwards only allowlisted parameters and keeps the key server-side', async (t) => {
  const requested = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    requested.push(new URL(url));
    return new Response(JSON.stringify({ schoolInfo: [] }), {
      headers: { 'content-type': 'text/html' }
    });
  });
  process.env.NEIS_KEY = 'server-key';
  const handler = load('api/neis.js');

  const result = await call(handler, {
    endpoint: 'schoolInfo', SCHUL_NM: '서울고', KEY: 'attacker', Type: 'xml', pSize: '1000', pIndex: '-3', callback: 'x'
  });

  assert.equal(result.statusCode, 200);
  assert.equal(result.headers['content-type'], 'application/json; charset=utf-8');
  const url = requested[0];
  assert.equal(url.searchParams.get('KEY'), 'server-key');
  assert.equal(url.searchParams.get('Type'), 'json');
  assert.equal(url.searchParams.get('pSize'), '100');
  assert.equal(url.searchParams.get('pIndex'), '1');
  assert.equal(url.searchParams.get('SCHUL_NM'), '서울고');
  assert.equal(url.searchParams.has('callback'), false);
});

test('NEIS proxy keeps the timetable request Tile sends', async (t) => {
  const requested = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    requested.push(new URL(url));
    return Response.json({ hisTimetable: [] });
  });
  process.env.NEIS_KEY = 'server-key';
  const handler = load('api/neis.js');
  const query = {
    endpoint: 'hisTimetable', Type: 'json', pIndex: '1', pSize: '100',
    ATPT_OFCDC_SC_CODE: 'B10', SD_SCHUL_CODE: '7010536', GRADE: '2', CLASS_NM: '3', ALL_TI_YMD: '20261218'
  };
  const result = await call(handler, query);
  assert.equal(result.statusCode, 200);
  for (const key of ['ATPT_OFCDC_SC_CODE', 'SD_SCHUL_CODE', 'GRADE', 'CLASS_NM', 'ALL_TI_YMD']) {
    assert.equal(requested[0].searchParams.get(key), query[key]);
  }
});

test('NEIS proxy rejects non-JSON upstream bodies and rate limits each client', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>error</html>', { status: 500 }));
  process.env.NEIS_KEY = 'server-key';
  const handler = load('api/neis.js');
  const failed = await call(handler, { endpoint: 'schoolInfo', SCHUL_NM: 'a' }, '198.51.100.1');
  assert.equal(failed.statusCode, 502);

  t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  let last;
  for (let i = 0; i < 121; i += 1) last = await call(handler, { endpoint: 'schoolInfo', SCHUL_NM: 'a' }, '198.51.100.2');
  assert.equal(last.statusCode, 429);
  assert.equal(last.headers['cache-control'], 'no-store');
  assert.ok(Number(last.headers['retry-after']) >= 1);
  const other = await call(handler, { endpoint: 'schoolInfo', SCHUL_NM: 'a' }, '198.51.100.3');
  assert.equal(other.statusCode, 200);
});

test('Supabase client script is pinned with Subresource Integrity', () => {
  const auth = readFileSync(path.join(__dirname, '..', 'auth.js'), 'utf8');
  assert.match(auth, /supabase-js@2\.110\.8\/dist\/umd\/supabase\.js"/);
  assert.match(auth, /script\.integrity = "sha256-[A-Za-z0-9+/]{43}="/);
  assert.match(auth, /script\.crossOrigin = "anonymous"/);
});
