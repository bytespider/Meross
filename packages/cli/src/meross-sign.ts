#!/usr/bin/env node

'use strict';

import pkg from '../package.json' with { type: 'json' };
import { program } from 'commander';
import { Message, Method, Namespace } from '@meross/lib';
import { md5 } from '@meross/lib/utils';
import { writeError } from './ui.js';

type Options = {
  method: string;
  namespace: string;
  from: string;
  key: string;
  messageId?: string;
  timestamp?: string;
  payload: string;
};

program
  .version(pkg.version)
  .option('-m, --method <method>', 'GET or SET', 'GET')
  .option(
    '-n, --namespace <namespace>',
    'Message namespace',
    'Appliance.System.All',
  )
  .option('-f, --from <topic>', 'Reply topic (from header)', 'lab/response')
  .option('-k, --key <shared-key>', 'Shared key for signing', 'meross')
  .option('-i, --message-id <id>', 'Message id (default random)')
  .option('-t, --timestamp <timestamp>', 'Unix timestamp (default now)')
  .option('-p, --payload <json>', 'Payload JSON', '{}')
  .parse(process.argv);

const options = program.opts<Options>();
const method = options.method.toUpperCase();

if (method !== 'GET' && method !== 'SET') {
  writeError('Method must be GET or SET\n');
  process.exit(1);
}

let payload: Record<string, any>;
try {
  const parsed = JSON.parse(options.payload);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    writeError('Payload must be a JSON object\n');
    process.exit(1);
  }
  payload = parsed;
} catch (error) {
  writeError(`Invalid payload JSON: ${(error as Error).message}\n`);
  process.exit(1);
}

const message = new Message();
message.header.method = method as Method;
message.header.namespace = options.namespace as Namespace;
message.header.from = options.from;
message.header.messageId =
  options.messageId ?? md5(`${Date.now()}${Math.random()}`, 'hex');
message.header.timestamp = options.timestamp
  ? Number(options.timestamp)
  : Math.floor(Date.now() / 1000);
message.header.sign = md5(
  `${message.header.messageId}${options.key}${message.header.timestamp}`,
  'hex',
);
message.payload = payload;

process.stdout.write(`${JSON.stringify(message)}\n`);
