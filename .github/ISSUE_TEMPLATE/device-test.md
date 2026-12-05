---
name: Device test report
about: Report a Meross device/firmware combination tested with this tool
title: "[Device] "
---

<!--
Thanks for testing. See TESTED_DEVICES.md for the full verification
procedure. Redact UUIDs, MAC addresses, SSIDs and passwords if you do
not want them public.
-->

## Device

- Model:
- Hardware version:
- Firmware version:
- Chipset / sub type:
- Setup AP name (`Meross_*`):

## HomeKit

- [ ] HomeKit model (`_hap._tcp` advertised)
- `homekitVersion` (if shown):
- HAP port:
- Meross `/config` endpoint present? (yes/no):

## Environment

- Node version (`node -v`):
- Library/CLI version or commit:
- OS:
- Broker (e.g. Mosquitto version):
- TLS listener port:
- Certificate type (self-signed / CA-signed):
- Wi-Fi band/security (e.g. 2.4 GHz WPA2-PSK/AES):

## Results

- [ ] HTTP `Appliance.System.All` / `System.Ability`
- [ ] HTTP `Appliance.Config.WifiList`
- [ ] HTTP `SET` (e.g. `Appliance.System.Time`)
- [ ] ECDH key exchange (if the device advertises `Appliance.Encrypt.ECDHE`)
- [ ] Wi-Fi pairing: device left setup AP and joined the network
- [ ] MQTT: TLS connection to the broker
- [ ] MQTT: signed command answered on the `from` topic

## Commands and output

```text
node packages/cli/dist/meross.js info -a 10.10.10.1 --with-ability --with-wifi
...
```

```text
node packages/cli/dist/meross.js setup ...
...
```

## Raw HTTP capture

Attach the output of:

```bash
node tools/capture-device.mjs 10.10.10.1 device-capture.txt
```

## Failures or quirks

Describe the exact stage that failed and any error text, including
whether a pairing-session reset or power cycle was needed.

## Consent

- [ ] This report may be summarised in `TESTED_DEVICES.md`.
