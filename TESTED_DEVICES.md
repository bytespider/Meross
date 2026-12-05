# Tested devices

This page records Meross device/firmware combinations that have been tested
against this tool. It is meant to answer "will my device work?" and to give
contributors a reproducible way to add their own results.

Status values:

- **Verified** — all four stages below were observed on the device.
- **Partial** — at least one stage was verified; the table notes what is
  missing or failed.
- **Failing** — a stage fails reproducibly; the report includes logs.

The stages are:

1. **HTTP** — `Appliance.System.All`, `Appliance.System.Ability` and
   `Appliance.Config.WifiList` over the setup AP, plus at least one `SET`
   (for example `Appliance.System.Time`).
2. **ECDH** — `Appliance.Encrypt.ECDHE` key exchange, if the device
   advertises that ability.
3. **Wi-Fi pairing** — the Wi-Fi `SET` is accepted, the setup AP
   disappears, and the device joins the target network.
4. **MQTT** — the device opens a TLS connection to the broker, subscribes
   to `/appliance/<uuid>/subscribe`, and answers a signed command with a
   response on the request's `from` topic.

## Test environment

The results below were collected with:

- Library/CLI: `@meross/lib` 2.0.2 with the HTTP transport fixes in this
  repository (see the library README for the transport and TLS notes).
- Node.js: v26.9.0, macOS 26.7.1 (arm64).
- Broker: Eclipse Mosquitto 2.1.4 with a TLS listener and a self-signed
  lab CA.
- Wi-Fi: 2.4 GHz, WPA2-PSK/AES, channel 1.

Results can differ with other Node, broker, or firmware versions; record
those in the report.

## Results

| Device | Hardware | Firmware | Chipset | HTTP | ECDH | Wi-Fi pairing | MQTT TLS | Round trip | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MSH300 | 4.0.0 | 4.1.26 | mt7686 | Yes | n/a | Yes | Yes | Yes | **Verified** |
| MSH300HK | 4.0.0 | 5.5.29 | MT7686 | Yes | n/a | Yes | Yes | Yes | **Verified** |
| MSS110 | 7.0.0 | 7.3.46 | rtl8710cm | Yes | Yes | Yes | Yes | Yes | **Verified** |
| MSS310 | 2.0.0 | 2.1.16 | mt7682 | Yes | n/a | Yes | Yes | Yes | **Verified** |

### MSH300 (4.0.0 / 4.1.26)

- Setup AP: `Meross_SH_*`, device at `10.10.10.1`.
- HTTP responses use a bare-LF status line and body, a CRLF header
  separator, and no `Content-Length`:
  `HTTP/1.1 200 OK\nContent-Type: application/json\r\n\r\n{...}\n`.
- `Appliance.System.All`, `Appliance.System.Ability`,
  `Appliance.Config.WifiList` and `Appliance.System.Time` (`SET`) verified.
- Wi-Fi pairing to a 2.4 GHz WPA2 network verified; the setup AP
  disappeared and the hub appeared on the LAN by DHCP.
- `Appliance.Config.Key` accepted; the device connected to Mosquitto over
  TLS 1.2 (`AES256-SHA256`) using its MAC address as the MQTT username.
- A signed `Appliance.System.All` GET published to
  `/appliance/<uuid>/subscribe` returned a `GETACK` on the request's
  `from` topic.

### MSH300HK (4.0.0 / 5.5.29)

- HomeKit variant (`msh300hk`, `homekitVersion 4.1`). It advertises
  `_hap._tcp` (`md=MSH300HK`, HAP port 5010) **and** also exposes the
  Meross `/config` API on port 80 over its setup AP.
- `Appliance.System.All` and `Appliance.System.Ability` verified: 47
  abilities, including `Appliance.Config.Key`,
  `Appliance.Config.Wifi`, `Appliance.Config.WifiX` and
  `Appliance.Config.WifiList`; no `Appliance.Encrypt.ECDHE`.
- `Appliance.Config.WifiList` verified. This firmware returns plain
  SSIDs (the MSH300 returns base64); `meross info --with-wifi` decodes
  both encodings.
- Wi-Fi pairing verified through the `WifiX` encrypted-password path;
  the hub left its setup AP and joined the 2.4 GHz network at
  `192.168.1.112`.
- MQTT: connected to the TLS broker, subscribed to
  `/appliance/<uuid>/subscribe`, and answered a signed
  `Appliance.System.All` GET with a GETACK on the `from` topic.

### MSS110 (7.0.0 / 7.3.46)

- HTTP responses are conformant CRLF with `Connection: close`.
- `Appliance.System.All`, `Appliance.System.Ability` and
  `Appliance.System.Time` (`SET`) verified.
