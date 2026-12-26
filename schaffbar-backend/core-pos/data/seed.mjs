import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const customers = [
  ['Max', 'Mustermann', '1985-03-12', true, 'max.mustermann@example.com', '+4915112345678', 'Musterstraße 1', 'EG', '10115', 'Berlin'],
  ['Erika', 'Musterfrau', '1990-07-25', false, 'erika.musterfrau@example.com', '+4915223456789', 'Beispielweg 23', null, '80331', 'München'],
  ['Hans', 'Schmidt', '1978-11-03', true, 'hans.schmidt@example.com', '+4915334567890', 'Hauptstraße 45', null, '50667', 'Köln'],
  ['Julia', 'Schneider', '1995-05-18', false, 'julia.schneider@example.com', '+4915445678901', 'Bahnhofstraße 12', null, '20095', 'Hamburg'],
  ['Peter', 'Fischer', '1982-09-30', true, 'peter.fischer@example.com', '+4915556789012', 'Lindenweg 7', null, '04109', 'Leipzig'],
  ['Anna', 'Weber', '1988-02-14', false, 'anna.weber@example.com', '+4915667890123', 'Gartenstraße 3', null, '70173', 'Stuttgart'],
  ['Lukas', 'Meyer', '1992-12-05', true, 'lukas.meyer@example.com', '+4915778901234', 'Kirchplatz 9', null, '90402', 'Nürnberg'],
  ['Sophie', 'Wagner', '1986-06-21', false, 'sophie.wagner@example.com', '+4915889012345', 'Schulstraße 5', null, '01067', 'Dresden'],
  ['Paul', 'Becker', '1993-08-09', true, 'paul.becker@example.com', '+4915990123456', 'Ringstraße 8', null, '28195', 'Bremen'],
  ['Laura', 'Hoffmann', '1981-04-27', false, 'laura.hoffmann@example.com', '+4916012345678', 'Marktplatz 2', null, '99084', 'Erfurt'],
  ['Tim', 'Keller', '1989-10-16', true, 'tim.keller@example.com', '+4916112345678', 'Seestraße 11', null, '24103', 'Kiel'],
  ['Mia', 'Krüger', '1996-01-22', false, 'mia.krueger@example.com', '+4916212345678', 'Parkallee 17', null, '28209', 'Bremen'],
  ['Felix', 'Zimmermann', '1984-07-13', true, 'felix.zimmermann@example.com', '+4916312345678', 'Waldweg 4', null, '37073', 'Göttingen'],
  ['Lea', 'Hartmann', '1991-03-29', false, 'lea.hartmann@example.com', '+4916412345678', 'Feldstraße 22', null, '34117', 'Kassel'],
  ['Jonas', 'Schulz', '1987-12-19', true, 'jonas.schulz@example.com', '+4916512345678', 'Bergstraße 6', null, '55116', 'Mainz'],
  ['Marie', 'Wolf', '1994-05-02', false, 'marie.wolf@example.com', '+4916612345678', 'Rosenweg 13', null, '89073', 'Ulm'],
  ['David', 'Neumann', '1983-09-07', true, 'david.neumann@example.com', '+4916712345678', 'Am Markt 10', null, '99084', 'Erfurt'],
  ['Lena', 'Schmitt', '1997-11-11', false, 'lena.schmitt@example.com', '+4916812345678', 'Dorfstraße 8', null, '93047', 'Regensburg'],
  ['Jan', 'Bauer', '1980-06-04', true, 'jan.bauer@example.com', '+4916912345678', 'Industriestraße 15', null, '66111', 'Saarbrücken'],
  ['Carolin', 'Bergmann', '1991-06-17', false, 'carolin.bergmann@example.com', '+4918012345678', 'Wilhelmstraße 17', null, '34117', 'Kassel'],
].map(([firstName, lastName, dateOfBirth, clubMember, email, phone, addressLine1, addressLine2, postalCode, city]) => ({
  firstName, lastName, dateOfBirth, clubMember, email, phone, addressLine1, addressLine2, postalCode, city, country: 'Deutschland',
}));

const tools = [
  ['Schleifmaschine', 'Elektrische Schleifmaschine'],
  ['Hobel', 'Elektrische Hobel'],
  ['Fräse', 'Elektrische Fräse'],
  ['Kreissäge', 'Elektrische Kreissäge'],
].map(([name, description]) => ({ name, description, area: 'WOOD', certificationRequirement: 'RED' }));

const readers = [
  { macAddress: '34:CD:B0:D3:8F:0C', name: 'Werkstatt Eingang', socketName: null, type: null },
  { macAddress: '34:CD:B0:D3:A9:30', name: 'Switch Fräse', socketName: 'Socket 6', type: null },
  { macAddress: '34:CD:B0:D3:95:C0', name: 'Switch Kreissäge', socketName: 'Socket 48', type: null },
  { macAddress: '02:00:00:00:00:01', name: 'Beispiel Eingang', socketName: null, type: 'GATE_KEEPER_IN' },
  { macAddress: '02:00:00:00:00:02', name: 'Beispiel Ausgang', socketName: null, type: 'GATE_KEEPER_OUT' },
];

