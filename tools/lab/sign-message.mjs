#!/usr/bin/env node
// Print a signed Meross MQTT request as JSON. Pipe it to mosquitto_pub:
//
//   node tools/lab/sign-message.mjs GET Appliance.System.All lab/response \
//     > request.json
//   mosquitto_pub -h <broker> -p <port> --cafile ca.crt \
//     -t /appliance/<uuid>/subscribe -q 1 -m "$(cat request.json)"
//
// Arguments: [METHOD] [NAMESPACE] [FROM] [SHARED_KEY]
//
import { Message } from '@meross/lib';
import { md5 } from '@meross/lib/utils';

const method = process.argv[2] ?? 'GET';
const namespace = process.argv[3] ?? 'Appliance.System.All';
const from = process.argv[4] ?? 'lab/response';
const sharedKey = process.argv[5] ?? 'meross';

const message = new Message();
message.header.method = method;
message.header.namespace = namespace;
message.header.from = from;
message.header.messageId = md5(
  `${Date.now()}${Math.random()}`,
  'hex',
);
message.header.timestamp = Math.floor(Date.now() / 1000);
message.header.sign = md5(
  `${message.header.messageId}${sharedKey}${message.header.timestamp}`,
  'hex',
);

process.stdout.write(JSON.stringify(message));
