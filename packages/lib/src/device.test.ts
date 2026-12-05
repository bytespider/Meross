import test from 'node:test';
import assert from 'node:assert/strict';
import { Device } from './device.js';

test('configureKey writes the new key and reuses the gateway', async () => {
  const sent: any[] = [];
  const transport = {
    send: async (payload: any) => {
      sent.push(payload);
      return { header: {}, payload: {} };
    },
  };

  const device = new Device();
  device.setTransport(transport as any);

  await device.configureKey('meross', ['127.0.0.1:1883'], 0);

  assert.equal(sent.length, 1);
  const { message } = sent[0];
  assert.equal(message.header.namespace, 'Appliance.Config.Key');
  assert.equal(message.header.method, 'SET');
  assert.deepEqual(message.payload.key, {
    userId: '0',
    key: 'meross',
    gateway: {
      host: '127.0.0.1',
      port: 1883,
      secondHost: '127.0.0.1',
      secondPort: 1883,
      redirect: 1,
    },
  });
});
