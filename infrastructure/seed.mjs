const port = process.env.SCHAFFBAR_SEED_PORT ?? '5000';
if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
  console.error('SCHAFFBAR_SEED_PORT must be a local TCP port between 1 and 65535.');
  process.exit(1);
}
const baseUrl = `http://127.0.0.1:${port}`;

const customerRows = [
  ['Max', 'Mustermann', '1985-03-12', true, 'max.mustermann', '+4915112345678', 'Musterstraße 1', 'EG', '10115', 'Berlin'],
  ['Erika', 'Musterfrau', '1990-07-25', false, 'erika.musterfrau', '+4915223456789', 'Beispielweg 23', null, '80331', 'München'],
  ['Hans', 'Schmidt', '1978-11-03', true, 'hans.schmidt', '+4915334567890', 'Hauptstraße 45', null, '50667', 'Köln'],
  ['Julia', 'Schneider', '1995-05-18', false, 'julia.schneider', '+4915445678901', 'Bahnhofstraße 12', null, '20095', 'Hamburg'],
  ['Peter', 'Fischer', '1982-09-30', true, 'peter.fischer', '+4915556789012', 'Lindenweg 7', null, '04109', 'Leipzig'],
  ['Anna', 'Weber', '1988-02-14', false, 'anna.weber', '+4915667890123', 'Gartenstraße 3', null, '70173', 'Stuttgart'],
  ['Lukas', 'Meyer', '1992-12-05', true, 'lukas.meyer', '+4915778901234', 'Kirchplatz 9', null, '90402', 'Nürnberg'],
  ['Sophie', 'Wagner', '1986-06-21', false, 'sophie.wagner', '+4915889012345', 'Schulstraße 5', null, '01067', 'Dresden'],
  ['Paul', 'Becker', '1993-08-09', true, 'paul.becker', '+4915990123456', 'Ringstraße 8', null, '28195', 'Bremen'],
  ['Laura', 'Hoffmann', '1981-04-27', false, 'laura.hoffmann', '+4916012345678', 'Marktplatz 2', null, '99084', 'Erfurt'],
  ['Tim', 'Keller', '1989-10-16', true, 'tim.keller', '+4916112345678', 'Seestraße 11', null, '24103', 'Kiel'],
  ['Mia', 'Krüger', '1996-01-22', false, 'mia.krueger', '+4916212345678', 'Parkallee 17', null, '28209', 'Bremen'],
  ['Felix', 'Zimmermann', '1984-07-13', true, 'felix.zimmermann', '+4916312345678', 'Waldweg 4', null, '37073', 'Göttingen'],
  ['Lea', 'Hartmann', '1991-03-29', false, 'lea.hartmann', '+4916412345678', 'Feldstraße 22', null, '34117', 'Kassel'],
  ['Jonas', 'Schulz', '1987-12-19', true, 'jonas.schulz', '+4916512345678', 'Bergstraße 6', null, '55116', 'Mainz'],
  ['Marie', 'Wolf', '1994-05-02', false, 'marie.wolf', '+4916612345678', 'Rosenweg 13', null, '89073', 'Ulm'],
  ['David', 'Neumann', '1983-09-07', true, 'david.neumann', '+4916712345678', 'Am Markt 10', null, '99084', 'Erfurt'],
  ['Lena', 'Schmitt', '1997-11-11', false, 'lena.schmitt', '+4916812345678', 'Dorfstraße 8', null, '93047', 'Regensburg'],
  ['Jan', 'Bauer', '1980-06-04', true, 'jan.bauer', '+4916912345678', 'Industriestraße 15', null, '66111', 'Saarbrücken'],
  ['Carolin', 'Bergmann', '1991-06-17', false, 'carolin.bergmann', '+4918012345678', 'Wilhelmstraße 17', null, '34117', 'Kassel'],
];

const tools = [
  ['Schleifmaschine', 'Elektrische Schleifmaschine'],
  ['Hobel', 'Elektrische Hobel'],
  ['Fräse', 'Elektrische Fräse'],
  ['Kreissäge', 'Elektrische Kreissäge'],
];

