# Meross utilities

[![Node.js Package](https://github.com/bytespider/Meross/actions/workflows/npm-publish.yml/badge.svg)](https://github.com/bytespider/Meross/actions/workflows/npm-publish.yml)

Tools to help configure the Meross devices to use private MQTT servers.

## Requirements

Node.js 20.10 or newer (18.20 is also supported)
npm 10 or newer (`npx` is included)

## Getting started

Follow the [pairing guide](PAIRING.md) to pair a device. It covers
checking whether the device supports the Meross setup API, joining its
access point, reading the Wi-Fi scan, configuring Wi-Fi and the broker,
verifying the connection, and reconfiguring a device that is already on
your network. It also covers devices that must be paired with another
platform first, such as Bluetooth, Thread and Matter-only models.

Pairing needs no checkout or install: run the CLI with `npx` on Node.js
20.10 or newer. See [Requirements](#requirements).

## Tested devices

See [TESTED_DEVICES.md](TESTED_DEVICES.md) for the verified
models/firmware, the
[HomeKit](TESTED_DEVICES.md#homekit-devices) and
[Matter](TESTED_DEVICES.md#matter-devices) checks, and the
[device report procedure](TESTED_DEVICES.md#verification-procedure).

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

The `--mqtt` listener must use TLS; see [Local MQTT](#local-mqtt).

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
device returns a malformed response; attach the output to a
[device report](TESTED_DEVICES.md#verification-procedure).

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

Prints a signed request for the
[MQTT round-trip verification](TESTED_DEVICES.md#4-verify-mqtt).

### Device reports

The [verification procedure](TESTED_DEVICES.md#verification-procedure)
covers `diagnose --report`, the contents of `device-report.md`, and how
to submit the result without a repository checkout.

## Local MQTT

Meross devices connect to the configured MQTT broker over **TLS**. The
`--mqtt` value sets the broker host and port only; the device always uses
TLS for the connection, regardless of the URL scheme. The broker must
expose a TLS listener on that port — a plain MQTT listener is rejected by
the device.

A self-signed certificate is accepted by the firmware tested here
(MSH300 4.1.26, MSH300HK 5.5.29, MSS110 7.3.46, MSS310 2.1.16); some
HomeKit firmware validates certificates strictly and may require a
trusted CA. See [MQTT credentials](PAIRING.md#mqtt-credentials) for the
username and password the device sends, and the
[library README](packages/lib/README.md#mqtt-configuration) for the MQTT
topic layout and password derivation.

## Troubleshooting

### Devices configured with v1.x

v1.x used an empty shared key by default. The 2.x CLI defaults to
`meross`, so a device first configured by v1.x can fail with
`5001 sign error` or drop back into pairing mode. Pass `-k ''` for those
devices:

```bash
npx meross@latest info -a 10.10.10.1 -k ''
npx meross@latest setup -a 10.10.10.1 \
  --mqtt 'mqtts://192.168.1.11:1883' -k ''
npx meross@latest sign --method GET --namespace Appliance.System.All \
  --from lab/response -k '' > request.json
```

If re-pairing the Wi-Fi as well, add the `--wifi-*` options to `setup`.
The credentials printed by `info -k ''` are the ones the device uses for
MQTT; configure the broker with those.

Use the current option spelling `--mqtt` (two dashes). The MQTT URL must
point at a TLS listener, for example `mqtts://192.168.1.11:1883`.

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
