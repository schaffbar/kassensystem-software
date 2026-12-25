import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { afterEach, test } from 'node:test';

import { seed } from './seed.mjs';

const servers = [];
const quiet = () => {};

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  })));
});

async function fixture() {
  const state = { customers: [], tools: [], readers: [], wifiRelays: [], tags: [], assignments: [], session: null, writes: [], failDevice: 0 };
  let nextId = 0;
  const id = () => `00000000-0000-4000-8000-${String(++nextId).padStart(12, '0')}`;
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : null;
    const path = new URL(req.url, 'http://localhost').pathname;
    const method = req.method;
    if (method !== 'GET') state.writes.push(`${method} ${path}`);
    const send = (status, data, location) => {
      res.writeHead(status, { ...(location ? { Location: location } : {}), 'Content-Type': 'application/json' });
      res.end(data === undefined ? undefined : JSON.stringify(data));
    };
    const collections = {
      '/api/v1/customers': state.customers,
      '/api/v1/tools': state.tools,
      '/api/v1/rfid-readers': state.readers,
      '/api/v1/wifi-relays': state.wifiRelays,
      '/api/v1/rfid-tags': state.tags,
      '/api/v1/rfid-tag-assignments': state.assignments,
    };
    if (method === 'GET' && collections[path]) return send(200, collections[path]);
    if (method === 'GET' && /^\/api\/v1\/workshop-sessions\/[^/]+\/open$/.test(path)) {
      return send(200, state.session ?? undefined);
    }
    if (method === 'POST' && path === '/api/v1/customers') {
      const { addressLine1, addressLine2, postalCode, city, country, ...customer } = body;
      customer.id = id();
      customer.address = { addressLine1, addressLine2, postalCode, city, country };
      state.customers.push(customer);
      return send(201, undefined, `${path}/${customer.id}`);
    }
    if (method === 'POST' && path === '/api/v1/tools') {
      state.tools.push({ ...body, id: id() });
      return send(201);
    }
    if (method === 'POST' && path === '/api/v1/rfid-readers') {
      const reader = { id: id(), macAddress: body.macAddress, name: null, socketName: null, type: null };
      state.readers.push(reader);
      return send(201, undefined, `${path}/${reader.id}`);
    }
    const readerPath = path.match(/^\/api\/v1\/rfid-readers\/([^/]+)(\/type)?$/);
    if (readerPath && (method === 'PUT' || method === 'PATCH')) {
      const reader = state.readers.find((item) => item.id === readerPath[1]);
      if (!reader) return send(404);
      Object.assign(reader, body);
      return send(204);
    }
    if (method === 'POST' && path === '/api/v1/wifi-relays') {
      if (state.wifiRelays.some((item) => item.ipAddress === body.ipAddress)) {
        return send(409, { code: 'WIFI_RELAY_IP_ADDRESS_ALREADY_USED' });
      }
      const wifiRelay = { id: id(), ...body, createdAt: '2026-01-01T00:00:00Z' };
      state.wifiRelays.push(wifiRelay);
      return send(201, undefined, `${path}/${wifiRelay.id}`);
    }
    if (method === 'POST' && path === '/api/v1/rfid-tags') {
      state.tags.push({ id: body.rfidTagId, active: true });
      return send(201);
    }
    if (method === 'POST' && path === '/api/v1/rfid-tag-assignments') {
      state.assignments.push({ ...body, id: id(), status: 'WAITING_FOR_ASSIGNMENT', rfidTagId: null });
      return send(204);
    }
    if (method === 'PUT' && path === '/api/v1/rfid-tag-assignments/assign') {
      const waiting = state.assignments.find((item) => item.status === 'WAITING_FOR_ASSIGNMENT');
      if (!waiting) return send(409, { detail: 'No waiting assignment' });
      Object.assign(waiting, { status: 'ASSIGNED', rfidTagId: body.rfidTagId });
      return send(204);
    }
    if (method === 'POST' && path === '/device/card') {
      state.failDevice--;
      if (state.failDevice === 0) return send(200, { STATE: 'END', ERROR: 'Device rejected request', ICON: 'ERROR' });
      if (body.DEVUSECASE === 'GI') {
        state.session ??= { status: 'OPEN', workshopUsages: [] };
        state.session.workshopUsages.push({ entryTime: '2026-01-01T00:00:00Z', exitTime: null });
        return send(200, { STATE: 'END', ERROR: '', ICON: 'HI' });
      }
      const running = state.session?.workshopUsages.find((usage) => usage.exitTime === null);
      if (!running) return send(200, { STATE: 'END', ERROR: 'Not checked in', ICON: 'ERROR' });
      running.exitTime = '2026-01-01T00:00:00Z';
      return send(200, { STATE: 'END', ERROR: '', ICON: 'BYE' });
    }
    return send(404, { method, path });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  return { state, url: `http://127.0.0.1:${server.address().port}` };
}

