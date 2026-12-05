# Meross utilities

[![Node.js Package](https://github.com/bytespider/Meross/actions/workflows/npm-publish.yml/badge.svg)](https://github.com/bytespider/Meross/actions/workflows/npm-publish.yml)

Tools to help configure the Meross devices to use private MQTT servers.

## Requirements

Node.js 20.10 or newer (18.20 is also supported)
npm 10 or newer (`npx` is included)

## Tested devices

See [TESTED_DEVICES.md](TESTED_DEVICES.md) for the models/firmware that
have been verified, the test matrix, and the npx-based verification
procedure. `diagnose --report` generates a submission-ready device
report. HomeKit models may still expose the Meross setup API; the page
has a dedicated HomeKit check-and-pair procedure.

## Pairing a device

### Devices with Wi-Fi pairing

1. Put the device into setup mode so it advertises a `Meross_*` access
   point. Some HomeKit devices hide this AP; join it by name if it does
   not appear in the Wi-Fi menu.
2. Join the AP and inspect the device:

   ```bash
   npx meross info -a 10.10.10.1 --with-ability --with-wifi
   ```

3. Pair it with your 2.4 GHz Wi-Fi and TLS MQTT broker:

   ```bash
   npx meross setup -a 10.10.10.1 \
     --wifi-ssid '<2.4GHz SSID>' --wifi-pass '<password>' \
     --wifi-encryption 7 --wifi-cipher 6 \
     --wifi-channel 1 --wifi-bssid 'aa:bb:cc:dd:ee:ff' \
     --mqtt mqtts://192.168.1.10:1883
   ```

   The `encryption`, `cipher`, `channel` and `bssid` values come from
   `info --with-wifi`. The CLI handles ECDH and the `Wifi`/`WifiX`
   message variants automatically. The MQTT broker must offer TLS; see
   [Local MQTT](#local-mqtt).

4. Verify with `npx meross info -a <device-ip>` and the MQTT round-trip
   (using `npx meross sign`) in
   [TESTED_DEVICES.md](TESTED_DEVICES.md).

### Devices with Bluetooth pairing

This tool configures the Meross HTTP/MQTT API. Devices that only offer
Bluetooth or Thread commissioning (some HomeKit/Matter models) do not
expose that API; configure them with the vendor app or a HomeKit/Matter
controller. See [TESTED_DEVICES.md](TESTED_DEVICES.md) for the HomeKit
and Matter checks.

## Tools

All commands work when output is piped or captured by a non-TTY shell;
tables fall back to plain text.

### Info

```text
npx meross info [options]

Options:
  -V, --version                output the version number
  -a, --ip <ip>                Send command to device with this IP address (default: "10.10.10.1")
  -u, --user <user-id>         Integer id. Used by devices connected to the Meross Cloud (default: 0)
  -k, --key <shared-key>       Shared key for generating signatures (default: "meross")
  --private-key [private-key]  Private key for ECDH key exchange. If not provided a new one will be generated
  --with-wifi                  List WIFI Access Points near the device
  --with-ability               List device ability list
  -q, --quiet                  Suppress all output
  -h, --help                   display help for command
```

### Setup

```text
npx meross setup [options]

Options:
  -V, --version                        output the version number
  -a, --ip <ip>                        Send command to device with this IP address (default: "10.10.10.1")
  --wifi-ssid <wifi-ssid>              WIFI Access Point name
  --wifi-pass <wifi-pass>              WIFI Access Point password
  --wifi-encryption <wifi-encryption>  WIFI Access Point encryption (see meross info --with-wifi)
  --wifi-cipher <wifi-cipher>          WIFI Access Point cipher (see meross info --with-wifi)
  --wifi-bssid <wifi-bssid>            WIFI Access Point BSSID (colon-separated)
  --wifi-channel <wifi-channel>        WIFI Access Point 2.4GHz channel number [1-13] (see meross info --with-wifi)
  --mqtt <mqtt-server>                 MQTT server address (must be a TLS listener)
  -u, --user <user-id>                 Integer id. Used by devices connected to the Meross Cloud (default: 0)
  -k, --key <shared-key>               Shared key for generating signatures (default: "meross")
  --private-key [private-key]          Private key for ECDH key exchange. If not provided one will be generated
  -t, --set-time                       Configure device time with time and timezone of current host
  -q, --quiet                          Suppress all output
  -h, --help                           display help for command
```

### Key

Change a device's signing key after pairing. The command signs with
`--key` (the current key) and writes `--new-key` through
`Appliance.Config.Key`. The current MQTT gateway is reused unless
`--mqtt` is supplied; the gateway is part of the key message.

```bash
npx meross key -a <device-ip> -k '' --new-key meross
```

```text
npx meross key [options]

Options:
  -a, --ip <ip>                Device IP address (default: "10.10.10.1")
  -k, --key <current-key>      Current shared key used to sign the change (default: "meross")
  -n, --new-key <new-key>      New shared key to store on the device
  --mqtt <mqtt-server>         MQTT gateway to store with the key (defaults to the device current broker)
  -u, --user <user-id>         Integer id (default: 0)
  --private-key [private-key]  Private key for ECDH key exchange
  -q, --quiet                  Suppress all output
  -h, --help                   display help for command
```

### Diagnose

```text
npx meross diagnose [options]

Options:
  -V, --version                output the version number
  -a, --ip <ip>                Device IP address (default: "10.10.10.1")
  -p, --port <port>            HTTP port (default: "80")
  -t, --timeout <ms>           Capture timeout in milliseconds (default: "10000")
  -k, --key <shared-key>       Shared key for signing (default: "meross")
  -o, --output <file>          Write the capture to a file
  --report <file>              Write a Markdown device report
  -h, --help                   display help for command
```

Captures the raw HTTP request and response from a device. Use it when a
device returns a malformed response; attach the output to a device report.

With `--report`, it also writes a Markdown report containing the parsed
device details, the raw capture, and a ready-to-run `gh issue create`
command.

### Sign

```text
npx meross sign [options]

Options:
  -V, --version                output the version number
  -m, --method <method>        GET or SET (default: "GET")
  -n, --namespace <namespace>  Message namespace (default: "Appliance.System.All")
  -f, --from <topic>           Reply topic (from header) (default: "lab/response")
  -k, --key <shared-key>       Shared key for signing (default: "meross")
  -i, --message-id <id>        Message id (default random)
  -t, --timestamp <timestamp>  Unix timestamp (default now)
  -p, --payload <json>         Payload JSON (default: "{}")
  -h, --help                   display help for command
```

Prints a signed request for the MQTT round-trip verification described in
[TESTED_DEVICES.md](TESTED_DEVICES.md).

### Device reports

The verification procedure in [TESTED_DEVICES.md](TESTED_DEVICES.md) is
npx-first and does not require a repository checkout:

```bash
npx meross@latest diagnose -a 10.10.10.1 \
  -o device-capture.txt --report device-report.md
```

`device-report.md` contains the parsed device details, the capture
summary, the raw HTTP exchange, and a ready-to-run `gh issue create`
command. Attach it to a Device test report issue, or paste it into one.
`gh issue create` has no dry-run; review the report (or use `--web`)
before submitting.

`--report` requires a released version that contains the option;
`npx meross@latest` selects the newest published version.

## Local MQTT

Meross devices connect to the configured MQTT broker over **TLS**. The
`--mqtt` value sets the broker host and port only; the device always uses
TLS for the connection, regardless of the URL scheme. The broker must
expose a TLS listener on that port — a plain MQTT listener is rejected by
the device.

A self-signed certificate is accepted by the firmware tested here
(MSH300 4.1.26, MSH300HK 5.5.29, MSS110 7.3.46, MSS310 2.1.16); some
HomeKit firmware validates certificates strictly and may require a
trusted CA. See the [library README](packages/lib/README.md) for the
MQTT topic layout and device credentials.

## Troubleshooting

### Devices configured with v1.x

v1.x used an empty shared key by default. The 2.x CLI defaults to
`meross`, so a device first configured by v1.x can fail with
`5001 sign error` or drop back into pairing mode. Pass `-k ''` for those
devices:

```bash
npx meross@latest info -a 10.10.10.1 -k ''
npx meross@latest setup -a 10.10.10.1 \
  --mqtt 'mqtts://192.168.1.11:8883' -k ''
npx meross@latest sign --method GET --namespace Appliance.System.All \
  --from lab/response -k '' > request.json
```

If re-pairing the Wi-Fi as well, add the `--wifi-*` options to `setup`.
The credentials printed by `info -k ''` are the ones the device uses for
MQTT; configure the broker with those.

Use the current option spelling `--mqtt` (two dashes). The MQTT URL must
point at a TLS listener, for example `mqtts://192.168.1.11:8883`.

## Development

```bash
npm install
npm run build
npm test
```

To run the checkout's CLI through `npx`, build and link the root package:

```bash
npm run build
chmod +x packages/cli/dist/meross.js   # macOS/Linux
npm link
npx --no-install --call "meross --version"
```

Bare `npx meross` can resolve the registry package in this monorepo; the
`--call` form runs the linked local binary.
