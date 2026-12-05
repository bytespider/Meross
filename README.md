# Meross utilities

[![Node.js Package](https://github.com/bytespider/Meross/actions/workflows/npm-ghr-publish.yml/badge.svg)](https://github.com/bytespider/Meross/actions/workflows/npm-ghr-publish.yml)

Tools to help configure the Meross devices to use private MQTT servers.

## Requirements

NodeJS: ^21.0.0, ^20.10.0, ^18.20.0
NPM: ^10.0.0

## Tested devices

See [TESTED_DEVICES.md](TESTED_DEVICES.md) for the models/firmware that
have been verified, the test matrix, and the procedure for submitting
your own device report. HomeKit models may still expose the Meross setup
API; the page has a dedicated HomeKit check-and-pair procedure.

## Setup

TODO:
[Devices with WIFI pairing]()

[Devices with Bluetooth pairing]()

## Tools

All commands work when output is piped or captured by a non-TTY shell;
tables fall back to plain text.

### Info

```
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

```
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

### Diagnose

```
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

```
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

## Local MQTT

Meross devices connect to the configured MQTT broker over **TLS**. The
`--mqtt` value sets the broker host and port only; the device always uses
TLS for the connection, regardless of the URL scheme. The broker must
expose a TLS listener on that port — a plain MQTT listener is rejected by
the device.

A self-signed certificate is accepted by the firmware tested here
(MSH300 4.1.26, MSH300HK 5.5.29, MSS110 7.3.46, MSS310 2.1.16); some
HomeKit firmware validates certificates strictly and may require a
trusted CA. See the library README for the MQTT topic layout
and device credentials.