- Device advertises `Appliance.Encrypt.ECDHE`; the ECDH exchange
  (`step 1`/`step 2`) and an encrypted `SET` were verified.
- Wi-Fi pairing verified through the `WifiX` encrypted-password path;
  the plug joined the 2.4 GHz network at `192.168.1.198`.
- MQTT: TLS 1.2, subscribed to `/appliance/<uuid>/subscribe`, and
  answered a signed `Appliance.System.All` GET with a GETACK on the
  `from` topic.

### MSS310 (2.0.0 / 2.1.16)

- This is the device/firmware family from issue
  [#119](https://github.com/bytespider/Meross/issues/119).
- HTTP responses use the same malformed shape as the MSH300: bare-LF
  status line and body, CRLF header separator, no `Content-Length`.
- `Appliance.System.All`, `Appliance.System.Ability`,
  `Appliance.Config.WifiList` and `Appliance.System.Time` (`SET`)
  verified. `Appliance.Config.Key` returned `SETACK`.
- Wi-Fi pairing verified through the `Appliance.Config.Wifi` base64
  password path; the plug joined the 2.4 GHz network at
  `192.168.1.201`. This resolves the setup failure from issue #119.
- MQTT: TLS 1.2, subscribed to `/appliance/<uuid>/subscribe`, and
  answered a signed `Appliance.System.All` GET with a GETACK on the
  `from` topic.
- The device answered repeated HTTP requests; the "one response per
  pairing session" behaviour reported in issue #119 was not observed.

## HomeKit devices

Some Meross models ship with HomeKit firmware. HomeKit support does not
by itself remove the Meross setup API: the MSH300HK (firmware 5.5.29)
advertises `_hap._tcp` on port 5010 **and** answers the Meross `/config`
endpoint on port 80.

### Check whether the Meross API is present

1. Join the device's `Meross_*` setup AP. Some MSH300HK units advertise
   the AP as a hidden network, so it may not appear in the macOS Wi-Fi
   menu; join it by name (`Meross_SH_XXXX`) with "Join Other Network" or
   `networksetup -setairportnetwork en0 <ssid> ""`.
2. Ask for `Appliance.System.All`:

   ```bash
   node packages/cli/dist/meross.js diagnose -a 10.10.10.1 -o device-capture.txt
   ```

   A Meross-capable model returns `HTTP/1.1 200 OK` with a `GETACK`
   payload. A HAP-only model will not.
3. Query the abilities:

   ```bash
   node packages/cli/dist/meross.js info -a 10.10.10.1 --with-ability
   ```

   The CLI prints a plain-text table when stdout is not a TTY, so the
   same command works in a script.

   If the list contains `Appliance.Config.Key`,
   `Appliance.Config.Wifi` (or `WifiX`) and
   `Appliance.Config.WifiList`, the standard pairing flow applies.

### Pairing

Use the normal flow; there is no HomeKit-specific flag:

```bash
node packages/cli/dist/meross.js setup -a 10.10.10.1 \
  --wifi-ssid '<2.4GHz SSID>' --wifi-pass '<password>' \
  --wifi-encryption 7 --wifi-cipher 6 \
  --wifi-channel 1 --wifi-bssid 'aa:bb:cc:dd:ee:ff' \
  --mqtt mqtts://192.168.1.10:1883 \
  -u 0 -k meross
```

When `Appliance.Config.WifiX` is advertised, the library encrypts the
Wi-Fi password with the device key and uses `ConfigureWifiXMessage`;
otherwise it base64-encodes the password for `Appliance.Config.Wifi`.
`Appliance.Encrypt.ECDHE` is also handled automatically.

The MQTT broker must offer TLS. A self-signed certificate was accepted
by the MSH300HK 5.5.29; some HomeKit firmware validates certificates
strictly, so use a trusted CA if the TLS step fails.

### If only HAP is present

If `_hap._tcp` is advertised but `/config` is not, the device cannot be
configured by this tool. Pair it with a HomeKit controller instead
(Apple Home, Home Assistant's HomeKit Controller, and so on).

### Notes from the MSH300HK

- `_hap._tcp` records include `md=MSH300HK`, `pv=1.1`, HAP port 5010.
- `homekitVersion` is 4.1, firmware 5.5.29. `encrypt: 1` in the firmware
  block does **not** mean `Appliance.Encrypt.ECDHE` is enabled — check
  the ability list.
- `Appliance.Config.WifiList` returns plain SSIDs on this firmware (the
  MSH300 returns base64); `meross info --with-wifi` decodes both
  encodings.

## Matter devices

Matter devices do not use the Meross HTTP setup protocol. During a check,
Matter nodes exposed only `_matter._tcp` operational services (ports
5540, 5541 and 34633) and **no** HTTP `/config` endpoint; `meross-setup`
cannot configure them. Commission them with a Matter controller or the
vendor ecosystem instead.

Matter operational records are identified by a 64-bit instance name and
carry no vendor/product name in the operational TXT record, so the model
cannot be read without the commissioning record. Record the physical
device label in a report if you test one.

## Community reports

These are reported by users in issue
[#119](https://github.com/bytespider/Meross/issues/119) but have not been
independently verified by this project:

- MSL120, firmware 4.2.5 — the original report; bare-LF/no
  `Content-Length`.
- MSS210, firmware 4.2.9 — same `Missing expected CR after response line`
  failure.
- MSS510 — reported working with an older release (1.0.16).

If you have one of these devices, a test report (see below) is welcome.

## Verification procedure

You need a device in setup (AP) mode, a 2.4 GHz Wi-Fi network, and a TLS
MQTT broker on the same LAN as the device after pairing. A self-signed
certificate is accepted by all four firmware versions in the table; some
HomeKit firmware validates certificates strictly and may need a trusted
CA.

### 1. Build the project

```bash
git clone https://github.com/bytespider/Meross.git
cd Meross
npm install
npm run build
npm test
```

### 2. Join the device's setup AP and inspect it

Connect to the device's `Meross_*` AP, then:

```bash
node packages/cli/dist/meross.js info -a 10.10.10.1 --with-ability --with-wifi
```

The device row shows the model, hardware version, firmware version and
chipset. `--with-wifi` lists nearby networks with the `encryption`,
`cipher`, `channel` and BSSID values needed for the Wi-Fi `SET`. If the
command is not running in a terminal, use `-q` and `LOG_LEVEL=debug` to
capture the same information from the logs.

### 3. Capture the raw HTTP response

```bash
node packages/cli/dist/meross.js diagnose -a 10.10.10.1 -o device-capture.txt
```

The file contains the escaped and hex response. Attach it to the report;
redact the UUID/MAC if you prefer.

### 4. Prepare a TLS MQTT broker

The device always uses TLS for MQTT, regardless of the URL scheme. A
minimal Mosquitto listener:

```conf
listener 1883
cafile /mosquitto/certs/ca.crt
certfile /mosquitto/certs/server.crt
keyfile /mosquitto/certs/server.key
require_certificate false
allow_anonymous true
```

Use a certificate whose subject/SAN covers the address the device will
connect to. Do not expose this test broker to untrusted networks.

### 5. Pair the device

```bash
node packages/cli/dist/meross.js setup -a 10.10.10.1 \
  --wifi-ssid '<2.4GHz SSID>' --wifi-pass '<password>' \
  --wifi-encryption 7 --wifi-cipher 6 \
  --wifi-channel 1 --wifi-bssid 'aa:bb:cc:dd:ee:ff' \
  --mqtt mqtts://192.168.1.10:1883 \
  -u 0 -k meross
```

The CLI performs ECDH and selects `Wifi`/`WifiX` automatically from the
device's abilities. Add `-q` to suppress the progress lines. The
`encryption`/`cipher`/`channel`/`bssid` values come from step 2. The
device should reboot, drop its setup AP and join the target network.

### 6. Verify MQTT

Check the broker log for a client such as
`fmware:<uuid>_<random>` with the device's MAC address as the username,
and a subscription to `/appliance/<uuid>/subscribe`.

Generate a signed request:

```bash
node packages/cli/dist/meross.js sign --method GET \
  --namespace Appliance.System.All --from lab/response > request.json
```

Publish it over TLS and watch for the response:

```bash
mosquitto_pub -h 192.168.1.10 -p 1883 --cafile ca.crt \
  -t /appliance/<uuid>/subscribe -q 1 -m "$(cat request.json)"

mosquitto_sub -h 192.168.1.10 -p 1883 --cafile ca.crt -t '#' -v
```

The device answers on the topic named in the request's `from` header
(`lab/response` above), not on `/appliance/<uuid>/publish`. That publish
topic carries unsolicited reports.

### 7. Report the result

Open a **Device test report** issue with the template in
`.github/ISSUE_TEMPLATE/device-test.md`. Include:

- model, hardware version, firmware version and chipset;
- Node and library versions/commit;
- broker version and TLS setup;
- the raw HTTP capture and command output;
- which of the four stages passed, and the exact failure for any that
  did not.

Alternatively, open a pull request that adds a row to the table above.
A maintainer will review the evidence and merge it. Mark an entry
**Verified** only when all four stages were observed; otherwise use
**Partial** and state what is missing.

Please redact UUIDs, MAC addresses, SSIDs and passwords if you do not
want them public. The table itself only needs model, hardware, firmware
and chipset.
