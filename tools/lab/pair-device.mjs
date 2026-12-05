#!/usr/bin/env node
// Pair a Meross device in setup mode to a Wi-Fi network and a TLS MQTT
// broker. Handles ECDH when the device advertises Appliance.Encrypt.ECDHE.
//
//   WIFI_SSID='...' WIFI_PASS='...' MQTT_URL='mqtts://192.168.1.10:1883' \
//     node tools/lab/pair-device.mjs
//
// Optional: DEVICE_IP (default 10.10.10.1), WIFI_BSSID, WIFI_CHANNEL,
// WIFI_ENCRYPTION, WIFI_CIPHER, USER_ID (default 0), SHARED_KEY
// (default "meross").
//
import {
  CloudCredentials,
  Device,
  HTTPTransport,
  Namespace,
  WifiAccessPoint,
} from '@meross/lib';
import { computePresharedPrivateKey } from '@meross/lib/utils';

const ip = process.env.DEVICE_IP ?? '10.10.10.1';
const ssid = process.env.WIFI_SSID;
const password = process.env.WIFI_PASS;
const mqttUrl = process.env.MQTT_URL;

if (!ssid || !password || !mqttUrl) {
  console.error(
    'Missing configuration. Required: WIFI_SSID, WIFI_PASS, MQTT_URL.\n' +
      "Example: WIFI_SSID='MyNet' WIFI_PASS='secret' " +
      "MQTT_URL='mqtts://192.168.1.10:1883' node tools/lab/pair-device.mjs",
  );
  process.exit(2);
}

const bssid = process.env.WIFI_BSSID;
const channel = process.env.WIFI_CHANNEL
  ? Number(process.env.WIFI_CHANNEL)
  : undefined;
const encryption = process.env.WIFI_ENCRYPTION
  ? Number(process.env.WIFI_ENCRYPTION)
  : undefined;
const cipher = process.env.WIFI_CIPHER
  ? Number(process.env.WIFI_CIPHER)
  : undefined;

const credentials = new CloudCredentials(
  Number(process.env.USER_ID ?? 0),
  process.env.SHARED_KEY ?? 'meross',
);

const transport = new HTTPTransport({
  url: `http://${ip}/config`,
  credentials,
  timeout: 30000,
});

const device = new Device();
device.setTransport(transport);

try {
  console.log(`[1/4] fetching device info from ${ip}`);
  const info = await device.fetchDeviceInfo();
  console.log(
    `      ${info.system.hardware.type} fw ${info.system.firmware.version} ` +
      `hw ${info.system.hardware.version}`,
  );

  console.log('[2/4] fetching abilities');
  await device.fetchDeviceAbilities();
  console.log(`      UUID: ${device.id}`);

  if (device.hasAbility(Namespace.ENCRYPT_ECDHE)) {
    console.log('[2b/4] exchanging ECDH keys');
    const privateKey = computePresharedPrivateKey(
      device.id,
      credentials.key,
      device.hardware.macAddress,
    );
    await device.setPrivateKey(Buffer.from(privateKey, 'base64'));
    await device.exchangeKeys();
    console.log('      ECDH shared key established');
  }

  console.log(`[3/4] configuring MQTT -> ${mqttUrl}`);
  await device.configureMQTTBrokersAndCredentials([mqttUrl], credentials);
  console.log('      MQTT configured');
  console.log(`      subscribe topic: /appliance/${device.id}/subscribe`);

  console.log(
    `[4/4] configuring WiFi -> ${ssid}` +
      (bssid ? ` (${bssid})` : '') +
      (channel ? ` ch ${channel}` : '') +
      (encryption !== undefined ? ` enc ${encryption}` : '') +
      (cipher !== undefined ? ` cipher ${cipher}` : ''),
  );

  const wifi = new WifiAccessPoint({
    ssid,
    password,
    bssid,
    channel,
    encryption,
    cipher,
  });

  try {
    await device.configureWifi(wifi);
    console.log(
      '      WiFi configured; device should reboot and join the network',
    );
  } catch (error) {
    if (
      /ECONNRESET|ECONNABORTED|socket hang up|aborted|premature close/i.test(
        error.message,
      )
    ) {
      console.log(
        '      device closed the connection while applying WiFi (expected reboot)',
      );
    } else {
      throw error;
    }
  }
} catch (error) {
  console.error('FAILED:', error.message);
  process.exit(1);
}
