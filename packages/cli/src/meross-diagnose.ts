#!/usr/bin/env node

'use strict';

import pkg from '../package.json' with { type: 'json' };
import { program } from 'commander';
import { createConnection, type Socket } from 'node:net';
import { writeFileSync } from 'node:fs';
import { Message, Method, Namespace } from '@meross/lib';
import { md5 } from '@meross/lib/utils';
import { writeError } from './ui.js';
import { buildDeviceReport } from './device-report.js';

type Options = {
  ip: string;
  port: string;
  timeout: string;
  key: string;
  output?: string;
  report?: string;
};

program
  .version(pkg.version)
  .option('-a, --ip <ip>', 'Device IP address', '10.10.10.1')
  .option('-p, --port <port>', 'HTTP port', '80')
  .option(
    '-t, --timeout <ms>',
    'Capture timeout in milliseconds',
    '10000',
  )
  .option('-k, --key <shared-key>', 'Shared key for signing', 'meross')
  .option('-o, --output <file>', 'Write the capture to a file')
  .option('--report <file>', 'Write a Markdown device report')
  .parse(process.argv);

const options = program.opts<Options>();
const ip = options.ip;
const port = Number(options.port);
const timeout = Number(options.timeout);
const capturePath =
  options.output ??
  (options.report ? options.report.replace(/\.md$/i, '') + '.txt' : undefined);

const message = new Message();
message.header.method = Method.GET;
message.header.namespace = Namespace.SYSTEM_ALL;
message.header.from = `http://${ip}/config`;
message.header.messageId = md5(`${Date.now()}${Math.random()}`, 'hex');
message.header.timestamp = Math.floor(Date.now() / 1000);
message.header.sign = md5(
  `${message.header.messageId}${options.key}${message.header.timestamp}`,
  'hex',
);

const body = JSON.stringify(message);
const request =
  `POST /config HTTP/1.1\r\n` +
  `Host: ${ip}\r\n` +
  `Content-Type: application/json; charset=utf-8\r\n` +
  `Accept: application/json\r\n` +
  `Content-Length: ${Buffer.byteLength(body)}\r\n` +
  `Connection: close\r\n` +
  `\r\n` +
  body;

const chunks: Buffer[] = [];
let socket: Socket | undefined;
let timer: NodeJS.Timeout | undefined;
let settled = false;

const finish = (error?: string) => {
  if (settled) {
    return;
  }
  settled = true;
  if (timer) {
    clearTimeout(timer);
  }
  socket?.destroy();

  const response = Buffer.concat(chunks);

  if (error) {
    writeError(`${error}\n`);
    process.exitCode = 1;
  }
  if (!error && response.length === 0) {
    writeError('No response received\n');
    process.exitCode = 1;
  }

  const capture = [
    `--- REQUEST to ${ip}:${port} ---`,
    request,
    '',
    `--- RESPONSE (${response.length} bytes, UTF-8 escaped) ---`,
    JSON.stringify(response.toString('utf-8')),
    '',
    '--- RESPONSE (HEX) ---',
    response.toString('hex'),
  ].join('\n');

  if (capturePath) {
    writeFileSync(capturePath, capture);
    process.stdout.write(`Wrote ${capturePath}\n`);
  } else {
    process.stdout.write(`${capture}\n`);
  }

  if (options.report) {
    const markdown = buildDeviceReport({
      rawCapture: capture,
      response,
      ip,
      port,
      cliVersion: pkg.version,
      capturePath,
      reportPath: options.report,
    });
    writeFileSync(options.report, markdown);
    process.stdout.write(`Wrote ${options.report}\n`);
  }
};

socket = createConnection({ host: ip, port });
timer = setTimeout(() => finish(`Timed out after ${timeout}ms`), timeout);

socket.on('connect', () => {
  socket?.write(request);
});
socket.on('data', (chunk) => {
  chunks.push(chunk);
});
socket.on('end', () => finish());
socket.on('close', () => finish());
socket.on('error', (error) => {
  finish(`Connection failed: ${error.message}`);
});
