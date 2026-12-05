#!/usr/bin/env node
// Raw capture of a Meross setup-mode device HTTP response.
// Run in Terminal (needs macOS Local Network permission):
//   node tools/capture-device.mjs [ip] [outfile]
import net from 'node:net';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';

const ip = process.argv[2] ?? '10.10.10.1';
const out = process.argv[3] ?? 'device-capture.txt';
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

const messageId = md5(crypto.randomUUID());
const timestamp = Math.floor(Date.now() / 1000);
const key = 'meross';
const sign = md5(`${messageId}${key}${timestamp}`);

const payload = JSON.stringify({
  header: {
    method: 'GET',
    namespace: 'Appliance.System.All',
    from: `http://${ip}/config`,
    messageId,
    timestamp,
    sign,
  },
  payload: {},
});

const request =
  `POST /config HTTP/1.1\r\n` +
  `Host: ${ip}\r\n` +
  `Content-Type: application/json; charset=utf-8\r\n` +
  `Accept: application/json\r\n` +
  `Content-Length: ${Buffer.byteLength(payload)}\r\n` +
  `Connection: close\r\n` +
  `\r\n` +
  payload;

const log = [];
const say = (s) => { console.log(s); log.push(s); };

function rawCapture() {
  return new Promise((resolve) => {
    const chunks = [];
    const socket = net.createConnection({ host: ip, port: 80 });
    const timer = setTimeout(() => {
      say('\n--- TIMEOUT after 10s ---');
      socket.destroy();
    }, 10000);

    socket.on('connect', () => {
      say(`CONNECTED to ${ip}:80`);
      say('--- REQUEST SENT ---');
      say(request);
      socket.write(request);
    });
    socket.on('data', (d) => {
      chunks.push(d);
      say(`--- CHUNK ${d.length} bytes ---`);
    });
    socket.on('error', (e) => { say(`SOCKET ERROR: ${e.code} ${e.message}`); clearTimeout(timer); resolve(); });
    socket.on('close', () => {
      clearTimeout(timer);
      const buf = Buffer.concat(chunks);
      say(`\n--- RAW RESPONSE (${buf.length} bytes) ---`);
      say('--- UTF-8 (escaped) ---');
      say(JSON.stringify(buf.toString('utf-8')));
      say('--- HEX ---');
      say(buf.toString('hex'));
      say('--- INSPECT ---');
      say(JSON.stringify(buf.toString('latin1').slice(0, 400)));
      resolve();
    });
    socket.on('end', () => say('SOCKET END (server closed)'));
  });
}

function nodeHttpCapture() {
  return new Promise((resolve) => {
    say('\n=== node:http with insecureHTTPParser: true ===');
    const req = http.request(
      { host: ip, port: 80, path: '/config', method: 'POST', insecureHTTPParser: true,
        headers: { 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json', 'Content-Length': Buffer.byteLength(payload) } },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          say(`STATUS ${res.statusCode} ${res.statusMessage}`);
          say(`HEADERS ${JSON.stringify(res.headers)}`);
          say(`BODY ${body}`);
          resolve();
        });
      },
    );
    req.on('error', (e) => { say(`ERROR ${e.code} ${e.message}`); resolve(); });
    req.setTimeout(10000, () => { say('TIMEOUT'); req.destroy(); });
    req.end(payload);
  });
}

await rawCapture();
await nodeHttpCapture();
fs.writeFileSync(out, log.join('\n'));
console.log(`\nWrote ${out}`);
