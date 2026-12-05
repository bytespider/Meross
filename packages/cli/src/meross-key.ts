#!/usr/bin/env node

'use strict';

import pkg from '../package.json' with { type: 'json' };
import { program, InvalidOptionArgumentError } from 'commander';
import { HTTPTransport, Device, CloudCredentials, Namespace } from '@meross/lib';
import { computePresharedPrivateKey } from '@meross/lib/utils';
import { generateKeyPair } from '@meross/lib/encryption';
import { progressFunctionWithMessage } from './cli.js';
import { writeError, writeSuccess, writeWarning } from './ui.js';

type Options = {
  ip: string;
  key: string;
  newKey: string;
  mqtt?: string[];
  user: number;
  privateKey: string | boolean;
  quiet: boolean;
};

const collection = (value: string, store: string[] = []) => {
  store.push(value);
  return store;
};

const parseIntWithValidation = (value: string) => {
  const i = parseInt(value);
  if (isNaN(i)) {
    throw new InvalidOptionArgumentError(`Value should be an integer`);
  }

  return i;
};

program
  .version(pkg.version)
  .arguments('[options]')
  .option(
    '-a, --ip <ip>',
    'Send command to device with this IP address',
    '10.10.10.1'
  )
  .option(
    '-k, --key <current-key>',
    'Current shared key used to sign the change',
    'meross'
  )
  .requiredOption('-n, --new-key <new-key>', 'New shared key to store on the device')
  .option(
    '--mqtt <mqtt-server>',
    'MQTT gateway to store with the key (defaults to the device current broker)',
    collection
  )
  .option(
    '-u, --user <user-id>',
    'Integer id. Used by devices connected to the Meross Cloud',
    parseIntWithValidation,
    0
  )
  .option(
    '--private-key [private-key]',
    'Private key for ECDH key exchange. If not provided a new one will be generated'
  )
  .option('-q, --quiet', 'Suppress all output', false)
  .parse(process.argv);

export const options = program.opts<Options>();

const { ip, key, newKey, user: userId } = options;
const { quiet } = options;

try {
  const credentials = new CloudCredentials(userId, key);
  const transport = new HTTPTransport({
    url: `http://${ip}/config`,
    credentials,
  });
  const device = new Device();

  device.setTransport(transport);

  const fetchDeviceInfo = async () => {
    const {
      system: { hardware, firmware },
    } = await device.fetchDeviceInfo();
    writeSuccess(
      `${hardware.type} (hardware: ${hardware.version}, firmware: ${firmware.version})`
    );
  };
  await (quiet
    ? device.fetchDeviceInfo()
    : progressFunctionWithMessage(fetchDeviceInfo, 'Fetching device information'));

  const fetchDeviceAbilities = () => device.fetchDeviceAbilities();
  await (quiet
    ? fetchDeviceAbilities()
    : progressFunctionWithMessage(
        fetchDeviceAbilities,
        'Fetching device abilities'
      ));

  if (
    device.hasAbility(Namespace.ENCRYPT_ECDHE) &&
    !device.encryptionKeys.sharedKey
  ) {
    let { privateKey } = options;

    if (privateKey === true) {
      const { privateKey: generatedPrivateKey } = await generateKeyPair();
      privateKey = generatedPrivateKey.toString('base64');
    }

    if (!privateKey) {
      privateKey = computePresharedPrivateKey(
        device.id,
        key,
        device.hardware.macAddress
      );
    }

    await device.setPrivateKey(Buffer.from(privateKey, 'base64'));

    const exchangeKeys = () => device.exchangeKeys();
    await (quiet
      ? exchangeKeys()
      : progressFunctionWithMessage(exchangeKeys, 'Exchanging public keys'));
  }

  const { mqtt = [] } = options;
  const gateways = mqtt.length
    ? mqtt
    : device.firmware.server && device.firmware.port
      ? [`${device.firmware.server}:${device.firmware.port}`]
      : [];

  if (!gateways.length) {
    throw new Error(
      'Device has no current MQTT gateway; pass --mqtt <host:port> to set one with the new key'
    );
  }

  const configureKey = () =>
    device.configureKey(newKey, gateways, userId);
  await (quiet
    ? configureKey()
    : progressFunctionWithMessage(configureKey, 'Updating device key'));

  writeSuccess('Device key updated');
  writeWarning(
    'Update every integration/MQTT client that uses this device to the new key'
  );
} catch (error: any) {
  writeError(`${error.message}\n`);
  if (process.env.LOG_LEVEL) {
    writeError('Error stack:\n');
    writeError(error.stack);
  }
  process.exit(1);
}