test('seeds the example data and skips it on a second run', async () => {
  const { state, url } = await fixture();
  await seed(url, quiet);
  assert.equal(state.customers.length, 20);
  assert.equal(state.tools.length, 4);
  assert.equal(state.readers.length, 5);
  assert.deepEqual(state.wifiRelays.map((relay) => [relay.type, relay.socketName === null]),
    [['SHELLY_1_GEN3', false], ['SHELLY_1', false], ['SHELLY_2', true]]);
  assert.equal(state.tags.length, 2);
  assert.equal(state.assignments.length, 1);
  assert.deepEqual(state.session.workshopUsages.map((visit) => visit.exitTime === null), [false, true]);
  const writes = state.writes.length;
  await seed(url, quiet);
  assert.equal(state.writes.length, writes);
});

test('stops without changing an ambiguous matching customer', async () => {
  const { state, url } = await fixture();
  state.customers.push(
    { email: 'max.mustermann@example.com' },
    { email: 'MAX.MUSTERMANN@example.com' },
  );
  await assert.rejects(seed(url, quiet), /Ambiguous customer/);
  assert.deepEqual(state.writes, []);
});

test('does not overwrite a customer with the same email but different details', async () => {
  const { state, url } = await fixture();
  state.customers.push({ email: 'max.mustermann@example.com', firstName: 'Different', address: {} });
  await assert.rejects(seed(url, quiet), /Conflicting customer .* firstName differs/);
  assert.deepEqual(state.writes, []);
});

test('does not overwrite a WLAN relay with the same IP address but a different type', async () => {
  const { state, url } = await fixture();
  state.wifiRelays.push({ id: 'other', type: 'SHELLY_2', ipAddress: '192.168.10.41', socketName: 'relay-fraese' });
  await assert.rejects(seed(url, quiet), /Conflicting WLAN relay 192.168.10.41: type differs/);
  assert.ok(!state.writes.includes('POST /api/v1/wifi-relays'));
  assert.equal(state.wifiRelays[0].type, 'SHELLY_2');
});

test('does not interfere with another waiting assignment', async () => {
  const { state, url } = await fixture();
  state.assignments.push({ customerId: 'other', status: 'WAITING_FOR_ASSIGNMENT', rfidTagId: null });
  await assert.rejects(seed(url, quiet), /Another RFID assignment is waiting/);
  assert.ok(!state.writes.includes('PUT /api/v1/rfid-tag-assignments/assign'));
  assert.ok(!state.writes.includes('POST /device/card'));
});

test('a completed seed does not disturb an unrelated waiting assignment on rerun', async () => {
  const { state, url } = await fixture();
  await seed(url, quiet);
  state.assignments.push({ customerId: 'other', status: 'WAITING_FOR_ASSIGNMENT', rfidTagId: null });
  const writes = state.writes.length;
  await seed(url, quiet);
  assert.equal(state.writes.length, writes);
});

test('resumes its own waiting tag assignment', async () => {
  const { state, url } = await fixture();
  await seed(url, quiet);
  state.session = null;
  Object.assign(state.assignments[0], { status: 'WAITING_FOR_ASSIGNMENT', rfidTagId: null });
  await seed(url, quiet);
  assert.equal(state.assignments[0].status, 'ASSIGNED');
  assert.equal(state.session.workshopUsages.length, 2);
});

test('detects an HTTP 200 device error and refuses an ambiguous partial session on retry', async () => {
  const { state, url } = await fixture();
  state.failDevice = 2;
  await assert.rejects(seed(url, quiet), /Device GO failed/);
  const writes = state.writes.length;
  await assert.rejects(seed(url, quiet), /ambiguous visit state/);
  assert.equal(state.writes.length, writes);
});

test('rejects remote targets and HTTP redirects', async () => {
  await assert.rejects(seed('http://example.com:5000', quiet), /loopback/);
  const server = createServer((req, res) => {
    res.writeHead(302, { Location: 'http://example.com/' });
    res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  await assert.rejects(seed(`http://127.0.0.1:${server.address().port}`, quiet), /fetch failed/);
});
