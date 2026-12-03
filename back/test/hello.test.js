// Smoke test: boot the compiled app, call the endpoints, check the contract.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');

const PORT = 3100;
let server;

before(async () => {
  server = spawn('node', [path.join(__dirname, '..', 'dist', 'main.js')], {
    env: { ...process.env, PORT: String(PORT), APP_VERSION: 'test', APP_MODE: 'demo', API_KEY: 'sk-secret-1234' },
    stdio: 'inherit',
  });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://127.0.0.1:${PORT}/api/health`); return; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  throw new Error('server did not start');
});

after(() => server.kill());

test('GET /api/hello returns pod, version, mode and a masked secret', async () => {
  const body = await (await fetch(`http://127.0.0.1:${PORT}/api/hello`)).json();
  assert.equal(body.message, 'Hello from Kubernetes!');
  assert.equal(body.version, 'test');
  assert.equal(body.mode, 'demo');
  assert.ok(body.pod.length > 0);
  assert.notEqual(body.apiKey, 'sk-secret-1234');
  assert.match(body.apiKey, /^sk•+34$/);
});

test('GET /api/health returns ok', async () => {
  const body = await (await fetch(`http://127.0.0.1:${PORT}/api/health`)).json();
  assert.deepEqual(body, { status: 'ok' });
});

test('GET /api/pods outside Kubernetes answers inCluster=false with no pods', async () => {
  const body = await (await fetch(`http://127.0.0.1:${PORT}/api/pods`)).json();
  assert.equal(body.inCluster, false);
  assert.deepEqual(body.pods, []);
});
