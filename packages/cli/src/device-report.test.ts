import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import { buildDeviceReport, parseHttpResponse } from './device-report.js';

const body = JSON.stringify({
  header: { method: 'GETACK', namespace: 'Appliance.System.All' },
  payload: {
    all: {
      system: {
        hardware: {
          type: 'mss310',
          subType: 'us',
          version: '2.0.0',
          chipType: 'mt7682',
          uuid: '18121135478652251a1034298f13c643',
          macAddress: '34:29:8f:13:c6:43',
        },
        firmware: {
          version: '2.1.16',
          homekitVersion: '4.1',
          encrypt: 1,
        },
      },
    },
  },
});

const response = Buffer.from(
  `HTTP/1.1 200 OK\nContent-Type: application/json\r\n\r\n${body}\n`,
);

test('parseHttpResponse splits headers and parses JSON', () => {
  const parsed = parseHttpResponse(response);
  assert.equal(parsed.statusLine, 'HTTP/1.1 200 OK');
  assert.deepEqual(JSON.parse(parsed.body), JSON.parse(body));
  assert.equal((parsed.json as { payload: unknown }).payload !== undefined, true);
});

test('buildDeviceReport includes device details and submission command', () => {
  const report = buildDeviceReport({
    rawCapture: '--- REQUEST ---\nPOST /config\n--- RESPONSE ---\n' + body,
    response,
    ip: '192.168.1.201',
    port: 80,
    cliVersion: '2.0.2',
    capturePath: 'device-capture.txt',
    reportPath: 'device-report.md',
  });

  assert.match(report, /# Meross device report/);
  assert.match(report, /\| Model \| mss310 \|/);
  assert.match(report, /\| Firmware \| 2\.1\.16 \|/);
  assert.match(report, /\| MAC \| 34:29:8f:13:c6:43 \|/);
  assert.match(report, /device-capture\.txt/);
  assert.match(report, /gh issue create --repo bytespider\/meross/);
  assert.match(report, /--body-file "device-report\.md"/);
  assert.match(report, /\[Device\] mss310 2\.1\.16/);
});

test('buildDeviceReport handles a non-JSON response', () => {
  const bad = Buffer.from(
    'HTTP/1.1 200 OK\nContent-Type: text/plain\r\n\r\nnot json\n',
  );
  const report = buildDeviceReport({
    rawCapture: 'raw',
    response: bad,
    ip: '10.10.10.1',
    port: 80,
    cliVersion: '2.0.2',
    reportPath: 'device-report.md',
  });

  assert.match(report, /\| Model \| — \|/);
  assert.match(report, /Status: HTTP\/1\.1 200 OK/);
  assert.match(report, /gh issue create/);
});