const readers = [
  { macAddress: '02:00:00:00:00:01', name: 'Werkstatt Eingang', socketName: null, type: 'GATE_KEEPER_IN' },
  { macAddress: '02:00:00:00:00:02', name: 'Switch Fräse', socketName: 'socket-6' },
  { macAddress: '02:00:00:00:00:03', name: 'Switch Kreissäge', socketName: 'socket-48' },
  { macAddress: '02:00:00:00:00:04', name: 'Werkstatt Ausgang', socketName: null, type: 'GATE_KEEPER_OUT' },
];

async function request(method, path, body, expectedStatus) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (response.status !== expectedStatus) {
    throw new Error(`${method} ${path}: expected HTTP ${expectedStatus}, got ${response.status}: ${await response.text()}`);
  }
  return response;
}

async function ensureEmpty() {
  for (const resource of ['customers', 'tools', 'rfid-readers', 'rfid-tags', 'rfid-tag-assignments', 'rfid-tag-assignments/history']) {
    const path = `/api/v1/${resource}`;
    const data = await (await request('GET', path, undefined, 200)).json();
    if (!Array.isArray(data)) throw new Error(`${path}: expected a JSON array.`);
    if (data.length !== 0) throw new Error(`${path} is not empty. No seed data was written.`);
  }
}

async function create(resource, body) {
  const path = `/api/v1/${resource}`;
  const response = await request('POST', path, body, 201);
  const location = response.headers.get('location');
  if (!location) throw new Error(`POST ${path}: missing Location header.`);
  const url = new URL(location, baseUrl);
  const match = url.pathname.match(new RegExp(`^${path}/([0-9a-fA-F-]{36})$`));
  if (url.origin !== baseUrl || !match) throw new Error(`POST ${path}: invalid Location ${location}.`);
  return match[1];
}

async function card(reader, tag, icon) {
  const response = await request('POST', '/device/card', {
    MACADDR: reader.macAddress,
    RFID: tag,
    DEVUSECASE: reader.type === 'GATE_KEEPER_IN' ? 'GI' : 'GO',
  }, 200);
  const result = await response.json();
  if (result.STATE !== 'END' || result.ICON !== icon || result.ERROR !== '') {
    throw new Error(`/device/card refused the simulated visit: ${JSON.stringify(result)}`);
  }
}

async function seed() {
  await ensureEmpty();
  console.log('Checked accessible collections; creating example data...');
  let sessionCustomerId;
  for (const [firstName, lastName, dateOfBirth, clubMember, email, phone, addressLine1, addressLine2, postalCode, city] of customerRows) {
    const id = await create('customers', {
      firstName, lastName, dateOfBirth, clubMember, email: `${email}@example.com`,
      phone, addressLine1, addressLine2, postalCode, city, country: 'Deutschland',
    });
    if (firstName === 'Peter' && lastName === 'Fischer') sessionCustomerId = id;
  }
  for (const [name, description] of tools) {
    await create('tools', { name, description, area: 'HOLZ', certificationRequirement: 'RED' });
  }
  for (const reader of readers) {
    const id = await create('rfid-readers', { macAddress: reader.macAddress });
    await request('PUT', `/api/v1/rfid-readers/${id}`, { name: reader.name, socketName: reader.socketName }, 204);
    if (reader.type) await request('PATCH', `/api/v1/rfid-readers/${id}/type`, { type: reader.type }, 204);
  }
  for (const rfidTagId of ['00000001', '00000002']) {
    await request('POST', '/api/v1/rfid-tags', { rfidTagId }, 201);
  }
  await request('POST', '/api/v1/rfid-tag-assignments', {
    customerId: sessionCustomerId, assignmentType: 'FIXED',
  }, 204);
  await request('PUT', '/api/v1/rfid-tag-assignments/assign', { rfidTagId: '00000001' }, 204);
  await card(readers[0], '00000001', 'HI');
  await card(readers[3], '00000001', 'BYE');
  await card(readers[0], '00000001', 'HI');
  console.log('Created 20 customers, 4 tools, 4 readers, 2 tags and an open session with two visits.');
}

seed().catch((error) => {
  console.error(`Seed failed: ${error.message}`);
  console.error('If writes already started, the database may contain partial seed data; inspect it before trying again.');
  process.exitCode = 1;
});