// the Shelly mocks shelly-1 … shelly-3 of infrastructure/docker-compose.yml (profile dev)
const wifiRelays = [
  { type: 'SHELLY_1_GEN3', ipAddress: '172.28.10.10', socketName: 'relay-fraese' },
  { type: 'SHELLY_1', ipAddress: '172.28.10.11', socketName: 'relay-kreissaege' },
  { type: 'SHELLY_1', ipAddress: '172.28.10.12', socketName: null },
];

const tags = ['2373C001', 'C385A62C'];
const sessionCustomerEmail = 'peter.fischer@example.com';

function localBaseUrl(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Backend URL must be a loopback origin without credentials, path, query, or fragment.');
  }
  return url.origin;
}

function matching(records, predicate, label) {
  const matches = records.filter(predicate);
  if (matches.length > 1) throw new Error(`Ambiguous ${label}: multiple matches.`);
  return matches[0];
}

function requireFields(actual, expected, label) {
  for (const [key, value] of Object.entries(expected)) {
    if (actual[key] !== value) throw new Error(`Conflicting ${label}: ${key} differs; existing data was not changed.`);
  }
}

function createdId(response, resource) {
  const location = response.headers.get('location');
  const match = location?.match(new RegExp(`^/api/v1/${resource}/([0-9a-f-]+)$`, 'i'));
  if (!match) throw new Error(`Missing or invalid Location for created ${resource}.`);
  return match[1];
}

function isExampleSession(session) {
  const visits = session?.workshopUsages;
  return session?.status === 'OPEN' && Array.isArray(visits) && visits.length === 2
    && visits.every((visit) => typeof visit.entryTime === 'string'
      && (visit.exitTime === null || typeof visit.exitTime === 'string'))
    && visits.filter((visit) => visit.exitTime === null).length === 1;
}

