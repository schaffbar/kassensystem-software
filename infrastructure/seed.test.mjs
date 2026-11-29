import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script = fileURLToPath(new URL('./seed.mjs', import.meta.url));

async function runSeed(handler) {
  const calls = [];
  const server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    const call = { method: req.method, path: req.url, body: text ? JSON.parse(text) : undefined };
    calls.push(call);
    handler(call, res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const child = spawn(process.execPath, [script], {
      env: { ...process.env, SCHAFFBAR_SEED_PORT: String(server.address().port) },
    });
    let output = '';
    child.stdout.on('data', (data) => { output += data; });
    child.stderr.on('data', (data) => { output += data; });
    const [code] = await once(child, 'close');
    return { calls, code, output };
  } finally {
    server.close();
    await once(server, 'close');
  }
}

function success(call, res) {
  if (call.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('[]');
  } else if (call.path === '/device/card') {
    const icon = call.body.DEVUSECASE === 'GI' ? 'HI' : 'BYE';
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ STATE: 'END', ICON: icon, ERROR: '' }));
  } else if (call.method === 'POST' && ['/api/v1/customers', '/api/v1/tools', '/api/v1/rfid-readers'].includes(call.path)) {
    const id = call.body.lastName === 'Fischer'
      ? '00000000-0000-4000-8000-000000000002'
      : '00000000-0000-4000-8000-000000000001';
    res.writeHead(201, { Location: `${call.path}/${id}` }).end();
  } else if (call.method === 'POST' && call.path === '/api/v1/rfid-tags') {
    res.writeHead(201).end();
  } else {
    res.writeHead(204).end();
  }
}

test('creates the examples and simulates a completed and a running visit', async () => {
  const { calls, code, output } = await runSeed(success);
  assert.equal(code, 0, output);
  const posts = (path) => calls.filter((call) => call.method === 'POST' && call.path === path);
  assert.equal(posts('/api/v1/customers').length, 20);
  assert.equal(posts('/api/v1/tools').length, 4);
  assert.equal(posts('/api/v1/rfid-readers').length, 4);
  assert.deepEqual(posts('/api/v1/rfid-tags').map((call) => call.body.rfidTagId), ['00000001', '00000002']);
  assert.deepEqual(posts('/device/card').map((call) => call.body.DEVUSECASE), ['GI', 'GO', 'GI']);
  assert.deepEqual(posts('/api/v1/rfid-tag-assignments')[0].body, {
    customerId: '00000000-0000-4000-8000-000000000002',
    assignmentType: 'FIXED',
  });
});

test('refuses a nonempty collection before making any writes', async () => {
  const result = await runSeed((call, res) => {
    if (call.path === '/api/v1/rfid-tags') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('[{}]');
    } else {
      success(call, res);
    }
  });
  assert.equal(result.code, 1);
  assert.match(result.output, /not empty/);
  assert.ok(result.calls.every((call) => call.method === 'GET'));
});

test('reports a device refusal even when it returns HTTP 200', async () => {
  const result = await runSeed((call, res) => {
    if (call.path === '/device/card') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"STATE":"END","ICON":"STOP","ERROR":"refused"}');
    } else {
      success(call, res);
    }
  });
  assert.equal(result.code, 1);
  assert.match(result.output, /refused the simulated visit/);
  assert.match(result.output, /partial seed data/);
  assert.equal(result.calls.filter((call) => call.path === '/device/card').length, 1);
});