export async function seed(baseUrl = 'http://127.0.0.1:5000', log = console.log) {
  const origin = localBaseUrl(baseUrl);

  async function request(method, path, body, expectedStatus = 200) {
    const response = await fetch(`${origin}${path}`, {
      method,
      redirect: 'error',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    if (response.status !== expectedStatus) {
      throw new Error(`${method} ${path}: HTTP ${response.status}; expected ${expectedStatus}${text ? `: ${text}` : ''}`);
    }
    return { response, data: text ? JSON.parse(text) : null };
  }

  async function create(path, body) {
    return (await request('POST', path, body, 201)).response;
  }

  const existingCustomers = (await request('GET', '/api/v1/customers')).data;
  let sessionCustomerId;
  for (const customer of customers) {
    const existing = matching(existingCustomers, (item) => item.email.toLowerCase() === customer.email.toLowerCase(), `customer ${customer.email}`);
    let id;
    if (existing) {
      requireFields({ ...existing, ...existing.address }, customer, `customer ${customer.email}`);
      id = existing.id;
      log(`Skipped customer ${customer.email}`);
    } else {
      id = createdId(await create('/api/v1/customers', customer), 'customers');
      log(`Created customer ${customer.email}`);
    }
    if (customer.email === sessionCustomerEmail) sessionCustomerId = id;
  }

  const existingTools = (await request('GET', '/api/v1/tools')).data;
  for (const tool of tools) {
    const existing = matching(existingTools, (item) => item.name.toLowerCase() === tool.name.toLowerCase(), `tool ${tool.name}`);
    if (existing) {
      requireFields(existing, tool, `tool ${tool.name}`);
      log(`Skipped tool ${tool.name}`);
    } else {
      await create('/api/v1/tools', tool);
      log(`Created tool ${tool.name}`);
    }
  }

  const existingReaders = (await request('GET', '/api/v1/rfid-readers')).data;
  for (const reader of readers) {
    const existing = matching(existingReaders, (item) => item.macAddress.toUpperCase() === reader.macAddress, `reader ${reader.macAddress}`);
    if (existing) {
      requireFields(existing, reader, `reader ${reader.macAddress}`);
      log(`Skipped reader ${reader.macAddress}`);
    } else {
      const id = createdId(await create('/api/v1/rfid-readers', { macAddress: reader.macAddress }), 'rfid-readers');
      await request('PUT', `/api/v1/rfid-readers/${id}`, { name: reader.name, socketName: reader.socketName }, 204);
      if (reader.type) await request('PATCH', `/api/v1/rfid-readers/${id}/type`, { type: reader.type }, 204);
      log(`Created reader ${reader.macAddress}`);
    }
  }

  const existingWifiRelays = (await request('GET', '/api/v1/wifi-relays')).data;
  for (const wifiRelay of wifiRelays) {
    const existing = matching(existingWifiRelays, (item) => item.ipAddress === wifiRelay.ipAddress, `WLAN relay ${wifiRelay.ipAddress}`);
    if (existing) {
      requireFields(existing, wifiRelay, `WLAN relay ${wifiRelay.ipAddress}`);
      log(`Skipped WLAN relay ${wifiRelay.ipAddress}`);
    } else {
      createdId(await create('/api/v1/wifi-relays', wifiRelay), 'wifi-relays');
      log(`Created WLAN relay ${wifiRelay.ipAddress}`);
    }
  }

  const existingTags = (await request('GET', '/api/v1/rfid-tags')).data;
  for (const id of tags) {
    const existing = matching(existingTags, (item) => item.id === id, `tag ${id}`);
    if (existing) {
      requireFields(existing, { active: true }, `tag ${id}`);
      log(`Skipped tag ${id}`);
    } else {
      await create('/api/v1/rfid-tags', { rfidTagId: id });
      log(`Created tag ${id}`);
    }
  }

  const sessionPath = `/api/v1/workshop-sessions/${sessionCustomerId}/open`;
  const existingSession = (await request('GET', sessionPath)).data;
  if (existingSession && !isExampleSession(existingSession)) {
    throw new Error('Existing session has an ambiguous visit state; it was not changed.');
  }

  const assignmentPath = '/api/v1/rfid-tag-assignments';
  let assignments = (await request('GET', assignmentPath)).data;
  let assignment = matching(assignments, (item) => item.customerId === sessionCustomerId, 'example customer assignment');
  const tagAssignment = matching(assignments, (item) => item.rfidTagId === tags[0], `assignment of tag ${tags[0]}`);
  if (tagAssignment && tagAssignment.customerId !== sessionCustomerId) throw new Error(`Tag ${tags[0]} belongs to another customer.`);
  if (assignment) {
    if (assignment.assignmentType !== 'FIXED'
        || !['ASSIGNED', 'WAITING_FOR_ASSIGNMENT'].includes(assignment.status)
        || (assignment.status === 'ASSIGNED' && assignment.rfidTagId !== tags[0])) {
      throw new Error('Conflicting example customer RFID assignment; it was not changed.');
    }
  }

  if (!assignment || assignment.status === 'WAITING_FOR_ASSIGNMENT') {
    const otherWaiting = assignments.find((item) => item.status === 'WAITING_FOR_ASSIGNMENT' && item.customerId !== sessionCustomerId);
    if (otherWaiting) throw new Error('Another RFID assignment is waiting; finish or cancel it before seeding.');
    if (!assignment) await request('POST', assignmentPath, { customerId: sessionCustomerId, assignmentType: 'FIXED' }, 204);
    assignments = (await request('GET', assignmentPath)).data;
    assignment = matching(assignments, (item) => item.status === 'WAITING_FOR_ASSIGNMENT', 'waiting RFID assignment');
    if (!assignment || assignment.customerId !== sessionCustomerId || assignment.assignmentType !== 'FIXED') {
      throw new Error('The waiting RFID assignment changed; no tag was assigned.');
    }
    await request('PUT', `${assignmentPath}/assign`, { rfidTagId: tags[0] }, 204);
    assignments = (await request('GET', assignmentPath)).data;
    assignment = matching(assignments, (item) => item.customerId === sessionCustomerId, 'example customer assignment');
    if (!assignment || assignment.status !== 'ASSIGNED' || assignment.rfidTagId !== tags[0]) {
      throw new Error('Could not verify the example RFID assignment.');
    }
    log(`Assigned tag ${tags[0]} to ${sessionCustomerEmail}`);
  } else {
    log(`Skipped assignment of tag ${tags[0]}`);
  }

  if (existingSession) {
    log(`Skipped existing example session for ${sessionCustomerEmail}`);
    return;
  }

  for (const [macAddress, useCase, icon] of [
    [readers[3].macAddress, 'GI', 'HI'],
    [readers[4].macAddress, 'GO', 'BYE'],
    [readers[3].macAddress, 'GI', 'HI'],
  ]) {
    const { data } = await request('POST', '/device/card', { MACADDR: macAddress, RFID: tags[0], DEVUSECASE: useCase });
    if (!data || data.STATE !== 'END' || data.ERROR !== '' || data.ICON !== icon) {
      throw new Error(`Device ${useCase} failed: ${JSON.stringify(data)}`);
    }
  }
  const session = (await request('GET', sessionPath)).data;
  if (!isExampleSession(session)) {
    throw new Error('Could not verify the example session and visits.');
  }
  log(`Created example session for ${sessionCustomerEmail}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  if (process.argv.length > 3) {
    console.error('Usage: node seed.mjs [http://127.0.0.1:5000]');
    process.exitCode = 1;
  } else {
    console.log('Development data only. Ensure this local backend uses a development database and is not shared during seeding.');
    seed(process.argv[2]).catch((error) => {
      console.error(`Seeding stopped: ${error.message}\nEarlier changes may have succeeded; inspect the data before retrying.`);
      process.exitCode = 1;
    });
  }
}
